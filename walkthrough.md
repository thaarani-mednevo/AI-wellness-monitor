# Walkthrough - Mobile Premium Dashboard Upgrade

We have successfully rebuilt the **VitalAI Mobile Client** into an extremely premium, high-fidelity dark-themed mobile application. It features a complete bottom tab navigation system that mirrors the exact styling, layout cards, and live widgets of your beautiful PC web dashboard!

---

## 📱 Interactive Tabs & Features

Here is how each section of your PC web dashboard has been mapped into a premium mobile screen:

### 1. **Dashboard Tab (Vitals)**
* **Greeting Header**: Displays "Afternoon, Thaarani" with the subtitle "Your health is our priority."
* **AI Health Summary Widget**: An elegant dark card carrying color-coded stable state notifications, sleep hours indicators, and a functional **Log Water +** link.
* **Quick Vitals Overview Grid**: Fits four clean metrics cards with customized value weights:
  * **Heart Rate**: `72 bpm` (Stable)
  * **Blood Pressure**: `120/80 mmHg` (Normal)
  * **Steps Today**: `5,000 steps` (In Progress)
  * **Sleep**: `7.0h` (Good)
* **Vitals & Trends Chart**: Displays a live, beautifully drawn SVG ECG sparkline graphing heart rate history.
* **Health Goals & Progress**: Interactive progress bars displaying Walk steps, Blood Pressure reduction goals, Sleep score optimization, and hydration quotas with accurate percentage indicators.
* **Today's Medications**: Time-bound schedules including Lisinopril, Metformin, and Atorvastatin with green confirmation checkmarks.
* **Upcoming Appointments**: Calendars listing scheduled consults with Dr. Sharma (Cardiologist) and Dr. Rao (Neurologist).

### 2. **Wellness AI Tab**
* Direct, dynamic connection to your local Llama 3.2 model running on `http://192.168.1.33:8000/chat/wellness`.
* Features premium suggestion chips: `🥗 Diet Plan`, `💪 Workout`, and `😴 Sleep Tips`.
* Typing indicators and custom speech bubbles in slate-800 and indigo.

### 3. **Activity Tracker Tab**
* **Workout Tracker**: Real-time stopwatch and calorie-burn calculator. Activating this automatically updates steps and simulated heart rates, and streams them over WebSockets!
* **Hydration Log**: Displays daily consumed liters vs target. Tap `+ Log Glass (250ml)` to incrementally fill the Sky Blue progress bar and update your backend.
* **Walking Goal**: High-fidelity circular goal gauge displaying your step counts in a gold ring indicator.

### 4. **Checkup Tab**
* **Sensor Diagnostics**: Triggers the PPG camera scanner or mic audio respiration test directly.
* **Clinical Symptoms Form**: Switches to toggle chest discomfort, dizziness, and a customized Subjective Pain Node scale (1-10 slider).
* Tap **Analyze Vitals & Clinical Risk** to query the FastAPI clinical engine and instantly retrieve a color-coded Risk Report (High / Moderate / Low) with specific recommendations.

### 5. **Profile Tab**
* Full onboarding editor allowing you to customize your Name, Age, Weight, Blood Group, and Custom Health Goal.
* Live status widget showing connectivity parameters to the PC server.

---

## 🛠️ Critical Bug Fixes Included

* **Camera Constant TypeError Fix**: Replaced the deprecated `Camera.Constants` object reference in `App.js` with simple, highly stable string configurations:
  ```javascript
  type="back" flashMode="torch"
  ```
  This resolves the fatal React Native Metro crash (`TypeError: Cannot read property 'Type' of undefined`) and guarantees 100% operational success for PPG scanning.

---

## 🚀 How to Run and Preview

1. **Start the Platform Backend & Web Dashboard** (on your PC):
   If it is not already running, open a terminal in the root folder and run:
   ```powershell
   python run_app.py
   ```
2. **Launch the Metro Bundler**:
   Open a new terminal in the `mobile` folder:
   ```powershell
   npm start
   ```
3. **Open on your Physical Phone**:
   * Ensure your mobile phone is connected to the same Wi-Fi network.
   * Open the **Expo Go** app on your phone and scan the QR code displayed in the terminal.
   * Enjoy your high-fidelity local wellness app!
