# FraudGuard — Setup & Local Execution Guide

This document outlines the steps to run the complete three-service **FraudGuard** contextual security system locally, seed credentials, and test the multi-device live telemetry checks.

---

## Prerequisites

Before starting, ensure you have the following installed on your machine:
* **Node.js** (v18 or higher)
* **Python** (v3.9 or higher, with `pip` package manager)
* **MongoDB Community Server** (running locally on port `27017` with database named `fraudguard`)

---

## Launch Pipeline

To boot the full system, you must start the three microservices in separate terminals.

### 1. Machine Learning Prediction Service (Port 5005)
This service loads the trained Artificial Neural Network (ANN) classification model and scaler to yield real-time threat scores.
1. Open a terminal and navigate to the `ml-service` folder:
   ```bash
   cd ml-service
   ```
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the Flask prediction server:
   ```bash
   python app.py
   ```
   * *Status Check*: Terminal should display `Loading Scaler and ANN Model... Successfully loaded ML assets` and bind to `http://0.0.0.0:5005`.

---

### 2. Node.js Backend Orchestrator (Port 5000)
The central hub that handles REST APIs, geolocation computation, and real-time Socket.io broadcasting.
1. Open a second terminal and navigate to the `backend` folder:
   ```bash
   cd backend
   ```
2. Install npm packages:
   ```bash
   npm install
   ```
3. Boot the server:
   ```bash
   node src/server.js
   ```
   * *Status Check*: Terminal will log:
     * `[Server] Central Orchestrator active and listening on port 5000`
     * `[Database] MongoDB Connected: 127.0.0.1`
     * `[Database] Seeding default test credentials: HaaswithSai / password123` (seeding success message)

---

### 3. React Frontend Client (Port 5173)
The Apple-style security interface with Circular risk gauges, impossible travel maps, and the custom telemetry developer logger.
1. Open a third terminal and navigate to the `frontend` folder:
   ```bash
   cd frontend
   ```
2. Install Vite dependencies:
   ```bash
   npm install
   ```
3. Boot the development client:
   ```bash
   npm run dev
   ```
   *Or, to enable testing from other devices on the same Wi-Fi (mobile phones/tablets):*
   ```bash
   node node_modules/vite/bin/vite.js --host
   ```
   * *Status Check*: Terminal will display the Local URL (`http://localhost:5173/`) and the Network IP URL (e.g., `http://192.168.1.6:5173/`).

---

## Credentials

Use the default seeded user account to perform all validation tests:
* **Username**: `HaaswithSai`
* **Password**: `password123`

---

## Verification & Interactive Testing

Open **`http://localhost:5173`** in your browser and switch to **Dual View (Demo)** to split your screen into the User Portal (left) and the Admin Console (right).

### Mode 1: Static Simulation presets
1. Click **Simulation Presets** at the top of the Portal.
2. Select **Low Risk** and click Sign In. Access is granted instantly, and a green NY login dot appears on the dashboard.
3. Select **Medium Risk** and click Sign In. Impossible travel triggers. Enter **`123456`** in the OTP panel to clear security.
4. Select **High Risk** and click Sign In. Access is immediately denied, locking the form.

### Mode 2: Custom parameter generator
1. Click **Simulation Presets** -> **Custom**.
2. Customize variables:
   * **Simulated Location**: e.g., Tokyo, London, Sydney.
   * **Time Since Last Login**: e.g., 5 Minutes (impossible speed) vs. 24 Hours (safe speed).
   * **Device Fingerprint**: Same/Trusted vs. New/Unrecognized.
   * **IP Reputation**: Clean vs. Anomalous VPN/Tor exit IP.
3. Log in and watch the Neural Network evaluate the custom payload combinations in real-time.

### Mode 3: Live Telemetry & VPN Cross-Device Verification
1. Click **"Clear Log Stream"** on the Admin Console to reset database events and user locks back to fresh.
2. Switch the Portal selector to **Live Telemetry Mode**.
3. **Run 1 (No VPN)**: Click Sign In. The app queries `api.ipify.org` for your public IP, geo-locates your city, captures your PC fingerprint details, and logs you in safely.
4. **Run 2 (With VPN)**: Turn on your VPN (connect to a distant country). Wait 10 seconds, then click Sign In. The system geolocates your new VPN gateway city, flags the impossible geographic jump in minutes, triggers the OTP panel, and graphs the travel path on the admin screen!
5. Expand the **Live Telemetry Debugger** accordion card on the dashboard to view the raw IP, browser specs, CPU core count, and the exact 7 features float array input sent to the ML model.

### Mode 4: Mobile Phone Wi-Fi Testing
1. Make sure your phone and laptop are on the same Wi-Fi.
2. Open your phone's browser and go to `http://<YOUR_LAPTOP_IP>:5173` (network URL from Vite console, e.g. `http://192.168.1.6:5173`).
3. Log in using **Live Telemetry Mode**. Because your phone has a different screen size and user agent, it will trigger the unrecognized device OTP challenge in real-time.

---

## Quick Reference: How to Run the Project

> [!NOTE]
> Ensure **MongoDB** is running locally on port `27017` before booting the central backend orchestrator.

Open three separate terminals and navigate to the respective folders to install dependencies and run:

| Service | Directory | First-Time Setup Command | Run / Start Command | Port / URL |
| :--- | :--- | :--- | :--- | :--- |
| **Machine Learning Service** | `ml-service` | `pip install -r requirements.txt` | `python app.py` | `http://localhost:5005` |
| **Backend Orchestrator** | `backend` | `npm install` | `node src/server.js` | `http://localhost:5000` |
| **React Frontend Client** | `frontend` | `npm install` | `npm run dev` | `http://localhost:5173` |
