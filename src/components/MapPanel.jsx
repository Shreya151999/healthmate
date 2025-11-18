// MapPanel.jsx
import React from "react";

export default function MapPanel({ center }) {
  const key = import.meta.env.VITE_MAPS_API_KEY;

  if (!center) return (
    <div className="map-card centered">Location not available</div>
  );

  const { lat, lng } = center;
  const src = `https://www.google.com/maps/embed/v1/view?key=${key}&center=${lat},${lng}&zoom=13&maptype=roadmap`;

  return (
    <div className="map-card" role="region" aria-label="Map">
      <iframe title="map" src={src} loading="lazy" referrerPolicy="no-referrer" />
    </div>
  );
}
