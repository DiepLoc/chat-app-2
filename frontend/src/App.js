import { useEffect, useRef, useState } from "react";
import { sendMessage } from "./api";

const ROOM_ID = "room-1";

function App() {
  const socketRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [stats, setStats] = useState({
    messagesPerMinute: 0,
    activeUsers: 0
  });
  const [username, setUsername] = useState("");
  const [content, setContent] = useState("");

  useEffect(() => {
    const socket = new WebSocket("ws://localhost:3001");
    socketRef.current = socket;

    socket.onopen = () => {
      console.log("try to join");

      socket.send(
        JSON.stringify({
          type: "join-room",
          roomId: ROOM_ID
        })
      );
    };

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.type === "init") {
        setMessages(data.messages);
        setStats(data.stats);
      }

      if (data.type === "message") {
        setMessages((prev) => [...prev, data.message]);
      }

      if (data.type === "stats-update") {
        setStats(data.stats);
      }
    };

    socket.onerror = (err) => {
      console.error("WebSocket error", err);
    };

    socket.onclose = () => {
      console.log("WebSocket closed");
    };

    // cleanup khi unmount (rất quan trọng)
    return () => {
      socket.close();
    };
  }, []);

  const onSend = async () => {
    if (!username || !content) return;

    await sendMessage({
      roomId: ROOM_ID,
      username,
      content
    });

    setContent("");
  };

  return (
    <div style={{ padding: 20 }}>
      <h2>Room: {ROOM_ID}</h2>

      <div>
        <b>Stats (last 60s)</b>
        <div>Messages/min: {stats.messagesPerMinute}</div>
        <div>Active users: {stats.activeUsers}</div>
      </div>

      <hr />

      <div
        style={{
          border: "1px solid #ccc",
          height: 200,
          overflowY: "auto",
          padding: 5
        }}
      >
        {messages.map((m, i) => (
          <div key={i}>
            <b>{m.username}</b>: {m.content}
          </div>
        ))}
      </div>

      <input
        placeholder="Your name"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
      />
      <br />
      <input
        placeholder="Message"
        value={content}
        onChange={(e) => setContent(e.target.value)}
      />
      <br />
      <button onClick={onSend}>Send</button>
    </div>
  );
}

export default App;