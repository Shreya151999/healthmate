// HeaderBar.jsx
import React from "react";

export default function HeaderBar({ muted, setMuted }) {
  const toggle = () => setMuted(!muted);

  return (
    <header className="header-bar" role="banner">
      <div className="header-left">
        {/* Put your nurse image at /public/nurse.png */}
        <img src="/nurse.png" alt="Nurse" className="header-logo" />
        <div className="header-title">
          <div className="title-main">HealthMate</div>
          <div className="title-sub">Your AI Nurse Assistant</div>
        </div>
      </div>

      <div className="header-actions">
        <button
          aria-pressed={muted}
          title={muted ? "Unmute" : "Mute"}
          onClick={toggle}
          className={`spk-btn ${muted ? "muted" : ""}`}
        >
          {/* Speaker icon toggles: 🔊 / 🔇 */}
          {muted ? "🔇" : "🔊"}
        </button>
      </div>
    </header>
  );
}
