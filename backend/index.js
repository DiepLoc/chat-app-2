import express from "express";
import cors from "cors";
import { WebSocketServer } from "ws";
import {
  analyticsQueue,
  analyticsEvents
} from "./queue.js";
import { messagesByRoom, statsByRoom } from "./store.js";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3001;

const server = app.listen(PORT, () => {
  console.log("Backend running at http://localhost:" + PORT);
});

const wss = new WebSocketServer({ server });

function broadcastToRoom(roomId, data) {
  const payload = JSON.stringify(data);

  wss.clients.forEach((client) => {
    if (
      client.readyState === 1 &&
      client.roomId === roomId
    ) {
      client.send(payload);
    }
  });
}

/* =======================
   HTTP API
   ======================= */
app.post("/messages", async (req, res) => {
  const { roomId, username, content } = req.body;

  if (!roomId || !username || !content) {
    return res.status(400).json({ error: "Invalid payload" });
  }

  const message = {
    username,
    content,
    timestamp: Date.now()
  };

  // SOURCE OF TRUTH
  if (!messagesByRoom.has(roomId)) {
    messagesByRoom.set(roomId, []);
  }

  const history = messagesByRoom.get(roomId);
  history.push(message);

  // giới hạn history (ví dụ 100)
  if (history.length > 100) {
    history.shift();
  }

  // realtime message push
  broadcastToRoom(roomId, {
    type: "message",
    message
  });

  // async analytics (fire-and-forget)
  analyticsQueue.add("compute", { roomId });

  res.json({ status: "ok" });
});

/* =======================
   WEBSOCKET
   ======================= */
analyticsEvents.on("completed", ({ returnvalue }) => {
  const { roomId, stats } = returnvalue;

  broadcastToRoom(roomId, {
    type: "stats-update",
    stats
  });
});

wss.on("connection", (ws) => {
  ws.id = Math.random();

  console.log(`Client connected with ID: ${ws.id}`);

  ws.on('close', () => {
    console.log(`Client disconnected with ID: ${ws.id}`);
  });

  ws.on("message", (msg) => {
    const data = JSON.parse(msg.toString());

    if (data.type === "join-room") {
      ws.roomId = data.roomId;

      ws.send(
        JSON.stringify({
          type: "init",
          messages: messagesByRoom.get(data.roomId) || [],
          stats: statsByRoom.get(data.roomId) || {
            messagesPerMinute: 0,
            activeUsers: 0
          }
        })
      );
    }
  });
});