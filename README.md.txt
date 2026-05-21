============================================================
  AI HEALTH MONITOR AND WELLNESS PLATFORM
  Models | Open Source | LLMs — With Exact File Usage
============================================================

This document lists all AI models, open-source libraries,
and LLMs used — and clearly shows WHICH FILE uses each one.

============================================================
SECTION 1: AI / ML MODELS — WHERE THEY ARE USED
============================================================

------------------------------------------------------------
1. RISK CLASSIFIER → risk_classifier.onnx
------------------------------------------------------------
   File Location  : ai_engine/models/risk_classifier.onnx
   Loaded In      : ai_engine/src/inference.py
                    → Class: HealthAI.__init__()
                    → Line: self.risk_session = ort.InferenceSession(risk_path)

   Called From    : ai_engine/src/inference.py
                    → Method: predict_health(hr, steps, sleep)
                    → Method: get_wellness_nudge(hr, sleep, steps)

   Triggered By   : backend/app/api/health.py
                    → POST /health/monitor endpoint
                    → calls ai_engine.get_wellness_nudge(hr, sleep)

   Domain Purpose : Classifies vitals (HR, Steps, Sleep) into
                    "High Risk" or "Stable" health state.

------------------------------------------------------------
2. MENTAL HEALTH MODEL → mental_health_distilbert.onnx
------------------------------------------------------------
   File Location  : ai_engine/models/mental_health_distilbert.onnx
   Loaded In      : ai_engine/src/inference.py
                    → Class: HealthAI.__init__()
                    → Line: self.mental_session = ort.InferenceSession(mental_path)

   Called From    : ai_engine/src/inference.py
                    → Method: predict_mood(mood_index, energy_level)

   Domain Purpose : Detects "Needs Wellness Support" vs
                    "Mental State: Good" based on mood inputs.

------------------------------------------------------------
3. WELLNESS NUDGE ENGINE (Rule-Based)
------------------------------------------------------------
   File Location  : backend/app/services/wellness.py
                    → Function: generate_wellness_plan(ai_status, hr, steps)

   Called From    : backend/app/api/wellness.py
                    → GET /wellness/tips endpoint
                    → passes hr, sleep, steps to generate tips

   Also Used In   : frontend/src/App.js
                    → fetchAIHealth() fetches tips via Axios
                    → renders tips in the "Wellness Tips" section

   Domain Purpose : Applies WHO/AHA clinical rules on top of
                    AI output to generate safe wellness nudges.

============================================================
SECTION 2: LLMs — WHERE THEY ARE USED
============================================================

------------------------------------------------------------
1. GOOGLE GEMINI (Antigravity AI Coding Assistant)
------------------------------------------------------------
   Used In        : Development phase ONLY (not at runtime)
   Helped Build   : All files listed below were generated
                    or debugged with Gemini assistance:
                    → backend/app/main.py
                    → backend/app/api/health.py
                    → backend/app/api/wellness.py
                    → ai_engine/src/inference.py
                    → frontend/src/App.js
                    → frontend/src/components/Sidebar.jsx
                    → frontend/src/components/MetricCard.jsx

------------------------------------------------------------
2. BioBERT (Planned)
------------------------------------------------------------
   Future File    : ai_engine/src/inference.py
                    → New method: analyze_symptom_text(user_text)
   Purpose        : Parse user-typed symptoms in natural
                    language and map to medical categories.

------------------------------------------------------------
3. ClinicalBERT (Planned)
------------------------------------------------------------
   Future File    : backend/app/services/report.py (new)
   Purpose        : Generate structured health summary reports
                    from patient vitals history.

============================================================
SECTION 3: OPEN SOURCE LIBRARIES — EXACT FILE USAGE
============================================================

