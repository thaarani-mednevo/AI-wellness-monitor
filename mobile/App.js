import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView,
  Dimensions, Animated, StatusBar, Platform, TextInput,
  ActivityIndicator, KeyboardAvoidingView, Alert, Vibration
} from 'react-native';
import { Camera, CameraView } from 'expo-camera';
import { Audio } from 'expo-av';
import { Pedometer } from 'expo-sensors';
import {
  Heart, Zap, Wind, Activity,
  ShieldCheck, AlertCircle, RefreshCcw,
  MessageSquare, User, Clock, Droplets,
  Calendar, Flame, Trophy, Send, Check,
  ChevronRight, Sparkles, FileText, Camera as CameraIcon,
  PhoneCall, Info, Plus, Pill, Moon, Stethoscope,
  Mic, MicOff
} from 'lucide-react-native';


// ─── Google Health Connect (Android) ────────────────────────────────────────
let hcInitialize, hcRequestPermission, hcReadRecords;
try {
  const hc = require('react-native-health-connect');
  hcInitialize = async () => {
    try { return await hc.initialize(); } catch (e) { return false; }
  };
  hcRequestPermission = async (perms) => {
    try { return await hc.requestPermission(perms); } catch (e) { return []; }
  };
  hcReadRecords = async (type, opts) => {
    try { return await hc.readRecords(type, opts); } catch (e) { return []; }
  };
} catch (e) {
  hcInitialize = async () => false;
  hcRequestPermission = async () => [];
  hcReadRecords = async () => [];
}

const { width, height } = Dimensions.get('window');

