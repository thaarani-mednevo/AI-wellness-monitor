
=================== TAB: Overview ===================
activeTab === 'Overview' && (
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
                { label: 'Energy', value: realTimeData.scores.energy, color: 'text-amber-400', border: 'border-amber-500/20', bg: 'bg-amber-500/10' },
                { label: 'Recovery', value: realTimeData.scores.recovery, color: 'text-indigo-400', border: 'border-indigo-500/20', bg: 'bg-indigo-500/10' },
                { label: 'Stress', value: realTimeData.scores.stress, color: 'text-rose-400', border: 'border-rose-500/20', bg: 'bg-rose-500/10' },
              ].map(card => (
                <div key={card.label} className={`rounded-[2rem] p-6 shadow-sm border flex flex-col items-center text-center ${card.bg} ${card.border}`}>
                  <p className="text-[10px] font-black text-slate-400 upperc

=================== TAB: Wellness AI ===================
activeTab === 'Wellness AI' && (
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
                    { id: 'male',   name: 'Orion', desc: 'Male Doctor',  emoji: '👨‍⚕️' },
                  ].map(v => (
                    <button
                      key={v.id}
                      onClick={

=================== TAB: Activity ===================
activeTab === 'Activity') fetchAnalysis(analysisRange); }, [activeTab]);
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
    }).catch(() => {});
  }, [activeTab, vitals]);

  useEffect(() => {
    if (activeTab === 'Health Checkup') {
      const bpParts = (vitals.bp || '120/80').split('/');
      setSosData(prev => ({
        ...prev,
        hr: vitals.hr || 75,
       

=================== TAB: Health Vitals ===================
activeTab === 'Health Vitals' && (
          <div className="space-y-8">
            <div className="grid grid-cols-6 gap-4">
              {[
                { label: 'Heart Rate', value: vitals.hr, unit: 'bpm', status: realTimeData.state.heart, color: 'rose', icon: Heart, key: 'hr' },
                { label: 'Stress', value: realTimeData.scores.stress, unit: '/100', status: 'Normal', color: 'amber', icon: Zap, key: 'stress' },
                { label: 'Energy', value: realTimeData.scores.energy, unit: '/100', status: 'Good', color: 'emerald', icon: Zap, key: 'energy' },
                { label: 'Recovery', value: realTimeData.scores.recovery, unit: '/100', status: 'Moderate', color: 'purple', icon: Sparkles, key: 'recovery' },
                { label: 'Steps', value: vitals.steps.toLocaleString(), unit: 'steps', status: realTimeData.state.activity, color: 'sky', icon: Activity, key: 'steps' },
                { label: 'Sleep', value: vitals.sleep, unit: 'hrs', status: realTimeData.state.sleep, color: 'indigo', icon: Moon, key: 'sleep' },
              ].map(stat => (
                <div key={stat.label}
                  onClick={() => setActiveTrendMetric(stat.key === 'hr' || stat.key === 'steps' ? stat.key : activeTrendMetric)}
                  className="bg-[#1e293b] p-5 rounded-3xl border border-slate-800 hover:border-indigo-500/50 transition-all group cursor-pointer">
                  <div className="flex items-center gap-2 mb-4">
                    <div className

=================== TAB: Lab Reports ===================
activeTab === 'Lab Reports') fetchIntegrations(); }, [activeTab]);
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
    }).catch(() => {});
  }, [activeTab, vitals]);

  useEffect(() => {
    if (activeTab === 'Health Checkup') {
      const bpParts = (vitals.bp || '120/80').split('/');
      setSosData(prev => ({
        ...prev,
        hr: vitals.hr || 75,
        bp_sys: parseInt(bpParts[0]) || 120,
        bp_dia: parseInt(bpParts[1]) || 80,
        steps: 

=================== TAB: Health Analysis ===================
activeTab === 'Health Analysis' && (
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
                    <div className="absolute inset-0 bg-rose-500/10 backdrop-blur-md flex flex-col items

=================== TAB: Skin Health ===================
activeTab === 'Skin Health' && (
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
             

=================== TAB: Profile ===================
activeTab === 'Profile' && (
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
  

=================== TAB: Health Checkup ===================
activeTab === 'Health Checkup') {
      const bpParts = (vitals.bp || '120/80').split('/');
      setSosData(prev => ({
        ...prev,
        hr: vitals.hr || 75,
        bp_sys: parseInt(bpParts[0]) || 120,
        bp_dia: parseInt(bpParts[1]) || 80,
        steps: vitals.steps || 5000,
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
    ? ['Samantha','Karen','Google UK English Female','Microsoft Zira','Google US English']
    : ['Daniel','Google UK English Male','Microsoft David'];
  const pick = prefs.map(p => voices.find(v => v.name.includes(p))).find(Boolean)
    || voices.find(v => v.lang.startsWith('en')) || voices[0];
  if (pick) utter.voice = pick;
  utter.rate = 1.1; utter.pitch = voiceHint === 'female' ? 

=================== TAB: Health Routine ===================
activeTab === 'Health Routine' && (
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
                  <p className="text-[9px] font-black te

=================== TAB: Settings ===================
activeTab === 'Settings' && (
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
                  <h3 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><Sparkles size={16} className="text-indigo-400"/>AI Health Summary</h3>
                  <span className="text-[9px] text-slate-500 font-bold">Updated just now</span>
                </div>
                <div className="space-y-3">
                  {[
                    { icon: '💚', color: 'bg-emerald-500/10 border-emerald-500/20', text: 'Your health looks stable today.', sub: 'Blood pressure and heart rate are in good range.' },
                    { icon: '🟡', color: 'bg-amber-500/10 border-amber-500/20', text: vitals.hydration < 1.5 ? 'Hydration is below target.' : 'Hydration looks good today.', sub: `${vitals.hydration}L consumed. Target: 2.