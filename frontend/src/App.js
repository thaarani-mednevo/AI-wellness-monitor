import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar
} from 'recharts';
import {
  Heart, Zap, Moon, Search, Bell, Sparkles, CheckCircle2,
  Mic, MicOff, Droplets, TrendingUp, AlertTriangle, Loader2,
  LayoutDashboard, MessageSquare, Activity, Thermometer, User, Settings, Camera, ShieldAlert, PhoneCall,
  FileText, Calendar, Clock, Video, Stethoscope, Phone, Wind
} from 'lucide-react';

const API_BASE_URL = 'http://127.0.0.1:8000';

// ── Quick Chip Config ──────────────────────────────────────────
const WELLNESS_CHIPS = [
  {
    id: 'diet',
    label: 'Diet Plan',
    icon: '🥗',
    prompt: (v) => `Give me a personalized Indian diet plan for today. My vitals: Heart Rate ${v.hr}bpm, Steps ${v.steps}, Sleep ${v.sleep}hrs, Water intake ${v.hydration}L. Include breakfast, lunch, dinner and snacks with portions.`
  },
  {
    id: 'exercise',
    label: 'Exercise',
    icon: '💪',
    prompt: (v) => `Suggest a personalized exercise routine for today. My vitals: HR ${v.hr}bpm, Steps ${v.steps}, Sleep ${v.sleep}hrs. Include warm-up, main workout and cool-down with duration.`
  },
  // App.js top WELLNESS_CHIPS sleep chip:
  {
    id: 'sleep',
    label: 'Sleep Tips',
    icon: '😴',
    prompt: (v) => {
      const hrs = v.sleep > 0 ? v.sleep : 7; // 0  default 7
      return `Give me ${hrs > 0 ? hrs + ' hours of sleep improvement tips' : 'general sleep improvement tips'} and an ideal bedtime routine with specific steps.`;
    }
  },
  {
    id: 'hydration',
    label: 'Hydration',
    icon: '💧',
    prompt: (v) => `I've had ${v.hydration}L of water today. Give me a personalized hydration plan with hourly timings for the rest of the day.`
  },
  {
    id: 'heart',
    label: 'Heart Health',
    icon: '❤️',
    prompt: (v) => `My heart rate is ${v.hr}bpm and I've walked ${v.steps} steps today. Analyze my heart health and give specific improvement tips.`
  },
];

// ── Sidebar nav config ─────────────────────────────────────────
const NAV_ITEMS = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Wellness AI', icon: MessageSquare },
  { label: 'Activity', icon: Activity },
  { label: 'Health Vitals', icon: Thermometer },
  { label: 'Lab Reports', icon: Activity },
  { label: 'Health Analysis', icon: Zap },
  { label: 'Skin Health', icon: User },
  { label: 'Profile', icon: User },
  { label: 'Health Checkup', icon: ShieldAlert },
  { label: 'Health Routine', icon: FileText },
  { label: 'Settings', icon: Settings },
];



