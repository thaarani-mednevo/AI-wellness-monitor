EMERNGENCY CALL TRIGGER FUTURE ADD
const submitSOS = async () => {
  if (!patientId || !serverIp) { Alert.alert('Error', 'Check connection.'); return; }
  setIsSosLoading(true); setSosResult(null);

  try {
    const response = await fetch(`http://${serverIp}:8000/alerts/vitals`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: patientId,
        hr: parseInt(sosData.hr || '75'),
        spo2: parseInt(sosData.spo2 || '98'),
        bp_sys: parseInt(sosData.bp_sys || '120'),
        bp_dia: parseInt(sosData.bp_dia || '80'),
        temp: parseFloat(sosData.temp || '36.6'),
        rr: parseInt(sosData.rr || '18'),
        glucose: parseInt(sosData.glucose || '100'),
        sleep_hours: parseFloat(sosData.sleep_hours || '8'),
        steps: parseInt(sosData.steps || '0'),
        hydration_liters: parseFloat(sosData.hydration_liters || '2.0'),
      })
    });

    if (!response.ok) throw new Error('SOS API error');
    const data = await response.json();
    setSosResult(data);

    // Broadcast to web dashboard
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        source: 'mobile', user_id: patientId,
        checkup_result: { ...data, vitals: sosData }
      }));
    }

    await syncProfilePatch({
      latest_checkup_result: data,
      stats: {
        hr: parseInt(sosData.hr || '75'),
        bp: `${sosData.bp_sys || '120'}/${sosData.bp_dia || '80'}`,
        steps_today: parseInt(sosData.steps || '0'),
        sleep_hours: parseFloat(sosData.sleep_hours || '8'),
        hydration: parseFloat(sosData.hydration_liters || '2.0'),
      }
    });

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

    // ── EMERGENCY ALERT ──────────────────────────────────────────
    // TODO: Uncomment below when connected to real patient backend.
    // Backend must return { call_ambulance: true } or { status: 'Emergency Alert' }
    // Caretaker phone number must be set in patient profile (profile.emergencyPhone)

    // if (data.call_ambulance || data.status === 'Emergency Alert') {
    //   Vibration.vibrate([1000, 1000, 1000, 1000, 1000]);
    //   Alert.alert(
    //     '🚨 EMERGENCY ALERT SENT',
    //     `Ambulance and caretaker (${profile.emergencyPhone}) have been notified!\n\n${data.recommendation}`,
    //     [{ text: 'OK' }]
    //   );
    // } else if (data.status === 'Warning Alert') {
    //   Vibration.vibrate([500, 500, 500]);
    //   Alert.alert(
    //     '⚠️ WARNING ALERT SENT',
    //     `Caretaker notified.\n\n${data.recommendation}`,
    //     [{ text: 'OK' }]
    //   );
    // } else {
    //   Alert.alert('Analysis Complete', `${data.status}\n\n${data.recommendation}`);
    // }

    // ── DUMMY MODE (remove this block when backend is ready) ─────
    Alert.alert('Analysis Complete (Demo)', `Status: ${data.status || 'Checked'}\n\n${data.recommendation || 'All vitals recorded.'}`);
    // ─────────────────────────────────────────────────────────────

  } catch (err) {
    Alert.alert('Analysis Failed', 'Could not connect to server. Check your PC IP.');
  } finally {
    setIsSosLoading(false);
  }
};