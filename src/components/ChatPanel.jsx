// ChatPanel.jsx
import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import { sendChat, uploadAudioForSTT } from "../api";
import { db } from "../firebase";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";

export default function ChatPanel({ onUserSubmit, onBotReply, muted }) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([
    {
      from: "bot",
      text: "Hello! I'm your AI Nurse 👩‍⚕️\n\n**How can I help you today?**",
    },
  ]);

  const [typing, setTyping] = useState(false);
  const [recording, setRecording] = useState(false);

  const mediaRef = useRef(null);
  const chunksRef = useRef([]);
  const logRef = useRef(null);

  // Auto-scroll
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages, typing]);

  // Save chat message to Firestore
  const saveMessage = async (text, sender) => {
    try {
      await addDoc(collection(db, "messages"), {
        text,
        sender,
        timestamp: serverTimestamp(),
      });
    } catch (err) {
      console.error("🔥 Firestore error:", err);
    }
  };

  // Send message
  const handleSend = async () => {
    const text = input.trim();
    if (!text) return;

    setInput("");

    // show user bubble
    saveMessage(text, "user");
    setMessages((m) => [...m, { from: "user", text }]);
    setTyping(true);

    // trigger severity ONLY for meaningful messages
    const cleaned = text.toLowerCase().trim();
    const greetings = ["hi", "hello", "hey", "ok", "thanks", "thank you"];

    if (!greetings.includes(cleaned) && cleaned.length > 5) {
      try {
        await onUserSubmit?.(text);
      } catch (err) {
        console.error("severity error:", err);
      }
    }

    // fetch bot reply
    try {
      const result = await sendChat(text);
      const reply = result?.reply || "I'm here to help.";

      setMessages((m) => [...m, { from: "bot", text: reply }]);
      saveMessage(reply, "bot");

      // TTS playback (speaker)
      if (!muted) {
        try {
          const audio = await onBotReply?.(reply);
          // nothing else needed — onBotReply handles playback
        } catch (err) {
          console.error("TTS playback error:", err);
        }
      }
    } catch (err) {
      console.error("Chat error:", err);
      const errorMsg = "⚠️ I had trouble connecting. Try again.";
      setMessages((m) => [...m, { from: "bot", text: errorMsg }]);
      saveMessage(errorMsg, "bot");
    }

    setTyping(false);
  };

  // Enter key to send
  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // SPEECH TO TEXT
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);

      mediaRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => chunksRef.current.push(e.data);

      recorder.onstop = async () => {
        try {
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          const fd = new FormData();
          fd.append("audio", blob, "voice.webm");

          const data = await uploadAudioForSTT(fd);

          if (data?.text) {
            setInput(data.text);
          }
        } catch (err) {
          console.error("STT upload error:", err);
        }
      };

      recorder.start();
      setRecording(true);
    } catch (err) {
      console.error("Mic error:", err);
    }
  };

  const stopRecording = () => {
    try {
      mediaRef.current.stop();
    } catch {}
    setRecording(false);
  };

  const toggleRecording = () =>
    recording ? stopRecording() : startRecording();

  return (
    <div className="chat-panel">
      {/* CHAT LOG */}
      <div className="chat-log" ref={logRef}>
        {messages.map((msg, i) => (
          <div key={i} className={`msg-row ${msg.from}`}>
            <div className={`bubble ${msg.from}`}>
              {msg.from === "bot" ? (
                <ReactMarkdown>{msg.text}</ReactMarkdown>
              ) : (
                <div>{msg.text}</div>
              )}
            </div>
          </div>
        ))}

        {typing && (
          <div className="msg-row bot">
            <div className="bubble bot typing-indicator">
              <span>AI Nurse is typing</span>
              <div className="typing-dots">
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* INPUT */}
      <div className="input-row">
        <div className="input-box">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Ask your AI nurse..."
          />

          <button
            className={`icon-btn ${recording ? "recording" : ""}`}
            onClick={toggleRecording}
          >
            {recording ? "⏺️" : "🎤"}
          </button>
        </div>

        <button className="send-btn" onClick={handleSend}>
          Send
        </button>
      </div>
    </div>
  );
}
