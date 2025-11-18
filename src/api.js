// frontend-react/src/api.js
const RAW_BASE = import.meta.env.VITE_BACKEND || "http://localhost:8000";
// normalize (remove trailing slash if present)
export const BASE = RAW_BASE.replace(/\/$/, "");

export const CHAT_URL = `${BASE}/chat`;
export const STT_URL = `${BASE}/speech-to-text`;
export const TTS_URL = `${BASE}/play-tts`;
export const CLINICS_URL = `${BASE}/nearby-clinics`;
export const SEVERITY_URL = `${BASE}/severity`;

/** Small helper to handle responses and JSON parsing */
async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.error(`❌ ${options.method || "GET"} ${url} failed:`, res.status, text);
    throw new Error(`Request failed: ${res.status}`);
  }
  return res.json();
}

// ------------------------
// CHAT
// ------------------------
export async function sendChat(message) {
  const fd = new FormData();
  fd.append("message", message);

  try {
    const json = await fetchJson(CHAT_URL, { method: "POST", body: fd });
    return json;
  } catch (err) {
    console.error("sendChat error:", err);
    return { reply: "Sorry, I couldn't reach the server." };
  }
}

// ------------------------
// SEVERITY
// ------------------------
export async function checkSeverity(message) {
  const fd = new FormData();
  fd.append("message", message);

  try {
    const json = await fetchJson(SEVERITY_URL, { method: "POST", body: fd });
    return json;
  } catch (err) {
    console.error("checkSeverity error:", err);
    return { severity: 1, advice: "" };
  }
}

// ------------------------
// GET CLINICS
// ------------------------
export async function getClinics(lat, lng) {
  try {
    const url = `${CLINICS_URL}?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`;
    const res = await fetch(url);

    if (!res.ok) {
      console.error("❌ Backend error (clinics):", res.status, await res.text());
      return { clinics: [] };
    }

    const data = await res.json();
    if (!data || !Array.isArray(data.clinics)) {
      console.warn("⚠ Unexpected clinics response:", data);
      return { clinics: [] };
    }

    return data;
  } catch (err) {
    console.error("❌ Failed to fetch clinics:", err);
    return { clinics: [] };
  }
}

// ------------------------
// TTS
// ------------------------
export async function textToSpeech(text) {
  const fd = new FormData();
  fd.append("text", text);

  try {
    const json = await fetchJson(TTS_URL, { method: "POST", body: fd });

    // Convert relative url to absolute (Cloud Run returns "/static/response.mp3")
    if (json && typeof json.url === "string" && json.url.startsWith("/")) {
      json.url = `${BASE}${json.url}`;
    }
    return json;
  } catch (err) {
    console.error("textToSpeech error:", err);
    return { url: null };
  }
}

// ------------------------
// STT (audio upload helper)
// ------------------------
// Use this helper from ChatPanel when uploading audio blobs.
// Example usage in ChatPanel.onstop:
//   const fd = new FormData();
//   fd.append("audio", blob, "voice.webm");
//   const text = await uploadAudioForSTT(fd);
export async function uploadAudioForSTT(formData) {
  try {
    const res = await fetch(STT_URL, { method: "POST", body: formData });
    if (!res.ok) {
      console.error("STT upload failed:", res.status, await res.text());
      return { text: "" };
    }
    return await res.json();
  } catch (err) {
    console.error("uploadAudioForSTT error:", err);
    return { text: "" };
  }
}
