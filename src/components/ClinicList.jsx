// ClinicList.jsx
import React, { useState } from "react";

export default function ClinicList({ clinics = [] }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="clinic-card">
      <button className="clinic-toggle" onClick={() => setOpen(!open)}>
        {open ? "Hide Nearby Clinics" : "Show Nearby Clinics"}
      </button>

      <div className={open ? "" : "hidden"}>
        {(!clinics || clinics.length === 0) && (
          <div className="centered" style={{padding:20, color:'var(--muted)'}}>No nearby clinics found</div>
        )}

        {clinics.map((c, i) => (
          <div className="clinic-item" key={i}>
            <div className="clinic-name">{c.name}</div>
            <div className="clinic-addr">{c.address}</div>
            <div className="clinic-meta">
              <div>Rating: {c.rating ?? "N/A"}</div>
              <div><a style={{color:'#9be6ff'}} href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.name + " " + (c.address || ""))}`} target="_blank" rel="noreferrer">Open</a></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
