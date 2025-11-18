import React, { useEffect, useState } from "react";
import HeaderBar from "./components/HeaderBar";
import ChatPanel from "./components/ChatPanel";
import MapPanel from "./components/MapPanel";
import ClinicList from "./components/ClinicList";
import SeverityAlert from "./components/SeverityAlert";

import {
  checkSeverity,
  getClinics,
  textToSpeech,
} from "./api";

// FIREBASE
import { db } from "./firebase";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";

export default function App() {
  const [clinics, setClinics] = useState([]);
  const [center, setCenter] = useState(null);
  const [muted, setMuted] = useState(localStorage.getItem("hm_muted") === "true");
  const [severity, setSeverity] = useState(0);
  const [nearestIndex, setNearestIndex] = useState(null);

  // =======================
  // USER LOCATION + CLINICS
  // =======================
  useEffect(() => {
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;

        setCenter({ lat, lng });

        try {
          const data = await getClinics(lat, lng);
          const list = data.clinics || [];
          setClinics(list);

          // Save search
          try {
            await addDoc(collection(db, "clinic_searches"), {
              userLat: lat,
              userLng: lng,
              clinics: list,
              count: list.length,
              timestamp: serverTimestamp(),
            });
          } catch (err) {
            console.error("Firestore clinics error:", err);
          }

          // Nearest clinic
          if (list.length) {
            let minIdx = 0;
            let minDist = Infinity;

            list.forEach((c, i) => {
              const clat = c.lat ?? c.location?.lat;
              const clng = c.lng ?? c.location?.lng;
              if (clat && clng) {
                const d = (clat - lat) ** 2 + (clng - lng) ** 2;
                if (d < minDist) {
                  minDist = d;
                  minIdx = i;
                }
              }
            });

            setNearestIndex(minIdx);
          }
        } catch (err) {
          console.error("Clinic fetch failed:", err);
        }
      },
      (err) => console.warn("Location denied:", err)
    );
  }, []);

  // =======================
  // TEXT-TO-SPEECH HANDLER
  // =======================
  const playTTS = async (text) => {
    if (muted) return; // prevent sound when muted

    try {
      const data = await textToSpeech(text);

      if (data?.url) {
        const audio = new Audio(data.url); // already absolute URL
        audio.play().catch((e) => console.error("Audio play error:", e));
      }
    } catch (err) {
      console.error("TTS error:", err);
    }
  };

  const handleBotReply = (reply) => {
    playTTS(reply);
    return reply;
  };

  // =======================
  // SEVERITY (TRIAGE)
  // =======================
  const handleUserSubmit = async (text) => {
    try {
      const triage = await checkSeverity(text);
      const sev = Number(triage.severity || 0);

      setSeverity(sev);

      // Save severity log
      try {
        await addDoc(collection(db, "severity_logs"), {
          userMessage: text,
          severity: sev,
          advice: triage.advice,
          timestamp: serverTimestamp(),
        });
      } catch (err) {
        console.error("Severity save error:", err);
      }

      if (sev >= 4 && clinics.length) {
        if (nearestIndex === null) setNearestIndex(0);
      }

      // Voice output
      playTTS(`Severity ${sev} out of 5. ${triage.advice}`);
    } catch (err) {
      console.error("Severity failed:", err);
    }
  };

  const handleCall = () => {
    window.location.href = "tel:112";
  };

  return (
    <div className="app">
      <HeaderBar
        muted={muted}
        setMuted={(m) => {
          setMuted(m);
          localStorage.setItem("hm_muted", m);
        }}
      />

      <SeverityAlert
        severity={severity}
        onCall={handleCall}
        nearest={clinics[nearestIndex]}
      />

      <div className="main-grid">
        <div className="left-col">
          <ChatPanel
            onBotReply={handleBotReply}
            onUserSubmit={handleUserSubmit}
            muted={muted}
          />
        </div>

        <div className="right-col">
          <MapPanel clinics={clinics} center={center} />
          <ClinicList clinics={clinics} highlightIndex={nearestIndex} />
        </div>
      </div>
    </div>
  );
}
