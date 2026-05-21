# Implementation Plan - Complete Mobile Dashboard Integration

This plan outlines the steps to upgrade **VitalAI Mobile** from a simple sensor reader into a premium, multi-tab wellness client. It will incorporate the full power of the AI Health Platform, including a real-time chatbot, calorie and hydration logging, health checkup form submission, and onboarding profile management.

---

## User Review Required

> [!IMPORTANT]
> **Key Architecture Decisions:**
> 1. **Pure React Native Navigation**: To avoid potential Gradle/CocoaPods native compilation conflicts on your local environment (very common with native drawer/stack libraries), we will implement a super-smooth, state-driven bottom navigation system directly inside [App.js](file:///c:/Users/HP/Desktop/mmmm/AI%20Health%20monitor%20and%20wellness/mobile/App.js). This ensures 100% build stability.
> 2. **Camera API Compatibility Fix**: We will replace `Camera.Constants.Type.back` with string literal `"back"`, resolving the Metro crash (`TypeError: Cannot read property 'Type' of undefined`).

---

## Proposed Changes

### Mobile Client Component

#### [MODIFY] [App.js](file:///c:/Users/HP/Desktop/mmmm/AI%20Health%20monitor%20and%20wellness/mobile/App.js)
We will completely redesign the app with a sleek, dark-themed **Bottom Tab Navigation Bar** offering 5 distinct workspaces:

1. **Dashboard Tab (Vitals)**:
   * The current vitals cards (Heart Rate, Breathing, Stress, Steps, HRV).
   * **Camera Pulse Test** & **Breathing Analysis** triggers.
   * Real-time ECG-style SVG Sparkline.
   * Universal floating red **SOS trigger**.

2. **AI Coach Tab (Wellness Coach)**:
   * Empathetic therapeutic chat workspace powered by Llama 3.2.
   * Connects directly to backend `http://192.168.1.33:8000/chat/wellness`.
   * Premium suggestion chips: `🥗 Diet Plan`, `💪 Exercise Routine`, `😴 Sleep Tips`.
   * Real-time loading spinners and fluid chat dialogue bubble UI.

3. **Activity Tab (Loggers)**:
   * **Workout Tracker**: Real-time stopwatch and simulated calorie-burn counter.
   * **Hydration Tracker**: Current intake display (e.g. `1.5L / 2.5L`) with interactive `+ Glass (250ml)` logs that sync directly to backend vitals.
   * **Sleep Status**: Bedtime/Wake-time inputs.

4. **Checkup Tab (Risk Analysis)**:
   * Interactive medical form with symptoms check (Chest pain, dizziness, pain level slider).
   * Tap **Analyze Clinical Risk** to POST details to uvicorn's risk engine and receive a diagnostic score/report directly on the phone.

5. **Profile Tab**:
   * Interactive onboarding profile forms (Name, Age, Weight, Blood Group, and Custom Goals).

---

## Verification Plan

### Automated & Manual Checks:
* **Verify Bundle Compilation**: Ensure that running `npm start` in the `mobile` folder completes cleanly with no Metro errors.
* **Inspect App on Phone**: Open the app inside **Expo Go** and verify that all 5 bottom tabs are fully clickable and navigate correctly.
* **Test Camera Scanner**: Tap "Camera Pulse Test" and ensure that the camera scanner interface launches without throwing `TypeError`.
* **Verify WebSockets & Chat**: Send a chat message or log water intake and ensure it prints uvicorn connection receipts and succeeds with no network errors.