// ── Inline Sidebar component ───────────────────────────────────
function Sidebar({ activeTab, onTabChange }) {
  return (
    <aside className="fixed top-0 left-0 h-screen w-64 bg-[#1e293b] border-r border-slate-800 flex flex-col py-8 px-5 shadow-2xl z-50">
      {/* Logo */}
      <div className="flex items-center gap-3 mb-10 px-2">
        <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center shrink-0 shadow-lg shadow-indigo-500/20">
          <Heart size={18} className="text-white" />
        </div>
        <div>
          <p className="text-base font-black text-white leading-none tracking-tight">VitalAI</p>
          <p className="text-[10px] text-slate-500 font-bold uppercase mt-1 tracking-widest">Wellness</p>
        </div>
      </div>

      {/* Nav links */}
      <nav className="flex-1 space-y-2">
        {NAV_ITEMS.map(({ label, icon: Icon }) => {
          const active = activeTab === label;
          return (
            <button
              key={label}
              onClick={() => onTabChange(label)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${active
                ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/20'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
            >
              <Icon size={18} />
              {label}
            </button>
          );
        })}
      </nav>

      {/* AI status badge */}
      <div className="mt-6 p-4 bg-[#0f172a] rounded-2xl border border-slate-800">
        <p className="text-xs font-black text-indigo-400 mb-1 uppercase tracking-widest">AI Status</p>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
          <p className="text-[10px] text-slate-500 font-bold">LLAMA 3.2 ONLINE</p>
        </div>
      </div>
    </aside>
  );
}

// ── Inline MetricCard component ────────────────────────────────
function MetricCard({ title, value, unit, icon: Icon, color, trend, trendValue }) {
  const getTheme = () => {
    switch (color) {
      case 'rose': return 'bg-rose-500/10 text-rose-500 border-rose-500/20';
      case 'amber': return 'bg-amber-500/10 text-amber-500 border-amber-500/20';
      case 'emerald': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      case 'sky': return 'bg-sky-500/10 text-sky-500 border-sky-500/20';
      default: return 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20';
    }
  };

  return (
    <div className="bg-[#1e293b] rounded-3xl p-6 border border-slate-800 flex flex-col gap-4 hover:border-slate-700 transition-all group">
      <div className="flex justify-between items-start">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${getTheme()} border`}>
          <Icon size={20} />
        </div>
        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${trend === 'up' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
          {trend === 'up' ? '↑' : '↓'} {trendValue}%
        </span>
      </div>
      <div>
        <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-1">{title}</p>
        <p className="text-2xl font-black text-white">
          {value} <span className="text-xs font-bold text-slate-600 uppercase ml-1">{unit}</span>
        </p>
      </div>
    </div>
  );
}

// ── axios instance ─────────────────────────────────────────────
const apiClient = axios.create({ baseURL: API_BASE_URL, timeout: 120000 }); // Increased to 120s

// ══════════════════════════════════════════════════════════════
// MAIN APP
// ══════════════════════════════════════════════════════════════
function App() {
  const [patientId, setPatientId] = useState('thaarani');
  const [wsConnected, setWsConnected] = useState(false);
  const [vitals, setVitals] = useState({
    hr: 72,
    steps: 0,
    sleep: 7.0,
    hydration: 1.5,
    breathing_rate: 16,
    hrv: 45,
    calories: 1350,
    energy: 90,        // ← ADD THIS
    recovery: 85,      // ← ADD THIS
    stress: 25,        // ← ADD THIS
    bp: '120/80',      // ← ADD THIS
    ai_insight: "Your vitals are steady. Stay hydrated today."  // ← ADD THIS
  });
  const [medReminders, setMedReminders] = useState([]);
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const [hcSyncStatus, setHcSyncStatus] = useState('idle');

  const fetchProfile = async () => {
    try {
      const res = await apiClient.get(`/profile?user_id=${patientId}`);
      if (res.data) {
        setVitals(v => ({
          ...v,
          hr: res.data.hr || v.hr,
          breathing_rate: res.data.breathing_rate || res.data.breathingRate || v.breathing_rate,
          hydration: res.data.hydration || v.hydration,
          bp: res.data.bp || v.bp,
          hrv: res.data.hrv || v.hrv,
          sleep: res.data.sleep_hours || v.sleep,
          steps: res.data.steps_today || v.steps
        }));
        setUserProfile(prev => ({ ...(prev || {}), ...res.data }));
        setProfile(prev => ({ ...prev, ...res.data }));
        if (Array.isArray(res.data.reminders)) setMedReminders(res.data.reminders);
        if (res.data.latest_routine_result) setRoutineResult(res.data.latest_routine_result);
        if (res.data.latest_appointment) setAppointmentConfirmed(res.data.latest_appointment);
        if (res.data.latest_checkup_result) setSosResult(res.data.latest_checkup_result);
        if (res.data.latest_skin_analysis) setSkinAnalysisResult(res.data.latest_skin_analysis);
        if (res.data.latest_hrv_result) setHrvResult(res.data.latest_hrv_result);

        if (res.data.chat_history && Array.isArray(res.data.chat_history)) {
          const formattedHistory = res.data.chat_history.map(msg => ({
            role: msg.sender === 'user' ? 'user' : 'bot',
            text: msg.text,
            assistant_name: msg.sender === 'ai' ? 'Mobile Assistant' : undefined
          }));

          setMessages(prev => {
            if (formattedHistory.length > prev.length) {
              return formattedHistory;
            }
            return prev;
          });
        }
      }
    } catch (err) {
      console.warn("Failed to fetch profile details on boot:", err);
    }
  };

  const syncProfilePatch = async (patch) => {
    if (!patientId) return;
    try {
      await apiClient.post('/dashboard/profile-sync', { user_id: patientId, patch });
    } catch (err) {
      console.warn("Profile sync failed:", err);
    }
  };

  const fetchHealthConnectSummary = async () => {
    try {
      setHcSyncStatus('syncing');
      const res = await apiClient.get(`/health-connect/summary?user_id=${patientId}`);
      if (res.data) {
        setVitals(v => ({
          ...v,
          steps: res.data.vitals.steps_today || v.steps,
          sleep: res.data.vitals.sleep_hours || v.sleep,
          hr: res.data.vitals.heart_rate || v.hr,
          calories: res.data.vitals.calories || v.calories
        }));
        setLastSyncTime(res.data.vitals.last_synced);
        if (res.data.medications && res.data.medications.medications) {
          setMedReminders(res.data.medications.medications);
        }
      }
      setHcSyncStatus('done');
    } catch (err) {
      console.warn("Failed to fetch Health Connect summary:", err);
      setHcSyncStatus('error');
    }
  };

  const toggleMedicationWeb = async (index) => {
    const updated = [...medReminders];
    updated[index].taken = !updated[index].taken;
    setMedReminders(updated);

    // 🔄 BIDIRECTIONAL: Broadcast medication toggle to mobile app
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        source: 'web',
        user_id: patientId,
        reminders: updated
      }));
    }

    // push to backend
    const takenCount = updated.filter(m => m.taken).length;
    const today = new Date().toDateString();
    try {
      await apiClient.post('/health-connect/medications', {
        user_id: patientId,
        date: today,
        medications: updated,
        taken_count: takenCount,
        total_count: updated.length
      });
    } catch (err) {
      console.error('Web Med Sync Error:', err);
    }
  };

  const [targetHydration, setTargetHydration] = useState(2.5);
  const [aiAnalysis, setAiAnalysis] = useState('Analyzing your vitals...');

  const [activeTab, setActiveTab] = useState('Dashboard');
  const [healthScore, setHealthScore] = useState(null);
  const [healthData, setHealthData] = useState(null);
  const [activeRecTab, setActiveRecTab] = useState('diet');
  const [activeTrendMetric, setActiveTrendMetric] = useState('hr');
  const [messages, setMessages] = useState(() => {
    const saved = localStorage.getItem('vitalai_messages');
    if (saved) return JSON.parse(saved);
    return [
      { role: 'bot', text: 'Hello! 👋 I am your AI Wellness & Medical Coach.\n\nI can help you with personalized diet plans, medical symptom checking, exercise routines, and heart health.\n\nTap a quick option below or ask me anything! 😊' }
    ];
  });
  const [selectedVoice, setSelectedVoice] = useState('female');
  const [chatSessionId, setChatSessionId] = useState(() => {
    return localStorage.getItem('vitalai_session_id') || `session_${Date.now()}`;
  });
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isListeningGlobal, setIsListeningGlobal] = useState(false);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [activeChip, setActiveChip] = useState(null);
  const chatEndRef = useRef(null);
  const abortControllerRef = useRef(null);
  const [analysisRange, setAnalysisRange] = useState('daily');
  const [analysisData, setAnalysisData] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isScanningFood, setIsScanningFood] = useState(false);
  const [scannedFood, setScannedFood] = useState(null);
  const [lastMealImage, setLastMealImage] = useState(null);
  const [wsData, setWsData] = useState(null);
  const wsRef = useRef(null);
  const analysisVideoRef = useRef(null);
  const analysisCanvasRef = useRef(null);
  const skinVideoRef = useRef(null);
  const skinCanvasRef = useRef(null);
  // BUG FIX: single canvasRef and videoRef for the food scanner (were duplicated before)
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const isAnalyzingRef = useRef(false);

  // Health Analysis refs
  const analysisStreamRef = useRef(null);
  const analysisIntervalRef = useRef(null);
  const ppgBufferRef = useRef([]);

  // Skin Health refs
  const skinStreamRef = useRef(null);

  // 🕒 Logging States
  const [workoutActive, setWorkoutActive] = useState(false);
  const [workoutSeconds, setWorkoutSeconds] = useState(0);
  const [sleepTimes, setSleepTimes] = useState({ bed: '22:30', wake: '06:30' });
  const [showHydrationPopup, setShowHydrationPopup] = useState(false);
  const [isScanningAnalysis, setIsScanningAnalysis] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [hrvResult, setHrvResult] = useState(null);
  const [cameraError, setCameraError] = useState(null);
  const [isScanningSkin, setIsScanningSkin] = useState(false);
  const [skinAnalysisResult, setSkinAnalysisResult] = useState(null);
  const [skinCameraReady, setSkinCameraReady] = useState(false);
  const [debugLogs, setDebugLogs] = useState([]);

  const [isFirstTimeUser, setIsFirstTimeUser] = useState(() => {
    return !localStorage.getItem('vitalai_profile');
  });
  const [onboardChoice, setOnboardChoice] = useState(null); // 'register' or 'connect'
  const [enteredMedicalId, setEnteredMedicalId] = useState('');
  const [connectError, setConnectError] = useState('');
  const [showIdModal, setShowIdModal] = useState(false);
  const [generatedMedicalId, setGeneratedMedicalId] = useState('');
  const [userProfile, setUserProfile] = useState(null);
  const [dashboardReport, setDashboardReport] = useState(null);
  const [weeklyReport, setWeeklyReport] = useState(null);
  const [healthHistory, setHealthHistory] = useState([]);
  const [dashboardNotifications, setDashboardNotifications] = useState([]);
  const [emergencyAlert, setEmergencyAlert] = useState(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [mentalInput, setMentalInput] = useState('');
  const [mentalLoading, setMentalLoading] = useState(false);
  const [profile, setProfile] = useState({
    name: '', age: 25, gender: 'Female', bp: '120/80', hr: 72, spo2: 98,
    occupation: 'Other', activity: 'Moderately Active',
    conditions: '', allergies: '', blood_group: 'O+',
    weight_loss_goal: 0, family_history: '',
    emergency_contact_name: '', emergency_contact_phone: '', relationship: '',
    city: '', state: '', country: '', pincode: '',
    email: '', phone_number: '',
    cuisine: 'South Indian', restrictions: 'Vegetarian',
    sleep_hours: 7.0, steps_today: 0
  });

  const [uploadLoading, setUploadLoading] = useState(false);
  const [integrations, setIntegrations] = useState({
    "cardiovascular": [
      { "name": "Pulse Oximeter", "protocol": "Bluetooth LE", "status": "stub" },
      { "name": "Heart Rate Strap", "protocol": "ANT+", "status": "stub" },
      { "name": "Holter Monitor", "protocol": "USB", "status": "stub" }
    ],
    "respiratory": [
      { "name": "Spirometer", "protocol": "Bluetooth", "status": "stub" },
      { "name": "CPAP Machine", "protocol": "Cloud API", "status": "stub" }
    ],
    "metabolic": [
      { "name": "CGM (Libre/Dexcom)", "protocol": "NFC/BLE", "status": "stub" },
      { "name": "Insulin Pump", "protocol": "Cloud", "status": "stub" }
    ],
    "smartwatch": [
      { "name": "Apple Watch", "protocol": "HealthKit", "status": "stub" },
      { "name": "Samsung Galaxy", "protocol": "Health Connect", "status": "stub" },
      { "name": "Fitbit", "protocol": "Web API", "status": "stub" }
    ]
  });

  const [sosData, setSosData] = useState({
    hr: 75, spo2: 98, bp_sys: 120, bp_dia: 80, temp: 36.6, rr: 18, glucose: 100,
    sleep_hours: 8, steps: 0, hydration_liters: 2
  });
  const [sosResult, setSosResult] = useState(null);
  const [isSosLoading, setIsSosLoading] = useState(false);

  // Health Routine State
  const [routineData, setRoutineData] = useState({ q1: 'No', q2: 'No', q3: 'No', painLevel: 1, duration: '1 day', notes: '' });
  const [isAnalyzingRoutine, setIsAnalyzingRoutine] = useState(false);
  const [routineResult, setRoutineResult] = useState(null);
  const [appointmentForm, setAppointmentForm] = useState({ doctorId: 'dr_sharma', date: '', time: '10:00 AM', reason: '' });
  const [appointmentConfirmed, setAppointmentConfirmed] = useState(null);
  const [isBooking, setIsBooking] = useState(false);

  const submitRoutine = async (e) => {
    if (e) e.preventDefault();
    setIsAnalyzingRoutine(true);
    setRoutineResult(null);
    try {
      const res = await apiClient.post('/records/analyze', {
        q1_chest_pain: routineData.q1,
        q2_headache_dizziness: routineData.q2,
        q3_fever: routineData.q3,
        q4_pain_level: parseInt(routineData.painLevel) || 1,
        q5_duration: routineData.duration,
        additional_notes: routineData.notes
      });
      setRoutineResult(res.data);
      await syncProfilePatch({
        latest_routine_result: res.data
      });
      if (res.data.recommended_doctor_id) {
        setAppointmentForm(prev => ({ ...prev, doctorId: res.data.recommended_doctor_id }));
      }
    } catch (err) {
      console.error("Routine Submit Error:", err);
      alert("Failed to analyze routine. Is backend running?");
    } finally {
      setIsAnalyzingRoutine(false);
    }
  };

  const submitBooking = async (e) => {
    if (e) e.preventDefault();
    setIsBooking(true);
    try {
      const res = await apiClient.post('/records/book', {
        doctor_id: appointmentForm.doctorId,
        date: appointmentForm.date,
        time: appointmentForm.time,
        reason: appointmentForm.reason || 'General consultation'
      });
      setAppointmentConfirmed(res.data);
      await syncProfilePatch({
        latest_appointment: res.data
      });
    } catch (err) {
      console.error("Booking Error:", err);
      alert("Failed to book appointment.");
    } finally {
      setIsBooking(false);
    }
  };

  const submitSOS = async (e) => {
    if (e) e.preventDefault();
    setIsSosLoading(true);
    setSosResult(null); // Reset previous results
    console.log("Submitting SOS with data:", sosData);
    try {
      const res = await apiClient.post('/alerts/vitals', {
        user_id: patientId,
        ...sosData
      });
      console.log("SOS Response:", res.data);
      setSosResult(res.data);

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          source: 'web',
          user_id: patientId,
          checkup_result: {
            ...res.data,
            vitals: sosData
          }
        }));
      }

      await syncProfilePatch({
        latest_checkup_result: res.data,
        stats: {
          hr: Number(sosData.hr),
          bp: `${sosData.bp_sys}/${sosData.bp_dia}`,
          steps_today: Number(sosData.steps),
          sleep_hours: Number(sosData.sleep_hours),
          hydration: Number(sosData.hydration_liters)
        }
      });

      // Update global vitals so Dashboard reflects the checkup
      setVitals(v => ({
        ...v,
        hr: sosData.hr,
        bp: `${sosData.bp_sys}/${sosData.bp_dia}`,
        steps: sosData.steps,
        sleep: sosData.sleep_hours,
        hydration: sosData.hydration_liters
      }));

    } catch (err) {
      console.error("SOS Submit Error:", err);
      alert(`Analysis Failed: ${err.message}. Please ensure the backend is running.`);
    } finally {
      setIsSosLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadLoading(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("user_id", userProfile?.name?.toLowerCase() || patientId);

    try {
      const response = await fetch(
        "http://localhost:8000/upload-medical-report",
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();
      if (data.status === "success") {
        await fetchProfile();
        alert("Report uploaded and analyzed successfully!");
      } else {
        alert("Upload failed: " + data.message);
      }
    } catch (err) {
      console.error(err);
      alert("Upload failed. Is the backend running?");
    } finally {
      setUploadLoading(false);
    }
  };

  const handlePrescriptionUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadLoading(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("user_id", patientId);

    try {
      const response = await fetch(
        "http://localhost:8000/upload-prescription",
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();
      if (data.status === "success") {
        setMedReminders(data.medications);
        await fetchProfile();
        alert("Prescription scanned! Reminders are now set and synced with your mobile device.");
      } else {
        alert("Parsing failed: " + data.message);
      }
    } catch (err) {
      console.error(err);
      alert("Scan failed. Ensure backend and Ollama Llava are online.");
    } finally {
      setUploadLoading(false);
    }
  };

  const addLog = (msg) => {
    console.log(msg);
    setDebugLogs(prev => [msg, ...prev].slice(0, 5));
  };

  const chartData = [
    { time: '06:00', hr: 65, steps: 200 },
    { time: '09:00', hr: 82, steps: 1200 },
    { time: '12:00', hr: 78, steps: 4500 },
    { time: '15:00', hr: 85, steps: 6800 },
    { time: '18:00', hr: 72, steps: 8420 },
    { time: '21:00', hr: 68, steps: 8900 },
  ];

  const weeklyData = [
    { day: 'Mon', steps: 7200, sleep: 6.5, hydration: 1.8, hr: 74 },
    { day: 'Tue', steps: 9100, sleep: 7.0, hydration: 2.1, hr: 71 },
    { day: 'Wed', steps: 5400, sleep: 6.0, hydration: 1.5, hr: 78 },
    { day: 'Thu', steps: 8420, sleep: 7.2, hydration: 1.5, hr: 72 },
    { day: 'Fri', steps: 11000, sleep: 8.0, hydration: 2.5, hr: 68 },
    { day: 'Sat', steps: 6300, sleep: 9.0, hydration: 2.0, hr: 70 },
    { day: 'Sun', steps: 4200, sleep: 7.5, hydration: 1.7, hr: 75 },
  ];

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  // Stop cameras when tab changes
  useEffect(() => {
    stopAllCameras();
    setIsScanningAnalysis(false);
    setIsScanningSkin(false);
  }, [activeTab]);

  // 🔗 WebSocket Connection for Real-time Engine
  useEffect(() => {
    if (!patientId) return;

    let active = true;
    let wsInstance = null;

    const connect = () => {
      if (!active) return;
      const hostname = window.location.hostname || '127.0.0.1';
      const wsUrl = `ws://${hostname}:8000/ws/vitals`;
      console.log(`🔌 Connecting web dashboard to ${wsUrl}...`);

      wsInstance = new WebSocket(wsUrl);

      wsInstance.onopen = () => {
        if (!active) { wsInstance.close(); return; }
        console.log('✅ Real-time Engine Connected');
        setWsConnected(true);
        fetchProfile();
      };

      wsInstance.onmessage = (event) => {
        if (!active) return;
        const data = JSON.parse(event.data);
        setWsData(data);

        // ── SCORES ──────────────────────────────────────────────────
        if (data.scores) setHealthScore(data.scores.overall);
        if (data.ai_insight) setAiAnalysis(data.ai_insight);

        // ── VITALS: nested (from backend) OR flat (from mobile) ─────
        if (data.vitals) {
          setVitals(v => ({
            ...v,
            hr: data.vitals.heart_rate?.value ?? v.hr,
            breathing_rate: data.vitals.breathing_rate?.value ?? v.breathing_rate,
            steps: data.vitals.steps?.value ?? v.steps,
            sleep: data.vitals.sleep?.value ?? v.sleep,
            hydration: data.vitals.hydration?.value ?? v.hydration,
            bp: data.vitals.bp?.value ?? data.vitals.blood_pressure?.value ?? v.bp,
            hrv: data.vitals.hrv?.value ?? v.hrv,
            calories: data.vitals.calories?.value ?? v.calories,
          }));
        } else if (data.source === 'mobile' && data.hr !== undefined) {
          // flat format sent directly by mobile
          setVitals(v => ({
            ...v,
            hr: data.hr ?? v.hr,
            sleep: data.sleep ?? v.sleep,
            steps: data.steps ?? v.steps,
            hydration: data.hydration ?? v.hydration,
            breathing_rate: data.breathing_rate ?? v.breathing_rate,
            hrv: data.hrv ?? v.hrv,
            bp: data.bp ?? v.bp,
            calories: data.calories ?? v.calories,
          }));
        }

        // ── MEDICATIONS ──────────────────────────────────────────────
        if (data.reminders && Array.isArray(data.reminders)) {
          setMedReminders(data.reminders);
        }

        // ── CHAT ─────────────────────────────────────────────────────
        if (data.chat_message) {
          setMessages(prev => {
            const senderRole = data.chat_message.sender === 'user' ? 'user' : 'bot';
            const exists = prev.some(
              m => m.text === data.chat_message.text && m.role === senderRole
            );
            if (exists) return prev;
            return [...prev, {
              role: senderRole,
              text: data.chat_message.text,
              assistant_name: data.chat_message.sender === 'ai' ? 'Mobile Assistant' : undefined
            }];
          });
        }

        // ── ROUTINE RESULT ───────────────────────────────────────────
        if (data.routine_result) {
          setRoutineResult(data.routine_result);
          if (data.routine_result.recommended_doctor_id) {
            setAppointmentForm(prev => ({
              ...prev,
              doctorId: data.routine_result.recommended_doctor_id
            }));
          }
        }

        // ── APPOINTMENT ──────────────────────────────────────────────
        if (data.appointment) {
          setAppointmentConfirmed(data.appointment);
        }

        // ── CHECKUP / SOS RESULT ─────────────────────────────────────
        if (data.checkup_result) {
          setSosResult(data.checkup_result);
          if (data.checkup_result.vitals) {
            setVitals(v => ({
              ...v,
              hr: data.checkup_result.vitals.hr ?? v.hr,
              bp: data.checkup_result.vitals.bp ?? v.bp,
              steps: data.checkup_result.vitals.steps ?? v.steps,
              sleep: data.checkup_result.vitals.sleep_hours ?? v.sleep,
              hydration: data.checkup_result.vitals.hydration_liters ?? v.hydration,
            }));
          }
        }

        // ── HRV / HEALTH ANALYSIS ────────────────────────────────────
        if (data.hrv_result) {
          setHrvResult(data.hrv_result);
        }

        // ── SKIN ANALYSIS ────────────────────────────────────────────
        if (data.skin_analysis) {
          setSkinAnalysisResult(data.skin_analysis);
        }

        // ── PROFILE PATCH ────────────────────────────────────────────
        if (data.profile_patch) {
          fetchProfile();
        }

        // ── PROFILE DIRECT UPDATE ────────────────────────────────────
        if (data.profile_update) {
          const p = data.profile_update;
          setUserProfile(prev => ({ ...(prev || {}), ...p }));
          setProfile(prev => ({ ...prev, ...p }));
        }

        // ── USER ID / NAME ───────────────────────────────────────────
        if (data.user_id) {
          const capitalized = data.user_id.charAt(0).toUpperCase() + data.user_id.slice(1);
          setUserProfile(prev => {
            if (!prev || prev.name !== capitalized) {
              return { ...(prev || { age: 24, weight: 62, blood_group: 'O+' }), name: capitalized };
            }
            return prev;
          });
        }

        // ── VOICE ACTIONS ────────────────────────────────────────────
        if (data.voice_actions) {
          data.voice_actions.forEach(actionObj => {
            if (actionObj.action === 'navigate') setActiveTab(actionObj.target);
            else if (actionObj.action === 'trigger') {
              const el = document.getElementById(actionObj.target);
              if (el) el.click();
            } else if (actionObj.action === 'set_profile') {
              const targetField = actionObj.target === 'full_name' ? 'name' : actionObj.target;
              setProfile(prev => ({ ...prev, [targetField]: actionObj.value }));
            }
          });
        }
      };


      wsInstance.onclose = () => {
        console.log('❌ Real-time Engine Disconnected. Reconnecting in 3s...');
        setWsConnected(false);
        setTimeout(connect, 3000);
      };

      wsInstance.onerror = (err) => {
        console.error('⚠️ Real-time Engine Socket error:', err);
        setWsConnected(false);
      };

      wsRef.current = wsInstance;
    };

    connect();

    return () => {
      active = false;
      if (wsInstance) {
        wsInstance.close();
      }
    };
  }, [patientId]);

  // Fetch health connect summary on load
  useEffect(() => {
    if (patientId) {
      fetchHealthConnectSummary();
    }
  }, [patientId]);


  // 📡 Send vitals every 3 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          source: 'web',
          user_id: patientId,
          ...vitals
        }));
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [vitals]);

  // 🕒 Workout Timer Effect
  useEffect(() => {
    let interval = null;
    if (workoutActive) {
      interval = setInterval(() => setWorkoutSeconds(s => s + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [workoutActive]);

  // 💧 Hydration Reminder (every 1 hour)
  useEffect(() => {
    const timer = setInterval(() => {
      setShowHydrationPopup(true);
      setTimeout(() => setShowHydrationPopup(false), 10000);
    }, 3600000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => { if (activeTab === 'Activity') fetchAnalysis(analysisRange); }, [activeTab]);
  useEffect(() => { if (activeTab === 'Lab Reports') fetchIntegrations(); }, [activeTab]);
  useEffect(() => () => { abortControllerRef.current?.abort(); }, []);

  // Auto-fetch notifications + emergency check when Dashboard tab opens
  useEffect(() => {
    if (activeTab !== 'Dashboard') return;
    // Fetch notifications
    apiClient.get('/Dashboard/Notifications', { params: { user_id: patientId } })
      .then(res => setDashboardNotifications(res.data.notifications || []))
      .catch(() => setDashboardNotifications([
        { title: 'Daily Check-in', message: 'Did you complete your exercise and medicine today?', type: 'reminder' },
        { title: 'Hydration Goal', message: 'Drink at least 2L of water today.', type: 'wellness' },
      ]));
    // Auto emergency alert check based on current vitals
    const bpSys = parseInt((vitals.bp || '120/80').split('/')[0]) || 120;
    apiClient.get('/alert/emergency', {
      params: { hr: vitals.hr || 72, bp: bpSys, breathing_rate: 18, sp02: 98, hydration: vitals.hydration || 1.5 }
    }).then(res => {
      if (res.data.status !== 'Normal') setEmergencyAlert(res.data);
      else setEmergencyAlert(null);
    }).catch(() => { });
  }, [activeTab, vitals]);

  useEffect(() => {
    if (activeTab === 'Health Checkup') {
      const bpParts = (vitals.bp || '120/80').split('/');
      setSosData(prev => ({
        ...prev,
        hr: vitals.hr || 75,
        bp_sys: parseInt(bpParts[0]) || 120,
        bp_dia: parseInt(bpParts[1]) || 80,
        steps: vitals.steps || 0,
        sleep_hours: vitals.sleep || 8,
        hydration_liters: vitals.hydration || 2
      }));
    }
  }, [activeTab, vitals]);


  let _ttsAudio = null;
  let _ttsQueue = [];
  let _isSpeaking = false;

  // ─── PRIMARY: Instant browser TTS (zero latency) ───
  const speakInstant = (text, voiceHint = 'female') => {
    if (!text || !text.trim()) return;
    window.speechSynthesis.cancel();
    const clean = text
      .replace(/\*{1,3}(.*?)\*{1,3}/g, '$1')
      .replace(/#{1,6}\s*/g, '')
      .replace(/^\s*[-*]\s+/gm, '')
      .replace(/\s+/g, ' ').trim();
    // Only first 2 sentences for speed
    const snippet = (clean.match(/[^.!?\n]+[.!?\n]*/g) || [clean]).slice(0, 2).join(' ');
    const utter = new SpeechSynthesisUtterance(snippet);
    const voices = window.speechSynthesis.getVoices();
    const prefs = voiceHint === 'female'
      ? ['Samantha', 'Karen', 'Google UK English Female', 'Microsoft Zira', 'Google US English']
      : ['Daniel', 'Google UK English Male', 'Microsoft David'];
    const pick = prefs.map(p => voices.find(v => v.name.includes(p))).find(Boolean)
      || voices.find(v => v.lang.startsWith('en')) || voices[0];
    if (pick) utter.voice = pick;
    utter.rate = 1.1; utter.pitch = voiceHint === 'female' ? 1.1 : 0.95; utter.volume = 1;
    window.speechSynthesis.speak(utter);
  };

  // ─── SECONDARY: Kokoro TTS queue (better quality, async) ───
  const processTtsQueue = async () => {
    if (_isSpeaking || _ttsQueue.length === 0) return;
    _isSpeaking = true;

    while (_ttsQueue.length > 0) {
      const { sentence, voiceHint } = _ttsQueue.shift();
      if (!sentence.trim()) continue;

      try {
        const response = await fetch(`${API_BASE_URL}/tts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: sentence, voice: voiceHint })
        });

        if (!response.ok) throw new Error(`TTS HTTP ${response.status}`);

        const audioBlob = await response.blob();
        const audioUrl = URL.createObjectURL(audioBlob);
        _ttsAudio = new Audio(audioUrl);

        await new Promise((resolve, reject) => {
          _ttsAudio.onended = () => { URL.revokeObjectURL(audioUrl); _ttsAudio = null; resolve(); };
          _ttsAudio.onerror = (e) => reject(e);
          _ttsAudio.play().catch(reject);
        });
      } catch (err) {
        console.warn('[TTS-Kokoro] skipped:', err.message);
      }
    }
    _isSpeaking = false;
  };

  const speakResponse = async (text, voiceHint = 'female') => {
    if (!text || !text.trim()) return;
    // Stop any existing speech
    window.speechSynthesis.cancel();
    if (_ttsAudio) { try { _ttsAudio.pause(); } catch (e) { } _ttsAudio = null; }
    _ttsQueue = []; _isSpeaking = false;

    // Speak instantly via browser (zero latency)
    speakInstant(text, voiceHint);
  };





  const getRuleEngineResults = (v = vitals) => {
    const br = v.breathing_rate || 16;
    const hrv = v.hrv || 45;
    const stress = v.hr < 70 ? 15 : (v.hr < 85 ? 35 : (v.hr < 100 ? 65 : 85));
    const energy = Math.min(100, Math.round((v.sleep / 8) * 100));
    const recovery = Math.min(100, Math.round((energy * 0.6) + (v.hr < 75 ? 40 : 20)));
    const riskScore = (stress > 70 ? 30 : 0) + (v.sleep < 6 ? 30 : 0) + (v.steps < 4000 ? 20 : 0) + (v.hydration < 1.5 ? 20 : 0);
    const riskLevel = riskScore < 30 ? 'Low' : (riskScore < 60 ? 'Moderate' : 'High');
    return {
      vitals: {
        heart_rate: { value: v.hr, status: v.hr < 60 ? 'Low' : (v.hr <= 100 ? 'Normal' : 'High') },
        breathing_rate: { value: br, status: br < 12 ? 'Low' : (br <= 20 ? 'Normal' : 'High') },
        hrv: { value: hrv, status: hrv > 50 ? 'Healthy' : 'Low' },
        sleep: { value: v.sleep, status: v.sleep < 6 ? 'Poor' : 'Good' },
        steps: { value: v.steps, status: v.steps < 4000 ? 'Sedentary' : 'Active' },
        hydration: { value: v.hydration, status: v.hydration < 1.5 ? 'Low' : 'Good' }
      },
      scores: { stress, energy, recovery },
      state: {
        heart: v.hr < 60 ? 'low' : (v.hr <= 100 ? 'normal' : 'high'),
        sleep: v.sleep < 6 ? 'insufficient' : (v.sleep <= 9 ? 'good' : 'overslept'),
        activity: v.steps < 4000 ? 'low' : (v.steps < 8000 ? 'moderate' : 'high'),
        breathing: br < 12 ? 'low' : (br <= 20 ? 'normal' : 'high'),
        riskLevel,
        riskScore
      },
      summary: [
        stress > 60 ? { text: 'Your stress is higher than usual', icon: '🟠', color: 'bg-amber-500/10' } : null,
        v.sleep < 6 ? { text: 'You slept less than recommended', icon: '🟣', color: 'bg-purple-500/10' } : null,
        v.steps < 5000 ? { text: 'Low activity level today', icon: '🔵', color: 'bg-sky-500/10' } : null,
        v.hydration < 2.0 ? { text: 'Hydration is below your target', icon: '💧', color: 'bg-indigo-500/10' } : null,
      ].filter(Boolean)
    };
  };


  const realTimeData = wsData || getRuleEngineResults(vitals);


  const fetchAIHealth = async (v = vitals) => {
    setLoading(true);
    try {
      const res = await apiClient.get('/health/monitor', { params: { hr: v.hr, sleep: v.sleep, steps: v.steps, hydration: v.hydration } });
      const data = res.data;
      setHealthData(data);
      setAiAnalysis(data.ai_explanation);
      const scores = data?.scores || { energy: 0, stress: 0, recovery: 0 };
      const overall = Math.round(((scores.energy || 0) + (100 - (scores.stress || 0)) + (scores.recovery || 0)) / 3);
      setHealthScore(overall);
    } catch (err) {
      setAiAnalysis(`Error: ${err.message}.`);
    } finally {
      setLoading(false);
    }
  };

  const fetchIntegrations = async () => {
    try {
      const res = await apiClient.get('/integrations/devices/status');
      setIntegrations(res.data);
    } catch (err) {
      console.error("Error fetching integrations:", err);
    }
  };

  const handleMentalChat = async () => {
    if (!mentalInput.trim()) return;
    setMentalLoading(true);
    try {
      const res = await apiClient.post('/chat/wellness', { message: mentalInput, session_id: 'dashboard_mental', vitals });
      setAiAnalysis(res.data.reply);
      setMentalInput('');
    } catch (err) {
      console.error(err);
      setAiAnalysis("Sorry, I'm unable to connect right now.");
    } finally {
      setMentalLoading(false);
    }
  };

  const fetchAnalysis = async (range) => {
    setAnalysisLoading(true);
    try {
      const res = await apiClient.post('/wellness/analysis', { range, vitals, session_id: `${patientId}_wellness` });
      setAnalysisData(res.data);
    } catch {
      setAnalysisData({
        range,
        diet_analysis: 'Your nutrition intake has been moderate. Focus on increasing protein and reducing refined carbs.',
        workout_analysis: "You've been active on most days. Your step count is good!",
        sleep_analysis: 'Sleep pattern is slightly irregular. Try to maintain a consistent 10:30pm bedtime.',
        hydration_analysis: "You're slightly under-hydrated most days. Set hourly water reminders.",
        overall_analysis: 'Overall health is good with a score of 72/100!',
        metrics: { diet: 65, workout: 78, sleep: 70, hydration: 55, overall: 72 }
      });
    } finally {
      setAnalysisLoading(false);
    }
  };

  const handleVitalChange = (key, value) => setVitals(prev => ({ ...prev, [key]: Number(value) }));

  const stopAllCameras = () => {
    stopAnalysisCamera();
    stopSkinCamera();
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(t => t.stop());
      videoRef.current.srcObject = null;
    }
  };

  const stopAnalysisCamera = () => {
    if (analysisStreamRef.current) {
      analysisStreamRef.current.getTracks().forEach(t => t.stop());
      analysisStreamRef.current = null;
    }
    if (analysisIntervalRef.current) {
      clearInterval(analysisIntervalRef.current);
      analysisIntervalRef.current = null;
    }
    ppgBufferRef.current = [];
    setIsScanningAnalysis(false);
    setAnalysisProgress(0);
  };

  const startAnalysisCamera = async () => {
    stopAnalysisCamera();
    setCameraError(null);
    setHrvResult(null);
    ppgBufferRef.current = [];
    addLog('Initiating Health Analysis Camera...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      analysisStreamRef.current = stream;
      if (!analysisVideoRef.current) {
        stream.getTracks().forEach(t => t.stop());
        setCameraError('Video element not ready.');
        return;
      }
      analysisVideoRef.current.srcObject = stream;
      await new Promise((resolve, reject) => {
        const v = analysisVideoRef.current;
        v.onloadedmetadata = () => { v.play().then(resolve).catch(reject); };
        v.onerror = reject;
      });
      setIsScanningAnalysis(true);
      addLog('Analysis scanning started.');

      const SAMPLE_DURATION_MS = 10000;
      const SAMPLE_INTERVAL_MS = 33;
      const startTime = Date.now();

      analysisIntervalRef.current = setInterval(() => {
        const canvas = analysisCanvasRef.current;
        const video = analysisVideoRef.current;
        if (!canvas || !video || video.readyState < 2) return;

        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        const cx = Math.floor(canvas.width / 2);
        const cy = Math.floor(canvas.height / 2);
        const regionSize = 60;
        const imageData = ctx.getImageData(cx - regionSize / 2, cy - regionSize / 2, regionSize, regionSize);
        let redSum = 0;
        for (let i = 0; i < imageData.data.length; i += 4) redSum += imageData.data[i];
        ppgBufferRef.current.push(redSum / (imageData.data.length / 4));

        const elapsed = Date.now() - startTime;
        setAnalysisProgress(Math.min(100, Math.round((elapsed / SAMPLE_DURATION_MS) * 100)));

        if (elapsed >= SAMPLE_DURATION_MS) {
          clearInterval(analysisIntervalRef.current);
          analysisIntervalRef.current = null;
          const hrv = computeHRVFromPPG(ppgBufferRef.current, 1000 / SAMPLE_INTERVAL_MS);
          const rawSdnn = parseInt(hrv.sdnn);
          // if (rawSdnn > 250) {
          //   setCameraError('Low Signal Quality: Please ensure bright lighting and hold your finger steady over the lens.');
          //   addLog('Quality Check Failed: Noise detected.');
          // } else {
          setHrvResult(hrv);
          syncProfilePatch({ latest_hrv_result: hrv });
          addLog('Analysis complete.');
          // }
          stopAnalysisCamera();
        }
      }, SAMPLE_INTERVAL_MS);
    } catch (err) {
      addLog('Error: ' + err.message);
      setCameraError(`Camera error: ${err.message}`);
      stopAnalysisCamera();
    }
  };

  function computeHRVFromPPG(buffer, sampleRateHz) {
    if (buffer.length < 30) return { sdnn: '--', rmssd: '--', pnn50: '--' };
    const smoothed = buffer.map((v, i, a) => {
      const slice = a.slice(Math.max(0, i - 2), i + 3);
      return slice.reduce((s, x) => s + x, 0) / slice.length;
    });
    const mean = smoothed.reduce((s, v) => s + v, 0) / smoothed.length;
    const peaks = [];
    for (let i = 2; i < smoothed.length - 2; i++) {
      if (smoothed[i] > mean && smoothed[i] >= smoothed[i - 1] && smoothed[i] >= smoothed[i + 1] && smoothed[i] >= smoothed[i - 2] && smoothed[i] >= smoothed[i + 2]) peaks.push(i);
    }
    if (peaks.length < 4) return { sdnn: '--', rmssd: '--', pnn50: '--' };
    const msPerSample = 1000 / sampleRateHz;
    const rr = peaks.slice(1).map((p, i) => (p - peaks[i]) * msPerSample);
    const rrMean = rr.reduce((s, v) => s + v, 0) / rr.length;
    const sdnn = Math.round(Math.sqrt(rr.reduce((s, v) => s + (v - rrMean) ** 2, 0) / rr.length));
    const rmssd = Math.round(Math.sqrt(rr.slice(1).reduce((s, v, i) => s + (v - rr[i]) ** 2, 0) / (rr.length - 1)));
    const nn50 = rr.slice(1).filter((v, i) => Math.abs(v - rr[i]) > 50).length;
    const pnn50 = Math.round((nn50 / (rr.length - 1)) * 100);
    return { sdnn: `${sdnn} ms`, rmssd: `${rmssd} ms`, pnn50: `${pnn50}%` };
  }

  const startSkinCamera = async () => {
    addLog('Initiating Skin Camera...');
    setSkinAnalysisResult(null);
    setSkinCameraReady(false);
    setCameraError(null);
    if (skinStreamRef.current) {
      skinStreamRef.current.getTracks().forEach(t => t.stop());
      skinStreamRef.current = null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      skinStreamRef.current = stream;
      if (!skinVideoRef.current) {
        stream.getTracks().forEach(t => t.stop());
        setCameraError('Video element not ready.');
        return;
      }
      skinVideoRef.current.srcObject = stream;
      await new Promise((resolve, reject) => {
        const v = skinVideoRef.current;
        v.onloadedmetadata = () => { v.play().then(resolve).catch(reject); };
        v.onerror = reject;
      });
      setIsScanningSkin(true);
      setSkinCameraReady(true);
      addLog('Skin camera ready.');
    } catch (err) {
      addLog('Error: ' + err.message);
      setCameraError(`Camera error: ${err.message}`);
      setIsScanningSkin(false);
    }
  };

  const stopSkinCamera = () => {
    if (skinStreamRef.current) {
      skinStreamRef.current.getTracks().forEach(t => t.stop());
      skinStreamRef.current = null;
    }
    setIsScanningSkin(false);
    setSkinCameraReady(false);
  };

  const captureSkin = async () => {
    addLog('Capturing skin...');
    const video = skinVideoRef.current;
    const canvas = skinCanvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    ctx.restore();
    stopSkinCamera();
    addLog('Processing image...');
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const formData = new FormData();
      formData.append('file', blob, 'skin.jpg');
      try {
        const res = await apiClient.post('/analysis/analyze/skin', formData);
        setSkinAnalysisResult(res.data);
        await syncProfilePatch({ latest_skin_analysis: res.data });
        addLog('Skin analysis complete.');
      } catch (err) {
        addLog('API Error: ' + err.message);
        setSkinAnalysisResult({
          fatigue_level: 'Moderate',
          redness: 'Low',
          dark_circles: 'Mild',
          acne_detected: false,
          wellness_risk: 'Healthy',
          recommendation: 'Skin appears healthy. API error occurred during processing.'
        });
      }
    }, 'image/jpeg', 0.85);
  };

  const handleAction = (type) => {
    if (type === 'water') {
      setVitals(v => ({ ...v, hydration: Math.min(5, v.hydration + 0.25) }));
    } else if (type === 'meal') {
      setIsScanningFood(true);
      setTimeout(() => {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
            .then(stream => {
              if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.play();
              }
            })
            .catch(err => console.error('Webcam Error: ', err));
        }
      }, 100);
    } else if (type === 'workout') {
      setWorkoutActive(!workoutActive);
      if (!workoutActive) {
        setVitals(v => ({ ...v, hr: Math.min(180, v.hr + 15) }));
      }
    } else if (type === 'sleep') {
      const hours = 8.0;
      setVitals(v => ({ ...v, sleep: hours }));
      alert(`Sleep logged: ${sleepTimes.bed} to ${sleepTimes.wake} (${hours} hrs)`);
    }
  };

  const captureFood = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(async (blob) => {
      const imageUrl = URL.createObjectURL(blob);
      setLastMealImage(imageUrl);
      const formData = new FormData();
      formData.append('file', blob, 'food.jpg');
      try {
        const res = await apiClient.post('/food/analyze', formData);
        setScannedFood(res.data);
        const stream = video.srcObject;
        if (stream) stream.getTracks().forEach(t => t.stop());
        // Do not auto-close so the user can read the results
      } catch (err) {
        console.error('Food Analysis Error:', err);
        setIsScanningFood(false);
      }
    }, 'image/jpeg');
  };

  const handleSend = async (textOverride) => {
    const textToSend = typeof textOverride === 'string' ? textOverride : inputText.trim();
    if (!textToSend || chatLoading) return;

    const userMsg = { id: Date.now(), sender: 'user', text: textToSend };
    setMessages(prev => [...prev, { role: 'user', text: textToSend }]);
    if (typeof textOverride !== 'string') setInputText('');
    setChatLoading(true);

    // 🔄 BIDIRECTIONAL: Broadcast user message to mobile
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ source: 'web', user_id: patientId, chat_message: userMsg }));
    }

    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();

    try {
      const res = await apiClient.post('/chat/wellness', {
        message: textToSend,
        session_id: chatSessionId,
        vitals,
        voice: selectedVoice
      }, { signal: abortControllerRef.current.signal });

      const botText = res.data?.reply || "I'm sorry, I encountered an issue. How else can I help?";
      const voiceHint = res.data?.browser_voice_hint || selectedVoice;
      const assistantName = res.data?.assistant_name || (selectedVoice === 'female' ? 'Aria' : 'Orion');

      setMessages(prev => [...prev, {
        role: 'bot',
        text: botText,
        assistant_name: assistantName,
        was_medical: res.data?.was_medical_query
      }]);

      // 🔄 BIDIRECTIONAL: Broadcast AI reply to mobile
      const botMsg = { id: Date.now() + 1, sender: 'ai', text: botText };
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ source: 'web', user_id: patientId, chat_message: botMsg }));
      }

      speakResponse(botText, voiceHint);

    } catch (err) {
      if (err.name !== 'CanceledError') {
        const errorMsg = err.code === 'ECONNABORTED'
          ? 'The AI is taking longer than usual to respond. Please try again in a moment.'
          : 'Connection issue. Please ensure both the Backend (8000) and Ollama are running.';
        setMessages(prev => [...prev, { role: 'bot', text: errorMsg }]);

        // 🔄 BIDIRECTIONAL: Broadcast error message
        const botMsg = { id: Date.now() + 1, sender: 'ai', text: errorMsg };
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ source: 'web', user_id: patientId, chat_message: botMsg }));
        }
      }
    } finally {
      setChatLoading(false);
      setActiveChip(null);
    }
  };

  const handleChipClick = (chip) => { if (chatLoading) return; setActiveChip(chip.id); handleSend(chip.prompt(vitals)); };

  const handleVoiceInput = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert("Browser doesn't support voice recognition."); return; }
    const r = new SR();
    r.lang = 'en-US';
    r.onstart = () => setIsListening(true);
    r.onend = () => setIsListening(false);
    r.onresult = (e) => { const t = e.results[0][0].transcript; setInputText(t); handleSend(t); };
    r.start();
  };

  const handleGlobalVoiceInput = async () => {
    if (isListeningGlobal) {
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        setIsListeningGlobal(false);
        if (audioChunksRef.current.length === 0) {
          speakResponse("I didn't capture any audio.", selectedVoice);
          return;
        }

        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        if (audioBlob.size < 500) {
          return; // Skip tiny noises
        }

        setIsProcessingVoice(true);
        const formData = new FormData();
        formData.append('file', audioBlob, 'command.webm');

        try {
          const res = await apiClient.post('/voice/process-audio', formData);
          if (res.data && res.data.status === 'success' && res.data.actions) {
            for (const actionObj of res.data.actions) {
              if (actionObj.action === 'navigate') {
                setActiveTab(actionObj.target);
              } else if (actionObj.action === 'trigger') {
                const el = document.getElementById(actionObj.target);
                if (el) el.click();
              } else if (actionObj.action === 'set_profile') {
                // Update the profile state object directly for the registration form
                setProfile(prev => ({
                  ...prev,
                  [actionObj.target]: actionObj.value
                }));
              } else if (actionObj.action === 'set_input') {
                const el = document.getElementById(actionObj.target) || document.querySelector(`[name="${actionObj.target}"]`);
                if (el) {
                  el.value = actionObj.value;
                  el.dispatchEvent(new Event('input', { bubbles: true }));
                }
              } else if (actionObj.action === 'logout') {
                setIsFirstTimeUser(true);
                setActiveTab('Overview');
                localStorage.removeItem('vitalai_profile');
              } else if (actionObj.action === 'speak') {
                speakResponse(actionObj.reply, selectedVoice);
              }
            }
          } else if (res.data && res.data.status === 'unrecognized') {
            speakResponse("I didn't quite catch that.", selectedVoice);
          } else if (res.data && res.data.status === 'error') {
            console.error("Backend Voice Error:", res.data.message);
            speakResponse("My brain had a little hiccup. Please check the backend.", selectedVoice);
            alert("Backend Error: " + res.data.message);
          }
        } catch (err) {
          console.error("Voice Error:", err);
          speakResponse("I'm sorry, I encountered an issue processing your voice command.", selectedVoice);
          alert("Voice Agent Error: " + err.message);
        } finally {
          setIsProcessingVoice(false);
        }
      };

      mediaRecorder.start();
      setIsListeningGlobal(true);

      // Siri-like shorter capture (3.5 seconds is usually enough for a command)
      setTimeout(() => {
        if (mediaRecorder.state === 'recording') {
          mediaRecorder.stop();
        }
      }, 3500);

    } catch (err) {
      console.error("Microphone Access Error:", err);
      speakResponse("Microphone access denied or not available.", selectedVoice);
      setIsListeningGlobal(false);
    }
  };

  const handleOnboarding = async () => {
    try {
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const cleanName = (profile.name || 'thaarani').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      const generatedId = `vital-${cleanName}-${randomSuffix}`;

      setGeneratedMedicalId(generatedId.toUpperCase());
      setPatientId(generatedId);

      await apiClient.post(`/onboard?user_id=${generatedId}`, profile);
      const res = await apiClient.post(`/dashboard/generate-report?user_id=${generatedId}`, null, {
        params: { current_hr: vitals.hr, current_sleep: vitals.sleep, current_steps: vitals.steps }
      });

      setDashboardReport(res.data);
      setUserProfile(profile);

      localStorage.setItem('vitalai_profile', JSON.stringify(profile));
      localStorage.setItem('vitalai_patient_id', generatedId);

      setShowIdModal(true);
    } catch (err) {
      console.error("Onboarding error:", err);
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const cleanName = (profile.name || 'thaarani').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      const generatedId = `vital-${cleanName}-${randomSuffix}`;

      setGeneratedMedicalId(generatedId.toUpperCase());
      setPatientId(generatedId);
      setUserProfile(profile);

      localStorage.setItem('vitalai_profile', JSON.stringify(profile));
      localStorage.setItem('vitalai_patient_id', generatedId);

      setShowIdModal(true);
    }
  };

  const handleConnectProfile = async () => {
    if (!enteredMedicalId.trim()) {
      setConnectError('Please enter a valid Medical ID');
      return;
    }
    setConnectError('');
    try {
      const cleanId = enteredMedicalId.trim().toLowerCase();
      const res = await apiClient.get(`/profile?user_id=${cleanId}`);
      if (res.data && res.data.name) {
        const fetchedProfile = {
          name: res.data.name,
          age: res.data.age || 25,
          gender: res.data.gender || 'Female',
          bp: res.data.bp || '120/80',
          hr: res.data.hr || 72,
          spo2: res.data.spo2 || 98,
          occupation: res.data.occupation || 'Other',
          activity: res.data.activity || 'Moderately Active',
          conditions: res.data.conditions || '',
          allergies: res.data.allergies || '',
          blood_group: res.data.blood_group || 'O+',
          weight_loss_goal: res.data.weight_loss_goal || 0,
          family_history: res.data.family_history || '',
          emergency_contact_name: res.data.emergency_contact_name || '',
          emergency_contact_phone: res.data.emergency_contact_phone || '',
          relationship: res.data.relationship || '',
          city: res.data.city || '',
          state: res.data.state || '',
          country: res.data.country || '',
          pincode: res.data.pincode || '',
          email: res.data.email || '',
          phone_number: res.data.phone_number || '',
          cuisine: res.data.cuisine || 'South Indian',
          restrictions: res.data.restrictions || 'Vegetarian',
          sleep_hours: res.data.sleep_hours || 7.0,
          steps_today: res.data.steps_today || 0
        };
        setUserProfile(fetchedProfile);
        setProfile(fetchedProfile);
        setPatientId(cleanId);
        localStorage.setItem('vitalai_profile', JSON.stringify(fetchedProfile));
        localStorage.setItem('vitalai_patient_id', cleanId);
        setIsFirstTimeUser(false);
      } else {
        setConnectError('Medical ID not found. Please register first.');
      }
    } catch (err) {
      console.error("Connect profile error:", err);
      setConnectError('Error connecting to local server.');
    }
  };

  useEffect(() => {
    const savedProfile = localStorage.getItem('vitalai_profile');
    const savedId = localStorage.getItem('vitalai_patient_id');
    if (savedProfile) {
      const parsed = JSON.parse(savedProfile);
      setUserProfile(parsed);
      setProfile(parsed);
      if (savedId) {
        setPatientId(savedId);
      } else if (parsed.name) {
        setPatientId(parsed.name.trim().toLowerCase());
      }
      setIsFirstTimeUser(false);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('vitalai_messages', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    localStorage.setItem('vitalai_session_id', chatSessionId);
  }, [chatSessionId]);


  return (
    <div className="flex min-h-screen bg-[#0f172a] text-slate-200">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />
      <main className="flex-1 ml-64 p-10">

        <header className="flex justify-between items-center mb-10">
          <div>
            <h1 className="text-4xl font-bold text-white mb-1">
              {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 18 ? 'Afternoon' : 'Evening'}, {userProfile?.name || profile?.name || 'User'}
            </h1>
            <p className="text-slate-400 font-medium">Your health is our priority.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex gap-3 items-center bg-[#1e293b] p-3 rounded-2xl border border-slate-700 shadow-sm">
              {[
                { key: 'hr', label: 'HR', min: 40, max: 180, step: 1, suffix: '' },
                { key: 'sleep', label: 'SLEEP', min: 0, max: 12, step: 0.5, suffix: 'h' },
                { key: 'hydration', label: 'WATER', min: 0, max: 5, step: 0.25, suffix: 'L' },
              ].map((item, i) => (
                <React.Fragment key={item.key}>
                  {i > 0 && <div className="h-8 w-px bg-slate-700" />}
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] uppercase font-bold text-slate-500">{item.label} ({vitals[item.key]}{item.suffix})</span>
                    <input type="range" min={item.min} max={item.max} step={item.step} value={vitals[item.key]} onChange={(e) => handleVitalChange(item.key, e.target.value)} className="h-1 w-20 cursor-pointer accent-indigo-500" />
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
        </header>

        {activeTab === 'Overview' && (
          <>
            {/* AI THERAPEUTIC COACH INSIGHT BANNER */}
            <div className="mb-6 p-4 bg-[#1e293b] rounded-2xl border border-amber-500/30 flex items-start gap-4">
              <Sparkles size={24} className="text-amber-400 shrink-0 mt-1" />
              <div>
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">AI Wellness Coach</p>
                <p className="text-sm text-slate-200 italic font-semibold leading-relaxed">
                  "{vitals.ai_insight || "Your vitals are steady. Remember to take a deep breath and stay hydrated today."}"
                </p>
              </div>
            </div>

            <div className="mb-6 grid grid-cols-3 gap-6">
              {[
                { label: 'Energy', value: realTimeData?.scores?.energy || 90, color: 'text-amber-400', border: 'border-amber-500/20', bg: 'bg-amber-500/10' },
                { label: 'Recovery', value: realTimeData?.scores?.recovery || 85, color: 'text-indigo-400', border: 'border-indigo-500/20', bg: 'bg-indigo-500/10' },
                { label: 'Stress', value: realTimeData?.scores?.stress || 25, color: 'text-rose-400', border: 'border-rose-500/20', bg: 'bg-rose-500/10' },
              ].map(card => (
                <div key={card.label} className={`rounded-[2rem] p-6 shadow-sm border flex flex-col items-center text-center ${card.bg} ${card.border}`}>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">{card.label}</p>
                  <p className={`text-4xl font-black ${card.color}`}>
                    {card.value}<span className="text-lg opacity-50">/100</span>
                  </p>
                </div>
              ))}
            </div>

            {/* VITALS GRID (Matches Mobile UI) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              {/* Heart Rate */}
              <div className="bg-[#1e293b] rounded-3xl p-6 border border-slate-800 flex flex-col justify-between hover:border-rose-500/50 transition-colors">
                <div className="flex items-center gap-2 mb-4">
                  <Heart size={18} className="text-rose-500" />
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Heart Rate</p>
                </div>
                <div>
                  <p className="text-4xl font-black text-white">{vitals.hr} <span className="text-sm font-bold text-slate-500">BPM</span></p>
                  <p className="text-xs font-bold text-slate-400 mt-1">HRV: <span className="text-white">{vitals.hrv}</span> ms</p>
                </div>
              </div>

              {/* Respiration */}
              <div className="bg-[#1e293b] rounded-3xl p-6 border border-slate-800 flex flex-col justify-between hover:border-sky-500/50 transition-colors">
                <div className="flex items-center gap-2 mb-4">
                  <Wind size={18} className="text-sky-500" />
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Respiration</p>
                </div>
                <div>
                  <p className="text-4xl font-black text-white">{vitals.breathing_rate} <span className="text-sm font-bold text-slate-500">BPM</span></p>
                  <p className="text-xs font-bold text-slate-400 mt-1">SpO2: <span className="text-white">98</span>%</p>
                </div>
              </div>

              {/* Steps Today */}
              <div className="bg-[#1e293b] rounded-3xl p-6 border border-slate-800 flex flex-col justify-between hover:border-emerald-500/50 transition-colors">
                <div className="flex items-center gap-2 mb-4">
                  <Activity size={18} className="text-emerald-500" />
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Steps Today</p>
                </div>
                <div>
                  <p className="text-4xl font-black text-white">{vitals.steps}</p>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: `${Math.min((vitals.steps / 10000) * 100, 100)}%` }} />
                  </div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mt-2 text-right">Goal: 10,000</p>
                </div>
              </div>

              {/* Sleep Duration */}
              <div className="bg-[#1e293b] rounded-3xl p-6 border border-slate-800 flex flex-col justify-between hover:border-indigo-500/50 transition-colors">
                <div className="flex items-center gap-2 mb-4">
                  <Moon size={18} className="text-indigo-500" />
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Sleep Duration</p>
                </div>
                <div>
                  <p className="text-4xl font-black text-white">{vitals.sleep} <span className="text-sm font-bold text-slate-500">hrs</span></p>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                    <div className="h-full bg-indigo-500" style={{ width: `${Math.min((vitals.sleep / 9) * 100, 100)}%` }} />
                  </div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mt-2 text-right">Goal: 9 hrs</p>
                </div>
              </div>

              {/* Calories Burned */}
              <div className="bg-[#1e293b] rounded-3xl p-6 border border-slate-800 flex flex-col justify-between hover:border-amber-500/50 transition-colors lg:col-span-2">
                <div className="flex items-center gap-2 mb-4">
                  <Zap size={18} className="text-amber-500" />
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Calories Burned</p>
                </div>
                <div>
                  <p className="text-4xl font-black text-white">{vitals.calories} <span className="text-sm font-bold text-slate-500">kcal</span></p>
                  <p className="text-xs font-bold text-slate-400 mt-1">Active Energy via Health Connect</p>
                </div>
              </div>
            </div>

            {/* Medications Tracker */}
            <div className="bg-[#1e293b] rounded-3xl border border-slate-800 mb-8 overflow-hidden">
              <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-[#0f172a]/50">
                <h3 className="text-lg font-black text-white uppercase tracking-tight">Daily Medications</h3>
                <div className="flex items-center gap-3">
                  <input type="file" id="prescriptionUpload" className="hidden" accept=".pdf,image/*,.docx" onChange={handlePrescriptionUpload} disabled={uploadLoading} />
                  <label htmlFor="prescriptionUpload" className={`cursor-pointer px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all ${uploadLoading ? 'bg-slate-800 text-slate-500' : 'bg-amber-600/20 hover:bg-amber-600/30 text-amber-400 border border-amber-500/30 active:scale-95'}`}>
                    {uploadLoading ? "Scanning Rx..." : "📄 Upload Rx"}
                  </label>
                  <span className="text-xs font-bold text-slate-500">{new Date().toDateString()}</span>
                </div>
              </div>
              <div className="p-4 space-y-2">
                {medReminders.length === 0 ? (
                  <p className="text-center text-slate-500 font-bold py-6">No medications scheduled for today.</p>
                ) : (
                  medReminders.map((med, idx) => (
                    <div key={idx} className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${med.taken ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-[#0f172a] border-slate-800 hover:border-slate-700'}`}>
                      <div>
                        <p className={`text-base font-bold ${med.taken ? 'text-emerald-400 line-through opacity-70' : 'text-white'}`}>{med.name}</p>
                        <p className="text-xs font-bold text-slate-500 mt-1">{med.time}</p>
                      </div>
                      <button
                        onClick={() => toggleMedicationWeb(idx)}
                        className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${med.taken ? 'bg-emerald-500 border-emerald-500' : 'bg-transparent border-slate-600 hover:border-indigo-500'}`}
                      >
                        {med.taken && <CheckCircle2 size={20} className="text-white" />}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Health Connect Status Banner */}
            <div className="bg-[#0f172a] p-4 rounded-2xl border border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${hcSyncStatus === 'syncing' ? 'bg-amber-500 animate-pulse' : hcSyncStatus === 'error' ? 'bg-rose-500' : 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]'}`} />
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest">
                  Google Health Connect
                </p>
              </div>
              <p className="text-[10px] font-bold text-slate-500">
                {hcSyncStatus === 'syncing' ? 'Syncing...' : lastSyncTime ? `Last synced: ${new Date(lastSyncTime).toLocaleTimeString()}` : 'Connected'}
              </p>
            </div>
          </>
        )}

        {activeTab === 'Wellness AI' && (
          <div className="bg-[#1e293b] rounded-[2rem] border border-slate-800 overflow-hidden shadow-2xl flex flex-col h-[750px]">
            <div className="p-8 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-600/20">
                  <Sparkles size={24} className="text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-white uppercase tracking-tight">AI Wellness Coach</h2>
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Powered by Llama 3.2 & Phi-3</p>
                </div>
              </div>

              {/* 🎤 Voice & Session Selection — FIXED PLACEMENT */}
              <div className="flex items-center gap-3 mb-6 bg-[#0f172a]/50 p-4 rounded-2xl border border-slate-800">
                <div className="flex items-center gap-3">
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Assistant:</span>
                  {[
                    { id: 'female', name: 'Aria', desc: 'Female Doctor', emoji: '👩‍⚕️' },
                    { id: 'male', name: 'Orion', desc: 'Male Doctor', emoji: '👨‍⚕️' },
                  ].map(v => (
                    <button
                      key={v.id}
                      onClick={() => {
                        setSelectedVoice(v.id);
                        apiClient.post('/chat/voice', { session_id: chatSessionId, voice: v.id }).catch(() => { });
                      }}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border transition-all ${selectedVoice === v.id
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                        : 'bg-slate-900 text-slate-500 border-slate-800 hover:border-indigo-500 hover:text-white'
                        }`}
                    >
                      <span>{v.emoji}</span>
                      <span>{v.name}</span>
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => {
                    const newId = `session_${Date.now()}`;
                    setChatSessionId(newId);
                    setMessages([{
                      role: 'bot',
                      text: `New conversation started! I'm ${selectedVoice === 'female' ? 'Aria' : 'Orion'}, your health assistant. How can I help you today? 😊`
                    }]);
                  }}
                  className="ml-auto flex items-center gap-2 px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border border-slate-700 text-slate-400 hover:border-emerald-500 hover:text-emerald-400 transition-all bg-slate-900"
                >
                  + New Chat
                </button>
              </div>

              <div className="flex gap-2 flex-wrap mb-2">
                {WELLNESS_CHIPS.map(chip => (
                  <button key={chip.id} onClick={() => handleChipClick(chip)} disabled={chatLoading}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all active:scale-95 disabled:opacity-50 ${activeChip === chip.id
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg'
                      : 'bg-[#0f172a] text-slate-400 border-slate-700 hover:border-indigo-500 hover:text-white'
                      }`}>
                    <span>{chip.icon}</span><span>{chip.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-8 space-y-6 bg-[#0f172a]/50 scroll-smooth">
              {messages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.role === 'bot' && (
                    <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center mr-3 mt-1 shrink-0 shadow-lg shadow-indigo-600/20">
                      <Sparkles size={18} className="text-white" />
                    </div>
                  )}
                  <div className={`max-w-[70%] p-5 rounded-[1.5rem] text-sm leading-relaxed font-medium whitespace-pre-line shadow-sm border ${msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-tr-none border-indigo-500'
                    : (msg.was_medical ? 'bg-indigo-900/40 text-indigo-100 border-indigo-500/30 rounded-tl-none' : 'bg-[#1e293b] text-slate-200 border-slate-800 rounded-tl-none')
                    }`}>
                    {msg.assistant_name && <p className="text-[8px] font-black uppercase tracking-widest mb-1 opacity-50">{msg.assistant_name}</p>}
                    {msg.text}
                    {msg.was_medical && <p className="text-[7px] font-bold uppercase mt-3 opacity-40 border-t border-indigo-500/20 pt-2 text-center">Medical Context — Consult a Doctor</p>}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-start items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shrink-0 animate-pulse">
                    <Sparkles size={18} className="text-white" />
                  </div>
                  <div className="bg-[#1e293b] border border-slate-800 text-slate-400 px-6 py-4 rounded-[1.5rem] rounded-tl-none text-xs font-bold uppercase tracking-widest">
                    AI is thinking...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <div className="p-8 border-t border-slate-800 bg-[#1e293b]">
              <div className="flex gap-3 bg-[#0f172a] p-2 rounded-2xl border border-slate-800 focus-within:border-indigo-500/50 transition-all">
                <button onClick={handleVoiceInput}
                  className={`p-3 rounded-xl transition-all ${isListening ? 'bg-rose-500 text-white animate-pulse' : 'bg-slate-800 text-slate-500 hover:text-white'}`}>
                  {isListening ? <MicOff size={20} /> : <Mic size={20} />}
                </button>
                <input value={inputText} onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !chatLoading) handleSend(); }}
                  className="flex-1 px-3 py-3 outline-none text-white font-bold text-sm bg-transparent placeholder:text-slate-600"
                  placeholder={chatLoading ? 'Coach is typing...' : 'Ask me anything about your health...'}
                  disabled={chatLoading} />
                <button onClick={() => handleSend()} disabled={chatLoading}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-8 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all active:scale-95">
                  {chatLoading ? 'Wait' : 'Send'}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Activity' && (
          <div className="space-y-8">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h2 className="text-3xl font-black text-white uppercase tracking-tight">Activity Analytics</h2>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">AI-powered insights</p>
              </div>
              <div className="flex gap-2 bg-[#1e293b] p-1.5 rounded-2xl border border-slate-800 shadow-sm">
                {['daily', 'weekly', 'monthly'].map(range => (
                  <button key={range}
                    onClick={() => { setAnalysisRange(range); fetchAnalysis(range); }}
                    className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${analysisRange === range ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-white'
                      }`}>
                    {range}
                  </button>
                ))}
              </div>
            </div>

            {analysisLoading ? (
              <div className="flex items-center justify-center h-64 bg-[#1e293b] rounded-[2.5rem] border border-slate-800">
                <div className="text-center">
                  <div className="w-16 h-16 border-4 border-indigo-500/20 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4" />
                  <p className="text-xs font-black text-slate-500 uppercase tracking-widest">Analyzing your patterns...</p>
                </div>
              </div>
            ) : analysisData && (
              <>
                <div className="grid grid-cols-5 gap-4">
                  {[
                    { label: 'Diet', icon: '🥗', key: 'diet', theme: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' },
                    { label: 'Workout', icon: '💪', key: 'workout', theme: 'bg-rose-500/10 text-rose-500 border-rose-500/20' },
                    { label: 'Sleep', icon: '😴', key: 'sleep', theme: 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20' },
                    { label: 'Hydration', icon: '💧', key: 'hydration', theme: 'bg-sky-500/10 text-sky-500 border-sky-500/20' },
                    { label: 'Overall', icon: '❤️', key: 'overall', theme: 'bg-purple-500/10 text-purple-500 border-purple-500/20' },
                  ].map(item => (
                    <div key={item.label} className={`p-6 rounded-[2rem] border text-center ${item.theme}`}>
                      <div className="text-2xl mb-3">{item.icon}</div>
                      <p className="text-[10px] font-black uppercase tracking-widest mb-1 opacity-60">{item.label}</p>
                      <p className="text-3xl font-black">{analysisData.metrics?.[item.key] || 0}</p>
                      <p className="text-[10px] font-bold opacity-40">/100</p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="bg-[#1e293b] rounded-[2.5rem] p-8 border border-slate-800">
                    <h3 className="text-lg font-black text-white uppercase tracking-tight mb-6 flex items-center gap-3">
                      <Zap size={20} className="text-amber-500" /> Weekly Activity
                    </h3>
                    <div className="h-[220px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={weeklyData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#0f172a" />
                          <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 10, fontWeight: 'bold' }} />
                          <Tooltip cursor={{ fill: '#0f172a' }} contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px' }} />
                          <Bar dataKey="steps" fill="#6366f1" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="bg-[#1e293b] rounded-[2.5rem] p-8 border border-slate-800">
                    <h3 className="text-lg font-black text-white uppercase tracking-tight mb-6 flex items-center gap-3">
                      <Moon size={20} className="text-indigo-500" /> Sleep Trends
                    </h3>
                    <div className="h-[220px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={weeklyData}>
                          <defs>
                            <linearGradient id="actSleepGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#818cf8" stopOpacity={0.3} />
                              <stop offset="95%" stopColor="#818cf8" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#0f172a" />
                          <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 10, fontWeight: 'bold' }} />
                          <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px' }} />
                          <Area type="monotone" dataKey="sleep" stroke="#818cf8" strokeWidth={3} fill="url(#actSleepGrad)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  {[
                    { title: '🥗 Diet Plan', content: analysisData.diet_analysis, color: 'text-emerald-500' },
                    { title: '💪 Workout Focus', content: analysisData.workout_analysis, color: 'text-rose-500' },
                    { title: '😴 Sleep Cycles', content: analysisData.sleep_analysis, color: 'text-indigo-500' },
                    { title: '💧 Hydration Needs', content: analysisData.hydration_analysis, color: 'text-sky-500' },
                  ].map(item => (
                    <div key={item.title} className="bg-[#1e293b] rounded-3xl p-8 border border-slate-800">
                      <h4 className={`text-sm font-black uppercase tracking-widest mb-4 ${item.color}`}>{item.title}</h4>
                      <p className="text-sm text-slate-400 font-medium leading-relaxed">{item.content}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'Health Vitals' && (
          <div className="space-y-8">
            <div className="grid grid-cols-6 gap-4">
              {[
                { label: 'Heart Rate', value: vitals.hr, unit: 'bpm', status: realTimeData?.state?.heart || 'normal', color: 'rose', icon: Heart, key: 'hr' },
                { label: 'Stress', value: realTimeData?.scores?.stress || 25, unit: '/100', status: 'Normal', color: 'amber', icon: Zap, key: 'stress' },
                { label: 'Energy', value: realTimeData?.scores?.energy || 90, unit: '/100', status: 'Good', color: 'emerald', icon: Zap, key: 'energy' },
                { label: 'Recovery', value: realTimeData?.scores?.recovery || 85, unit: '/100', status: 'Moderate', color: 'purple', icon: Sparkles, key: 'recovery' },
                { label: 'Steps', value: vitals.steps.toLocaleString(), unit: 'steps', status: realTimeData?.state?.activity || 'low', color: 'sky', icon: Activity, key: 'steps' },
                { label: 'Sleep', value: vitals.sleep, unit: 'hrs', status: realTimeData?.state?.sleep || 'good', color: 'indigo', icon: Moon, key: 'sleep' },
              ].map(stat => (
                <div key={stat.label}
                  onClick={() => setActiveTrendMetric(stat.key === 'hr' || stat.key === 'steps' ? stat.key : activeTrendMetric)}
                  className="bg-[#1e293b] p-5 rounded-3xl border border-slate-800 hover:border-indigo-500/50 transition-all group cursor-pointer">
                  <div className="flex items-center gap-2 mb-4">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${stat.color === 'rose' ? 'bg-rose-500/20 text-rose-500' : stat.color === 'amber' ? 'bg-amber-500/20 text-amber-500' : stat.color === 'emerald' ? 'bg-emerald-500/20 text-emerald-500' : stat.color === 'purple' ? 'bg-purple-500/20 text-purple-500' : stat.color === 'sky' ? 'bg-sky-500/20 text-sky-500' : 'bg-indigo-500/20 text-indigo-500'}`}>
                      <stat.icon size={18} />
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
                  </div>
                  <p className="text-3xl font-black text-white mb-1">
                    {stat.value} <span className="text-xs text-slate-500 font-medium uppercase">{stat.unit}</span>
                  </p>
                  <p className={`text-[10px] font-bold uppercase ${stat.status === 'Normal' || stat.status === 'good' || stat.status === 'high' ? 'text-emerald-500' : stat.status === 'Elevated' || stat.status === 'low' || stat.status === 'insufficient' ? 'text-rose-500' : 'text-amber-500'}`}>
                    {stat.status}
                  </p>
                  <div className="h-8 mt-3 flex items-end gap-0.5 opacity-30 group-hover:opacity-100 transition-opacity">
                    {[40, 70, 45, 90, 65, 80, 50].map((h, i) => (
                      <div key={i} className={`flex-1 rounded-t-sm ${stat.color === 'rose' ? 'bg-rose-500' : stat.color === 'amber' ? 'bg-amber-500' : stat.color === 'emerald' ? 'bg-emerald-500' : stat.color === 'purple' ? 'bg-purple-500' : stat.color === 'sky' ? 'bg-sky-500' : 'bg-indigo-500'}`} style={{ height: `${h}%` }} />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-6 mb-8">
              <div className="col-span-2 bg-[#1e293b] p-8 rounded-[2.5rem] border border-slate-800">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-xl font-bold text-white">Today's Trends</h3>
                  <select className="bg-[#0f172a] text-slate-400 text-xs border border-slate-700 px-3 py-1.5 rounded-lg outline-none">
                    <option>Today</option>
                    <option>Weekly</option>
                  </select>
                </div>
                <div className="h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <XAxis dataKey="time" hide />
                      <YAxis hide />
                      <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', fontSize: '12px' }} />
                      <Area type="monotone" dataKey="hr" stroke="#f43f5e" fill="#f43f5e" fillOpacity={0.1} strokeWidth={3} />
                      <Area type="monotone" dataKey="steps" stroke="#10b981" fill="#10b981" fillOpacity={0.1} strokeWidth={3} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-[#1e293b] p-8 rounded-[2.5rem] border border-slate-800">
                <h3 className="text-xl font-bold text-white mb-6">Health Summary</h3>
                <div className="space-y-4">
                  {(realTimeData?.summary || []).length > 0 ? realTimeData.summary.map((item, i) => (
                    <div key={i} className={`flex items-center gap-4 p-4 rounded-2xl ${item.color} border border-white/5`}>
                      <span className="text-lg">{item.icon}</span>
                      <p className="text-sm font-medium text-slate-300">{item.text}</p>
                    </div>
                  )) : (
                    <div className="flex flex-col items-center justify-center h-48 text-center opacity-50">
                      <CheckCircle2 size={40} className="text-emerald-500 mb-3" />
                      <p className="text-sm font-bold text-slate-400">Your vitals are looking excellent! Keep it up.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-6 mb-8">
              <div className="col-span-2 bg-gradient-to-r from-indigo-600 to-purple-600 p-8 rounded-[2.5rem] relative overflow-hidden group">
                <div className="relative z-10 max-w-[60%]">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-md">
                      <Sparkles size={20} className="text-white" />
                    </div>
                    <h3 className="text-2xl font-bold text-white">AI Wellness Coach</h3>
                  </div>
                  <p className="text-indigo-50 text-lg leading-relaxed mb-6 font-medium">"{aiAnalysis}"</p>
                  <div className="flex gap-2 relative z-20">
                    <input
                      value={mentalInput}
                      onChange={(e) => setMentalInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleMentalChat()}
                      placeholder="Talk to your therapist..."
                      className="flex-1 bg-white/10 border border-white/20 text-white placeholder:text-white/50 px-4 py-3 rounded-xl outline-none focus:bg-white/20 transition-all text-sm"
                    />
                    <button
                      onClick={handleMentalChat}
                      disabled={mentalLoading}
                      className="bg-white text-indigo-600 px-6 py-3 rounded-xl font-bold text-sm hover:shadow-xl transition-all active:scale-95 disabled:opacity-50 shrink-0">
                      {mentalLoading ? '...' : 'Send'}
                    </button>
                  </div>
                </div>
                <div className="absolute right-0 bottom-0 w-1/3 opacity-40 group-hover:opacity-100 transition-opacity pointer-events-none">
                  <div className="w-full h-[250px] bg-indigo-400/20 rounded-full blur-[100px] absolute -right-20 -bottom-20" />
                  <Sparkles className="absolute right-20 top-20 text-white/20" size={100} />
                </div>
              </div>

              <div className="bg-[#1e293b] p-8 rounded-[2.5rem] border border-slate-800 flex flex-col items-center text-center">
                <h3 className="text-xl font-bold text-white mb-8">Risk Status</h3>
                <div className="relative w-48 h-24 mb-10 mx-auto">
                  <div className="absolute inset-0 border-[16px] border-slate-700 rounded-t-full" />
                  <div className={`absolute inset-0 border-[16px] rounded-t-full transition-all duration-1000 origin-bottom ${realTimeData?.state?.riskLevel === 'Low' ? 'border-emerald-500 rotate-[30deg]' :
                    realTimeData?.state?.riskLevel === 'Moderate' ? 'border-amber-500 rotate-[90deg]' : 'border-rose-500 rotate-[150deg]'
                    }`} />
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 text-center w-full translate-y-4">
                    <p className={`text-3xl font-black ${realTimeData?.state?.riskLevel === 'Low' ? 'text-emerald-500' : realTimeData?.state?.riskLevel === 'Moderate' ? 'text-amber-500' : 'text-rose-500'}`}>
                      {realTimeData?.state?.riskLevel || 'Low'}
                    </p>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">
                      {realTimeData?.state?.riskLevel === 'Low' ? 'You are in great shape!' : 'Focus on improving habits'}
                    </p>
                  </div>
                </div>
                <div className="flex justify-between w-full mt-auto px-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                  <span>Low</span>
                  <span>High</span>
                </div>
              </div>
            </div>

            <div className="bg-[#1e293b] rounded-[2.5rem] border border-slate-800 overflow-hidden mb-8">
              <div className="flex border-b border-slate-800">
                {['diet', 'exercise', 'sleep', 'hydration'].map(tab => (
                  <button key={tab} onClick={() => setActiveRecTab(tab)}
                    className={`flex-1 py-5 text-sm font-bold capitalize flex items-center justify-center gap-2 transition-all ${activeRecTab === tab ? 'bg-[#0f172a] text-emerald-400 border-b-4 border-emerald-400' : 'text-slate-500 hover:text-slate-300'
                      }`}>
                    {tab === 'diet' && '🥗'}
                    {tab === 'exercise' && '💪'}
                    {tab === 'sleep' && '🌙'}
                    {tab === 'hydration' && '💧'}
                    {tab}
                  </button>
                ))}
              </div>
              <div className="p-10 grid grid-cols-3 gap-10">
                <div className="col-span-2 flex gap-10">
                  <div className="flex-1">
                    <h4 className="text-xl font-bold text-white mb-6 capitalize">
                      {activeRecTab} {scannedFood ? 'Details' : 'Recommendation'}
                    </h4>
                    <div className="space-y-4">
                      {scannedFood && activeRecTab === 'diet' ? (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-white font-black text-lg">🍽 {scannedFood.detected}</p>
                            <span className={`text-[9px] font-black px-3 py-1 rounded-full uppercase ${scannedFood.verdict === 'excellent' ? 'bg-emerald-500/20 text-emerald-400' :
                              scannedFood.verdict === 'good' ? 'bg-sky-500/20 text-sky-400' :
                                scannedFood.verdict === 'avoid' ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
                              }`}>{scannedFood.verdict_label}</span>
                          </div>
                          <div className="grid grid-cols-4 gap-2">
                            {[
                              { label: 'Calories', value: scannedFood.nutrition?.calories + ' kcal', color: 'text-amber-400' },
                              { label: 'Protein', value: scannedFood.nutrition?.protein + 'g', color: 'text-emerald-400' },
                              { label: 'Carbs', value: scannedFood.nutrition?.carbs + 'g', color: 'text-sky-400' },
                              { label: 'Fat', value: scannedFood.nutrition?.fat + 'g', color: 'text-rose-400' },
                            ].map(m => (
                              <div key={m.label} className="bg-[#0f172a] p-2 rounded-xl border border-slate-800 text-center">
                                <p className="text-[8px] text-slate-500 font-bold uppercase">{m.label}</p>
                                <p className={`text-xs font-black ${m.color}`}>{m.value}</p>
                              </div>
                            ))}
                          </div>
                          {scannedFood.benefits?.length > 0 && (
                            <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-3">
                              <p className="text-[9px] font-black text-emerald-400 uppercase tracking-widest mb-1">✅ Benefits</p>
                              {scannedFood.benefits.slice(0, 3).map((b, i) => <p key={i} className="text-[9px] text-slate-300">• {b}</p>)}
                            </div>
                          )}
                          {scannedFood.concerns?.length > 0 && (
                            <div className="bg-rose-500/5 border border-rose-500/20 rounded-xl p-3">
                              <p className="text-[9px] font-black text-rose-400 uppercase tracking-widest mb-1">⚠ Watch Out</p>
                              {scannedFood.concerns.slice(0, 3).map((c, i) => <p key={i} className="text-[9px] text-slate-300">• {c}</p>)}
                            </div>
                          )}
                          {scannedFood.tips?.length > 0 && (
                            <p className="text-[9px] text-indigo-300 italic border-t border-slate-800 pt-2">💡 {scannedFood.tips[0]}</p>
                          )}
                        </div>
                      ) : (
                        (() => {
                          let recString = healthData?.recommendations?.[activeRecTab];
                          if (!recString) {
                            const condition = userProfile?.conditions?.toLowerCase() || '';
                            if (activeRecTab === 'diet') {
                              recString = condition.includes('diabetes') ? 'Focus on low glycemic index foods. Avoid refined sugars. Increase dietary fiber.' :
                                condition.includes('hypertension') ? 'Adopt a low-sodium diet like DASH. Eat more potassium-rich fruits and vegetables.' :
                                  'Maintain a balanced diet with proper macronutrients and fresh vegetables.';
                            } else if (activeRecTab === 'exercise') {
                              recString = condition.includes('hypertension') ? 'Engage in light to moderate aerobic exercises. Avoid heavy weightlifting that spikes blood pressure.' :
                                condition.includes('asthma') ? 'Prefer low-intensity indoor exercises or swimming. Always warm up properly.' :
                                  'Aim for at least 30 minutes of moderate activity or 10,000 steps daily.';
                            } else if (activeRecTab === 'sleep') {
                              recString = condition.includes('diabetes') ? 'Aim for 7-8 hours to help regulate blood sugar levels and insulin sensitivity.' :
                                'Ensure 7-8 hours of uninterrupted sleep for optimal physical and mental recovery.';
                            } else if (activeRecTab === 'hydration') {
                              recString = condition.includes('hypertension') ? 'Drink adequate water but avoid excessive salt. Maintain a steady fluid intake.' :
                                'Drink at least 2.5L of water daily. Increase intake if exercising or in hot weather.';
                            }
                          }
                          return (recString.split('.') || []).map((rec, i) => rec.trim().length > 5 && (
                            <div key={i} className="flex items-center gap-3">
                              <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0">
                                <CheckCircle2 size={12} />
                              </div>
                              <p className="text-slate-400 text-sm font-bold">{rec.trim()}</p>
                            </div>
                          ));
                        })()
                      )}
                      {!scannedFood && !healthData?.recommendations?.[activeRecTab] && !userProfile?.conditions && (
                        <p className="text-slate-600 text-sm font-bold uppercase tracking-widest">Analyzing your health data...</p>
                      )}
                    </div>
                  </div>
                  <div
                    className="flex-shrink-0 w-48 h-48 bg-slate-800 rounded-3xl overflow-hidden shadow-2xl border border-slate-700 relative cursor-pointer group"
                    onClick={() => handleAction('meal')}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent z-10" />
                    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 bg-black/50 transition-opacity">
                      <Camera size={32} className="text-white mb-2" />
                      <span className="text-xs font-black text-white uppercase tracking-widest">Scan Food</span>
                    </div>
                    {lastMealImage
                      ? <img src={lastMealImage} alt="Captured Meal" className="w-full h-full object-cover" />
                      : <img src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80" alt="Rec" className="w-full h-full object-cover" />
                    }
                    {scannedFood && (
                      <div className="absolute bottom-2 left-2 right-2 z-20 text-center">
                        <p className="text-[9px] text-white font-black bg-black/50 rounded-lg px-2 py-0.5">{scannedFood.detected}</p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="bg-[#0f172a] p-8 rounded-3xl border border-slate-800 text-center flex flex-col items-center">
                  <h4 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6">Today's Calories</h4>
                  <div className="relative w-40 h-40 mb-4">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="80" cy="80" r="70" stroke="currentColor" strokeWidth="12" fill="transparent" className="text-slate-800" />
                      <circle cx="80" cy="80" r="70" stroke="currentColor" strokeWidth="12" fill="transparent" strokeDasharray="440" strokeDashoffset={440 - (440 * (scannedFood?.nutrition?.calories || 1350)) / 2000} className="text-emerald-500" strokeLinecap="round" />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <p className="text-3xl font-black text-white">{(scannedFood?.nutrition?.calories || 1350).toLocaleString()}</p>
                      <p className="text-[10px] text-slate-500 font-bold">kcal</p>
                    </div>
                  </div>
                  <p className="text-xs font-bold text-slate-500">Goal: 2,000 kcal</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 pb-20">
              <div className="bg-[#1e293b] p-8 rounded-[2.5rem] border border-slate-800 flex items-center gap-8">
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                    <Droplets size={20} className="text-sky-400" /> Hydration Tracker
                  </h3>
                  <p className="text-slate-400 text-sm mb-4"><span className="text-white font-black">{vitals.hydration} L</span> / {targetHydration} L</p>
                  <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden mb-4">
                    <div className="h-full bg-sky-500 shadow-[0_0_15px_rgba(14,165,233,0.5)] transition-all duration-500" style={{ width: `${Math.min(100, (vitals.hydration / targetHydration) * 100)}%` }} />
                  </div>
                  <div className="flex justify-between items-center">
                    <p className="text-xs font-bold text-slate-500">{Math.round((vitals.hydration / targetHydration) * 100)}% of daily goal</p>
                    <div className="flex gap-2">
                      <button onClick={() => setTargetHydration(t => Math.max(1, t - 0.5))} className="w-8 h-8 bg-[#0f172a] border border-slate-700 rounded-lg flex items-center justify-center text-slate-300 hover:text-white">-</button>
                      <button onClick={() => handleAction('water')} className="w-8 h-8 bg-[#0f172a] border border-slate-700 rounded-lg flex items-center justify-center text-slate-300 hover:text-white">+</button>
                    </div>
                  </div>
                </div>
                <div className="w-24 h-32 bg-[#0f172a] rounded-2xl border border-slate-700 flex flex-col items-center justify-center gap-2 relative overflow-hidden">
                  <div className="absolute bottom-0 w-full bg-sky-500/20 transition-all duration-500" style={{ height: `${Math.min(100, (vitals.hydration / targetHydration) * 100)}%` }} />
                  <Droplets size={32} className="text-sky-500 relative z-10" />
                </div>
              </div>

              <div className="bg-[#1e293b] p-8 rounded-[2.5rem] border border-slate-800">
                <h3 className="text-xl font-bold text-white mb-6">Quick Actions</h3>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { label: 'Log Water', icon: Droplets, color: 'text-sky-400', type: 'water' },
                    { label: 'Log Meal', icon: '🥗', color: 'text-emerald-400', type: 'meal' },
                    { label: workoutActive ? `Stop Workout (${Math.floor(workoutSeconds / 60)}m ${workoutSeconds % 60}s)` : 'Log Workout', icon: Activity, color: workoutActive ? 'text-rose-500' : 'text-rose-400', type: 'workout' },
                    { label: 'Log Sleep', icon: '😴', color: 'text-indigo-400', type: 'sleep' },
                  ].map(item => (
                    <button key={item.type} onClick={() => handleAction(item.type)}
                      className={`flex items-center gap-4 p-4 rounded-2xl bg-[#0f172a] border border-slate-800 hover:border-slate-600 transition-all group ${item.type === 'workout' && workoutActive ? 'border-rose-500/50 bg-rose-500/5' : ''}`}>
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-slate-800 group-hover:bg-slate-700 ${item.color}`}>
                        {typeof item.icon === 'string' ? <span className="text-lg">{item.icon}</span> : <item.icon size={18} />}
                      </div>
                      <div className="text-left">
                        <p className="text-xs font-black text-white uppercase tracking-tight">{item.label}</p>
                        <p className="text-[10px] text-slate-500 font-bold uppercase">{item.type === 'sleep' ? `${sleepTimes.bed}-${sleepTimes.wake}` : 'Quick Entry'}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Health records' && (
          <div className="health-records-container">

            <div className="health-header">
              <h2>Health Records</h2>
              <p>Your personal wellness & medical history</p>
            </div>

            {/* Summary Cards */}
            <div className="records-grid">

              <div className="record-card">
                <h3>Heart Rate</h3>
                <p className="record-value">72 BPM</p>
                <span className="record-status normal">
                  Normal
                </span>
              </div>

              <div className="record-card">
                <h3>Sleep</h3>
                <p className="record-value">7.5 hrs</p>
                <span className="record-status good">
                  Good
                </span>
              </div>

              <div className="record-card">
                <h3>Hydration</h3>
                <p className="record-value">2.1 L</p>
                <span className="record-status moderate">
                  Moderate
                </span>
              </div>

              <div className="record-card">
                <h3>Steps</h3>
                <p className="record-value">8,420</p>
                <span className="record-status active">
                  Active
                </span>
              </div>

            </div>

            {/* Recent Records */}
            <div className="records-table-section">

              <h3>Recent Records</h3>

              <table className="records-table">

                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Heart Rate</th>
                    <th>Sleep</th>
                    <th>Hydration</th>
                    <th>Steps</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>

                  <tr>
                    <td>15 May 2026</td>
                    <td>72 BPM</td>
                    <td>7.5 hrs</td>
                    <td>2.1 L</td>
                    <td>8420</td>
                    <td>
                      <span className="status-pill healthy">
                        Healthy
                      </span>
                    </td>
                  </tr>

                  <tr>
                    <td>14 May 2026</td>
                    <td>88 BPM</td>
                    <td>6 hrs</td>
                    <td>1.4 L</td>
                    <td>5200</td>
                    <td>
                      <span className="status-pill warning">
                        Improve Hydration
                      </span>
                    </td>
                  </tr>

                  <tr>
                    <td>13 May 2026</td>
                    <td>76 BPM</td>
                    <td>8 hrs</td>
                    <td>2.5 L</td>
                    <td>10300</td>
                    <td>
                      <span className="status-pill healthy">
                        Excellent
                      </span>
                    </td>
                  </tr>

                </tbody>

              </table>

            </div>

            {/* AI Insights */}
            <div className="ai-insights-card">

              <h3>AI Wellness Insights</h3>

              <ul>
                <li>
                  Your hydration has improved over the last 3 days.
                </li>

                <li>
                  Sleep consistency is helping maintain stable heart rate.
                </li>

                <li>
                  Try increasing daily movement to consistently reach 10k steps.
                </li>
              </ul>

            </div>

          </div>
        )}

        {activeTab === 'Lab Reports' && (
          <div className="space-y-8">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h2 className="text-3xl font-black text-white uppercase tracking-tight">Lab Reports & Analysis</h2>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">Real-time medical device connectivity</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-8">
              <div className="bg-[#1e293b] rounded-[2.5rem] p-10 border border-slate-800 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6">
                  <span className="flex items-center gap-2 px-4 py-2 rounded-full bg-rose-500/10 text-rose-500 text-[10px] font-black uppercase tracking-widest border border-rose-500/20">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" /> Waiting for Hardware
                  </span>
                </div>
                <h3 className="text-2xl font-black text-white uppercase mb-6 flex items-center gap-3">
                  <Activity className="text-rose-500" /> Live ECG Stream
                </h3>
                <div className="h-48 bg-[#0f172a] rounded-3xl border border-slate-800 flex flex-col items-center justify-center text-center p-8">
                  <Activity size={48} className="text-slate-700 mb-4 opacity-20" />
                  <p className="text-slate-500 font-bold text-sm">Connect your edge device via WebSocket to visualize real-time heart electrical activity.</p>
                </div>
                <button className="mt-8 w-full py-4 rounded-2xl bg-slate-800 text-slate-400 font-bold uppercase text-xs tracking-widest border border-slate-700 cursor-not-allowed">
                  Pair New Device
                </button>
              </div>
              <div className="bg-[#1e293b] rounded-[2.5rem] p-10 border border-slate-800 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6">
                  <span className="flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 text-indigo-500 text-[10px] font-black uppercase tracking-widest border border-indigo-500/20">
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" /> Standby
                  </span>
                </div>
                <h3 className="text-2xl font-black text-white uppercase mb-6 flex items-center gap-3">
                  <Thermometer className="text-indigo-500" /> BP Monitor
                </h3>
                <div className="h-48 bg-[#0f172a] rounded-3xl border border-slate-800 flex flex-col items-center justify-center text-center p-8">
                  <TrendingUp size={48} className="text-slate-700 mb-4 opacity-20" />
                  <p className="text-slate-500 font-bold text-sm">Automated Blood Pressure analysis module. Syncing with Google Health Connect in future versions.</p>
                </div>
                <button className="mt-8 w-full py-4 rounded-2xl bg-slate-800 text-slate-400 font-bold uppercase text-xs tracking-widest border border-slate-700 cursor-not-allowed">
                  Calibrate Sensors
                </button>
              </div>
            </div>
            <div className="bg-gradient-to-r from-sky-600 to-indigo-700 p-10 rounded-[2.5rem] flex items-center justify-between text-white shadow-2xl">
              <div className="max-w-xl">
                <h3 className="text-2xl font-black uppercase mb-4">Future Integration: Google Health Connect</h3>
                <p className="text-indigo-50 font-medium leading-relaxed">
                  We are building a bridge to sync your medical history, prescriptions, and lab results directly from Google Health. This will allow the AI Wellness Coach to provide even more precise medical advice.
                </p>
              </div>
              <div className="w-20 h-20 bg-white/20 rounded-[2rem] flex items-center justify-center backdrop-blur-md">
                <Search size={32} />
              </div>
            </div>

            <div className="bg-[#1e293b] p-8 rounded-[2.5rem] border border-slate-800 mt-6">
              <h3 className="text-sm font-black text-emerald-400 uppercase tracking-widest mb-6">Device Integration Ecosystem</h3>
              {!integrations ? (
                <div className="flex flex-col items-center justify-center py-10">
                  <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                  <p className="text-slate-500 font-medium text-sm mt-4 uppercase tracking-widest font-black">Syncing supported devices...</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {Object.entries(integrations).map(([category, devices]) => (
                    <div key={category} className="bg-[#0f172a]/50 backdrop-blur-md border border-slate-800/50 p-6 rounded-3xl hover:border-indigo-500/30 transition-all group">
                      <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
                        <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em]">{category.replace('_', ' ')}</h4>
                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.6)]" />
                      </div>
                      <div className="space-y-4">
                        {devices.map((device, idx) => (
                          <div key={idx} className="flex justify-between items-start gap-3">
                            <div className="flex-1">
                              <p className="text-white text-xs font-black tracking-tight mb-0.5 group-hover:text-indigo-200 transition-colors">{device.name}</p>
                              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-tighter">{device.protocol}</p>
                            </div>
                            <span className="shrink-0 text-[7px] font-black uppercase px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-400 border border-slate-700 group-hover:bg-indigo-500/10 group-hover:text-indigo-400 group-hover:border-indigo-500/20 transition-all">
                              {device.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'Health Analysis' && (
          <div className="space-y-8">
            <canvas ref={analysisCanvasRef} className="hidden" />
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-black text-white uppercase tracking-tight">Advanced Health Analysis</h2>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">HRV Engine & Signal Processing</p>
              </div>
              <div className="bg-indigo-600/10 border border-indigo-500/20 px-6 py-3 rounded-2xl flex items-center gap-3">
                <Activity className="text-indigo-500" />
                <span className="text-xs font-black text-white uppercase tracking-widest">
                  Signal: {isScanningAnalysis ? 'Active' : 'Ready'}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-8">
              <div className="col-span-2 bg-[#1e293b] rounded-[2.5rem] border border-slate-800 p-10 relative overflow-hidden">
                <h3 className="text-xl font-bold text-white mb-8">Webcam Pulse Scanner (PPG)</h3>
                <div className="aspect-video bg-slate-900 rounded-3xl border-2 border-dashed border-slate-700 flex flex-col items-center justify-center relative group overflow-hidden">
                  {cameraError && (
                    <div className="absolute inset-0 bg-rose-500/10 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-10">
                      <p className="text-rose-500 font-black uppercase text-xs mb-2">Camera Access Failed</p>
                      <p className="text-white text-sm font-bold">{cameraError}</p>
                      <button onClick={() => setCameraError(null)} className="mt-4 text-[10px] font-black text-rose-500 uppercase tracking-widest underline">Dismiss</button>
                    </div>
                  )}
                  <video ref={analysisVideoRef} className={`w-full h-full object-cover ${isScanningAnalysis ? 'opacity-50 grayscale' : 'hidden'}`} playsInline muted autoPlay />
                  {isScanningAnalysis ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-10 bg-black/40 backdrop-blur-sm">
                      <div className="w-24 h-24 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin mb-6" />
                      <p className="text-xl font-black text-white uppercase tracking-widest mb-2">Analyzing Pulse</p>
                      <p className="text-xs text-indigo-300 font-bold uppercase mb-8">
                        Keep perfectly still — {Math.max(0, Math.round((100 - analysisProgress) * 0.10))}s remaining
                      </p>
                      <div className="w-full max-w-md h-3 bg-white/10 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${analysisProgress}%` }} />
                      </div>
                      <button onClick={stopAnalysisCamera} className="mt-6 text-[10px] font-black text-slate-400 uppercase tracking-widest underline hover:text-white">Cancel Scan</button>
                    </div>
                  ) : !cameraError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <Camera size={48} className="text-slate-700 mb-4 group-hover:text-indigo-500 transition-colors" />
                      <p className="text-slate-500 font-bold text-sm max-w-xs text-center">Place your finger on the camera or center your face for PPG analysis.</p>
                      <button onClick={startAnalysisCamera} className="mt-8 px-8 py-3 bg-indigo-600 text-white rounded-xl font-black uppercase text-xs tracking-widest hover:shadow-xl active:scale-95 transition-all relative z-10">
                        Start Heart Scan
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-6">
                <div className="bg-[#1e293b] p-8 rounded-3xl border border-slate-800">
                  <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-6">HRV Metrics</h4>
                  <div className="space-y-6">
                    {[
                      { label: 'SDNN', value: hrvResult?.sdnn || '--', desc: 'Stress Resilience', color: 'text-emerald-500' },
                      { label: 'RMSSD', value: hrvResult?.rmssd || '--', desc: 'Recovery State', color: 'text-indigo-500' },
                      { label: 'pNN50', value: hrvResult?.pnn50 || '--', desc: 'Vagus Tone', color: 'text-sky-500' },
                    ].map(m => (
                      <div key={m.label} className="flex items-center justify-between">
                        <div>
                          <p className="text-lg font-black text-white">{m.label}</p>
                          <p className="text-[10px] text-slate-500 font-bold uppercase">{m.desc}</p>
                        </div>
                        <p className={`text-2xl font-black ${m.color}`}>{m.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-gradient-to-br from-rose-500/10 to-transparent p-8 rounded-3xl border border-rose-500/10">
                  <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest mb-2">Health Alert</p>
                  <p className="text-xs text-slate-400 font-bold leading-relaxed">HRV Analysis requires a steady signal. Ensure good lighting for facial detection.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Skin Health' && (
          <div className="space-y-8">
            <canvas ref={skinCanvasRef} className="hidden" />
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-black text-white uppercase tracking-tight">AI Skin Analysis</h2>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">Dermatological AI Assessment</p>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-6">
              <div className="col-span-1 bg-[#1e293b] p-8 rounded-[2.5rem] border border-slate-800 flex flex-col items-center">
                <div className="w-full aspect-square bg-slate-900 rounded-3xl border-2 border-dashed border-slate-700 flex flex-col items-center justify-center mb-6 overflow-hidden relative">
                  <video ref={skinVideoRef} className={`w-full h-full object-cover ${isScanningSkin ? 'block' : 'hidden'}`} playsInline muted autoPlay style={{ transform: 'scaleX(-1)' }} />
                  {isScanningSkin && (
                    <>
                      <div className="absolute inset-0 border-4 border-indigo-500 animate-pulse pointer-events-none rounded-3xl" />
                      <div className="absolute bottom-4 left-0 right-0 text-center">
                        <p className="text-[10px] font-black text-white bg-indigo-600 px-3 py-1 rounded-full inline-block uppercase tracking-widest">
                          {skinCameraReady ? 'Ready — click Analyze Now' : 'Starting camera...'}
                        </p>
                      </div>
                    </>
                  )}
                  {!isScanningSkin && <Camera size={32} className="text-slate-700" />}
                </div>
                <button onClick={isScanningSkin ? captureSkin : startSkinCamera} disabled={isScanningSkin && !skinCameraReady}
                  className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:shadow-xl active:scale-95 transition-all disabled:opacity-50 disabled:cursor-wait">
                  {isScanningSkin ? (skinCameraReady ? 'Analyze Now' : 'Starting...') : 'Enable Camera'}
                </button>
                {isScanningSkin && (
                  <button onClick={stopSkinCamera} className="mt-3 text-[10px] font-black text-slate-500 uppercase tracking-widest underline hover:text-white w-full text-center">Cancel</button>
                )}
              </div>
              <div className="col-span-3 grid grid-cols-3 gap-6">
                {[
                  { label: 'Fatigue Signs', value: skinAnalysisResult?.fatigue_level || 'Pending', icon: Moon, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
                  { label: 'Redness/Inflammation', value: skinAnalysisResult?.redness || 'Pending', icon: Zap, color: 'text-amber-500', bg: 'bg-amber-500/10' },
                  { label: 'Skin Texture', value: skinAnalysisResult?.skin_texture || 'Pending', icon: Droplets, color: 'text-sky-500', bg: 'bg-sky-500/10' },
                  { label: 'Acne Detection', value: skinAnalysisResult?.acne_detected ? 'Detected' : (skinAnalysisResult ? 'Clear' : 'Pending'), icon: Sparkles, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
                  { label: 'Dark Circles', value: skinAnalysisResult?.dark_circles || 'Pending', icon: Moon, color: 'text-rose-500', bg: 'bg-rose-500/10' },
                  { label: 'Wellness Risk', value: skinAnalysisResult?.wellness_risk || 'Pending', icon: Heart, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
                ].map(card => (
                  <div key={card.label} className="bg-[#1e293b] p-6 rounded-3xl border border-slate-800">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${card.bg} ${card.color}`}>
                      <card.icon size={20} />
                    </div>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">{card.label}</p>
                    <p className={`text-xl font-black ${card.color}`}>{card.value}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-[#1e293b] p-10 rounded-[2.5rem] border border-slate-800">
              <h3 className="text-xl font-bold text-white mb-6">Dermatological Insight</h3>
              <div className="flex gap-10 items-center">
                <div className="w-32 h-32 bg-indigo-600/20 rounded-full flex items-center justify-center shrink-0">
                  <Sparkles size={48} className="text-indigo-500" />
                </div>
                <p className="text-slate-400 font-bold leading-relaxed">
                  {skinAnalysisResult?.recommendation || 'Our AI models (MobileNet + TensorFlow) analyze sub-visual patterns in your skin to detect early signs of fatigue and dehydration. Regular scans help build a wellness timeline.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Profile' && (
          <div className="space-y-8">
            <h2 className="text-3xl font-black text-white uppercase tracking-tight">My Profile</h2>
            {userProfile ? (
              <><div className="grid grid-cols-2 gap-6">
                <div className="bg-[#1e293b] p-8 rounded-[2rem] border border-slate-800">
                  <h3 className="text-sm font-black text-indigo-400 uppercase tracking-widest mb-4">Personal Details</h3>
                  <div className="space-y-4">
                    <div>
                      <p className="text-[10px] text-indigo-400 uppercase tracking-widest font-black mb-1">Medical ID / Patient ID</p>
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-400 font-mono font-black text-sm select-all bg-[#0f172a] px-3 py-1.5 rounded-xl border border-slate-800">
                          {patientId.toUpperCase()}
                        </span>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(patientId);
                            alert('Medical ID copied!');
                          }}
                          className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] uppercase rounded-lg border border-slate-700 active:scale-95 transition-all"
                        >
                          📋 Copy
                        </button>
                      </div>
                    </div>
                    <div><p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Name</p><p className="text-white font-bold">{userProfile.name || 'Not Provided'}</p></div>
                    <div><p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Age & Gender</p><p className="text-white font-bold">{userProfile.age} | {userProfile.gender}</p></div>
                    <div><p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Blood Group</p><p className="text-rose-400 font-black">{userProfile.blood_group || 'O+'}</p></div>
                    <div><p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Contact</p><p className="text-white font-bold">{userProfile.email || 'N/A'} <br /> {userProfile.phone_number || 'N/A'}</p></div>
                  </div>
                </div>
                <div className="bg-[#1e293b] p-8 rounded-[2rem] border border-slate-800">
                  <h3 className="text-sm font-black text-emerald-400 uppercase tracking-widest mb-4">Health & Lifestyle</h3>
                  <div className="space-y-4">
                    <div><p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Conditions & Allergies</p><p className="text-white font-bold">{userProfile.conditions || 'None'} | {userProfile.allergies || 'None'}</p></div>
                    <div><p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Family History</p><p className="text-white font-bold">{userProfile.family_history || 'None'}</p></div>
                    <div><p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Activity Level</p><p className="text-white font-bold">{userProfile.activity}</p></div>
                    <div><p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Diet</p><p className="text-white font-bold">{userProfile.cuisine} ({userProfile.restrictions})</p></div>
                  </div>
                </div>
                <div className="bg-[#1e293b] p-8 rounded-[2rem] border border-slate-800">
                  <h3 className="text-sm font-black text-amber-400 uppercase tracking-widest mb-4">Location</h3>
                  <div className="space-y-4">
                    <div><p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Address</p><p className="text-white font-bold">{userProfile.city}, {userProfile.state}<br />{userProfile.country} - {userProfile.pincode}</p></div>
                  </div>
                </div>
                <div className="bg-[#1e293b] p-8 rounded-[2rem] border border-slate-800">
                  <h3 className="text-sm font-black text-rose-400 uppercase tracking-widest mb-4">Emergency Contact</h3>
                  <div className="space-y-4">
                    <div><p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Name & Relation</p><p className="text-white font-bold">{userProfile.emergency_contact_name || 'N/A'} ({userProfile.relationship || 'N/A'})</p></div>
                    <div><p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Phone</p><p className="text-white font-bold">{userProfile.emergency_contact_phone || 'N/A'}</p></div>
                  </div>
                </div>
              </div><div className="bg-[#1e293b] p-8 rounded-[2rem] border border-slate-800 mt-6">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-sm font-black text-indigo-400 uppercase tracking-widest">Medical Reports</h3>
                    <div>
                      <input type="file" id="reportUpload" className="hidden" accept=".pdf,image/*,.docx" onChange={handleFileUpload} disabled={uploadLoading} />
                      <label htmlFor="reportUpload" className={`cursor-pointer px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${uploadLoading ? 'bg-slate-800 text-slate-500' : 'bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400'}`}>
                        {uploadLoading ? "Analyzing..." : "+ Upload Report"}
                      </label>
                    </div>
                  </div>
                  {(!userProfile?.reports || userProfile.reports.length === 0) ? (
                    <p className="text-slate-500 font-medium text-sm text-center py-4">No medical reports uploaded yet.</p>
                  ) : (
                    <div className="space-y-4">
                      {userProfile.reports.map((report, idx) => (
                        <div key={idx} className="bg-[#0f172a] border border-slate-800 p-4 rounded-2xl flex flex-col gap-3">
                          <div className="flex justify-between items-center">
                            <p className="text-white font-bold">{report.original_name}</p>
                            <p className="text-xs text-slate-500 font-bold">{new Date(report.timestamp).toLocaleDateString()}</p>
                          </div>
                          <p className="text-slate-400 text-sm leading-relaxed border-t border-slate-800/50 pt-3">{report.analysis}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="bg-[#1e293b] p-10 rounded-[2rem] border border-slate-800 text-center">
                <p className="text-slate-400 font-bold mb-4">Your profile is not setup yet.</p>
                <button onClick={() => setIsFirstTimeUser(true)} className="px-6 py-3 bg-indigo-600 text-white rounded-2xl text-sm font-black uppercase tracking-widest">Setup Profile</button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'Health Checkup' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-black text-white uppercase tracking-tight">Daily Health Checkup</h2>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">AI-Powered Risk Assessment & Emergency Guard</p>
              </div>
              <div className="bg-rose-600/10 border border-rose-500/20 px-6 py-3 rounded-2xl flex items-center gap-3">
                <ShieldAlert className="text-rose-500" />
                <span className="text-xs font-black text-rose-500 uppercase tracking-widest">Emergency System Active</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-[#1e293b] p-10 rounded-[2.5rem] border border-slate-800 shadow-2xl relative overflow-hidden">
                <div className="relative z-10">
                  <h3 className="text-xl font-bold text-white mb-8 flex items-center gap-3">
                    <Activity className="text-indigo-500" /> Input Today's Vitals
                  </h3>
                  <div className="grid grid-cols-2 gap-6">
                    {[
                      { key: 'hr', label: 'Heart Rate', unit: 'bpm', icon: Heart, color: 'text-rose-500' },
                      { key: 'spo2', label: 'SpO2', unit: '%', icon: Zap, color: 'text-sky-500' },
                      { key: 'bp_sys', label: 'BP (Systolic)', unit: 'mmHg', icon: Thermometer, color: 'text-amber-500' },
                      { key: 'bp_dia', label: 'BP (Diastolic)', unit: 'mmHg', icon: Thermometer, color: 'text-amber-500' },
                      { key: 'temp', label: 'Temperature', unit: '°C', icon: Thermometer, color: 'text-emerald-500' },
                      { key: 'rr', label: 'Respiration', unit: 'br/min', icon: Activity, color: 'text-indigo-500' },
                      { key: 'glucose', label: 'Glucose', unit: 'mg/dL', icon: Droplets, color: 'text-rose-400' },
                      { key: 'sleep_hours', label: 'Sleep', unit: 'hrs', icon: Moon, color: 'text-indigo-400' },
                      { key: 'steps', label: 'Steps', unit: 'steps', icon: Activity, color: 'text-emerald-400' },
                      { key: 'hydration_liters', label: 'Hydration', unit: 'L', icon: Droplets, color: 'text-sky-400' },
                    ].map(field => (
                      <div key={field.key} className="space-y-2">
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                          <field.icon size={12} className={field.color} /> {field.label}
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            value={sosData[field.key]}
                            onChange={(e) => setSosData({ ...sosData, [field.key]: parseFloat(e.target.value) })}
                            className="w-full bg-[#0f172a] border border-slate-800 rounded-xl px-4 py-3 text-white font-bold outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                          />
                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-600 uppercase">{field.unit}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={(e) => submitSOS(e)}
                    disabled={isSosLoading}
                    className={`mt-10 w-full py-5 rounded-[1.5rem] font-black uppercase text-sm tracking-[0.2em] transition-all flex items-center justify-center gap-3 ${isSosLoading ? 'bg-slate-800 text-slate-500 cursor-wait' : 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white hover:shadow-[0_0_30px_rgba(79,70,229,0.4)] active:scale-95'}`}
                  >
                    {isSosLoading ? 'Analyzing Signals...' : 'Run Risk Analysis'}
                  </button>
                </div>
                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-600/5 blur-[100px] -mr-32 -mt-32 rounded-full" />
              </div>

              <div className="space-y-6">
                {!sosResult ? (
                  <div className="bg-[#1e293b]/50 border-2 border-dashed border-slate-800 rounded-[2.5rem] p-10 h-full flex flex-col items-center justify-center text-center opacity-50">
                    <ShieldAlert size={64} className="text-slate-700 mb-6" />
                    <p className="text-slate-500 font-bold max-w-xs">Submit your vitals to generate a real-time risk report and activate emergency guard.</p>
                  </div>
                ) : (
                  <div className={`p-10 rounded-[2.5rem] border shadow-2xl animate-in zoom-in duration-500 ${sosResult.emergency?.emergency ? 'bg-rose-600/10 border-rose-500/30' : 'bg-[#1e293b] border-slate-800'}`}>
                    <div className="flex items-center justify-between mb-8">
                      <h3 className="text-xl font-bold text-white uppercase tracking-tight">Assessment Result</h3>
                      <span className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest border ${sosResult.risk_score > 60 ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'}`}>
                        Risk Score: {sosResult.risk_score}%
                      </span>
                    </div>

                    <div className="space-y-6">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-[#0f172a] p-5 rounded-3xl border border-slate-800">
                          <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2">Recommended Care</p>
                          <p className="text-sm font-black text-white flex items-center gap-2">
                            <ShieldAlert size={14} className="text-indigo-500" /> {sosResult.doctor}
                          </p>
                        </div>
                        <div className="bg-[#0f172a] p-5 rounded-3xl border border-slate-800">
                          <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2">Analysis Time</p>
                          <p className="text-sm font-black text-slate-400">{new Date(sosResult.last_updated).toLocaleTimeString()}</p>
                        </div>
                      </div>

                      <div className="bg-[#0f172a] p-6 rounded-3xl border border-slate-800">
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4 border-b border-slate-800 pb-2">Analyzed Vitals Snapshot</p>
                        <div className="grid grid-cols-3 gap-4">
                          {Object.entries(sosResult.vitals || {}).filter(([k]) => k !== 'user_id').map(([key, val]) => (
                            <div key={key}>
                              <p className="text-[8px] font-black text-slate-600 uppercase tracking-tighter">{key.replace('_', ' ')}</p>
                              <p className="text-xs font-bold text-indigo-200">{val}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Critical Alert — shown immediately when risk >= 60 */}
                      {sosResult.risk_score >= 60 ? (
                        <div
                          onClick={() => {
                            // Beep sound
                            try {
                              const ctx = new (window.AudioContext || window.webkitAudioContext)();
                              const osc = ctx.createOscillator();
                              const gain = ctx.createGain();
                              osc.connect(gain); gain.connect(ctx.destination);
                              osc.frequency.value = 880;
                              gain.gain.setValueAtTime(0.6, ctx.currentTime);
                              gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
                              osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.8);
                            } catch (e) { }
                            // Notify caretaker via speak
                            const caretaker = userProfile?.emergency_contact_name || 'your caretaker';
                            const phone = userProfile?.emergency_contact_phone || '';
                            speakResponse(`Emergency alert! ${caretaker}${phone ? ' at ' + phone : ''} is being notified. Doctor ${sosResult.doctor} recommended. Please seek immediate medical attention.`, selectedVoice);
                          }}
                          className="bg-rose-600 p-8 rounded-3xl text-white shadow-[0_0_40px_rgba(225,29,72,0.5)] relative overflow-hidden group cursor-pointer hover:bg-rose-700 active:scale-[0.99] transition-all"
                        >
                          <div className="relative z-10">
                            <div className="flex items-center gap-4 mb-4">
                              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center animate-pulse">
                                <PhoneCall size={24} />
                              </div>
                              <div>
                                <h4 className="text-lg font-black uppercase tracking-tight">⚠ High Risk Alert — Tap to Notify</h4>
                                <p className="text-xs font-bold text-rose-100 uppercase">Click to trigger beep & alert caretaker + doctor</p>
                              </div>
                            </div>
                            <p className="text-sm font-medium leading-relaxed mb-4">
                              Risk score <strong>{sosResult.risk_score}%</strong>. Your caretaker <strong>{userProfile?.emergency_contact_name || 'N/A'}</strong>
                              {userProfile?.emergency_contact_phone ? ` (${userProfile.emergency_contact_phone})` : ''} will be alerted.
                              Recommended specialist: <strong>{sosResult.doctor}</strong>.
                            </p>
                            <div className="flex gap-3">
                              <a href={`tel:${userProfile?.emergency_contact_phone || ''}`} onClick={e => e.stopPropagation()} className="flex-1 py-3 bg-white text-rose-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-rose-50 transition-colors text-center flex items-center justify-center gap-2">
                                <PhoneCall size={14} /> Call Caretaker
                              </a>
                              <button onClick={e => { e.stopPropagation(); setSosResult(null); }} className="flex-1 py-3 bg-rose-700/50 text-white rounded-xl text-[10px] font-black uppercase tracking-widest border border-white/20">
                                I am Safe
                              </button>
                            </div>
                          </div>
                          <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                            <ShieldAlert size={120} />
                          </div>
                        </div>
                      ) : (
                        <div className="bg-emerald-500/10 border border-emerald-500/20 p-8 rounded-3xl">
                          <div className="flex items-center gap-4 mb-2">
                            <CheckCircle2 className="text-emerald-500" />
                            <h4 className="text-sm font-black text-white uppercase tracking-widest">All Clear — Normal Range</h4>
                          </div>
                          <p className="text-xs text-slate-400 font-medium">Your vitals are within safe margins. No emergency detected. Continue monitoring.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Health Routine' && (
          <div className="space-y-8">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-3xl font-black text-white uppercase tracking-tight">Health Records Routine</h2>
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">Daily Log & Analysis</p>
              </div>
              <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-600/20">
                <FileText size={24} className="text-white" />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Dynamic Health Routine Quiz */}
              <div className="bg-[#1e293b] p-8 rounded-[2rem] border border-slate-800 shadow-xl">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold text-white">Daily Health Assessment</h3>
                  {userProfile?.conditions && (
                    <span className="text-[9px] font-black bg-indigo-500/20 text-indigo-400 px-3 py-1 rounded-full uppercase">
                      {userProfile.conditions}
                    </span>
                  )}
                </div>
                <form onSubmit={submitRoutine} className="space-y-5">
                  {/* General Questions */}
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest border-b border-slate-800 pb-2">General Symptoms</p>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">1. Any chest pain or difficulty breathing?</label>
                    <select value={routineData.q1} onChange={e => setRoutineData({ ...routineData, q1: e.target.value })} className="w-full bg-[#0f172a] text-white px-4 py-3 rounded-xl border border-slate-700 outline-none focus:border-indigo-500 transition-colors">
                      <option value="No">No — feeling fine</option>
                      <option value="Yes">Yes — experiencing this</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">2. Severe headache or sudden dizziness today?</label>
                    <select value={routineData.q2} onChange={e => setRoutineData({ ...routineData, q2: e.target.value })} className="w-full bg-[#0f172a] text-white px-4 py-3 rounded-xl border border-slate-700 outline-none focus:border-indigo-500 transition-colors">
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">3. High fever or body chills?</label>
                    <select value={routineData.q3} onChange={e => setRoutineData({ ...routineData, q3: e.target.value })} className="w-full bg-[#0f172a] text-white px-4 py-3 rounded-xl border border-slate-700 outline-none focus:border-indigo-500 transition-colors">
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                    </select>
                  </div>

                  {/* Condition-specific questions from profile */}
                  {userProfile?.conditions && (
                    <>
                      <p className="text-[9px] font-black text-indigo-400 uppercase tracking-widest border-b border-slate-800 pb-2 pt-2">
                        {userProfile.conditions} — Specific Checks
                      </p>
                      {userProfile.conditions.toLowerCase().includes('diabetes') && (
                        <div>
                          <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">Did you check your blood sugar today?</label>
                          <select value={routineData.q_diabetes || 'Yes'} onChange={e => setRoutineData({ ...routineData, q_diabetes: e.target.value })} className="w-full bg-[#0f172a] text-white px-4 py-3 rounded-xl border border-slate-700 outline-none focus:border-indigo-500 transition-colors">
                            <option value="Yes">Yes — checked</option>
                            <option value="No">No — missed today</option>
                            <option value="High">Yes — reading was high</option>
                          </select>
                        </div>
                      )}
                      {userProfile.conditions.toLowerCase().includes('hypertension') && (
                        <div>
                          <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">Did you take your BP medication today?</label>
                          <select value={routineData.q_htn || 'Yes'} onChange={e => setRoutineData({ ...routineData, q_htn: e.target.value })} className="w-full bg-[#0f172a] text-white px-4 py-3 rounded-xl border border-slate-700 outline-none focus:border-indigo-500 transition-colors">
                            <option value="Yes">Yes — taken</option>
                            <option value="No">No — missed dose</option>
                          </select>
                        </div>
                      )}
                      {(userProfile.conditions.toLowerCase().includes('asthma') || userProfile.conditions.toLowerCase().includes('lung')) && (
                        <div>
                          <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">Any shortness of breath or wheezing today?</label>
                          <select value={routineData.q_asthma || 'No'} onChange={e => setRoutineData({ ...routineData, q_asthma: e.target.value })} className="w-full bg-[#0f172a] text-white px-4 py-3 rounded-xl border border-slate-700 outline-none focus:border-indigo-500 transition-colors">
                            <option value="No">No — breathing normal</option>
                            <option value="Yes">Yes — some difficulty</option>
                          </select>
                        </div>
                      )}
                    </>
                  )}

                  {/* Routine Compliance */}
                  <p className="text-[9px] font-black text-emerald-400 uppercase tracking-widest border-b border-slate-800 pb-2 pt-2">Routine Compliance</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">Did you exercise today?</label>
                      <select value={routineData.q_exercise || 'Yes'} onChange={e => setRoutineData({ ...routineData, q_exercise: e.target.value })} className="w-full bg-[#0f172a] text-white px-3 py-2.5 rounded-xl border border-slate-700 outline-none focus:border-indigo-500 text-sm">
                        <option value="Yes">Yes</option>
                        <option value="No">No</option>
                        <option value="Partial">Partial</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">Did you drink enough water?</label>
                      <select value={routineData.q_water || 'Yes'} onChange={e => setRoutineData({ ...routineData, q_water: e.target.value })} className="w-full bg-[#0f172a] text-white px-3 py-2.5 rounded-xl border border-slate-700 outline-none focus:border-indigo-500 text-sm">
                        <option value="Yes">Yes — 2L+</option>
                        <option value="No">No — less than 1L</option>
                        <option value="Partial">Some — 1-2L</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">Did you take all medications?</label>
                      <select value={routineData.q_meds || 'Yes'} onChange={e => setRoutineData({ ...routineData, q_meds: e.target.value })} className="w-full bg-[#0f172a] text-white px-3 py-2.5 rounded-xl border border-slate-700 outline-none focus:border-indigo-500 text-sm">
                        <option value="Yes">Yes</option>
                        <option value="No">No — missed</option>
                        <option value="NA">No medications</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">Sleep last night?</label>
                      <select value={routineData.q_sleep || 'Good'} onChange={e => setRoutineData({ ...routineData, q_sleep: e.target.value })} className="w-full bg-[#0f172a] text-white px-3 py-2.5 rounded-xl border border-slate-700 outline-none focus:border-indigo-500 text-sm">
                        <option value="Good">Good (7+ hrs)</option>
                        <option value="Average">Average (5-7 hrs)</option>
                        <option value="Poor">Poor (less than 5 hrs)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 flex justify-between">
                      <span>Overall Pain Level (1-10)</span>
                      <span className={routineData.painLevel >= 7 ? 'text-rose-500 font-black' : 'text-indigo-400'}>{routineData.painLevel}</span>
                    </label>
                    <input type="range" min="1" max="10" value={routineData.painLevel}
                      onChange={e => setRoutineData({ ...routineData, painLevel: parseInt(e.target.value) })}
                      className="w-full accent-indigo-500" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 block">Additional notes / symptoms</label>
                    <input type="text" value={routineData.notes} onChange={e => setRoutineData({ ...routineData, notes: e.target.value })}
                      placeholder="e.g. mild fatigue, skipped lunch, left knee pain..."
                      className="w-full bg-[#0f172a] text-white px-4 py-3 rounded-xl border border-slate-700 outline-none focus:border-indigo-500 transition-colors" />
                  </div>
                  <button type="submit" disabled={isAnalyzingRoutine}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest py-4 rounded-xl transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2">
                    {isAnalyzingRoutine ? <Loader2 className="animate-spin" size={20} /> : <Zap size={20} />}
                    {isAnalyzingRoutine ? 'Analyzing...' : 'Analyze My Routine'}
                  </button>
                </form>
              </div>

              {/* Result & Doctor Connection Section */}
              <div className="space-y-6">
                {routineResult ? (
                  <div className={`p-8 rounded-[2rem] border ${routineResult.severity === 'critical' ? 'bg-rose-500/10 border-rose-500/30' : 'bg-emerald-500/10 border-emerald-500/30'}`}>
                    <div className="flex items-center gap-4 mb-4">
                      {routineResult.severity === 'critical' ? <ShieldAlert size={32} className="text-rose-500" /> : <CheckCircle2 size={32} className="text-emerald-500" />}
                      <h3 className={`text-xl font-black uppercase tracking-tight ${routineResult.severity === 'critical' ? 'text-rose-500' : 'text-emerald-500'}`}>
                        {routineResult.severity === 'critical' ? 'Critical Attention Required' : 'Status Normal'}
                      </h3>
                    </div>
                    <p className="text-slate-300 font-medium leading-relaxed">{routineResult.message}</p>
                  </div>
                ) : (
                  <div className="h-40 bg-[#1e293b] rounded-[2rem] border border-slate-800 border-dashed flex flex-col items-center justify-center text-slate-500 opacity-50">
                    <Activity size={32} className="mb-2" />
                    <p className="text-xs font-bold uppercase tracking-widest">Submit routine to view analysis</p>
                  </div>
                )}

                {routineResult?.severity === 'critical' && !appointmentConfirmed && (
                  <div className="bg-[#1e293b] p-8 rounded-[2rem] border border-rose-500/50 shadow-xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                      <Stethoscope size={150} />
                    </div>
                    <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2 relative z-10">
                      <Calendar className="text-indigo-500" size={20} /> Schedule Immediate Consult
                    </h3>
                    <form onSubmit={submitBooking} className="space-y-4 relative z-10">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Doctor</label>
                          <select
                            value={appointmentForm.doctorId}
                            onChange={e => setAppointmentForm({ ...appointmentForm, doctorId: e.target.value })}
                            className="w-full bg-[#0f172a] text-white px-3 py-2.5 rounded-lg border border-slate-700 outline-none focus:border-indigo-500 text-sm"
                          >
                            <option value="dr_sharma">Dr. Sharma (Cardiologist)</option>
                            <option value="dr_gupta">Dr. Gupta (General)</option>
                            <option value="dr_rao">Dr. Rao (Neurologist)</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Date</label>
                          <input
                            type="date"
                            value={appointmentForm.date}
                            onChange={e => setAppointmentForm({ ...appointmentForm, date: e.target.value })}
                            className="w-full bg-[#0f172a] text-white px-3 py-2.5 rounded-lg border border-slate-700 outline-none focus:border-indigo-500 text-sm"
                            required
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Time Slot</label>
                          <select
                            value={appointmentForm.time}
                            onChange={e => setAppointmentForm({ ...appointmentForm, time: e.target.value })}
                            className="w-full bg-[#0f172a] text-white px-3 py-2.5 rounded-lg border border-slate-700 outline-none focus:border-indigo-500 text-sm"
                          >
                            <option>Immediate / ASAP</option>
                            <option>10:00 AM</option>
                            <option>1:00 PM</option>
                            <option>4:30 PM</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Reason (Optional)</label>
                          <input
                            type="text"
                            value={appointmentForm.reason}
                            onChange={e => setAppointmentForm({ ...appointmentForm, reason: e.target.value })}
                            placeholder="Brief info..."
                            className="w-full bg-[#0f172a] text-white px-3 py-2.5 rounded-lg border border-slate-700 outline-none focus:border-indigo-500 text-sm"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={isBooking}
                        className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black uppercase tracking-widest py-3 rounded-lg transition-all active:scale-95 disabled:opacity-50 mt-2"
                      >
                        {isBooking ? 'Booking...' : 'Confirm Appointment'}
                      </button>
                    </form>
                  </div>
                )}

                {appointmentConfirmed && (
                  <div className="bg-indigo-600/20 border border-indigo-500/30 p-8 rounded-[2rem] text-center">
                    <div className="w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-600/20">
                      <Phone className="text-white" size={32} />
                    </div>
                    <h4 className="text-xl font-black text-white uppercase tracking-tight mb-2">Appointment Confirmed</h4>
                    <p className="text-sm text-indigo-200 mb-6 font-medium">{appointmentConfirmed.message}</p>
                    <div className="flex gap-4 justify-center">
                      <a href={appointmentConfirmed.meet_link} target="_blank" rel="noreferrer" className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all flex items-center gap-2">
                        <Video size={16} /> Enter Video Room
                      </a>
                      <button onClick={() => { setAppointmentConfirmed(null); setRoutineResult(null); setRoutineData({ symptoms: '', painLevel: 1, duration: '1 day', notes: '' }); }} className="bg-[#0f172a] text-slate-300 hover:text-white px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest border border-slate-700 transition-all">
                        Done
                      </button>
                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>
        )}

        {activeTab === 'Settings' && (
          <div className="bg-[#1e293b] p-10 rounded-[2rem] border border-slate-800">
            <h2 className="text-2xl font-bold text-white mb-4">Settings</h2>
            <p className="text-slate-500">App preferences and configurations.</p>
          </div>
        )}

        {activeTab === 'Dashboard' && (
          <div className="space-y-6">

            {/* ── Row 1: AI Summary + Quick Vitals + Appointments ── */}
            <div className="grid grid-cols-12 gap-6">

              {/* AI Health Summary */}
              <div className="col-span-4 bg-[#1e293b] rounded-3xl p-6 border border-slate-800">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><Sparkles size={16} className="text-indigo-400" />AI Health Summary</h3>
                  <span className="text-[9px] text-slate-500 font-bold">Updated just now</span>
                </div>
                <div className="space-y-3">
                  {[
                    { icon: '💚', color: 'bg-emerald-500/10 border-emerald-500/20', text: 'Your health looks stable today.', sub: 'Blood pressure and heart rate are in good range.' },
                    { icon: '🟡', color: 'bg-amber-500/10 border-amber-500/20', text: vitals.hydration < 1.5 ? 'Hydration is below target.' : 'Hydration looks good today.', sub: `${vitals.hydration}L consumed. Target: 2.5L`, cta: 'Log water +' },
                    { icon: '💜', color: 'bg-purple-500/10 border-purple-500/20', text: vitals.sleep < 6 ? 'You slept less than recommended.' : `Sleep: ${vitals.sleep} hrs — Good`, sub: vitals.sleep < 6 ? 'Try to get at least 7-8 hours.' : 'Sleep score improved this week.' },
                  ].map((item, i) => (
                    <div key={i} className={`p-4 rounded-2xl border ${item.color}`}>
                      <div className="flex items-start gap-3">
                        <span className="text-lg">{item.icon}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-white">{item.text}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">{item.sub}</p>
                          {item.cta && <button onClick={() => setVitals(v => ({ ...v, hydration: Math.min(5, v.hydration + 0.25) }))} className="text-[10px] text-indigo-400 font-bold mt-1 hover:text-indigo-300">{item.cta}</button>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[9px] text-slate-600 mt-4 font-medium">These insights are informational and do not replace professional medical advice.</p>
              </div>

              {/* Quick Vitals Overview */}
              <div className="col-span-5 bg-[#1e293b] rounded-3xl p-6 border border-slate-800">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-black text-white uppercase tracking-widest">Quick Vitals Overview</h3>
                  {wsConnected ? (
                    <span className="text-[9px] font-black text-emerald-400 px-2 py-1 bg-emerald-500/10 rounded-full flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" />Live
                    </span>
                  ) : (
                    <span className="text-[9px] font-black text-rose-400 px-2 py-1 bg-rose-500/10 rounded-full flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400 inline-block animate-pulse" />Offline (Connecting...)
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Heart Rate', value: vitals.hr, unit: 'bpm', icon: 'heart', status: vitals.hr <= 100 ? 'Normal' : 'High', color: vitals.hr <= 100 ? 'text-emerald-400' : 'text-rose-400' },
                    { label: 'Blood Pressure', value: vitals.bp || '120/80', unit: 'mmHg', icon: 'bp', status: 'Normal', color: 'text-emerald-400' },
                    { label: 'Steps Today', value: (vitals.steps || 0).toLocaleString(), unit: 'steps', icon: 'steps', status: vitals.steps >= 8000 ? 'Goal Met' : 'In Progress', color: vitals.steps >= 8000 ? 'text-emerald-400' : 'text-amber-400' },
                    { label: 'Sleep', value: `${Math.floor(vitals.sleep)}h ${Math.round((vitals.sleep % 1) * 60)}m`, unit: '', icon: 'sleep', status: vitals.sleep >= 7 ? 'Good' : 'Poor', color: vitals.sleep >= 7 ? 'text-emerald-400' : 'text-rose-400' },
                  ].map(v => (
                    <div key={v.label} className="bg-[#0f172a] p-4 rounded-2xl border border-slate-800">
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-2">{v.label}</p>
                      <p className="text-2xl font-black text-white">{v.value} <span className="text-xs text-slate-600">{v.unit}</span></p>
                      <p className={`text-[10px] font-bold mt-1 ${v.color}`}>{v.status}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 pt-4 border-t border-slate-800">
                  <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mb-2">Connected Devices</p>
                  <div className="flex gap-2 flex-wrap">
                    {['Smart Watch', 'BP Monitor', 'Glucometer'].map(d => (
                      <span key={d} className="text-[9px] font-bold text-slate-400 bg-slate-800 px-2 py-1 rounded-lg">{d}</span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Upcoming Appointments */}
              <div className="col-span-3 bg-[#1e293b] rounded-3xl p-6 border border-slate-800">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><Calendar size={14} className="text-indigo-400" />Appointments</h3>
                  <button onClick={() => setActiveTab('Health Routine')} className="text-[9px] text-indigo-400 font-bold hover:text-indigo-300">Book New</button>
                </div>
                <div className="space-y-3">
                  {[
                    { date: 'MAY 21', day: 'TUE', name: 'Dr. Sharma', spec: 'Cardiologist', time: '10:30 AM', mode: 'Video', status: 'Confirmed' },
                    { date: 'MAY 28', day: 'TUE', name: 'Dr. Rao', spec: 'Neurologist', time: '11:00 AM', mode: 'In-clinic', status: 'Confirmed' },
                  ].map((apt, i) => (
                    <div key={i} className="flex gap-3 bg-[#0f172a] rounded-2xl p-3 border border-slate-800">
                      <div className="text-center min-w-[36px]">
                        <p className="text-[8px] font-black text-indigo-400 uppercase">{apt.date.split(' ')[0]}</p>
                        <p className="text-xl font-black text-white leading-tight">{apt.date.split(' ')[1]}</p>
                        <p className="text-[8px] text-slate-500 font-bold">{apt.day}</p>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-black text-white">Dr. {apt.name.split('.')[1]}</p>
                        <p className="text-[9px] text-slate-400 font-bold">{apt.spec}</p>
                        <p className="text-[9px] text-slate-500 mt-1 flex items-center gap-1"><Clock size={8} />{apt.time} · {apt.mode}</p>
                        <span className="text-[8px] font-black bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full">{apt.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <button onClick={() => setActiveTab('Health Routine')} className="w-full mt-4 py-2 text-[10px] font-black text-indigo-400 border border-indigo-500/30 rounded-xl hover:bg-indigo-500/10 transition-colors uppercase tracking-widest">
                  View All Appointments
                </button>
              </div>
            </div>

            {/* ── Row 2: Vitals Trends + Goals + Medications ── */}
            <div className="grid grid-cols-12 gap-6">

              {/* Vitals & Trends Chart */}
              <div className="col-span-5 bg-[#1e293b] rounded-3xl p-6 border border-slate-800">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><TrendingUp size={14} className="text-indigo-400" />Vitals &amp; Trends</h3>
                  <span className="text-[9px] text-slate-500 bg-slate-800 px-2 py-1 rounded-lg font-bold">7 Days</span>
                </div>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={weeklyData}>
                      <defs>
                        <linearGradient id="dashHR" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="dashSleep" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#0f172a" />
                      <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 9, fontWeight: 'bold' }} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '12px', fontSize: '11px' }} />
                      <Area type="monotone" dataKey="hr" stroke="#f43f5e" strokeWidth={2} fill="url(#dashHR)" />
                      <Area type="monotone" dataKey="sleep" stroke="#6366f1" strokeWidth={2} fill="url(#dashSleep)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex gap-4 mt-3">
                  <span className="flex items-center gap-1 text-[9px] font-bold text-rose-400"><span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />Heart Rate</span>
                  <span className="flex items-center gap-1 text-[9px] font-bold text-indigo-400"><span className="w-2 h-2 rounded-full bg-indigo-500 inline-block" />Sleep Hours</span>
                </div>
              </div>

              {/* Health Goals & Progress */}
              <div className="col-span-4 bg-[#1e293b] rounded-3xl p-6 border border-slate-800">
                <h3 className="text-sm font-black text-white uppercase tracking-widest mb-4">Health Goals &amp; Progress</h3>
                <div className="space-y-4">
                  {[
                    { icon: 'walk', label: 'Walk 8,000 steps/day', current: vitals.steps, target: 8000, unit: `${(vitals.steps || 0).toLocaleString()} steps`, color: 'bg-indigo-500' },
                    { icon: 'heart', label: 'Lower blood pressure to 130/85', current: 60, target: 100, unit: 'Latest: 120/80', color: 'bg-rose-500' },
                    { icon: 'sleep', label: 'Improve sleep score to 80', current: Math.round((vitals.sleep / 9) * 100), target: 100, unit: `Score: ${Math.round((vitals.sleep / 9) * 100)}`, color: 'bg-purple-500' },
                    { icon: 'water', label: 'Drink 2.5L water daily', current: vitals.hydration, target: 2.5, unit: `${vitals.hydration}L of 2.5L`, color: 'bg-sky-500' },
                  ].map((g, i) => {
                    const pct = Math.min(100, Math.round(typeof g.current === 'number' ? (g.current / g.target) * 100 : 60));
                    return (
                      <div key={i}>
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-[10px] font-bold text-slate-300">{g.label}</p>
                          <span className="text-[10px] font-black text-white">{pct}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden mb-1">
                          <div className={`h-full rounded-full ${g.color} transition-all duration-700`} style={{ width: `${pct}%` }} />
                        </div>
                        <p className="text-[9px] text-slate-500">{g.unit}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Medications & Reminders */}
              <div className="col-span-3 bg-[#1e293b] rounded-3xl p-6 border border-slate-800">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><Bell size={14} className="text-amber-400" />Medications</h3>
                  <span className="text-[9px] text-slate-500 font-bold">Today</span>
                </div>
                <div className="space-y-3">
                  {medReminders.map((med, i) => (
                    <div key={i} className={`flex items-center gap-3 p-3 rounded-2xl border ${med.taken ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-slate-800/50 border-slate-700'}`}>
                      <div className="flex-1 min-w-0">
                        <p className="text-[9px] text-slate-500 font-bold">{med.time}</p>
                        <p className="text-[10px] font-bold text-white truncate">💊 {med.name}</p>
                      </div>
                      {med.taken
                        ? <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                        : <button
                          onClick={() => {
                            setMedReminders(prev => {
                              const next = [...prev];
                              next[i].taken = true;
                              if (wsRef.current?.readyState === WebSocket.OPEN) {
                                wsRef.current.send(JSON.stringify({
                                  source: 'web',
                                  user_id: patientId,
                                  reminders: next
                                }));
                              }
                              return next;
                            });
                          }}
                          className="text-[8px] font-black text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full hover:bg-amber-500/20 shrink-0"
                        >
                          Take
                        </button>
                      }
                    </div>
                  ))}
                </div>
                {dashboardNotifications.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {dashboardNotifications.slice(0, 2).map((n, i) => (
                      <div key={i} className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl">
                        <p className="text-[9px] font-black text-amber-400">{n.title}</p>
                        <p className="text-[9px] text-slate-400 mt-0.5">{n.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* ── Row 3: AI Assistant + Lab Results + Health Score ── */}
            <div className="grid grid-cols-12 gap-6">

              {/* AI Assistant */}
              <div className="col-span-4 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-3xl p-6 relative overflow-hidden">
                <div className="relative z-10">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md">
                      <Sparkles size={20} className="text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-black text-white">AI Assistant</p>
                      <button onClick={() => setActiveTab('Wellness AI')} className="text-[9px] text-indigo-200 font-bold hover:text-white">Open Chat →</button>
                    </div>
                  </div>
                  <p className="text-xs text-indigo-100 font-medium leading-relaxed mb-4 italic">"{aiAnalysis}"</p>
                  <div className="flex flex-wrap gap-2">
                    {['Check my symptoms', 'Explain my labs', 'Medication reminder', 'Log pain level'].map(q => (
                      <button key={q} onClick={() => { setActiveTab('Wellness AI'); }}
                        className="text-[9px] font-bold bg-white/20 hover:bg-white/30 text-white px-3 py-1.5 rounded-xl border border-white/20 transition-colors">
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="absolute -right-8 -bottom-8 opacity-10 pointer-events-none">
                  <Sparkles size={120} className="text-white" />
                </div>
              </div>

              {/* Recent Lab Results */}
              <div className="col-span-5 bg-[#1e293b] rounded-3xl p-6 border border-slate-800">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><Activity size={14} className="text-indigo-400" />Recent Lab Results</h3>
                  <button onClick={() => setActiveTab('Lab Reports')} className="text-[9px] text-indigo-400 font-bold hover:text-indigo-300">View All →</button>
                </div>
                <div className="space-y-3">
                  {[
                    { name: 'Lipid Panel', date: 'May 18, 2026', flag: 'Attention', note: 'LDL cholesterol slightly high. Consider diet changes.', color: 'amber' },
                    { name: 'HbA1c', date: 'May 18, 2026', flag: 'Normal', note: 'Average glucose is well controlled.', color: 'emerald' },
                    { name: 'Comprehensive Metabolic', date: 'May 16, 2026', flag: 'Normal', note: 'All values within normal range.', color: 'emerald' },
                  ].map((lab, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 bg-[#0f172a] rounded-2xl border border-slate-800">
                      <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center shrink-0 text-sm">🧪</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] font-black text-white">{lab.name}</p>
                          <span className={`text-[8px] font-black px-2 py-0.5 rounded-full ${lab.color === 'amber' ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400'}`}>{lab.flag}</span>
                        </div>
                        <p className="text-[9px] text-slate-500">{lab.date}</p>
                        <p className="text-[9px] text-slate-400 mt-0.5">{lab.note}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <button onClick={() => setActiveTab('Lab Reports')} className="w-full mt-3 text-[10px] font-black text-slate-400 hover:text-white transition-colors text-center py-2 border border-dashed border-slate-700 rounded-xl">
                  + Upload External Report
                </button>
              </div>

              {/* Health Score */}
              <div className="col-span-3 bg-[#1e293b] rounded-3xl p-6 border border-slate-800">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-black text-white uppercase tracking-widest">Health Score</h3>
                  <span className="text-[9px] text-indigo-400 font-bold cursor-pointer hover:text-indigo-300">Details</span>
                </div>
                <div className="flex flex-col items-center mb-5">
                  <div className="relative w-28 h-28 mb-3">
                    <svg className="w-28 h-28 -rotate-90" viewBox="0 0 120 120">
                      <circle cx="60" cy="60" r="50" fill="none" stroke="#1e293b" strokeWidth="12" />
                      <circle cx="60" cy="60" r="50" fill="none" stroke="#6366f1" strokeWidth="12"
                        strokeDasharray={`${(healthScore || 87) * 3.14} 314`}
                        strokeLinecap="round" style={{ transition: 'stroke-dasharray 1s ease' }} />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <p className="text-3xl font-black text-white">{healthScore || 87}</p>
                      <p className="text-[9px] text-slate-500 font-bold">/100</p>
                    </div>
                  </div>
                  <p className="text-sm font-black text-emerald-400">Excellent</p>
                  <p className="text-[9px] text-slate-500 mt-1">+8 pts this week</p>
                </div>
                <div className="space-y-2 mb-4">
                  {[
                    { label: 'Activity', ok: vitals.steps >= 5000 },
                    { label: 'Nutrition', ok: true },
                    { label: 'Sleep', ok: vitals.sleep >= 7 },
                    { label: 'Vitals', ok: vitals.hr <= 100 },
                    { label: 'Mental Wellbeing', ok: true },
                  ].map(s => (
                    <div key={s.label} className="flex items-center justify-between text-[10px]">
                      <span className="text-slate-400 font-bold">{s.label}</span>
                      <span className={`font-black ${s.ok ? 'text-emerald-400' : 'text-amber-400'}`}>{s.ok ? 'Good' : 'Fair'}</span>
                    </div>
                  ))}
                </div>
                <button onClick={async () => { try { const res = await apiClient.post(`/dashboard/generate-report?user_id=${patientId}`, null, { params: { current_hr: vitals.hr, current_sleep: vitals.sleep, current_steps: vitals.steps } }); setDashboardReport(res.data); } catch (e) { } }}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95">
                  View Full Health Report
                </button>
              </div>
            </div>

            {/* Emergency Alert if active */}
            {emergencyAlert && (
              <div className={`p-5 rounded-3xl border flex items-center gap-5 ${emergencyAlert.status === 'Emergency Alert' ? 'bg-rose-600/20 border-rose-600/50' : 'bg-amber-500/20 border-amber-500/50'}`}>
                <AlertTriangle size={32} className={`shrink-0 ${emergencyAlert.status === 'Emergency Alert' ? 'text-rose-500 animate-pulse' : 'text-amber-500'}`} />
                <div className="flex-1">
                  <p className={`text-xs font-black uppercase tracking-widest mb-1 ${emergencyAlert.status === 'Emergency Alert' ? 'text-rose-400' : 'text-amber-400'}`}>{emergencyAlert.status}</p>
                  <p className="text-white font-bold text-sm">{emergencyAlert.alert_message}</p>
                  <p className="text-slate-400 text-xs mt-1">{emergencyAlert.recommendation}</p>
                </div>
                {emergencyAlert.call_ambulance && <a href="tel:112" className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest animate-pulse">Call 112</a>}
                <button onClick={() => setEmergencyAlert(null)} className="text-slate-500 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition-colors">x</button>
              </div>
            )}
          </div>
        )}


        {isFirstTimeUser && (
          <div className="fixed inset-0 bg-slate-900/95 z-50 flex items-center justify-center p-4">
            {showIdModal ? (
              <div className="bg-[#1e293b] rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-700 text-center animate-fade-in">
                <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center border border-emerald-500/30 mx-auto mb-4">
                  <CheckCircle2 size={32} className="text-emerald-400" />
                </div>
                <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-2">Registration Success!</h2>
                <p className="text-sm text-slate-400 mb-6">Your health profile is registered on the local server. Use this Medical ID on your mobile app to link devices:</p>

                <div className="bg-[#0f172a] border border-slate-800 rounded-2xl p-4 mb-6 flex items-center justify-between gap-3">
                  <span className="text-xl font-mono font-black text-indigo-400 tracking-wider select-all">{generatedMedicalId}</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(generatedMedicalId);
                      alert('Medical ID copied to clipboard!');
                    }}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all"
                  >
                    Copy
                  </button>
                </div>

                <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-2xl p-4 text-xs text-indigo-300 text-left mb-6 leading-relaxed">
                  <strong>💡 Setup Mobile App:</strong> Open the VitalAI Mobile App, select "Connect Existing Profile", and type in this ID. Your real-time vitals and records will synchronize instantly!
                </div>

                <button
                  onClick={() => {
                    setShowIdModal(false);
                    setIsFirstTimeUser(false);
                    setOnboardChoice(null);
                    setActiveTab('Dashboard');
                  }}
                  className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black uppercase tracking-widest text-xs transition-all active:scale-95 shadow-lg"
                >
                  🚀 Go to Dashboard
                </button>
              </div>
            ) : onboardChoice === null ? (
              <div className="bg-[#1e293b] rounded-3xl p-8 max-w-lg w-full shadow-2xl border border-slate-700 text-center animate-fade-in">
                <div className="flex justify-center mb-6">
                  <div className="w-16 h-16 bg-indigo-600/20 rounded-2xl flex items-center justify-center border border-indigo-500/30">
                    <Heart size={32} className="text-indigo-400" />
                  </div>
                </div>
                <h2 className="text-3xl font-black text-white uppercase tracking-tight mb-2">Welcome to VitalAI</h2>
                <p className="text-sm text-slate-400 mb-8">Personalized AI Health Monitoring &amp; Wellness Ecosystem</p>

                <div className="space-y-4">
                  <button
                    onClick={() => setOnboardChoice('register')}
                    className="w-full py-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black uppercase tracking-widest text-xs transition-all active:scale-95 shadow-lg flex items-center justify-center gap-2"
                  >
                    👤 Create New Health Profile
                  </button>
                  <div className="text-slate-500 font-bold text-xs uppercase tracking-widest">or</div>
                  <button
                    onClick={() => setOnboardChoice('connect')}
                    className="w-full py-5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-2xl font-black uppercase tracking-widest text-xs transition-all active:scale-95 border border-slate-700 flex items-center justify-center gap-2"
                  >
                    🔗 Link Existing Medical ID
                  </button>
                </div>
              </div>
            ) : onboardChoice === 'connect' ? (
              <div className="bg-[#1e293b] rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-700 animate-fade-in">
                <button
                  onClick={() => { setOnboardChoice(null); setConnectError(''); }}
                  className="text-slate-400 hover:text-white text-xs font-bold flex items-center gap-1 mb-4"
                >
                  ← Back
                </button>
                <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-2">Link Existing Profile</h2>
                <p className="text-xs text-slate-400 mb-6">Enter the Medical ID generated during your registration (e.g. VITAL-THAARANI-1234).</p>

                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 block">Medical ID</label>
                    <input
                      type="text"
                      placeholder="e.g. VITAL-THAARANI-1234"
                      value={enteredMedicalId}
                      onChange={e => setEnteredMedicalId(e.target.value)}
                      className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-mono font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  {connectError && (
                    <p className="text-xs text-rose-400 font-bold">{connectError}</p>
                  )}

                  <button
                    onClick={handleConnectProfile}
                    className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black uppercase tracking-widest text-xs transition-all active:scale-95 shadow-lg"
                  >
                    Sync &amp; Connect
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-[#1e293b] rounded-3xl p-8 max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-700 animate-fade-in">
                <button
                  onClick={() => setOnboardChoice(null)}
                  className="text-slate-400 hover:text-white text-xs font-bold flex items-center gap-1 mb-4"
                >
                  ← Back
                </button>
                <div className="flex justify-center mb-4">
                  <div className="w-16 h-16 bg-indigo-600/20 rounded-2xl flex items-center justify-center border border-indigo-500/30">
                    <Heart size={32} className="text-indigo-400" />
                  </div>
                </div>
                <h2 className="text-3xl font-black text-white text-center uppercase tracking-tight mb-1">AI Health Profile Setup</h2>
                <p className="text-sm text-slate-400 text-center font-medium mb-8">Llama 3.2 will use this data to generate your personalized health reports and reminders.</p>

                {/* Section 1: Personal Info */}
                <p className="text-xs font-black text-indigo-400 uppercase tracking-widest mb-3">👤 Personal Information</p>
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="col-span-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Full Name</label>
                    <input type="text" placeholder="e.g. Thaarani" value={profile.name} className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, name: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Age</label>
                    <input type="number" placeholder="25" value={profile.age} className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, age: parseInt(e.target.value) || 25 }))} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Gender</label>
                    <select value={profile.gender} className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, gender: e.target.value }))}>
                      {['Female', 'Male', 'Other', 'Prefer not to say'].map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Blood Group</label>
                    <select value={profile.blood_group} className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, blood_group: e.target.value }))}>
                      {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'A1+', 'A1-', 'A2+', 'A2-', 'A1B+', 'A1B-', 'A2B+', 'A2B-'].map(bg => <option key={bg} value={bg}>{bg}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Email</label>
                    <input type="email" placeholder="you@email.com" value={profile.email} className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, email: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Phone Number</label>
                    <input type="tel" placeholder="+91 99999 00000" value={profile.phone_number} className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, phone_number: e.target.value }))} />
                  </div>
                </div>

                {/* Section 2: Location */}
                <p className="text-xs font-black text-sky-400 uppercase tracking-widest mb-3">📍 Location</p>
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">City</label>
                    <input type="text" placeholder="Chennai" value={profile.city} className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, city: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">State</label>
                    <input type="text" placeholder="Tamil Nadu" value={profile.state} className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, state: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Country</label>
                    <input type="text" placeholder="India" className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, country: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Pincode</label>
                    <input type="text" placeholder="600001" className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, pincode: e.target.value }))} />
                  </div>
                </div>

                {/* Section 3: Emergency Contact */}
                <p className="text-xs font-black text-rose-400 uppercase tracking-widest mb-3">🚨 Emergency Contact</p>
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Contact Name</label>
                    <input type="text" placeholder="e.g. Amma" className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, emergency_contact_name: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Contact Phone</label>
                    <input type="tel" placeholder="+91 98765 43210" className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, emergency_contact_phone: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Relationship</label>
                    <input type="text" placeholder="Mother / Spouse / Friend" className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, relationship: e.target.value }))} />
                  </div>
                </div>

                {/* Section 4: Health & Lifestyle */}
                <p className="text-xs font-black text-emerald-400 uppercase tracking-widest mb-3">❤️ Health & Lifestyle</p>
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="col-span-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Chronic Conditions (triggers AI reminders)</label>
                    <input type="text" placeholder="e.g. BP, Diabetes, Asthma, None" className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, conditions: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Allergies</label>
                    <input type="text" placeholder="e.g. Peanuts, Dairy, None" className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, allergies: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Family Medical History</label>
                    <input type="text" placeholder="e.g. Diabetes, Heart Disease" className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, family_history: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Occupation</label>
                    <select className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, occupation: e.target.value }))}>
                      {['Software Engineer', 'Teacher', 'Doctor', 'Student', 'Manual Labor', 'Other'].map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Activity Level</label>
                    <select className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, activity: e.target.value }))}>
                      {['Sedentary', 'Lightly Active', 'Moderately Active', 'Very Active'].map(a => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </div>
                </div>

                {/* Section 5: Diet Preferences */}
                <p className="text-xs font-black text-amber-400 uppercase tracking-widest mb-3">🥗 Diet Preferences</p>
                <div className="grid grid-cols-2 gap-4 mb-8">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Cuisine Preference</label>
                    <select className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, cuisine: e.target.value }))}>
                      {['South Indian', 'North Indian', 'Chinese', 'Japanese', 'Korean', 'Thai', 'Vietnamese', 'Indonesian', 'Mexican', 'Italian', 'French', 'Spanish', 'Greek', 'Mediterranean', 'Lebanese', 'Turkish', 'Moroccan', 'Ethiopian', 'Brazilian', 'Peruvian', 'American', 'British', 'German', 'Russian'].map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 block">Dietary Restrictions</label>
                    <select className="w-full p-4 border border-slate-600 rounded-2xl text-white bg-[#0f172a] font-bold outline-none focus:ring-2 focus:ring-indigo-500" onChange={e => setProfile(p => ({ ...p, restrictions: e.target.value }))}>
                      {['Vegetarian', 'Non-Vegetarian', 'Vegan', 'Keto', 'Paleo'].map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                </div>

                <button
                  id="submitProfile"
                  onClick={handleOnboarding}
                  className="w-full py-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-[1.5rem] font-black uppercase tracking-widest text-sm shadow-xl active:scale-95 transition-all"
                >
                  🚀 Save Profile &amp; Generate AI Report
                </button>
              </div>
            )}
          </div>
        )}

        {/* BUG FIX: single canvasRef for food scanner — duplicate removed */}
        <canvas ref={canvasRef} className="hidden" />

        {/* 🍱 Food Scanner Overlay */}
        {isScanningFood && (
          <div className="fixed inset-0 bg-black/90 z-[100] flex flex-col items-center justify-center p-10 backdrop-blur-xl">
            <div className="w-full max-w-2xl relative">
              <div className="absolute -top-12 left-0 right-0 flex justify-between items-center text-white">
                <h3 className="text-xl font-black uppercase tracking-widest">AI Food Analysis</h3>
                <button onClick={() => {
                  const stream = videoRef.current?.srcObject;
                  if (stream) stream.getTracks().forEach(t => t.stop());
                  setIsScanningFood(false);
                }} className="text-slate-400 hover:text-white font-bold">CANCEL</button>
              </div>
              <div className="relative aspect-video bg-slate-900 rounded-[2.5rem] overflow-hidden border-4 border-indigo-500/30 shadow-[0_0_50px_rgba(99,102,241,0.2)]">
                <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
                {scannedFood && (
                  <div className="absolute inset-0 bg-slate-900/95 flex flex-col items-center justify-center p-8 text-center backdrop-blur-xl">
                    <div className="flex items-center gap-3 mb-2">
                      <Sparkles size={32} className="text-indigo-400 animate-bounce" />
                      <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest ${scannedFood.verdict === 'excellent' ? 'bg-emerald-500/20 text-emerald-400' :
                        scannedFood.verdict === 'good' ? 'bg-sky-500/20 text-sky-400' :
                          scannedFood.verdict === 'avoid' ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
                        }`}>{scannedFood.verdict_label}</span>
                    </div>

                    <h2 className="text-4xl font-black text-white uppercase mb-1">{scannedFood.detected || 'Analysis Complete'}</h2>

                    <div className="flex gap-4 items-center justify-center mb-8">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest bg-slate-800/50 px-3 py-1 rounded-full">
                        Source: <span className="text-indigo-400">{scannedFood.detection_source}</span>
                      </p>
                      {scannedFood.confidence && (
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest bg-slate-800/50 px-3 py-1 rounded-full">
                          Confidence: <span className="text-emerald-400">{Math.round(scannedFood.confidence * 100)}%</span>
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-4 mt-2 w-full max-w-lg">
                      <div className="bg-[#0f172a] p-4 rounded-2xl border border-slate-700/50 shadow-inner">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Calories</p>
                        <p className="text-2xl font-black text-amber-400">{scannedFood?.nutrition?.calories || 0}</p>
                      </div>
                      <div className="bg-[#0f172a] p-4 rounded-2xl border border-slate-700/50 shadow-inner">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Protein</p>
                        <p className="text-2xl font-black text-emerald-400">{scannedFood?.nutrition?.protein || 0}g</p>
                      </div>
                      <div className="bg-[#0f172a] p-4 rounded-2xl border border-slate-700/50 shadow-inner">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Carbs</p>
                        <p className="text-2xl font-black text-sky-400">{scannedFood?.nutrition?.carbs || 0}g</p>
                      </div>
                      <div className="bg-[#0f172a] p-4 rounded-2xl border border-slate-700/50 shadow-inner">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Fat</p>
                        <p className="text-2xl font-black text-rose-400">{scannedFood?.nutrition?.fat || 0}g</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              {!scannedFood && (
                <button onClick={captureFood} className="mt-10 w-full bg-indigo-600 hover:bg-indigo-700 text-white py-5 rounded-[1.5rem] font-black uppercase tracking-widest text-lg shadow-2xl active:scale-95 transition-all">
                  Capture & Analyze
                </button>
              )}
            </div>
          </div>
        )}

        {/* 💧 Hydration Popup */}
        {showHydrationPopup && (
          <div className="fixed bottom-10 right-10 z-[110]">
            <div className="bg-sky-600 text-white p-6 rounded-3xl shadow-[0_20px_50px_rgba(14,165,233,0.3)] border border-sky-400/30 flex items-center gap-4">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md">
                <Droplets size={24} className="animate-pulse" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest opacity-80">Hydration Reminder</p>
                <p className="text-lg font-black">Time to drink water!</p>
              </div>
              <button onClick={() => setShowHydrationPopup(false)} className="ml-4 w-8 h-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20">✕</button>
            </div>
          </div>
        )}

        {/* 🎤 Global Floating Voice Button */}
        <div className="fixed bottom-10 right-1/2 translate-x-1/2 z-[150]">
          <button
            onClick={isListeningGlobal ? () => { } : handleGlobalVoiceInput}
            className={`w-16 h-16 flex items-center justify-center rounded-full shadow-2xl transition-all ${isListeningGlobal
              ? 'bg-rose-500 text-white animate-pulse shadow-[0_0_50px_rgba(244,63,94,0.6)] scale-110'
              : isProcessingVoice
                ? 'bg-amber-500 animate-spin text-white shadow-[0_0_30px_rgba(245,158,11,0.5)]'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white hover:scale-105 shadow-[0_10px_30px_rgba(79,70,229,0.4)]'
              }`}
            title="Global Voice Assistant"
          >
            {isListeningGlobal ? <MicOff size={28} /> : isProcessingVoice ? <Loader2 className="animate-spin" size={28} /> : <Mic size={28} />}
          </button>
        </div>

        {/* 🛠️ Debug Log Overlay */}
        <div className="fixed bottom-4 left-4 z-[200] bg-black/80 p-3 rounded-xl border border-white/10 text-[10px] font-mono text-emerald-400 pointer-events-none">
          {debugLogs.map((log, i) => (
            <div key={i} className={i === 0 ? 'text-white font-bold' : 'opacity-50'}>{`> ${log}`}</div>
          ))}
        </div>


      </main>
    </div>
  );
}

export default App;