------------------------------------------------------------
BACKEND — Python Libraries
------------------------------------------------------------

  Library          Used In File(s)                    How It Is Used
  ──────────────────────────────────────────────────────────────────────
  onnxruntime      ai_engine/src/inference.py         Loads and runs
                                                       risk_classifier.onnx
                                                       and mental_health
                                                       .onnx model files.
                                                       ort.InferenceSession()

  numpy            ai_engine/src/inference.py         Converts vitals into
                   ai_engine/src/preprocess.py        float32 arrays for
                                                       ONNX model input.
                                                       np.array([[hr, steps,
                                                       sleep]], dtype=float32)

  pandas           ai_engine/src/preprocess.py        Converts incoming
                                                       vitals dict into a
                                                       DataFrame for cleaning
                                                       and normalization.
                                                       pd.DataFrame([data])

  fastapi          backend/app/main.py                Creates the FastAPI
                   backend/app/api/health.py          app instance and all
                   backend/app/api/wellness.py        route handlers (POST
                   backend/app/api/auth.py            /health/monitor, GET
                                                       /wellness/tips, etc.)

  uvicorn          backend/app/main.py                ASGI server — starts
                                                       the backend at
                                                       127.0.0.1:8000

  CORSMiddleware   backend/app/main.py                Allows the React
  (from fastapi)                                       frontend (port 3000)
                                                       to call the backend
                                                       (port 8000) APIs.

  sqlalchemy       backend/app/models/                ORM to define DB
                                                       models for storing
                                                       patient vitals and
                                                       health history.

  pydantic         backend/app/main.py                Validates API request
                   backend/app/api/*.py               and response schemas.
                                                       Ensures HR is float,
                                                       sleep is float, etc.

  python-dotenv    backend/.env                       Loads environment
                   backend/app/core/                  variables (DB URL,
                                                       API keys) securely.

  pydantic-settings backend/app/core/                 Reads config settings
                                                       from .env file into
                                                       typed Python objects.

  ──────────────────────────────────────────────────────────────────────

------------------------------------------------------------
FRONTEND — JavaScript / React Libraries
------------------------------------------------------------

  Library          Used In File(s)                    How It Is Used
  ──────────────────────────────────────────────────────────────────────
  react            frontend/src/index.js              Entry point —
  react-dom        frontend/src/App.js                ReactDOM.createRoot()
                   frontend/src/components/*.jsx      renders the entire
                                                       health dashboard UI.

  recharts         frontend/src/App.js                Renders the heart rate
                   (AreaChart, LineChart,             trend chart with area
                   XAxis, YAxis,                      fill, tooltips, and
                   CartesianGrid, Tooltip,            responsive container.
                   ResponsiveContainer,               Data: chartData array
                   Area)                              with time + hr values.

  lucide-react     frontend/src/App.js                Health-specific icons:
                   frontend/src/components/           → Heart (heart rate)
                   Sidebar.jsx                        → Moon (sleep)
                   frontend/src/components/           → Zap (steps/energy)
                   MetricCard.jsx                     → Brain (wellness)
                                                       → LayoutDashboard
                                                       → HeartPulse
                                                       → Sparkles (AI icon)
                                                       → Bell (notifications)
                                                       → AlertCircle, etc.

  axios            frontend/src/App.js                fetchAIHealth() calls:
                                                       POST /health/monitor
                                                       GET /wellness/tips
                                                       Fetches AI analysis
                                                       and wellness tips from
                                                       the FastAPI backend.

  tailwindcss      frontend/src/index.css             Global utility classes.
                   frontend/src/App.js                glassmorphism styles,
                   frontend/src/components/           spacing, typography,
                   Sidebar.jsx                        gradient, hover effects.
                   frontend/src/components/
                   MetricCard.jsx

  react-scripts    frontend/package.json              Build toolchain —
                                                       runs 'npm start' and
                                                       'npm run build' for
                                                       the React app.

  autoprefixer     frontend/tailwind.config.js        Adds vendor prefixes
  postcss          frontend/package.json              to CSS for cross-
                                                       browser compatibility.

  ──────────────────────────────────────────────────────────────────────

============================================================
SECTION 4: FILE-LEVEL SUMMARY (Quick Reference)
============================================================

  File                                    Libraries / Models Used
  ──────────────────────────────────────────────────────────────────────
  ai_engine/src/inference.py              onnxruntime, numpy,
                                           risk_classifier.onnx,
                                           mental_health_distilbert.onnx

  ai_engine/src/preprocess.py            numpy, pandas

  ai_engine/src/explain.py              (custom logic, no external lib)

  backend/app/main.py                    fastapi, uvicorn, CORSMiddleware

  backend/app/api/health.py             fastapi (APIRouter),
                                          ai_engine.src.inference (ai_engine)

  backend/app/api/wellness.py           fastapi (APIRouter),
                                          app.services.wellness

  backend/app/api/auth.py              fastapi (APIRouter)

  backend/app/services/wellness.py     (custom rule logic, no external lib)

  frontend/src/index.js                react, react-dom

  frontend/src/App.js                  react, axios, recharts,
                                         lucide-react, tailwindcss,
                                         Sidebar component, MetricCard component

  frontend/src/components/Sidebar.jsx  react, lucide-react, tailwindcss

  frontend/src/components/MetricCard.jsx react, lucide-react, tailwindcss

  frontend/src/index.css               tailwindcss, Google Fonts
                                         (Inter, Outfit)

  ──────────────────────────────────────────────────────────────────────

============================================================
AUTHOR & PROJECT INFO
============================================================

  Project   : AI Health Monitor and Wellness Platform
  Developer : Thaaraniilaya
  Domain    : Digital Health / AI in Healthcare
  Purpose   : Final Year / Portfolio Project
  AI Assist : Built with Google Gemini (Antigravity AI)

============================================================


I have now fully implemented the AI models in the backend!

🤖 AI Model Implementation Details:
Heart Analysis (HRV Engine):
Model Type: Signal Processing & Statistical Analysis.
Implementation: Uses the heartpy professional toolkit to perform Time-Domain Analysis on your heart's RR-intervals. It extracts SDNN and RMSSD to measure your autonomic nervous system's resilience.
Skin Health Analysis (Vision AI):
Model Type: Deep Learning + Computer Vision.
Implementation:
MobileNetV2: I've integrated a pre-trained MobileNetV2 model (TensorFlow) to perform sub-visual texture analysis on captured images. It detects anomalies and texture complexity that the human eye might miss.
Haar Cascades: Uses OpenCV's face-tracking models to isolate the eye region for Fatigue/Dark Circle detection.
HSV Color Space Models: Specifically isolates "Redness" and "Pigmentation" using digital chromatography to flag inflammation.
Summary:

Is it using models? YES.
Current State: The backend is now actively running these models to process your data in real-time.
You can now test these in the Health Analysis and Skin Health tabs for actual AI-driven results!


Wellness AI (Chatbot): 

wellness.py
AI Food Scanner (Nutrition & Verdicts): 

food.py
Medical Report Upload & General Dashboard: 

dashboard.py
Webcam Pulse Scanner (PPG Vitals & ECG): 

realtime.py
Lab Reports & Records History: 

records.py
Health Checkup Form & Emergency Alerts: 

health.py
Voice Agent processing (Whisper transcribing): 

voice.py