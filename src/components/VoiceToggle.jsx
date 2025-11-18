import React from "react";

export default function VoiceToggle({ muted, setMuted }) {
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    localStorage.setItem("hm_muted", next ? "true" : "false");
  };

  return (
    <button
      className={`mute-btn ${muted ? "muted" : ""}`}
      onClick={toggleMute}
      title={muted ? "Enable Voice" : "Disable Voice"}
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}
