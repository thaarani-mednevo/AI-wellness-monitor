# 📱 Mobile Connection & Network Troubleshooting Guide

This guide contains the precise steps and solutions to connect your physical mobile device or emulator running **VitalAI Mobile** to your local **FastAPI Backend Server**.

---

## 🛠️ Root Causes Resolved
We have analyzed the codebase and made the following critical updates to allow secure, low-latency mobile connections:
1. **Dynamic CORS Support**: Changed the backend's allowed CORS origins in `backend/app/main.py` to support `allow_origin_regex="https?://.*"`. This ensures that Expo-based web-view clients, emulators, and physical devices on various ports (e.g. `8081`, `19006`) are never blocked.
2. **0.0.0.0 Binding**: Modified uvicorn's main entry point to bind to `0.0.0.0` instead of `127.0.0.1`. The server now listens on all local network adapters, making it discoverable on your home/office Wi-Fi.
3. **Advanced Connection Logs**: Added `.onerror` handlers and clear console connection reports in `mobile/App.js` to print real-time WebSocket connection states and instructions inside the Metro/Expo log console.

---

## 📋 Step-by-Step Connection Guide

Follow these 4 simple steps to connect your phone:

### Step 1: Confirm Your PC's Local IP Address
We have scanned your Windows machine's network configuration and found the active Wi-Fi IP address:
* 🛜 **Wi-Fi IPv4 Address**: `192.168.1.33`

This matches the configuration we saved in `App.js`:
```javascript
const SERVER_IP = '192.168.1.33'; 
```
> [!NOTE]
> If your router restarts or you connect to a different Wi-Fi, your PC's IP address might change. Simply run `ipconfig` in cmd to verify and update the `SERVER_IP` variable at the top of [App.js](file:///c:/Users/HP/Desktop/mmmm/AI%20Health%20monitor%20and%20wellness/mobile/App.js).

---

### Step 2: Ensure Your Wi-Fi Profile is set to "Private"
By default, Windows sets new Wi-Fi connections to **Public**, which triggers Windows Defender Firewall to **block all inbound traffic** on ports `8000` (FastAPI) and `8081` (Metro/Expo).

To fix this:
1. Click the **Wi-Fi/Network icon** in your Windows taskbar (bottom right).
2. Click **Properties** on your connected Wi-Fi network.
3. Change the network profile type from **Public (Recommended)** to **Private**.
   
```mermaid
graph TD
    A[Wi-Fi Network Profile] -->|Public| B[Windows Firewall blocks port 8000]
    A -->|Private| C[Windows Firewall allows local connections]
    C --> D[Mobile Phone connects to http://192.168.1.33:8000]
```

---

### Step 3: Run the Services
We have already started both the backend and web frontend servers in your workspace, listening on all adapters:
* **FastAPI Backend Server**: Running on `http://0.0.0.0:8000`
* **React Web Frontend Dashboard**: Running on `http://0.0.0.0:3000`

If you ever need to stop and restart them, use the central launch script in the workspace root:
```powershell
python run_app.py
```

---

### Step 4: Run the Mobile App using Expo
Navigate to the `mobile` folder in a new terminal window and start the Expo Go server:
```powershell
cd mobile
npm start
```
1. Open the **Expo Go** app on your physical mobile device (Android/iOS).
2. Scan the **QR Code** printed on your PC's terminal.
3. Make sure your phone is connected to the **exact same Wi-Fi network** as your PC!

Once loaded, you will see a green **CONNECTED** status badge indicating that your mobile phone's real-time vitals and sensor feeds are successfully syncing with the AI platform.

---

## 🩺 Diagnostic Checklist

If your phone still displays `Disconnected` or throws a network error:

| Diagnostic Test | Command / Action | Expected Result |
| :--- | :--- | :--- |
| **Verify Port 8000** | Open `http://192.168.1.33:8000` in your phone's mobile browser. | You should see `{"message": "AI Health System Backend is Running"}`. |
| **Verify Port 3000** | Open `http://192.168.1.33:3000` in your phone's mobile browser. | The React dashboard login/onboarding screen should load. |
| **Check Port Listening** | Run `netstat -ano \| findstr :8000` in PC cmd. | It must show `TCP 0.0.0.0:8000 ... LISTENING`. |
| **Ping PC from phone** | Use a ping app on your mobile phone to ping `192.168.1.33`. | Pings should succeed with low latency. |

---

> [!TIP]
> If you are using an **Android Emulator** running on the *same PC*, replace `SERVER_IP` with `'10.0.2.2'` because Android emulators route localhost through this special gateway IP.
