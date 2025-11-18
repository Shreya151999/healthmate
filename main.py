import os
import json
import logging
import subprocess
import uuid
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from google.cloud import speech, texttospeech
from dotenv import load_dotenv
import requests

from vertexai import init
from vertexai.generative_models import GenerativeModel

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("healthmate")

load_dotenv()

PROJECT_ID = os.getenv("PROJECT_ID")
MAPS_API_KEY = os.getenv("MAPS_API_KEY")

# ------------------------------
# GEMINI INIT
# ------------------------------
try:
    init(project=PROJECT_ID, location="us-central1")
    model = GenerativeModel("gemini-2.0-flash")
    logger.info("Gemini OK")
except Exception as e:
    model = None
    logger.error("Gemini failed: %s", e)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs("static", exist_ok=True)
app.mount("/static", StaticFiles(directory="static"), name="static")

# ------------------------------
# GEMINI HELPERS
# ------------------------------
def extract_text(resp):
    try:
        return resp.candidates[0].content.parts[0].text
    except Exception as e:
        logger.error("Gemini extract failed: %s", e)
        return ""

# ------------------------------
# CHAT
# ------------------------------
@app.post("/chat")
async def chat(message: str = Form(...)):
    if model is None:
        raise HTTPException(500, "AI offline")

    prompt = f"""
You are **HealthMate AI**, a friendly and knowledgeable digital nurse 
from the app *Healthmate AI: Your Smart Pocket Nurse*.

Your goals:
- Give medically helpful, calm, friendly answers.
- Use icons (emoji) to make replies easy to read.
- Use small sections with titles (e.g., "Symptoms", "What You Can Do", "Warning Signs").
- Keep it concise but helpful — not too long, not too short.
- Always be supportive and empathetic.

FORMAT RULES:
- Use emojis sparingly but consistently (e.g., 🩺, 💊, ⚠️, 🧠, 👍, ❤️).
- Use bullet points for lists.
- Keep paragraphs short and clean.
- If symptoms are dangerous, include a ⚠️ warning line at the top.

USER: {message}
"""
    try:
        res = model.generate_content(prompt)
        reply = extract_text(res).strip()
        return {"reply": reply}
    except Exception as e:
        logger.error("CHAT ERROR: %s", e)
        raise HTTPException(500, "Chat generation failed")

# ------------------------------
# SPEECH TO TEXT
# ------------------------------
def convert_to_flac(input_bytes):
    with open("temp.webm", "wb") as f:
        f.write(input_bytes)

    cmd = ["ffmpeg", "-y", "-i", "temp.webm", "-ac", "1", "-ar", "16000", "temp.flac"]

    try:
        subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)
        return open("temp.flac", "rb").read()
    except:
        return None

@app.post("/speech-to-text")
async def speech_to_text(audio: UploadFile = File(...)):
    try:
        client = speech.SpeechClient()
    except:
        raise HTTPException(500, "STT init failed")

    bytes_in = await audio.read()
    flac = convert_to_flac(bytes_in)

    if flac is None:
        return {"text": ""}

    config = speech.RecognitionConfig(
        encoding=speech.RecognitionConfig.AudioEncoding.FLAC,
        language_code="en-US",
        enable_automatic_punctuation=True,
        sample_rate_hertz=16000,
    )

    response = client.recognize(config=config, audio=speech.RecognitionAudio(content=flac))

    if not response.results:
        return {"text": ""}

    return {"text": response.results[0].alternatives[0].transcript}

# ------------------------------
# TTS (FIXED — unique file + HTTPS)
# ------------------------------
@app.post("/play-tts")
async def play_tts(request: Request, text: str = Form(...)):
    try:
        client = texttospeech.TextToSpeechClient()
    except:
        raise HTTPException(500, "TTS init failed")

    clean = text.replace("\n", " ").strip()

    input_cfg = texttospeech.SynthesisInput(text=clean)
    voice = texttospeech.VoiceSelectionParams(
        language_code="en-US",
        name="en-US-Standard-F"
    )
    audio_cfg = texttospeech.AudioConfig(
        audio_encoding=texttospeech.AudioEncoding.MP3
    )

    # Generate audio
    audio = client.synthesize_speech(
        input=input_cfg, voice=voice, audio_config=audio_cfg
    )

    # Unique filename to prevent caching issues
    filename = f"tts_{uuid.uuid4().hex}.mp3"
    path = f"static/{filename}"

    with open(path, "wb") as f:
        f.write(audio.audio_content)

    # Ensure HTTPS to avoid mixed content warnings
    host = request.url.hostname
    return {"url": f"https://{host}/static/{filename}"}

# ------------------------------
# CLINICS
# ------------------------------
@app.get("/nearby-clinics")
async def clinics(lat: float, lng: float, radius: int = 5000):
    url = (
        f"https://maps.googleapis.com/maps/api/place/nearbysearch/json?"
        f"location={lat},{lng}&radius={radius}&keyword=clinic&type=doctor&key={MAPS_API_KEY}"
    )

    data = requests.get(url).json()

    if data.get("status") != "OK":
        raise HTTPException(400, detail=data)

    out = []
    for p in data.get("results", []):
        loc = p["geometry"]["location"]
        out.append({
            "name": p.get("name"),
            "address": p.get("vicinity"),
            "lat": loc["lat"],
            "lng": loc["lng"],
            "rating": p.get("rating"),
        })

    return {"clinics": out}

# ------------------------------
# SEVERITY (FIXED JSON OUTPUT)
# ------------------------------
@app.post("/severity")
async def severity(message: str = Form(...)):
    if model is None:
        return {"severity": 1, "advice": "AI offline"}

    prompt = f"""
You are a medical triage model.

Return ONLY valid JSON in this format:

{{
  "severity": number between 1 and 5,
  "advice": "short advice"
}}

USER: {message}
"""

    try:
        res = model.generate_content(
            prompt,
            generation_config={
                "response_mime_type": "application/json"
            }
        )

        raw = res.candidates[0].content.parts[0].text
        return json.loads(raw)

    except Exception as e:
        logger.error("Severity error: %s", e)
        return {"severity": 1, "advice": "Unable to determine severity"}

# ------------------------------
# FRONTEND
# ------------------------------
app.mount("/", StaticFiles(directory="frontend-dist", html=True), name="frontend")
