activeTab === 'clinical' && (
          <View style={{ width: '100%' }}>
            {/* Sub-tab selection */}
            <View style={styles.subTabBar}>
              <TouchableOpacity 
                style={[styles.subTabBtn, clinicalSubTab === 'scans' && styles.subTabActiveBtn]} 
                onPress={() => setClinicalSubTab('scans')}
              >
                <CameraIcon size={14} color={clinicalSubTab === 'scans' ? '#ffffff' : '#64748b'} style={{ marginRight: 6 }} />
                <Text style={[styles.subTabBtnText, clinicalSubTab === 'scans' && styles.subTabActiveBtnText]}>SENSORS SCAN</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.subTabBtn, clinicalSubTab === 'form' && styles.subTabActiveBtn]} 
                onPress={() => setClinicalSubTab('form')}
              >
                <FileText size={14} color={clinicalSubTab === 'form' ? '#ffffff' : '#64748b'} style={{ marginRight: 6 }} />
                <Text style={[styles.subTabBtnText, clinicalSubTab === 'form' && styles.subTabActiveBtnText]}>VITALS CHECKUP</Text>
              </TouchableOpacity>
            </View>

            {clinicalSubTab === 'scans' ? (
              <View>
                <Text style={styles.tabSectionTitle}>ACTIVE CLINICAL CHECKS</Text>
                
                {/* PPG CARD */}
                <TouchableOpacity style={styles.clinicalCard} onPress={startPulseTest}>
                  <View style={styles.clinicalIconBox}>
                    <CameraIcon size={24} color="#f43f5e" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.clinicalTitle}>PPG Heart Pulse Scanner</Text>
                    <Text style={styles.clinicalDesc}>Uses camera lens + flash to record blood volumetric heart rate cycles</Text>
                  </View>
                  <ChevronRight size={18} color="#475569" />
                </TouchableOpacity>

                {/* AUDIO CARD */}
                <TouchableOpacity style={styles.clinicalCard} onPress={startBreathingTest}>
                  <View style={styles.clinicalIconBox}>
                    <Wind size={24} color="#0ea5e9" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.clinicalTitle}>Acoustic Respiration Test</Text>
                    <Text style={styles.clinicalDesc}>Records 10s audio of chest expansions to calculate breathing rate</Text>
                  </View>
                  <ChevronRight size={18} color="#475569" />
                </TouchableOpacity>

                {/* SKIN AI CARD */}
                <TouchableOpacity style={styles.clinicalCard} onPress={captureSkinAnalysis}>
                  <View style={styles.clinicalIconBox}>
                    <Sparkles size={24} color="#fbbf24" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.clinicalTitle}>Dermatological Skin AI Check</Text>
                    <Text style={styles.clinicalDesc}>Analyzes skin photos for texture, fatigue, and redness metrics</Text>
                  </View>
                  <ChevronRight size={18} color="#475569" />
                </TouchableOpacity>

                {/* Skin results display */}
                {skinAnalysisResult && (
                  <View style={styles.skinResultCard}>
                    <Text style={styles.skinResultTitle}>Skin AI Analysis Report</Text>
                    <View style={styles.skinMetricRow}>
                      <Text style={styles.skinMetricLabel}>Fatigue Status:</Text>
                      <Text style={styles.skinMetricVal}>{skinAnalysisResult.fatigue_level}</Text>
                    </View>
                    <View style={styles.skinMetricRow}>
                      <Text style={styles.skinMetricLabel}>Redness Index:</Text>
                      <Text style={styles.skinMetricVal}>{skinAnalysisResult.redness}</Text>
                    </View>
                    <View style={styles.skinMetricRow}>
                      <Text style={styles.skinMetricLabel}>Texture Score:</Text>
                      <Text style={styles.skinMetricVal}>{skinAnalysisResult.texture_complexity}</Text>
                    </View>
                    <View style={styles.skinMetricRow}>
                      <Text style={styles.skinMetricLabel}>Risk Factor:</Text>
                      <Text style={[styles.skinMetricVal, { color: '#f43f5e', fontWeight: '900' }]}>{skinAnalysisResult.wellness_risk}</Text>
                    </View>
                    <View style={styles.skinRecBox}>
                      <Text style={styles.skinRecText}>"{skinAnalysisResult.recommendation}"</Text>
                    </View>
                  </View>
                )}
              </View>
            ) : (
              <View>
                <Text style={styles.tabSectionTitle}>DAILY HEALTH / SOS CHECKUP FORM</Text>
                <View style={styles.formCard}>
                  
                  {/* Form Inputs Grid */}
                  <View style={styles.formGrid}>
                    <View style={styles.formInputWrapper}>
                      <Text style={styles.formLabel}>HEART RATE (BPM)</Text>
                      <TextInput
                        style={styles.formInput}
                        value={sosData.hr}
                        onChangeText={(val) => setSosData(p => ({ ...p, hr: val }))}
                        keyboardType="numeric"
                      />
                    </View>

                    <View style={styles.formInputWrapper}>
                      <Text style={styles.formLabel}>SPO2 (%)</Text>
                      <TextInput
                        style={styles.formInput}
                        value={sosData.spo2}
                        onChangeText={(val) => setSosData(p => ({ ...p, spo2: val }))}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  <View style={styles.formGrid}>
                    <View style={styles.formInputWrapper}>
                      <Text style={styles.formLabel}>BP SYSTOLIC (mmHg)</Text>
                      <TextInput
                        style={styles.formInput}
                        value={sosData.bp_sys}
                        onChangeText={(val) => setSosData(p => ({ ...p, bp_sys: val }))}
                        keyboardType="numeric"
                      />
                    </View>

                    <View style={styles.formInputWrapper}>
                      <Text style={styles.formLabel}>BP DIASTOLIC (mmHg)</Text>
                      <TextInput
                        style={styles.formInput}
                        value={sosData.bp_dia}
                        onChangeText={(val) => setSosData(p => ({ ...p, bp_dia: val }))}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  <View style={styles.formGrid}>
                    <View style={styles.formInputWrapper}>
                      <Text style={styles.formLabel}>TEMPERATURE (°C)</Text>
                      <TextInput
                        style={styles.formInput}
                        value={sosData.temp}
                        onChangeText={(val) => setSosData(p => ({ ...p, temp: val }))}
                        keyboardType="decimal-pad"
                      />
                    </View>

                    <View style={styles.formInputWrapper}>
                      <Text style={styles.formLabel}>RESPIRATION (RPM)</Text>
                      <TextInput
                        style={styles.formInput}
                        value={sosData.rr}
                        onChangeText={(val) => setSosData(p => ({ ...p, rr: val }))}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>

                  <View style={styles.formGrid}>
                    <View style={styles.formInputWrapper}>
                      <Text style={styles.formLabel}>GLUCOSE (mg/dL)</Text>
                      <TextInput
                        style={styles.formInput}
                        value={sosData.glucose}
                        onChangeText={(val) => setSosData(p => ({ ...p, glucose: val }))}
                        keyboardType="numeric"
                      />
                    </View>

                    <View style={styles.formInputWrapper}>
                      <Text style={styles.formLabel}>SLEEP HOURS</Text>
                      <TextInput
                        style={styles.formInput}
                        value={sosData.sleep_hours}
                        onChangeText={(val) => setSosData(p => ({ ...p, sleep_hours: val }))}
                        keyboardType="decimal-pad"
                      />
                    </View>
                  </View>

                  <View style={styles.formGrid}>
                    <View style={styles.formInputWrapper}>
                      <Text style={styles.formLabel}>STEPS TODAY</Text>
                      <TextInput
                        style={styles.formInput}
                        value={sosData.steps}
                        onChangeText={(val) => setSosData(p => ({ ...p, steps: val }))}
                        keyboardType="numeric"
                      />
                    </View>

                    <View style={styles.formInputWrapper}>
                      <Text style={styles.formLabel}>HYDRATION (LITERS)</Text>
                      <TextInput
                        style={styles.formInput}
                        value={sosData.hydration_liters}
                        onChangeText={(val) => setSosData(p => ({ ...p, hydration_liters: val }))}
                        keyboardType="decimal-pad"
                      />
                    </View>
                  </View>

                  {/* Submission Button */}
                  <TouchableOpacity 
                    style={[styles.sosSubmitBtn, isSosLoading && styles.sosSubmitBtnDisabled]}
                    onPress={submitSOS}
                    disabled={isSosLoading}
                  >
                    {isSosLoading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.sosSubmitBtnText}>RUN HEALTH RISK ANALYSIS</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {/* Analysis Results HUD */}
                {sosResult && (
                  <View style={[styles.sosResultBox, { borderColor: sosResult.call_ambulance ? '#ef4444' : '#10b981' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                      <AlertCircle size={20} color={sosResult.call_ambulance ? '#ef4444' : '#10b981'} style={{ marginRight: 8 }} />
                      <Text style={[styles.sosResultTitle, { color: sosResult.call_ambulance ? '#ef4444' : '#10b981' }]}>
                        {sosResult.status.toUpperCase()} ASSESSMENT
                      </Text>
                    </View>
                    <Text style={styles.sosResultText}>{sosResult.message}</Text>
                    
                    <View style={styles.sosRecWrapper}>
                      <Text style={styles.sosRecHeading}>Clinical Advice & Recommendation:</Text>
                      <Text style={styles.sosRecDesc}>"{sosResult.recommendation}"</Text>
                    </View>

                    {sosResult.call_ambulance && (
                      <View style={styles.criticalAlertCard}>
                        <ShieldCheck size={20} color="#fff" style={{ marginRight: 10 }} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.criticalTitle}>CRITICAL VITALS RISK ALERT</Text>
                          <Text style={styles.criticalText}>{sosResult.alert_message || "Critical cardiovascular or oxygen instability detected."}</Text>
                        </View>
                        <TouchableOpacity 
                          style={styles.sosCallBtn} 
                          onPress={() => Alert.alert("Emergency Call", "Triggering distress line...")}
                        >
                          <PhoneCall size={18} color="#fff" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}
              </View>
            )}
          </View>
        )}

        {/* 💬 TAB 3: WELLNESS COACH CHATBOT */}
        {activeTab === 'chat' && (
          <View style={styles.chatWrapper}>
            <Text style={styles.tabSectionTitle}>AI WELLNESS COACH CHAT</Text>
            <View style={styles.chatBox}>
              <ScrollView 
                style={styles.chatScroll}
                contentContainerStyle={{ paddingBottom: 15 }}
                ref={chatScrollViewRef}
                onContentSizeChange={() => chatScrollViewRef.current?.scrollToEnd({ animated: true })}
              >
                {chatMessages.map((msg) => (
                  <View 
                    key={msg.id} 
                    style={[
                      styles.chatBubble, 
                      msg.sender === 'user' ? styles.userBubble : styles.aiBubble
                    ]}
                  >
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
                <TextInput
                  style={styles.chatInput}
                  value={chatInput}
                  placeholder="Ask about your vitals or routine..."
                  placeholderTextColor="#475569"
                  onChangeText={setChatInput}
                />
                <TouchableOpacity style={styles.chatSendBtn} onPress={sendChatMessage}>
                  <Send size={16} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* 💊 TAB: MEDICATION TRACKER */}
        {activeTab === 'meds' && (
          <View>
            <Text style={styles.tabSectionTitle}>TODAY'S MEDICATIONS</Text>

            {/* Daily progress bar */}
            <View style={styles.medProgressCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                <Text style={styles.medProgressLabel}>Daily Adherence</Text>
                <T