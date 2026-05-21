import sys
import os
import uvicorn
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, WebSocket, WebSocketDisconnect

# Add root folder to path so ai_engine is importable
current_dir = os.path.dirname(os.path.abspath(__file__))  # backend/app
root_dir = os.path.dirname(os.path.dirname(current_dir))  # project root
sys.path.append(root_dir)

from app.api import health, wellness, auth, realtime, food, integrations, advanced_analysis, dashboard, alert, voice, records, health_connect


import asyncio

# ─────────────────────────────────────────────
# FIX A: Preload Whisper at startup in background thread
# so the server starts instantly and doesn't block port 8000
# ─────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("[STARTUP] Preloading Whisper model in background...")
    def run_preload():
        try:
            voice.preload_whisper()
            print("[STARTUP] Whisper ready.")
        except Exception as e:
            print(f"[STARTUP] Warning: Whisper failed to preload: {e}")
            
    asyncio.create_task(asyncio.to_thread(run_preload))
    yield
    # (shutdown logic can go here if needed)
    print("[SHUTDOWN] Server shutting down.")


# ─────────────────────────────────────────────
# App
# ─────────────────────────────────────────────
app = FastAPI(
    title="AI Health Monitor & Wellness API",
    lifespan=lifespan
)

# CORS — allow all origins so Expo Go (exp://) and React Native can connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,   # must be False when allow_origins=["*"]
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─────────────────────────────────────────────
# Routers
# ─────────────────────────────────────────────
app.include_router(realtime.router,            tags=["Realtime"])
app.include_router(food.router,                prefix="/food",        tags=["Food"])
app.include_router(wellness.router,            tags=["Wellness"])
app.include_router(health.router,              prefix="/health",      tags=["Health"])
app.include_router(auth.router,                prefix="/auth",        tags=["Auth"])
app.include_router(integrations.router,        prefix="/integrations",tags=["Integrations"])
app.include_router(advanced_analysis.router,   prefix="/analysis",    tags=["Advanced Analysis"])
app.include_router(dashboard.router,           tags=["Dashboard"])
app.include_router(alert.router,               tags=["Alerts"])
app.include_router(voice.router,               prefix="/voice",       tags=["Voice"])
app.include_router(records.router,             prefix="/records",        tags=["Records"])
app.include_router(health_connect.router,      tags=["Health Connect"])   # Google Health Connect sync


@app.get("/")
async def root():
    return {"message": "AI Health System Backend is Running"}




# ─────────────────────────────────────────────
# Entry point
# ─────────────────────────────────────────────
if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)