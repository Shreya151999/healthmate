// SeverityAlert.jsx
import React from "react";

export default function SeverityAlert({ severity, nearest, onCall }) {
  // If backend sends 0, null, undefined — hide
  if (!severity || severity < 1) return null;

  const levels = {
    1: { color: "#4CAF50", bg: "rgba(76, 175, 80, 0.15)", icon: "🟢", text: "Very Mild" },
    2: { color: "#8BC34A", bg: "rgba(139, 195, 74, 0.15)", icon: "🟡", text: "Mild" },
    3: { color: "#FFB300", bg: "rgba(255, 179, 0, 0.2)", icon: "🟠", text: "Moderate" },
    4: { color: "#F57C00", bg: "rgba(245, 124, 0, 0.25)", icon: "⚠️", text: "Serious" },
    5: { color: "#D32F2F", bg: "rgba(211, 47, 47, 0.25)", icon: "🚨", text: "Emergency" },
  };

  const lvl = levels[severity] || levels[1];

  return (
    <div
      className="severity-alert"
      style={{
        background: lvl.bg,
        borderLeft: `5px solid ${lvl.color}`,
        padding: "16px 18px",
        marginBottom: "18px",
        borderRadius: "10px",
        color: "#fff",
      }}
    >
      {/* Title */}
      <div style={{ fontWeight: "700", fontSize: "17px" }}>
        {lvl.icon} {lvl.text} Symptoms Detected
      </div>

      {/* Number */}
      <div
        style={{
          fontSize: "14px",
          marginTop: "3px",
          marginBottom: "10px",
          opacity: 0.85,
        }}
      >
        Severity Level: <strong>{severity} / 5</strong>
      </div>

      {/* Message */}
      <div style={{ fontSize: "14px", marginBottom: "12px", opacity: 0.85 }}>
        {severity >= 4
          ? "Please seek medical attention as soon as possible."
          : "These symptoms may require monitoring."}
      </div>

      {/* Clinic */}
      {nearest && (
        <div
          style={{
            fontSize: "14px",
            marginBottom: "14px",
            padding: "8px 10px",
            background: "rgba(255,255,255,0.08)",
            borderRadius: "6px",
          }}
        >
          <strong>Nearest Clinic: </strong>
          <span style={{ color: "#b5d9ff" }}>
            {nearest.name} — {nearest.address}
          </span>
        </div>
      )}

      {/* Emergency button */}
      {severity >= 4 && (
        <button
          onClick={onCall}
          style={{
            background: "#ff4b4b",
            color: "white",
            padding: "10px 14px",
            borderRadius: "8px",
            border: "none",
            fontWeight: "600",
            cursor: "pointer",
            boxShadow: "0 3px 8px rgba(0,0,0,0.25)",
          }}
        >
          🚑 Call Emergency (112)
        </button>
      )}
    </div>
  );
}