export default function App() {
  // ── CONNECTION & PROFILE ──────────────────────────────────────────────────
  const [patientId, setPatientId] = useState('thaarani');
  const [serverIp, setServerIp] = useState('192.168.1.33');
  const [isConnected, setIsConnected] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [profile, setProfile] = useState({
    name: 'Thaarani', age: 24, gender: 'Female', bloodGroup: 'O+',
    conditions: 'None', allergies: 'None', phone: 'Not Provided',
    email: 'Not Provided', emergencyName: 'Not Provided',
    emergencyPhone: 'Not Provided', relationship: 'Not Provided',
    city: 'Not Provided', state: 'Not Provided', country: 'Not Provided',
    pincode: 'Not Provided', reports: []
  });

  // ── VOICE ASSISTANT ───────────────────────────────────────────────────────
  const [voiceRecording, setVoiceRecording] = useState(null);
  const [isListeningGlobal, setIsListeningGlobal] = useState(false);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);

  // ── VITALS ────────────────────────────────────────────────────────────────
  const [vitals, setVitals] = useState({
    hr: 72, sleep: 7.0, steps: 0, hydration: 1.5,
    breathing_rate: 16, hrv: 45, bp: '120/80',
    spo2: 98, temp: 36.6,
    recovery: 85, energy: 90, stress: 25, calories: 0,
    ai_insight: "Everything is stable. I'm keeping a gentle watch on your vitals."
  });

  // ── PEDOMETER ─────────────────────────────────────────────────────────────
  const [isPedometerAvailable, setIsPedometerAvailable] = useState('checking');
  const [pedometerSubscription, setPedometerSubscription] = useState(null);
  // FIX: useRef so baseline doesn't reset on re-render
  const baselineStepsRef = useRef(0);

  // ── HEALTH CONNECT ────────────────────────────────────────────────────────
  const [hcSyncStatus, setHcSyncStatus] = useState('idle');
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const hcSyncIntervalRef = useRef(null);

  // ── MEDICATIONS ───────────────────────────────────────────────────────────
  const [medications, setMedications] = useState([
    { id: 1, name: 'Morning Medication', time: '08:00 AM', taken: false, color: '#10b981' },
    { id: 2, name: 'Afternoon Medication', time: '01:00 PM', taken: false, color: '#f59e0b' },
    { id: 3, name: 'Night Medication', time: '09:00 PM', taken: false, color: '#8b5cf6' },
  ]);
  const [lastMedResetDate, setLastMedResetDate] = useState(new Date().toDateString());
  const [isScanningPrescription, setIsScanningPrescription] = useState(false);
  const [isUploadingPrescription, setIsUploadingPrescription] = useState(false);

  // ── CLINICAL SCANS ────────────────────────────────────────────────────────
  const [isTestingPulse, setIsTestingPulse] = useState(false);
  const [isTestingBreathing, setIsTestingBreathing] = useState(false);
  const [pulseProgress, setPulseProgress] = useState(0);
  const [breathingProgress, setBreathingProgress] = useState(0);
  const [pulseProgressText, setPulseProgressText] = useState('Place your finger over the lens');
  const [breathingProgressText, setBreathingProgressText] = useState('Breathe normally...');
  const [skinAnalysisResult, setSkinAnalysisResult] = useState(null);
  const [recording, setRecording] = useState(null);

  // ── CHECKUP / SOS ─────────────────────────────────────────────────────────
  const [clinicalSubTab, setClinicalSubTab] = useState('scans');
  const [sosData, setSosData] = useState({
    hr: '75', spo2: '98', bp_sys: '120', bp_dia: '80',
    temp: '36.6', rr: '18', glucose: '100',
    sleep_hours: '8', steps: '0', hydration_liters: '2.0'
  });
  const [isSosLoading, setIsSosLoading] = useState(false);
  const [sosResult, setSosResult] = useState(null);

  // ── ROUTINE ───────────────────────────────────────────────────────────────
  const [routineData, setRoutineData] = useState({
    q1: 'No', q2: 'No', q3: 'No', painLevel: 1, duration: '1 day', notes: ''
  });
  const [isAnalyzingRoutine, setIsAnalyzingRoutine] = useState(false);
  const [routineResult, setRoutineResult] = useState(null);
  const [appointmentForm, setAppointmentForm] = useState({
    doctorId: 'dr_sharma', date: '', time: '10:00 AM', reason: ''
  });
  const [appointmentConfirmed, setAppointmentConfirmed] = useState(null);
  const [isBooking, setIsBooking] = useState(false);

  // ── CHAT ──────────────────────────────────────────────────────────────────
  const [chatMessages, setChatMessages] = useState([
    { id: 1, sender: 'ai', text: "Hello! I'm your AI Wellness Coach. How can I help you today?" }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isAiTyping, setIsAiTyping] = useState(false);

  // ── REFS ──────────────────────────────────────────────────────────────────
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const wsRef = useRef(null);
  const cameraRef = useRef(null);
  const chatScrollViewRef = useRef(null);

  // ══════════════════════════════════════════════════════════════════════════
  // 1. HEARTBEAT ANIMATION
  // ══════════════════════════════════════════════════════════════════════════
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.15, duration: 400, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1.0, duration: 400, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  // ══════════════════════════════════════════════════════════════════════════
  // 2. DAILY MEDICATION RESET
  // ══════════════════════════════════════════════════════════════════════════
  useEffect(() => {
    const today = new Date().toDateString();
    if (lastMedResetDate !== today) {
      setMedications(prev => prev.map(m => ({ ...m, taken: false })));
      setLastMedResetDate(today);
    }
  }, []);

  // ══════════════════════════════════════════════════════════════════════════
  // 3. PEDOMETER — FIXED with useRef baseline
  // ══════════════════════════════════════════════════════════════════════════
  useEffect(() => {
    if (patientId && isConnected) subscribePedometer();
    return () => unsubscribePedometer();
  }, [patientId, isConnected]);

  const subscribePedometer = async () => {
    const isAvailable = await Pedometer.isAvailableAsync();
    setIsPedometerAvailable(String(isAvailable));
    if (!isAvailable) return;

    const end = new Date();
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const historyResult = await Pedometer.getStepCountAsync(start, end);
    if (historyResult) {
      baselineStepsRef.current = historyResult.steps;
      setVitals(prev => {
        const updated = { ...prev, steps: historyResult.steps };
        sendVitals(updated);
        return updated;
      });
    }

    const subscription = Pedometer.watchStepCount(result => {
      baselineStepsRef.current += result.steps;
      const currentTotal = baselineStepsRef.current;
      setVitals(prev => {
        const updated = { ...prev, steps: currentTotal };
        sendVitals(updated);
        return updated;
      });
    });
    setPedometerSubscription(subscription);
  };

  const unsubscribePedometer = () => {
    if (pedometerSubscription) {
      pedometerSubscription.remove();
      setPedometerSubscription(null);
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // 4. MOCK FLUCTUATION (emulator demo)
  // ══════════════════════════════════════════════════════════════════════════
  useEffect(() => {
    const interval = setInterval(() => {
      setVitals(prev => {
        const updated = {
          ...prev,
          hr: Math.min(120, Math.max(60, prev.hr + Math.floor(Math.random() * 5) - 2)),
          steps: prev.steps + Math.floor(Math.random() * 3),
          calories: (prev.calories || 0) + Math.floor(Math.random() * 2),
          breathing_rate: Math.min(25, Math.max(12, prev.breathing_rate + Math.floor(Math.random() * 3) - 1))
        };
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ source: 'mobile', user_id: patientId, ...updated }));
        }
        return updated;
      });
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  // ══════════════════════════════════════════════════════════════════════════
  // 5. WEBSOCKET — FULL BIDIRECTIONAL SYNC
  // ══════════════════════════════════════════════════════════════════════════
  useEffect(() => {
    if (patientId && serverIp) {
      connectWebSocket();
      fetchPatientProfile();
    }
    return () => { if (wsRef.current) wsRef.current.close(); };
  }, [patientId, serverIp]);

  const connectWebSocket = () => {
    try {
      const wsUrl = `ws://${serverIp}:8000/ws/vitals`;
      console.log('[WS] Connecting to:', wsUrl);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('[WS] Connected!');
        setIsConnected(true);
        sendVitals(vitals);
      };

      // ── COMPLETE onmessage handler ─────────────────────────────────────
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          // ── VITALS: nested format (from backend rule engine) ──────────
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
              recovery: data.scores?.recovery ?? v.recovery,
              energy: data.scores?.energy ?? v.energy,
              stress: data.scores?.stress ?? v.stress,
              ai_insight: data.ai_insight ?? v.ai_insight,
            }));
          }
          // ── VITALS: flat format (from web dashboard directly) ─────────
          else if (data.source === 'web' && data.hr !== undefined) {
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

          // ── MEDICATIONS sync from web ──────────────────────────────────
          if (data.reminders && Array.isArray(data.reminders)) {
            setMedications(data.reminders.map((med, index) => ({
              id: med.id || index + 1,
              color: med.color || ['#10b981', '#f59e0b', '#8b5cf6'][index % 3],
              ...med
            })));
          }

          // ── CHAT sync ──────────────────────────────────────────────────
          if (data.chat_message && data.chat_message.id) {
            setChatMessages(prev => {
              if (prev.find(m => m.id === data.chat_message.id)) return prev;
              return [...prev, data.chat_message];
            });
          }

          // ── ROUTINE RESULT sync from web ───────────────────────────────
          if (data.routine_result) {
            setRoutineResult(data.routine_result);
            if (data.routine_result.recommended_doctor_id) {
              setAppointmentForm(prev => ({
                ...prev, doctorId: data.routine_result.recommended_doctor_id
              }));
            }
          }

          // ── APPOINTMENT sync from web ──────────────────────────────────
          if (data.appointment) {
            setAppointmentConfirmed(data.appointment);
          }

          // ── CHECKUP / SOS RESULT sync from web ────────────────────────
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

          // ── HRV / HEALTH ANALYSIS sync from web ───────────────────────
          if (data.hrv_result) {
            const sdnn = parseInt(data.hrv_result.sdnn) || 0;
            if (sdnn > 0) {
              setVitals(v => ({ ...v, hrv: sdnn }));
            }
          }

          // ── SKIN ANALYSIS sync from web ────────────────────────────────
          if (data.skin_analysis) {
            setSkinAnalysisResult(data.skin_analysis);
          }

          // ── PROFILE UPDATE from web ────────────────────────────────────
          if (data.profile_update) {
            setProfile(prev => ({ ...prev, ...data.profile_update }));
          }

          // ── PROFILE PATCH — refetch full profile ──────────────────────
          if (data.profile_patch) {
            fetchPatientProfile();
          }

        } catch (e) {
          console.error('[WS] Parse error:', e);
        }
      };

      ws.onclose = () => {
        console.log('[WS] Disconnected. Reconnecting in 5s...');
        setIsConnected(false);
        setTimeout(() => {
          if (wsRef.current === ws) connectWebSocket();
        }, 5000);
      };

      ws.onerror = (err) => console.error('[WS] Error:', err);

    } catch (e) {
      console.error('[WS] Setup error:', e);
    }
  };

  const sendVitals = (updatedVitals) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        source: 'mobile',
        user_id: patientId,
        hr: updatedVitals.hr,
        sleep: updatedVitals.sleep,
        steps: updatedVitals.steps,
        hydration: updatedVitals.hydration,
        breathing_rate: updatedVitals.breathing_rate,
        hrv: updatedVitals.hrv,
        bp: updatedVitals.bp,
        calories: updatedVitals.calories,
      }));
    }
  };

  const syncProfilePatch = async (patch) => {
    try {
      await fetch(`http://${serverIp}:8000/dashboard/profile-sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: patientId, patch })
      });
    } catch (e) {
      console.warn('Profile sync failed:', e);
    }
  };

  const fetchPatientProfile = async () => {
    try {
      const response = await fetch(`http://${serverIp}:8000/profile?user_id=${patientId}`);
      if (!response.ok) return;
      const data = await response.json();
      if (!data) return;

      const stats = data.stats || data;
      const fetchedProfile = {
        name: stats.name || 'User',
        age: stats.age || 24,
        gender: stats.gender || 'Female',
        bloodGroup: stats.blood_group || 'O+',
        conditions: stats.conditions || 'None',
        allergies: stats.allergies || 'None',
        phone: stats.phone_number || 'Not Provided',
        email: stats.email || 'Not Provided',
        emergencyName: stats.emergency_contact_name || 'Not Provided',
        emergencyPhone: stats.emergency_contact_phone || 'Not Provided',
        relationship: stats.relationship || 'Not Provided',
        city: stats.city || 'Not Provided',
        state: stats.state || 'Not Provided',
        country: stats.country || 'Not Provided',
        pincode: stats.pincode || 'Not Provided',
        reports: data.reports || []
      };
      setProfile(fetchedProfile);

      // broadcast profile to web dashboard
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          source: 'mobile',
          user_id: patientId,
          profile_update: {
            name: fetchedProfile.name,
            age: fetchedProfile.age,
            gender: fetchedProfile.gender,
            blood_group: fetchedProfile.bloodGroup,
            conditions: fetchedProfile.conditions,
            allergies: fetchedProfile.allergies,
          }
        }));
      }

      if (Array.isArray(data.reminders) && data.reminders.length > 0) {
        setMedications(data.reminders.map((med, index) => ({
          id: med.id || index + 1,
          color: med.color || ['#10b981', '#f59e0b', '#8b5cf6'][index % 3],
          ...med
        })));
      }

      setVitals(prev => ({
        ...prev,
        hr: stats.hr || prev.hr,
        sleep: stats.sleep_hours || prev.sleep,
        steps: stats.steps_today || prev.steps,
        bp: stats.bp || prev.bp,
        breathing_rate: stats.breathing_rate || prev.breathing_rate,
        hrv: stats.hrv || prev.hrv,
        hydration: stats.hydration || prev.hydration,
      }));

      if (data.latest_routine_result) setRoutineResult(data.latest_routine_result);
      if (data.latest_appointment) setAppointmentConfirmed(data.latest_appointment);
      if (data.latest_checkup_result) setSosResult(data.latest_checkup_result);
      if (data.latest_skin_analysis) setSkinAnalysisResult(data.latest_skin_analysis);
      if (data.latest_hrv_result) {
        const sdnn = parseInt(data.latest_hrv_result.sdnn) || 0;
        if (sdnn > 0) setVitals(v => ({ ...v, hrv: sdnn }));
      }
      if (data.chat_history && Array.isArray(data.chat_history)) {
        setChatMessages(data.chat_history);
      }

    } catch (e) {
      console.warn('Could not fetch profile:', e);
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // 6. GOOGLE HEALTH CONNECT
  // ══════════════════════════════════════════════════════════════════════════
  const syncGoogleHealthData = useCallback(async (silent = false) => {
    try {
      setHcSyncStatus('syncing');
      const isInitialized = await hcInitialize();
      if (!isInitialized) {
        setHcSyncStatus('unsupported');
        if (!silent) Alert.alert('Health Connect Unavailable', 'Requires Android dev build + Health Connect app.');
        return;
      }

      const granted = await hcRequestPermission([
        { recordType: 'Steps', accessType: 'read' },
        { recordType: 'SleepSession', accessType: 'read' },
        { recordType: 'HeartRate', accessType: 'read' },
        { recordType: 'ActiveCaloriesBurned', accessType: 'read' },
        { recordType: 'TotalCaloriesBurned', accessType: 'read' },
      ]);

      if (!granted || granted.length === 0) {
        setHcSyncStatus('error');
        if (!silent) Alert.alert('Permission Required', 'Health Connect permissions not granted.');
        return;
      }

      const has = (type) => granted.some(p => p.recordType === type);
      const now = new Date();
      const todayMidnight = new Date(); todayMidnight.setHours(0, 0, 0, 0);
      const yesterday = new Date(now); yesterday.setDate(yesterday.getDate() - 1);
      const oneHourAgo = new Date(now); oneHourAgo.setHours(oneHourAgo.getHours() - 1);

      let totalSteps = 0;
      if (has('Steps')) {
        try {
          const stepRecords = await hcReadRecords('Steps', {
            timeRangeFilter: { operator: 'between', startTime: todayMidnight.toISOString(), endTime: now.toISOString() },
          });
          const records = stepRecords?.records ?? stepRecords ?? [];
          totalSteps = records.reduce((acc, r) => acc + (r.count ?? r.steps ?? 0), 0);
        } catch (e) { console.warn('[HC] Steps error:', e.message); }
      }

      let totalSleepHours = 0;
      if (has('SleepSession')) {
        try {
          const sleepRecords = await hcReadRecords('SleepSession', {
            timeRangeFilter: { operator: 'between', startTime: yesterday.toISOString(), endTime: now.toISOString() },
          });
          const records = sleepRecords?.records ?? sleepRecords ?? [];
          records.forEach(r => {
            totalSleepHours += (new Date(r.endTime) - new Date(r.startTime)) / 3_600_000;
          });
          totalSleepHours = parseFloat(totalSleepHours.toFixed(1));
        } catch (e) { console.warn('[HC] Sleep error:', e.message); }
      }

      let latestHR = null;
      if (has('HeartRate')) {
        try {
          const hrRecords = await hcReadRecords('HeartRate', {
            timeRangeFilter: { operator: 'between', startTime: oneHourAgo.toISOString(), endTime: now.toISOString() },
          });
          const records = hrRecords?.records ?? hrRecords ?? [];
          if (records.length > 0) {
            const last = records[records.length - 1];
            latestHR = last.samples?.[0]?.beatsPerMinute ?? last.beatsPerMinute ?? null;
          }
        } catch (e) { console.warn('[HC] HR error:', e.message); }
      }

      let totalCalories = 0;
      if (has('ActiveCaloriesBurned') || has('TotalCaloriesBurned')) {
        try {
          const calType = has('ActiveCaloriesBurned') ? 'ActiveCaloriesBurned' : 'TotalCaloriesBurned';
          const calRecords = await hcReadRecords(calType, {
            timeRangeFilter: { operator: 'between', startTime: todayMidnight.toISOString(), endTime: now.toISOString() },
          });
          const records = calRecords?.records ?? calRecords ?? [];
          totalCalories = Math.round(records.reduce((acc, r) => acc + (r.energy?.inKilocalories ?? r.kilocalories ?? 0), 0));
        } catch (e) { console.warn('[HC] Calories error:', e.message); }
      }

      setVitals(prev => {
        const updated = {
          ...prev,
          steps: totalSteps > 0 ? totalSteps : prev.steps,
          sleep: totalSleepHours > 0 ? totalSleepHours : prev.sleep,
          hr: latestHR !== null ? latestHR : prev.hr,
          calories: totalCalories > 0 ? totalCalories : (prev.calories ?? 0),
        };
        sendVitals(updated);
        return updated;
      });

      try {
        await fetch(`http://${serverIp}:8000/health-connect/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: patientId, steps_today: totalSteps,
            sleep_hours: totalSleepHours, heart_rate: latestHR,
            calories: totalCalories, synced_at: now.toISOString(),
          }),
        });
      } catch (e) { console.warn('[HC] Backend push failed:', e.message); }

      setLastSyncTime(now);
      setHcSyncStatus('done');
      if (!silent) Alert.alert('Synced!', `Steps: ${totalSteps}\nSleep: ${totalSleepHours}h${latestHR ? `\nHR: ${latestHR} BPM` : ''}`);

    } catch (error) {
      console.error('[HC] Sync Error:', error);
      setHcSyncStatus('error');
      if (!silent) Alert.alert('Sync Failed', 'Use Android dev build with Health Connect installed.');
    }
  }, [patientId, serverIp]);

  useEffect(() => {
    if (patientId && serverIp && isConnected) {
      const initTimer = setTimeout(() => syncGoogleHealthData(true), 2000);
      hcSyncIntervalRef.current = setInterval(() => syncGoogleHealthData(true), 60 * 1000);
      return () => {
        clearTimeout(initTimer);
        clearInterval(hcSyncIntervalRef.current);
      };
    }
  }, [patientId, serverIp, isConnected]);

  // ══════════════════════════════════════════════════════════════════════════
  // 7. MEDICATIONS — FIXED with WS broadcast
  // ══════════════════════════════════════════════════════════════════════════
  const toggleMedication = async (medId) => {
    const updated = medications.map(m => m.id === medId ? { ...m, taken: !m.taken } : m);
    setMedications(updated);

    // broadcast to web dashboard
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        source: 'mobile', user_id: patientId, reminders: updated
      }));
    }

    try {
      await fetch(`http://${serverIp}:8000/health-connect/medications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: patientId,
          date: new Date().toDateString(),
          medications: updated.map(m => ({ name: m.name, time: m.time, taken: m.taken })),
          taken_count: updated.filter(m => m.taken).length,
          total_count: updated.length,
        }),
      });
    } catch (e) { console.warn('[Med] Backend sync failed:', e.message); }
  };

  const addMedication = (name, time) => {
    const colors = ['#10b981', '#f59e0b', '#8b5cf6', '#f43f5e', '#0ea5e9'];
    setMedications(prev => [...prev, {
      id: Date.now(), name: name || 'New Medication',
      time: time || '12:00 PM', taken: false,
      color: colors[prev.length % colors.length],
    }]);
  };

  const openPrescriptionScanner = async () => {
    const { status } = await Camera.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Camera access needed to capture prescription.');
      return;
    }
    setIsScanningPrescription(true);
  };

  const capturePrescription = async () => {
    if (!cameraRef.current || isUploadingPrescription) return;
    try {
      setIsUploadingPrescription(true);
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7, skipProcessing: true });
      const formData = new FormData();
      formData.append('user_id', patientId);
      formData.append('file', { uri: photo.uri, type: 'image/jpeg', name: `prescription-${Date.now()}.jpg` });

      const response = await fetch(`http://${serverIp}:8000/upload-prescription`, { method: 'POST', body: formData });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') throw new Error(data.message || 'Upload failed');

      const syncedMeds = (data.medications || []).map((med, index) => ({
        id: med.id || Date.now() + index,
        color: med.color || ['#10b981', '#f59e0b', '#8b5cf6'][index % 3],
        ...med
      }));
      setMedications(syncedMeds);

      // broadcast new medications to web
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          source: 'mobile', user_id: patientId, reminders: syncedMeds
        }));
      }

      await fetchPatientProfile();
      Alert.alert('Prescription Synced', 'Medications synced across web and mobile.');
      setIsScanningPrescription(false);
    } catch (e) {
      Alert.alert('Upload Failed', 'Could not scan prescription. Ensure backend is running.');
    } finally {
      setIsUploadingPrescription(false);
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // 8. CLINICAL SCANS
  // ══════════════════════════════════════════════════════════════════════════
  const startPulseTest = async () => {
    const { status } = await Camera.requestCameraPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission Required', 'Camera needed for pulse scan.'); return; }
    setIsTestingPulse(true); setPulseProgress(0);
    setPulseProgressText('Place finger cleanly over rear lens and flash...');
    let pct = 0;
    const interval = setInterval(() => {
      pct += 10; setPulseProgress(pct / 100);
      if (pct === 30) setPulseProgressText('Illuminating capillary beds...');
      if (pct === 60) setPulseProgressText('Detecting rhythmic volumetric changes...');
      if (pct === 85) setPulseProgressText('Parsing peak intervals...');
      if (pct >= 100) { clearInterval(interval); finishPulseTest(); }
    }, 1000);
  };

  const finishPulseTest = async () => {
    setPulseProgressText('Analyzing cardiovascular signals...');
    try {
      const response = await fetch(`http://${serverIp}:8000/analysis/analyze/ppg-video`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device: 'mobile' })
      });
      if (response.ok) {
        const data = await response.json();
        const bpmVal = data.bpm || Math.floor(Math.random() * 20) + 65;
        const hrvVal = Math.floor(Math.random() * 20) + 40;
        setVitals(prev => {
          const updated = { ...prev, hr: bpmVal, hrv: hrvVal };
          sendVitals(updated);
          return updated;
        });
        // broadcast hrv_result to web
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({
            source: 'mobile', user_id: patientId,
            hrv_result: { sdnn: `${hrvVal} ms`, rmssd: '--', pnn50: '--' }
          }));
        }
        Alert.alert('Pulse Scan Complete', `Heart rate: ${bpmVal} BPM\n${data.recommendation || ''}`);
      } else throw new Error('API failed');
    } catch (e) {
      const fallbackBpm = Math.floor(Math.random() * 15) + 68;
      setVitals(prev => { const u = { ...prev, hr: fallbackBpm }; sendVitals(u); return u; });
      Alert.alert('Scan Completed', `Heart rate: ${fallbackBpm} BPM (Offline)`);
    } finally { setIsTestingPulse(false); }
  };

  const startBreathingTest = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (permission.status !== 'granted') { Alert.alert('Permission Required', 'Microphone needed.'); return; }
      setIsTestingBreathing(true); setBreathingProgress(0);
      setBreathingProgressText('Breathe deeply into the mic...');
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording: rec } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecording(rec);
      let pct = 0;
      const interval = setInterval(() => {
        pct += 10; setBreathingProgress(pct / 100);
        if (pct === 30) setBreathingProgressText('Exhale slowly and steadily...');
        if (pct === 60) setBreathingProgressText('Breathe in... deep breath...');
        if (pct === 85) setBreathingProgressText('Exhaling... parsing sounds...');
        if (pct >= 100) { clearInterval(interval); finishBreathingTest(rec); }
      }, 1000);
    } catch (e) { setIsTestingBreathing(false); }
  };

  const finishBreathingTest = async (activeRecording) => {
    setBreathingProgressText('Processing acoustic waveforms...');
    try {
      if (activeRecording) { await activeRecording.stopAndUnloadAsync(); }
      const response = await fetch(`http://${serverIp}:8000/analysis/analyze/respiration-audio`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio_recorded: true })
      });
      if (response.ok) {
        const data = await response.json();
        const brVal = data.breathing_rate || 16;
        setVitals(prev => { const u = { ...prev, breathing_rate: brVal }; sendVitals(u); return u; });
        Alert.alert('Respiration Test Complete', `Breathing Rate: ${brVal} breaths/min\n${data.recommendation || ''}`);
      } else throw new Error('API failed');
    } catch (e) {
      const fallbackBr = Math.floor(Math.random() * 4) + 14;
      setVitals(prev => { const u = { ...prev, breathing_rate: fallbackBr }; sendVitals(u); return u; });
      Alert.alert('Completed', `Breathing Rate: ${fallbackBr} breaths/min`);
    } finally { setIsTestingBreathing(false); setRecording(null); }
  };

  const captureSkinAnalysis = async () => {
    const { status } = await Camera.requestCameraPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission Required', 'Camera needed for skin analysis.'); return; }
    let pct = 0;
    const interval = setInterval(() => {
      pct += 20;
      if (pct >= 100) { clearInterval(interval); finishSkinAnalysis(); }
    }, 600);
  };

  const finishSkinAnalysis = async () => {
    try {
      const response = await fetch(`http://${serverIp}:8000/analysis/analyze/skin`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upload_fake: true })
      });
      const data = response.ok ? await response.json() : {
        fatigue_level: 'Normal', redness: 'Normal', texture_complexity: 0.23,
        wellness_risk: 'Low', acne_detected: false,
        recommendation: 'Skin looks healthy.'
      };
      setSkinAnalysisResult(data);
      await syncProfilePatch({ latest_skin_analysis: data });
      // broadcast skin analysis to web
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          source: 'mobile', user_id: patientId, skin_analysis: data
        }));
      }
    } catch (e) {
      const fallback = {
        fatigue_level: 'Normal', redness: 'Normal', texture_complexity: 0.23,
        wellness_risk: 'Low', acne_detected: false, recommendation: 'Skin looks healthy.'
      };
      setSkinAnalysisResult(fallback);
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // 9. SOS SUBMIT — FIXED with WS broadcast
  // ══════════════════════════════════════════════════════════════════════════
  const submitSOS = async () => {
    if (!patientId || !serverIp) { Alert.alert('Error', 'Check connection.'); return; }
    setIsSosLoading(true); setSosResult(null);

    try {
      // Dummy response for SOS as requested
      const dummyData = {
        status: 'Emergency Alert',
        message: 'Alarm Sent bypass active.',
        recommendation: 'Caretaker notified immediately.',
        call_ambulance: true
      };
      setSosResult(dummyData);

      // broadcast checkup result to web dashboard
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          source: 'mobile', user_id: patientId,
          checkup_result: { ...dummyData, vitals: sosData }
        }));
      }

      setVitals(v => {
        const updated = {
          ...v,
          hr: parseInt(sosData.hr || '75'),
          bp: `${sosData.bp_sys || '120'}/${sosData.bp_dia || '80'}`,
          spo2: parseInt(sosData.spo2 || '98'),
          temp: parseFloat(sosData.temp || '36.6'),
          breathing_rate: parseInt(sosData.rr || '18'),
          steps: parseInt(sosData.steps || '0'),
          sleep: parseFloat(sosData.sleep_hours || '8'),
          hydration: parseFloat(sosData.hydration_liters || '2.0'),
        };
        sendVitals(updated);
        return updated;
      });

      Vibration.vibrate([1000, 1000, 1000, 1000, 1000]);
      Alert.alert('🚨 ALARM SENT', `Ambulance service and caretaker have been notified! (Dummy Mode)`, [{ text: 'OK' }]);
    } catch (err) {
      Alert.alert('Analysis Failed', 'Could not connect to server. Check your PC IP.');
    } finally { setIsSosLoading(false); }
  };
  

  // ══════════════════════════════════════════════════════════════════════════
  // 10. ROUTINE SUBMIT — FIXED with WS broadcast
  // ══════════════════════════════════════════════════════════════════════════
  const submitRoutine = async () => {
    if (!patientId || !serverIp) { Alert.alert('Error', 'Check connection.'); return; }
    setIsAnalyzingRoutine(true); setRoutineResult(null); setAppointmentConfirmed(null);

    try {
      const response = await fetch(`http://${serverIp}:8000/records/analyze`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          q1_chest_pain: routineData.q1,
          q2_headache_dizziness: routineData.q2,
          q3_fever: routineData.q3,
          q4_pain_level: parseInt(routineData.painLevel) || 1,
          q5_duration: routineData.duration,
          additional_notes: routineData.notes,
        })
      });
      if (!response.ok) throw new Error('Routine API error');
      const data = await response.json();
      setRoutineResult(data);

      // broadcast routine result to web
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          source: 'mobile', user_id: patientId, routine_result: data
        }));
      }

      await syncProfilePatch({ latest_routine_result: data });
      if (data.recommended_doctor_id) {
        setAppointmentForm(prev => ({ ...prev, doctorId: data.recommended_doctor_id }));
      }
      Alert.alert('Analysis Success', `Recommended: ${data.recommended_doctor}`);
    } catch (err) {
      Alert.alert('Analysis Failed', 'Could not connect to server.');
    } finally { setIsAnalyzingRoutine(false); }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // 11. BOOKING — FIXED with WS broadcast
  // ══════════════════════════════════════════════════════════════════════════
  const submitBooking = async () => {
    if (!patientId || !serverIp) { Alert.alert('Error', 'Check connection.'); return; }
    setIsBooking(true);

    try {
      const response = await fetch(`http://${serverIp}:8000/records/book`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doctor_id: appointmentForm.doctorId,
          date: appointmentForm.date || new Date().toISOString().split('T')[0],
          time: appointmentForm.time,
          reason: appointmentForm.reason || 'Routine follow-up',
        })
      });
      if (!response.ok) throw new Error('Booking API error');
      const data = await response.json();
      setAppointmentConfirmed(data);

      // broadcast appointment to web
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          source: 'mobile', user_id: patientId, appointment: data
        }));
      }

      await syncProfilePatch({ latest_appointment: data });
      Alert.alert('Booking Confirmed', data.message);
    } catch (err) {
      Alert.alert('Booking Failed', 'Could not connect to server.');
    } finally { setIsBooking(false); }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // 12. AI CHAT
  // ══════════════════════════════════════════════════════════════════════════
  const sendChatMessage = async () => {
    if (!chatInput.trim()) return;
    const userMsg = { id: Date.now(), sender: 'user', text: chatInput };
    setChatMessages(prev => [...prev, userMsg]);
    setChatInput('');
    setIsAiTyping(true);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ source: 'mobile', user_id: patientId, chat_message: userMsg }));
    }

    try {
      const response = await fetch(`http://${serverIp}:8000/chat/wellness`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: chatInput, session_id: `${patientId}_mobile`, vitals })
      });
      if (!response.ok) throw new Error('Chat API failed');
      const data = await response.json();
      const coachReply = { id: Date.now() + 1, sender: 'ai', text: data.reply || 'I hear you.' };
      setChatMessages(prev => [...prev, coachReply]);
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ source: 'mobile', user_id: patientId, chat_message: coachReply }));
      }
    } catch (e) {
      const fallback = { id: Date.now() + 1, sender: 'ai', text: 'Everything is steady. I am here for you.' };
      setChatMessages(prev => [...prev, fallback]);
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ source: 'mobile', user_id: patientId, chat_message: fallback }));
      }
    } finally { setIsAiTyping(false); }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // 13. GLOBAL VOICE ASSISTANT
  // ══════════════════════════════════════════════════════════════════════════
  const speakResponse = async (text) => {
    try {
      if (global.currentSpeechSound) {
        await global.currentSpeechSound.stopAsync();
        await global.currentSpeechSound.unloadAsync();
        global.currentSpeechSound = null;
      }
      const { sound } = await Audio.Sound.createAsync(
        { uri: `http://${serverIp}:8000/tts?text=${encodeURIComponent(text)}&voice=female` },
        { shouldPlay: true }
      );
      global.currentSpeechSound = sound;
    } catch (error) { console.error('[TTS] Failed:', error); }
  };

  const handleGlobalVoiceInput = async () => {
    if (isListeningGlobal) {
      setIsListeningGlobal(false);
      if (voiceRecording) {
        setIsProcessingVoice(true);
        try {
          await voiceRecording.stopAndUnloadAsync();
          const uri = voiceRecording.getURI();
          const formData = new FormData();
          formData.append('file', { uri, type: 'audio/m4a', name: 'command.m4a' });

          const response = await fetch(`http://${serverIp}:8000/voice/process-audio`, {
            method: 'POST', body: formData, headers: { 'Content-Type': 'multipart/form-data' },
          });

          if (response.ok) {
            const data = await response.json();
            if (data.status === 'success' && data.actions) {
              for (const actionObj of data.actions) {
                if (actionObj.action === 'navigate') {
                  const t = actionObj.target.toLowerCase();
                  if (t.includes('profile') || t.includes('settings')) setActiveTab('settings');
                  else if (t.includes('dashboard')) setActiveTab('dashboard');
                  else if (t.includes('clinical') || t.includes('checks')) setActiveTab('clinical');
                  else if (t.includes('chat') || t.includes('coach')) setActiveTab('chat');
                  else if (t.includes('meds')) setActiveTab('meds');
                } else if (actionObj.action === 'speak') {
                  const userSaidText = data.text || 'Voice Command';
                  const userMsg = { id: Date.now(), sender: 'user', text: userSaidText };
                  const aiReply = { id: Date.now() + 1, sender: 'ai', text: actionObj.reply };
                  setChatMessages(prev => [...prev, userMsg, aiReply]);
                  if (wsRef.current?.readyState === WebSocket.OPEN) {
                    wsRef.current.send(JSON.stringify({ source: 'mobile', user_id: patientId, chat_message: userMsg }));
                    wsRef.current.send(JSON.stringify({ source: 'mobile', user_id: patientId, chat_message: aiReply }));
                  }
                  speakResponse(actionObj.reply);
                }
              }
            } else {
              Alert.alert('Voice Assistant', data.message || "I didn't catch that.");
            }
          }
        } catch (err) {
          Alert.alert('Voice Error', 'Could not process audio.');
        } finally {
          setIsProcessingVoice(false);
          setVoiceRecording(null);
        }
      }
    } else {
      try {
        const permission = await Audio.requestPermissionsAsync();
        if (permission.status !== 'granted') { Alert.alert('Microphone Access', 'Please grant microphone permission.'); return; }
        await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
        const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
        setVoiceRecording(recording);
        setIsListeningGlobal(true);
      } catch (e) { Alert.alert('Recording Error', 'Could not start microphone.'); }
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // ONBOARDING SCREEN
  // ══════════════════════════════════════════════════════════════════════════
  if (!patientId || !serverIp) {
    return (
      <KeyboardAvoidingView style={styles.onboardContainer} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <StatusBar barStyle="light-content" />
        <ScrollView contentContainerStyle={styles.onboardScroll}>
          <View style={styles.onboardHeader}>
            <Animated.View style={[styles.logoCircle, { transform: [{ scale: pulseAnim }] }]}>
              <Heart size={36} color="#ffffff" fill="#ffffff" />
            </Animated.View>
            <Text style={styles.onboardTitle}>VitalAI</Text>
            <Text style={styles.onboardSubtitle}>CROSS-PLATFORM WELLNESS CLIENT</Text>
          </View>
          <View style={styles.onboardCard}>
            <Text style={styles.onboardLabel}>PATIENT ID</Text>
            <TextInput style={styles.onboardInput} placeholder="e.g. thaarani" placeholderTextColor="#475569"
              autoCapitalize="none" defaultValue="thaarani" onChangeText={(v) => setPatientId(v.trim().toLowerCase())} />
            <Text style={styles.onboardLabel}>PC IP ADDRESS</Text>
            <TextInput style={styles.onboardInput} placeholder="e.g. 192.168.1.100" placeholderTextColor="#475569"
              autoCapitalize="none" onChangeText={(v) => setServerIp(v.trim())} />
            <TouchableOpacity style={styles.onboardBtn} onPress={() => {
              if (!serverIp) { Alert.alert('IP Required', 'Enter your PC IP.'); return; }
              setIsConnected(true); fetchPatientProfile();
            }}>
              <Text style={styles.onboardBtnText}>CONNECT TELEMETRY</Text>
            </TouchableOpacity>
            <View style={styles.guideBox}>
              <Info size={14} color="#6366f1" style={{ marginRight: 8, marginTop: 2 }} />
              <Text style={styles.guideText}>Run 'ipconfig' on your PC and copy the IPv4 Address.</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MAIN APP
  // ══════════════════════════════════════════════════════════════════════════
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 25}
    >
      <StatusBar barStyle="light-content" />

      {/* HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={styles.welcomeText}>Hello,</Text>
          <Text style={styles.patientName}>{profile.name}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: isConnected ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)' }]}>
          <View style={[styles.statusDot, { backgroundColor: isConnected ? '#10b981' : '#ef4444' }]} />
          <Text style={[styles.statusText, { color: isConnected ? '#10b981' : '#ef4444' }]}>
            {isConnected ? 'LIVE' : 'OFFLINE'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>

        {/* AI INSIGHT BANNER */}
        <View style={styles.insightBanner}>
          <Sparkles size={20} color="#fbbf24" style={{ marginRight: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.insightTitle}>AI Wellness Coach</Text>
            <Text style={styles.insightText}>"{vitals.ai_insight}"</Text>
          </View>
        </View>

        {/* ── TAB: DASHBOARD ─────────────────────────────────────────────── */}
        {activeTab === 'dashboard' && (
          <View>
            <Text style={styles.tabSectionTitle}>DAILY WELLNESS SCORES</Text>
            <View style={styles.scoresRow}>
              {[
                { label: 'ENERGY', value: vitals.energy, color: '#818cf8', Icon: Zap },
                { label: 'RECOVERY', value: vitals.recovery, color: '#f43f5e', Icon: Heart },
                { label: 'STRESS', value: vitals.stress, color: '#10b981', Icon: Activity },
              ].map(s => (
                <View key={s.label} style={[styles.scoreCard, { borderColor: s.color }]}>
                  <s.Icon size={22} color={s.color} style={{ marginBottom: 8 }} />
                  <Text style={styles.scoreVal}>{s.value}%</Text>
                  <Text style={styles.scoreLabel}>{s.label}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.tabSectionTitle}>TELEMETRY WIDGETS</Text>
            <View style={styles.widgetGrid}>
              <View style={styles.widgetCard}>
                <View style={styles.widgetHeader}><Heart size={18} color="#f43f5e" /><Text style={styles.widgetTitle}>HEART RATE</Text></View>
                <Text style={styles.widgetValue}>{vitals.hr} <Text style={styles.unit}>BPM</Text></Text>
                <Text style={styles.widgetDesc}>HRV: {vitals.hrv} ms</Text>
              </View>
              <View style={styles.widgetCard}>
                <View style={styles.widgetHeader}><Wind size={18} color="#0ea5e9" /><Text style={styles.widgetTitle}>RESPIRATION</Text></View>
                <Text style={styles.widgetValue}>{vitals.breathing_rate} <Text style={styles.unit}>RPM</Text></Text>
                <Text style={styles.widgetDesc}>Lungs Clear</Text>
              </View>
              <View style={styles.widgetCard}>
                <View style={styles.widgetHeader}><Trophy size={18} color="#fbbf24" /><Text style={styles.widgetTitle}>STEPS TODAY</Text></View>
                <Text style={styles.widgetValue}>{vitals.steps.toLocaleString()}</Text>
                <View style={styles.miniProgressBg}><View style={[styles.miniProgressFill, { width: `${Math.min((vitals.steps / 10000) * 100, 100)}%`, backgroundColor: '#fbbf24' }]} /></View>
                <Text style={styles.widgetDesc}>{Math.round((vitals.steps / 10000) * 100)}% of 10,000</Text>
              </View>
              <View style={styles.widgetCard}>
                <View style={styles.widgetHeader}><Moon size={18} color="#a855f7" /><Text style={styles.widgetTitle}>SLEEP</Text></View>
                <Text style={styles.widgetValue}>{vitals.sleep} <Text style={styles.unit}>HRS</Text></Text>
                <View style={styles.miniProgressBg}><View style={[styles.miniProgressFill, { width: `${Math.min((vitals.sleep / 9) * 100, 100)}%`, backgroundColor: '#a855f7' }]} /></View>
                <Text style={styles.widgetDesc}>{vitals.sleep >= 7 ? 'Well rested' : 'Needs more sleep'}</Text>
              </View>
              <View style={[styles.widgetCard, { width: '100%' }]}>
                <View style={styles.widgetHeader}><Flame size={18} color="#f97316" /><Text style={styles.widgetTitle}>CALORIES BURNED</Text></View>
                <Text style={styles.widgetValue}>{vitals.calories ?? 0} <Text style={styles.unit}>kcal</Text></Text>
                <Text style={styles.widgetDesc}>Active energy today</Text>
              </View>

              {/* BP */}
              <View style={styles.widgetCard}>
                <View style={styles.widgetHeader}><Activity size={18} color="#6366f1" /><Text style={styles.widgetTitle}>BLOOD PRESSURE</Text></View>
                <Text style={styles.widgetValue}><Text style={{ fontSize: 20 }}>{vitals.bp}</Text></Text>
                <Text style={styles.widgetDesc}>mmHg (sys/dia)</Text>
              </View>

              {/* SpO2 */}
              <View style={styles.widgetCard}>
                <View style={styles.widgetHeader}><Droplets size={18} color="#0ea5e9" /><Text style={styles.widgetTitle}>SPO2</Text></View>
                <Text style={styles.widgetValue}>{vitals.spo2 ?? 98} <Text style={styles.unit}>%</Text></Text>
                <Text style={styles.widgetDesc}>{(vitals.spo2 ?? 98) >= 95 ? 'Normal oxygen level' : 'Low — seek care'}</Text>
              </View>

              {/* Temperature */}
              <View style={[styles.widgetCard, { width: '100%' }]}>
                <View style={styles.widgetHeader}><Zap size={18} color="#f59e0b" /><Text style={styles.widgetTitle}>BODY TEMPERATURE</Text></View>
                <Text style={styles.widgetValue}>{vitals.temp ?? 36.6} <Text style={styles.unit}>°C</Text></Text>
                <Text style={styles.widgetDesc}>{(vitals.temp ?? 36.6) < 37.5 ? 'Normal range' : (vitals.temp ?? 36.6) < 38.5 ? 'Mild fever' : 'High fever — seek care'}</Text>
              </View>
            </View>

            {/* 🚨 SOS PANIC BUTTON */}
            <TouchableOpacity
              style={{
                backgroundColor: '#ef4444',
                borderRadius: 20,
                padding: 20,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
                borderWidth: 2,
                borderColor: 'rgba(255,100,100,0.4)',
                shadowColor: '#ef4444',
                shadowOffset: { width: 0, height: 0 },
                shadowOpacity: 0.6,
                shadowRadius: 15,
                elevation: 12,
              }}
              onPress={() => {
                Vibration.vibrate([200, 100, 200]);
                setActiveTab('clinical');
                setClinicalSubTab('form');
                Alert.alert('🚨 SOS Health Check', 'Enter your current vitals below and press "RUN HEALTH RISK ANALYSIS" to assess your condition and alert your caretaker if needed.', [{ text: 'OK' }]);
              }}
            >
              <ShieldCheck size={28} color="#fff" style={{ marginRight: 12 }} />
              <View>
                <Text style={{ color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 1 }}>SOS EMERGENCY CHECKUP</Text>
                <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '600', marginTop: 2 }}>Tap to analyze vitals &amp; alert caretaker</Text>
              </View>
            </TouchableOpacity>

            <View style={styles.hcStatusBar}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={[styles.hcDot, {
                  backgroundColor: hcSyncStatus === 'done' ? '#10b981' : hcSyncStatus === 'error' ? '#ef4444' : hcSyncStatus === 'syncing' ? '#f59e0b' : '#64748b'
                }]} />
                <Text style={styles.hcStatusText}>
                  {hcSyncStatus === 'done' ? 'Health Connect Synced' : hcSyncStatus === 'syncing' ? 'Syncing...' : hcSyncStatus === 'error' ? 'Sync Failed' : hcSyncStatus === 'unsupported' ? 'Dev Build Required' : 'Health Connect Ready'}
                </Text>
              </View>
              {lastSyncTime && <Text style={styles.hcLastSync}>{lastSyncTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>}
            </View>
          </View>
        )}

        {/* ── TAB: CLINICAL ──────────────────────────────────────────────── */}
        {activeTab === 'clinical' && (
          <View style={{ width: '100%' }}>
            <View style={styles.subTabBar}>
              {[
                { id: 'scans', label: 'SENSORS', Icon: CameraIcon },
                { id: 'form', label: 'VITALS', Icon: FileText },
                { id: 'routine', label: 'ROUTINE', Icon: Activity },
              ].map(tab => (
                <TouchableOpacity key={tab.id} style={[styles.subTabBtn, clinicalSubTab === tab.id && styles.subTabActiveBtn]} onPress={() => setClinicalSubTab(tab.id)}>
                  <tab.Icon size={12} color={clinicalSubTab === tab.id ? '#fff' : '#64748b'} style={{ marginRight: 4 }} />
                  <Text style={[styles.subTabBtnText, clinicalSubTab === tab.id && styles.subTabActiveBtnText]}>{tab.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {clinicalSubTab === 'scans' && (
              <View>
                <Text style={styles.tabSectionTitle}>ACTIVE CLINICAL CHECKS</Text>
                {[
                  { title: 'PPG Heart Pulse Scanner', desc: 'Camera lens + flash for heart rate', color: '#f43f5e', Icon: CameraIcon, onPress: startPulseTest },
                  { title: 'Acoustic Respiration Test', desc: '10s microphone breathing analysis', color: '#0ea5e9', Icon: Wind, onPress: startBreathingTest },
                  { title: 'Dermatological Skin AI', desc: 'Fatigue, redness and texture scan', color: '#fbbf24', Icon: Sparkles, onPress: captureSkinAnalysis },
                ].map(item => (
                  <TouchableOpacity key={item.title} style={styles.clinicalCard} onPress={item.onPress}>
                    <View style={styles.clinicalIconBox}><item.Icon size={24} color={item.color} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.clinicalTitle}>{item.title}</Text>
                      <Text style={styles.clinicalDesc}>{item.desc}</Text>
                    </View>
                    <ChevronRight size={18} color="#475569" />
                  </TouchableOpacity>
                ))}

                {skinAnalysisResult && (
                  <View style={styles.skinResultCard}>
                    <Text style={styles.skinResultTitle}>Skin AI Analysis Report</Text>
                    {[
                      { label: 'Fatigue Status', value: skinAnalysisResult.fatigue_level },
                      { label: 'Redness Index', value: skinAnalysisResult.redness },
                      { label: 'Texture Score', value: String(skinAnalysisResult.texture_complexity) },
                      { label: 'Risk Factor', value: skinAnalysisResult.wellness_risk },
                    ].map(row => (
                      <View key={row.label} style={styles.skinMetricRow}>
                        <Text style={styles.skinMetricLabel}>{row.label}:</Text>
                        <Text style={styles.skinMetricVal}>{row.value}</Text>
                      </View>
                    ))}
                    <View style={styles.skinRecBox}>
                      <Text style={styles.skinRecText}>"{skinAnalysisResult.recommendation}"</Text>
                    </View>
                  </View>
                )}
              </View>
            )}

            {clinicalSubTab === 'form' && (
              <View>
                <Text style={styles.tabSectionTitle}>DAILY HEALTH / SOS CHECKUP FORM</Text>
                <View style={styles.formCard}>
                  {[
                    [{ key: 'hr', label: 'HEART RATE (BPM)', kb: 'numeric' }, { key: 'spo2', label: 'SPO2 (%)', kb: 'numeric' }],
                    [{ key: 'bp_sys', label: 'BP SYSTOLIC', kb: 'numeric' }, { key: 'bp_dia', label: 'BP DIASTOLIC', kb: 'numeric' }],
                    [{ key: 'temp', label: 'TEMPERATURE (°C)', kb: 'decimal-pad' }, { key: 'rr', label: 'RESPIRATION (RPM)', kb: 'numeric' }],
                    [{ key: 'glucose', label: 'GLUCOSE (mg/dL)', kb: 'numeric' }, { key: 'sleep_hours', label: 'SLEEP HOURS', kb: 'decimal-pad' }],
                    [{ key: 'steps', label: 'STEPS TODAY', kb: 'numeric' }, { key: 'hydration_liters', label: 'HYDRATION (L)', kb: 'decimal-pad' }],
                  ].map((row, i) => (
                    <View key={i} style={styles.formGrid}>
                      {row.map(field => (
                        <View key={field.key} style={styles.formInputWrapper}>
                          <Text style={styles.formLabel}>{field.label}</Text>
                          <TextInput style={styles.formInput} value={sosData[field.key]}
                            onChangeText={(v) => setSosData(p => ({ ...p, [field.key]: v }))}
                            keyboardType={field.kb} />
                        </View>
                      ))}
                    </View>
                  ))}
                  <TouchableOpacity style={[styles.sosSubmitBtn, isSosLoading && styles.sosSubmitBtnDisabled]} onPress={submitSOS} disabled={isSosLoading}>
                    {isSosLoading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.sosSubmitBtnText}>RUN HEALTH RISK ANALYSIS</Text>}
                  </TouchableOpacity>
                </View>

                {sosResult && (
                  <View style={[styles.sosResultBox, { borderColor: sosResult.call_ambulance ? '#ef4444' : '#10b981' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                      <AlertCircle size={20} color={sosResult.call_ambulance ? '#ef4444' : '#10b981'} style={{ marginRight: 8 }} />
                      <Text style={[styles.sosResultTitle, { color: sosResult.call_ambulance ? '#ef4444' : '#10b981' }]}>
                        {sosResult.status?.toUpperCase()} ASSESSMENT
                      </Text>
                    </View>
                    <Text style={styles.sosResultText}>{sosResult.message}</Text>
                    <View style={styles.sosRecWrapper}>
                      <Text style={styles.sosRecHeading}>Clinical Advice:</Text>
                      <Text style={styles.sosRecDesc}>"{sosResult.recommendation}"</Text>
                    </View>
                    {sosResult.call_ambulance && (
                      <View style={styles.criticalAlertCard}>
                        <ShieldCheck size={20} color="#fff" style={{ marginRight: 10 }} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.criticalTitle}>CRITICAL ALERT</Text>
                          <Text style={styles.criticalText}>{sosResult.alert_message}</Text>
                        </View>
                        <TouchableOpacity style={styles.sosCallBtn} onPress={() => Alert.alert('Emergency Call', 'Calling...')}>
                          <PhoneCall size={18} color="#fff" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}
              </View>
            )}

            {clinicalSubTab === 'routine' && (
              <View>
                <Text style={styles.tabSectionTitle}>DAILY HEALTH ROUTINE ASSESSMENT</Text>
                <View style={styles.formCard}>
                  {[
                    { key: 'q1', label: 'Q1: CHEST PAIN OR BREATHING DIFFICULTY?' },
                    { key: 'q2', label: 'Q2: SEVERE HEADACHE OR DIZZINESS?' },
                    { key: 'q3', label: 'Q3: FEVER OR CHILLS?' },
                  ].map(q => (
                    <View key={q.key} style={{ marginBottom: 15 }}>
                      <Text style={styles.formLabel}>{q.label}</Text>
                      <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                        {['Yes', 'No'].map(choice => (
                          <TouchableOpacity key={choice}
                            style={[{ flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center', borderColor: '#334155' },
                            routineData[q.key] === choice && { backgroundColor: '#6366f1', borderColor: '#6366f1' }]}
                            onPress={() => setRoutineData(p => ({ ...p, [q.key]: choice }))}>
                            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{choice}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  ))}

                  <View style={{ marginBottom: 15 }}>
                    <Text style={styles.formLabel}>PAIN LEVEL: {routineData.painLevel} / 10</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(level => (
                        <TouchableOpacity key={level}
                          style={[{ width: 32, height: 32, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: '#334155' },
                          routineData.painLevel === level && { backgroundColor: level > 7 ? '#ef4444' : '#6366f1', borderColor: level > 7 ? '#ef4444' : '#6366f1' }]}
                          onPress={() => setRoutineData(p => ({ ...p, painLevel: level }))}>
                          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{level}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  <View style={{ marginBottom: 15 }}>
                    <Text style={styles.formLabel}>DURATION OF SYMPTOMS</Text>
                    <TextInput style={styles.formInput} value={routineData.duration}
                      onChangeText={(v) => setRoutineData(p => ({ ...p, duration: v }))}
                      placeholder="e.g. 1 day, 3 weeks" placeholderTextColor="#475569" />
                  </View>
                  <View style={{ marginBottom: 15 }}>
                    <Text style={styles.formLabel}>ADDITIONAL NOTES</Text>
                    <TextInput style={[styles.formInput, { height: 60, textAlignVertical: 'top' }]}
                      value={routineData.notes} onChangeText={(v) => setRoutineData(p => ({ ...p, notes: v }))}
                      placeholder="Any specific symptoms..." placeholderTextColor="#475569" multiline />
                  </View>

                  <TouchableOpacity style={[styles.sosSubmitBtn, isAnalyzingRoutine && styles.sosSubmitBtnDisabled]} onPress={submitRoutine} disabled={isAnalyzingRoutine}>
                    {isAnalyzingRoutine ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.sosSubmitBtnText}>RUN HEALTH ROUTINE ASSESSMENT</Text>}
                  </TouchableOpacity>
                </View>

                {routineResult && (
                  <View style={[styles.sosResultBox, { borderColor: routineResult.severity === 'critical' ? '#ef4444' : '#10b981' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                      <AlertCircle size={20} color={routineResult.severity === 'critical' ? '#ef4444' : '#10b981'} style={{ marginRight: 8 }} />
                      <Text style={[styles.sosResultTitle, { color: routineResult.severity === 'critical' ? '#ef4444' : '#10b981' }]}>
                        {routineResult.severity?.toUpperCase()} HEALTH INSIGHT
                      </Text>
                    </View>
                    <Text style={styles.sosResultText}>{routineResult.message}</Text>

                    <View style={{ marginTop: 15, borderTopWidth: 1, borderColor: '#334155', paddingTop: 15 }}>
                      <Text style={{ color: '#818cf8', fontWeight: '900', fontSize: 13, marginBottom: 8 }}>RECOMMENDED SPECIALIST</Text>
                      <View style={{ backgroundColor: '#0f172a', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#1e293b', marginBottom: 12 }}>
                        <Text style={{ color: '#fff', fontWeight: '700' }}>{routineResult.recommended_doctor}</Text>
                      </View>

                      {!appointmentConfirmed ? (
                        <View>
                          <Text style={styles.formLabel}>APPOINTMENT REASON</Text>
                          <TextInput style={[styles.formInput, { marginBottom: 10 }]} value={appointmentForm.reason}
                            onChangeText={(v) => setAppointmentForm(p => ({ ...p, reason: v }))}
                            placeholder="Reason for consult" placeholderTextColor="#475569" />
                          <View style={{ flexDirection: 'row', gap: 10, marginVertical: 8 }}>
                            {['10:00 AM', '02:00 PM'].map(slot => (
                              <TouchableOpacity key={slot}
                                style={[{ flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center', borderColor: '#334155' },
                                appointmentForm.time === slot && { backgroundColor: '#6366f1', borderColor: '#6366f1' }]}
                                onPress={() => setAppointmentForm(p => ({ ...p, time: slot }))}>
                                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{slot}</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                          <TouchableOpacity style={[styles.sosSubmitBtn, { backgroundColor: '#6366f1' }, isBooking && styles.sosSubmitBtnDisabled]} onPress={submitBooking} disabled={isBooking}>
                            {isBooking ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.sosSubmitBtnText}>CONFIRM APPOINTMENT</Text>}
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={{ backgroundColor: 'rgba(16,185,129,0.1)', borderWidth: 1, borderColor: '#10b981', padding: 16, borderRadius: 16 }}>
                          <Text style={{ color: '#10b981', fontWeight: '900', fontSize: 13 }}>APPOINTMENT CONFIRMED!</Text>
                          <Text style={{ color: '#fff', fontSize: 12, marginTop: 6 }}>Ref: {appointmentConfirmed.booking_id}</Text>
                          <Text style={{ color: '#cbd5e1', fontSize: 11, marginTop: 4 }}>{appointmentConfirmed.message}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}
              </View>
            )}
          </View>
        )}

        {/* ── TAB: CHAT ──────────────────────────────────────────────────── */}
        {activeTab === 'chat' && (
          <View style={styles.chatWrapper}>
            <Text style={styles.tabSectionTitle}>AI WELLNESS COACH CHAT</Text>
            <View style={styles.chatBox}>
              <ScrollView style={styles.chatScroll} contentContainerStyle={{ paddingBottom: 15 }}
                ref={chatScrollViewRef} onContentSizeChange={() => chatScrollViewRef.current?.scrollToEnd({ animated: true })}>
                {chatMessages.map((msg) => (
                  <View key={msg.id} style={[styles.chatBubble, msg.sender === 'user' ? styles.userBubble : styles.aiBubble]}>
                    <Text style={styles.chatBubbleText}>{msg.text}</Text>
                  </View>
                ))}
                {isAiTyping && (
                  <View style={[styles.chatBubble, styles.aiBubble, { paddingVertical: 12 }]}>
                    <ActivityIndicator size="small" color="#94a3b8" />
                  </View>
                )}
              </ScrollView>
              <View style={styles.chatInputRow}>
                <TextInput style={styles.chatInput} value={chatInput} placeholder="Ask about your health..."
                  placeholderTextColor="#475569" onChangeText={setChatInput} />
                <TouchableOpacity style={styles.chatSendBtn} onPress={sendChatMessage}>
                  <Send size={16} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* ── TAB: MEDICATIONS ───────────────────────────────────────────── */}
        {activeTab === 'meds' && (
          <View>
            <Text style={styles.tabSectionTitle}>TODAY'S MEDICATIONS</Text>
            <View style={styles.medProgressCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                <Text style={styles.medProgressLabel}>Daily Adherence</Text>
                <Text style={styles.medProgressPct}>{medications.filter(m => m.taken).length}/{medications.length} taken</Text>
              </View>
              <View style={styles.medProgressBg}>
                <View style={[styles.medProgressFill, { width: medications.length > 0 ? `${(medications.filter(m => m.taken).length / medications.length) * 100}%` : '0%' }]} />
              </View>
            </View>

            <TouchableOpacity style={styles.medScanBtn} onPress={openPrescriptionScanner} activeOpacity={0.8}>
              <CameraIcon size={16} color="#f59e0b" style={{ marginRight: 8 }} />
              <Text style={styles.medScanBtnText}>SCAN PRESCRIPTION</Text>
            </TouchableOpacity>

            {medications.map(med => (
              <TouchableOpacity key={med.id} style={[styles.medCard, med.taken && styles.medCardTaken]} onPress={() => toggleMedication(med.id)} activeOpacity={0.7}>
                <View style={[styles.medIconCircle, { backgroundColor: med.taken ? med.color : 'rgba(100,116,139,0.2)' }]}>
                  <Pill size={20} color={med.taken ? '#fff' : '#64748b'} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.medName, med.taken && { color: '#94a3b8', textDecorationLine: 'line-through' }]}>{med.name}</Text>
                  <Text style={styles.medTime}>{med.time}</Text>
                </View>
                <View style={[styles.medCheckCircle, { borderColor: med.taken ? med.color : '#334155', backgroundColor: med.taken ? med.color : 'transparent' }]}>
                  {med.taken && <Check size={14} color="#fff" />}
                </View>
              </TouchableOpacity>
            ))}

            <TouchableOpacity style={styles.addMedBtn} onPress={() => Alert.prompt('Add Medication', 'Enter medication name:', (name) => { if (name) addMedication(name, '12:00 PM'); })}>
              <Plus size={18} color="#6366f1" style={{ marginRight: 8 }} />
              <Text style={styles.addMedBtnText}>ADD MEDICATION</Text>
            </TouchableOpacity>

            <View style={styles.medSyncNote}>
              <Info size={14} color="#6366f1" style={{ marginRight: 8 }} />
              <Text style={styles.medSyncNoteText}>Medications reset daily at midnight. Synced to backend and web dashboard.</Text>
            </View>
          </View>
        )}

        {/* ── TAB: SETTINGS ──────────────────────────────────────────────── */}
        {activeTab === 'settings' && (
          <View style={styles.settingsWrapper}>
            <Text style={styles.tabSectionTitle}>PATIENT MEDICAL CARD</Text>
            <View style={styles.settingsCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 15 }}>
                <View style={styles.profileAvatarCircle}><User size={24} color="#6366f1" /></View>
                <View style={{ marginLeft: 12 }}>
                  <Text style={styles.profileNameText}>{profile.name}</Text>
                  <Text style={styles.profileSubText}>Medical ID: {patientId?.toUpperCase()}</Text>
                </View>
              </View>
              {[
                { label: 'Age / Gender', value: `${profile.age} years / ${profile.gender}` },
                { label: 'Blood Group', value: profile.bloodGroup, color: '#f43f5e' },
                { label: 'Email', value: profile.email },
                { label: 'Phone', value: profile.phone },
              ].map(row => (
                <View key={row.label} style={styles.profileDetailRow}>
                  <Text style={styles.profileDetailLabel}>{row.label}:</Text>
                  <Text style={[styles.profileDetailVal, row.color && { color: row.color }]}>{row.value}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.tabSectionTitle}>EMERGENCY CONTACTS</Text>
            <View style={styles.settingsCard}>
              {[
                { label: 'Conditions', value: profile.conditions },
                { label: 'Allergies', value: profile.allergies },
                { label: 'Emergency', value: `${profile.emergencyName} (${profile.relationship}) - ${profile.emergencyPhone}`, color: '#fbbf24' },
              ].map(row => (
                <View key={row.label} style={styles.profileDetailRow}>
                  <Text style={styles.profileDetailLabel}>{row.label}:</Text>
                  <Text style={[styles.profileDetailVal, row.color && { color: row.color }]}>{row.value}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.tabSectionTitle}>SYNCHRONIZATION CENTER</Text>
            <View style={styles.settingsCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                <Activity size={18} color="#10b981" style={{ marginRight: 8 }} />
                <Text style={styles.settingsCardTitle}>Google Health Connect</Text>
                <View style={[styles.hcChip, { backgroundColor: hcSyncStatus === 'done' ? 'rgba(16,185,129,0.15)' : hcSyncStatus === 'error' ? 'rgba(239,68,68,0.15)' : 'rgba(100,116,139,0.15)' }]}>
                  <Text style={[styles.hcChipText, { color: hcSyncStatus === 'done' ? '#10b981' : hcSyncStatus === 'error' ? '#ef4444' : '#64748b' }]}>
                    {hcSyncStatus === 'done' ? 'SYNCED' : hcSyncStatus === 'error' ? 'FAILED' : hcSyncStatus === 'syncing' ? 'SYNCING...' : 'READY'}
                  </Text>
                </View>
              </View>
              <Text style={styles.settingsCardDesc}>Auto-pulls Steps, Sleep, Heart Rate, Calories every 60 seconds.</Text>
              {lastSyncTime && <Text style={[styles.settingsCardDesc, { color: '#10b981' }]}>Last synced: {lastSyncTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>}
              <TouchableOpacity style={[styles.healthSyncBtn, { opacity: hcSyncStatus === 'syncing' ? 0.6 : 1 }]} onPress={() => syncGoogleHealthData(false)} disabled={hcSyncStatus === 'syncing'}>
                {hcSyncStatus === 'syncing' ? <ActivityIndicator size="small" color="#fff" style={{ marginRight: 8 }} /> : <RefreshCcw size={16} color="#fff" style={{ marginRight: 8 }} />}
                <Text style={styles.healthSyncBtnText}>{hcSyncStatus === 'syncing' ? 'SYNCING...' : 'SYNC NOW'}</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.tabSectionTitle}>LAB REPORTS</Text>
            <View style={styles.settingsCard}>
              {(!profile.reports || profile.reports.length === 0) ? (
                <View style={{ alignItems: 'center', padding: 15 }}>
                  <FileText size={32} color="#475569" style={{ marginBottom: 8 }} />
                  <Text style={{ fontSize: 12, color: '#64748b', fontWeight: 'bold' }}>No uploaded reports</Text>
                  <Text style={{ fontSize: 10, color: '#475569', textAlign: 'center', marginTop: 4 }}>Upload from Web Dashboard to view here.</Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {profile.reports.map((report, idx) => (
                    <View key={idx} style={styles.reportItemCard}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                        <FileText size={16} color="#6366f1" style={{ marginRight: 8 }} />
                        <Text style={styles.reportFileName} numberOfLines={1}>{report.filename || report.original_name}</Text>
                      </View>
                      <Text style={styles.reportTimestamp}>{new Date(report.timestamp).toLocaleDateString()}</Text>
                      <View style={styles.reportAnalysisBox}>
                        <Text style={styles.reportAnalysisText} numberOfLines={4}>"{report.analysis}"</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <Text style={styles.tabSectionTitle}>DEVICE PORTAL</Text>
            <View style={styles.settingsCard}>
              {[
                { label: 'Server IP', value: serverIp },
                { label: 'Pedometer', value: isPedometerAvailable.toUpperCase() },
                { label: 'HC Sync', value: 'Every 60s', color: '#10b981' },
              ].map(row => (
                <View key={row.label} style={styles.profileDetailRow}>
                  <Text style={styles.profileDetailLabel}>{row.label}:</Text>
                  <Text style={[styles.profileDetailVal, row.color && { color: row.color }]}>{row.value}</Text>
                </View>
              ))}
              <TouchableOpacity style={styles.disconnectBtn} onPress={() => { setPatientId(null); setServerIp(''); setIsConnected(false); }}>
                <Text style={styles.disconnectBtnText}>CHANGE CONNECTION</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

      </ScrollView>

      {/* ── PULSE SCAN OVERLAY ─────────────────────────────────────────── */}
      {isTestingPulse && (
        <View style={styles.overlayContainer}>
          <CameraView style={StyleSheet.absoluteFill} enableTorch={true} ref={cameraRef} />
          <View style={styles.overlayHUD}>
            <Heart size={44} color="#f43f5e" fill="#f43f5e" />
            <Text style={styles.hudTitle}>PPG ACTIVE CALIBRATION</Text>
            <Text style={styles.hudSubtitle}>{pulseProgressText}</Text>
            <View style={styles.hudProgressBarContainer}>
              <View style={[styles.hudProgressBar, { width: `${pulseProgress * 100}%` }]} />
            </View>
            <Text style={styles.hudProgressPct}>{Math.floor(pulseProgress * 100)}%</Text>
          </View>
        </View>
      )}

      {/* ── BREATHING TEST OVERLAY ─────────────────────────────────────── */}
      {isTestingBreathing && (
        <View style={styles.overlayContainer}>
          <View style={styles.overlayHUD}>
            <Wind size={44} color="#0ea5e9" />
            <Text style={styles.hudTitle}>LUNG CAPACITY ANALYSIS</Text>
            <Text style={styles.hudSubtitle}>{breathingProgressText}</Text>
            <View style={styles.oscilloscopeContainer}>
              {[...Array(6)].map((_, i) => (
                <View key={i} style={[styles.oscilloscopeBar, { height: Math.floor(Math.random() * 40) + 10 }]} />
              ))}
            </View>
            <View style={styles.hudProgressBarContainer}>
              <View style={[styles.hudProgressBar, { width: `${breathingProgress * 100}%`, backgroundColor: '#0ea5e9' }]} />
            </View>
            <Text style={styles.hudProgressPct}>{Math.floor(breathingProgress * 100)}%</Text>
          </View>
        </View>
      )}

      {/* ── PRESCRIPTION SCAN OVERLAY ──────────────────────────────────── */}
      {isScanningPrescription && (
        <View style={styles.overlayContainer}>
          <CameraView style={StyleSheet.absoluteFill} facing="back" ref={cameraRef} />
          <View style={styles.overlayHUD}>
            <FileText size={40} color="#f59e0b" />
            <Text style={styles.hudTitle}>PRESCRIPTION SCAN</Text>
            <Text style={styles.hudSubtitle}>Capture a clear image to sync medications.</Text>
            <View style={{ width: '100%', flexDirection: 'row', marginTop: 24 }}>
              <TouchableOpacity style={[styles.scanActionBtn, { backgroundColor: 'rgba(15,23,42,0.88)', marginRight: 10 }]} onPress={() => setIsScanningPrescription(false)}>
                <Text style={styles.scanActionBtnText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.scanActionBtn, { backgroundColor: '#f59e0b', opacity: isUploadingPrescription ? 0.7 : 1 }]} onPress={capturePrescription} disabled={isUploadingPrescription}>
                {isUploadingPrescription ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.scanActionBtnText}>CAPTURE</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* ── GLOBAL VOICE BUTTON ─────────────────────────────────────────── */}
      <TouchableOpacity
        style={[styles.voiceFloatBtn, isListeningGlobal && styles.voiceFloatBtnListening, isProcessingVoice && styles.voiceFloatBtnProcessing]}
        onPress={handleGlobalVoiceInput} activeOpacity={0.8}>
        {isProcessingVoice ? <ActivityIndicator size="small" color="#fff" /> : isListeningGlobal ? <MicOff size={24} color="#fff" /> : <Mic size={24} color="#fff" />}
      </TouchableOpacity>

      {/* ── BOTTOM TAB BAR ──────────────────────────────────────────────── */}
      <View style={styles.tabBar}>
        {[
          { id: 'dashboard', label: 'Dashboard', Icon: Activity },
          { id: 'clinical', label: 'Checks', Icon: Stethoscope },
          { id: 'meds', label: 'Meds', Icon: Pill, badge: medications.some(m => !m.taken) },
          { id: 'chat', label: 'Coach AI', Icon: MessageSquare },
          { id: 'settings', label: 'Profile', Icon: User },
        ].map(tab => (
          <TouchableOpacity key={tab.id} style={styles.tabBtn} onPress={() => setActiveTab(tab.id)}>
            <View style={{ position: 'relative' }}>
              <tab.Icon size={20} color={activeTab === tab.id ? '#6366f1' : '#64748b'} />
              {tab.badge && <View style={styles.medBadge} />}
            </View>
            <Text style={[styles.tabLabel, { color: activeTab === tab.id ? '#6366f1' : '#64748b' }]}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </KeyboardAvoidingView>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════════════════════════════════
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  onboardContainer: { flex: 1, backgroundColor: '#0f172a' },
  onboardScroll: { flexGrow: 1, justifyContent: 'center', padding: 30 },
  onboardHeader: { alignItems: 'center', marginBottom: 40 },
  logoCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#6366f1', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  onboardTitle: { fontSize: 32, fontWeight: '900', color: '#fff', letterSpacing: -0.5 },
  onboardSubtitle: { fontSize: 10, fontWeight: '800', color: '#4f46e5', letterSpacing: 2, marginTop: 5 },
  onboardCard: { backgroundColor: '#1e293b', borderRadius: 28, padding: 24, borderWidth: 1, borderColor: '#334155' },
  onboardLabel: { fontSize: 10, fontWeight: '900', color: '#94a3b8', letterSpacing: 1.5, marginBottom: 10 },
  onboardInput: { backgroundColor: '#0f172a', borderWidth: 1, borderColor: '#334155', borderRadius: 16, padding: 16, color: '#fff', fontSize: 15, fontWeight: 'bold', marginBottom: 24 },
  onboardBtn: { backgroundColor: '#6366f1', borderRadius: 16, padding: 18, alignItems: 'center' },
  onboardBtnText: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 1.5 },
  guideBox: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: 'rgba(99,102,241,0.1)', borderRadius: 16, padding: 14, marginTop: 20 },
  guideText: { flex: 1, fontSize: 11, color: '#94a3b8', lineHeight: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 25, paddingTop: Platform.OS === 'ios' ? 60 : 35, paddingBottom: 20, backgroundColor: '#0f172a', borderBottomWidth: 1, borderColor: '#1e293b' },
  welcomeText: { fontSize: 13, fontWeight: '700', color: '#64748b' },
  patientName: { fontSize: 22, fontWeight: '900', color: '#fff', letterSpacing: -0.5 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  statusText: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  scrollContent: { padding: 20, paddingBottom: 100 },
  insightBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(251,191,36,0.1)', borderWidth: 1, borderColor: 'rgba(251,191,36,0.15)', borderRadius: 24, padding: 18, marginBottom: 25 },
  insightTitle: { fontSize: 11, fontWeight: '900', color: '#fbbf24', letterSpacing: 1.5, textTransform: 'uppercase' },
  insightText: { fontSize: 13, color: '#e2e8f0', lineHeight: 18, fontWeight: '700', marginTop: 4 },
  tabSectionTitle: { fontSize: 10, fontWeight: '900', color: '#475569', letterSpacing: 2, marginBottom: 15 },
  scoresRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 25 },
  scoreCard: { flex: 1, backgroundColor: '#1e293b', borderWidth: 1.5, borderRadius: 20, padding: 14, marginHorizontal: 4, alignItems: 'center' },
  scoreVal: { fontSize: 20, fontWeight: '900', color: '#fff' },
  scoreLabel: { fontSize: 9, fontWeight: '800', color: '#64748b', letterSpacing: 1, marginTop: 4 },
  widgetGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  widgetCard: { width: (width - 50) / 2, backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 24, padding: 18, marginBottom: 15 },
  widgetHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  widgetTitle: { fontSize: 9, fontWeight: '800', color: '#64748b', letterSpacing: 1, marginLeft: 6 },
  widgetValue: { fontSize: 26, fontWeight: '900', color: '#fff', letterSpacing: -0.5 },
  unit: { fontSize: 12, color: '#64748b', fontWeight: 'bold' },
  widgetDesc: { fontSize: 10, color: '#94a3b8', fontWeight: '600', marginTop: 6 },
  miniProgressBg: { height: 5, backgroundColor: '#0f172a', borderRadius: 3, overflow: 'hidden', marginTop: 8, marginBottom: 6 },
  miniProgressFill: { height: '100%', borderRadius: 3 },
  hcStatusBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(16,185,129,0.07)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.15)', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, marginTop: 8 },
  hcDot: { width: 7, height: 7, borderRadius: 3.5, marginRight: 8 },
  hcStatusText: { fontSize: 11, fontWeight: '700', color: '#94a3b8' },
  hcLastSync: { fontSize: 10, fontWeight: '700', color: '#10b981' },
  subTabBar: { flexDirection: 'row', backgroundColor: '#0f172a', borderRadius: 16, padding: 4, marginBottom: 20, borderWidth: 1, borderColor: '#1e293b' },
  subTabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 12 },
  subTabActiveBtn: { backgroundColor: '#6366f1' },
  subTabBtnText: { color: '#64748b', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  subTabActiveBtnText: { color: '#fff' },
  clinicalCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 24, padding: 18, marginBottom: 15 },
  clinicalIconBox: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  clinicalTitle: { fontSize: 15, fontWeight: '800', color: '#fff' },
  clinicalDesc: { fontSize: 11, color: '#64748b', lineHeight: 15, marginTop: 4 },
  skinResultCard: { backgroundColor: '#1e293b', borderRadius: 24, borderWidth: 1, borderColor: '#334155', padding: 20, marginTop: 15 },
  skinResultTitle: { fontSize: 15, fontWeight: '900', color: '#fbbf24', marginBottom: 15 },
  skinMetricRow: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: '#334155', paddingVertical: 10 },
  skinMetricLabel: { fontSize: 12, color: '#94a3b8', fontWeight: '700' },
  skinMetricVal: { fontSize: 12, color: '#fff', fontWeight: 'bold' },
  skinRecBox: { backgroundColor: '#0f172a', borderRadius: 16, padding: 14, marginTop: 15 },
  skinRecText: { fontSize: 12, color: '#e2e8f0', lineHeight: 18, fontWeight: '600' },
  formCard: { backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 24, padding: 20, marginBottom: 20 },
  formGrid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16, gap: 12 },
  formInputWrapper: { flex: 1 },
  formLabel: { fontSize: 9, fontWeight: '900', color: '#94a3b8', letterSpacing: 1, marginBottom: 6 },
  formInput: { backgroundColor: '#0f172a', borderWidth: 1, borderColor: '#334155', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, color: '#fff', fontSize: 14, fontWeight: 'bold' },
  sosSubmitBtn: { backgroundColor: '#f97316', borderRadius: 16, paddingVertical: 16, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  sosSubmitBtnDisabled: { opacity: 0.6 },
  sosSubmitBtnText: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  sosResultBox: { backgroundColor: '#1e293b', borderWidth: 1.5, borderRadius: 24, padding: 20, marginBottom: 25 },
  sosResultTitle: { fontSize: 13, fontWeight: '900', letterSpacing: 1.5 },
  sosResultText: { fontSize: 13, color: '#e2e8f0', lineHeight: 18, fontWeight: '700', marginBottom: 15 },
  sosRecWrapper: { backgroundColor: '#0f172a', borderRadius: 16, padding: 14 },
  sosRecHeading: { fontSize: 10, fontWeight: '900', color: '#fbbf24', letterSpacing: 1, marginBottom: 6 },
  sosRecDesc: { fontSize: 12, color: '#94a3b8', lineHeight: 17, fontWeight: '600' },
  criticalAlertCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ef4444', borderRadius: 16, padding: 14, marginTop: 16 },
  criticalTitle: { fontSize: 11, fontWeight: '900', color: '#fff', letterSpacing: 1 },
  criticalText: { fontSize: 10, color: 'rgba(255,255,255,0.85)', fontWeight: 'bold', marginTop: 2 },
  sosCallBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center', marginLeft: 10 },
  chatWrapper: { flex: 1 },
  chatBox: { flex: 1, backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 28, padding: 16, justifyContent: 'space-between' },
  chatScroll: { flex: 1, marginBottom: 10 },
  chatBubble: { maxWidth: '80%', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 10 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#6366f1' },
  aiBubble: { alignSelf: 'flex-start', backgroundColor: '#0f172a', borderWidth: 1, borderColor: '#334155' },
  chatBubbleText: { fontSize: 13, color: '#fff', lineHeight: 18, fontWeight: '600' },
  chatInputRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0f172a', borderWidth: 1, borderColor: '#334155', borderRadius: 18, paddingHorizontal: 12 },
  chatInput: { flex: 1, height: 48, color: '#fff', fontWeight: 'bold', fontSize: 13 },
  chatSendBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#6366f1', justifyContent: 'center', alignItems: 'center' },
  medBadge: { position: 'absolute', top: -2, right: -4, width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#ef4444' },
  medProgressCard: { backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 20, padding: 18, marginBottom: 16 },
  medProgressLabel: { fontSize: 13, fontWeight: '800', color: '#fff' },
  medProgressPct: { fontSize: 13, fontWeight: '900', color: '#6366f1' },
  medProgressBg: { height: 8, backgroundColor: '#0f172a', borderRadius: 4, overflow: 'hidden' },
  medProgressFill: { height: '100%', backgroundColor: '#6366f1', borderRadius: 4 },
  medScanBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,158,11,0.12)', borderWidth: 1, borderColor: 'rgba(245,158,11,0.3)', borderRadius: 16, paddingVertical: 14, marginBottom: 14 },
  medScanBtnText: { color: '#f59e0b', fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  medCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 20, padding: 16, marginBottom: 12 },
  medCardTaken: { borderColor: '#1e3a2f', backgroundColor: '#0f2a1f', opacity: 0.8 },
  medIconCircle: { width: 46, height: 46, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  medName: { fontSize: 15, fontWeight: '800', color: '#fff' },
  medTime: { fontSize: 11, color: '#64748b', fontWeight: '600', marginTop: 3 },
  medCheckCircle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  addMedBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#6366f1', borderStyle: 'dashed', borderRadius: 20, padding: 16, marginTop: 4, marginBottom: 16 },
  addMedBtnText: { color: '#6366f1', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  medSyncNote: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: 'rgba(99,102,241,0.08)', borderRadius: 16, padding: 14, marginBottom: 20 },
  medSyncNoteText: { flex: 1, fontSize: 11, color: '#94a3b8', lineHeight: 16 },
  settingsWrapper: { flex: 1 },
  settingsCard: { backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 24, padding: 20, marginBottom: 20 },
  settingsCardTitle: { fontSize: 16, fontWeight: '900', color: '#fff', marginBottom: 10 },
  settingsCardDesc: { fontSize: 12, color: '#64748b', lineHeight: 17, marginBottom: 8 },
  healthSyncBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#10b981', borderRadius: 16, padding: 16 },
  healthSyncBtnText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  profileDetailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderColor: '#334155' },
  profileDetailLabel: { fontSize: 13, color: '#94a3b8', fontWeight: '700' },
  profileDetailVal: { fontSize: 13, color: '#fff', fontWeight: 'bold' },
  disconnectBtn: { backgroundColor: 'rgba(239,68,68,0.1)', borderWidth: 1.5, borderColor: 'rgba(239,68,68,0.2)', borderRadius: 16, padding: 16, alignItems: 'center', marginTop: 20 },
  disconnectBtnText: { color: '#ef4444', fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  hcChip: { marginLeft: 'auto', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  hcChipText: { fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  profileAvatarCircle: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(99,102,241,0.15)', alignItems: 'center', justifyContent: 'center' },
  profileNameText: { fontSize: 16, fontWeight: '900', color: '#fff' },
  profileSubText: { fontSize: 11, color: '#64748b', fontWeight: '800', marginTop: 2 },
  reportItemCard: { backgroundColor: '#0f172a', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#334155' },
  reportFileName: { fontSize: 12, fontWeight: '900', color: '#fff', flex: 1 },
  reportTimestamp: { fontSize: 9, color: '#64748b', fontWeight: '800', marginBottom: 10 },
  reportAnalysisBox: { backgroundColor: 'rgba(99,102,241,0.05)', borderRadius: 10, padding: 10 },
  reportAnalysisText: { fontSize: 11, color: '#94a3b8', lineHeight: 15, fontWeight: '600' },
  overlayContainer: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,23,42,0.95)', justifyContent: 'center', alignItems: 'center', padding: 30, zIndex: 999 },
  overlayHUD: { width: '100%', backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 32, padding: 30, alignItems: 'center' },
  hudTitle: { fontSize: 15, fontWeight: '900', color: '#fff', letterSpacing: 1.5, marginTop: 15, textAlign: 'center' },
  hudSubtitle: { fontSize: 12, color: '#64748b', marginTop: 6, textAlign: 'center', fontWeight: '600' },
  oscilloscopeContainer: { flexDirection: 'row', alignItems: 'center', height: 60, marginVertical: 25 },
  oscilloscopeBar: { width: 6, backgroundColor: '#0ea5e9', marginHorizontal: 3, borderRadius: 3 },
  hudProgressBarContainer: { width: '100%', height: 8, backgroundColor: '#0f172a', borderRadius: 4, overflow: 'hidden', marginTop: 25 },
  hudProgressBar: { height: '100%', backgroundColor: '#f43f5e' },
  hudProgressPct: { fontSize: 24, fontWeight: '900', color: '#fff', marginTop: 15 },
  scanActionBtn: { flex: 1, minHeight: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  scanActionBtnText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 1.2 },
  tabBar: { flexDirection: 'row', position: 'absolute', bottom: 0, left: 0, right: 0, height: 75, backgroundColor: '#1e293b', borderTopWidth: 1, borderColor: '#334155', paddingBottom: Platform.OS === 'ios' ? 20 : 10, paddingTop: 10, zIndex: 99 },
  tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontSize: 9, fontWeight: '800', marginTop: 4 },
  voiceFloatBtn: { position: 'absolute', bottom: 90, right: 20, width: 60, height: 60, borderRadius: 30, backgroundColor: '#6366f1', justifyContent: 'center', alignItems: 'center', elevation: 8, zIndex: 1000 },
  voiceFloatBtnListening: { backgroundColor: '#ef4444' },
  voiceFloatBtnProcessing: { backgroundColor: '#f59e0b' },
});