# FraudGuard — Project Status Report

**Current Status:** Integration Complete & Live Verification Succeeded
**Date:** June 7, 2026

---

## 1. System Architecture Overview

* **Frontend Client:** React.js application running on Port 5173.
* **Backend Orchestrator:** Express.js API & Socket.io WebSocket server running on Port 5000.
* **Database:** MongoDB running on Port 27017, storing users and login attempt history.
* **Machine Learning Interface:** Connects to a separate Python prediction endpoint (Port 5005/predict) with local rules engine fallback.

---

## 2. Completed Deliverables

### React Frontend
* **Design System**: Hand-crafted Apple-style minimalist styling system. Implements glassmorphism card templates, blurred modals, Outfit/Inter typography hierarchy, iOS-style warning colors (orange/red/green), and micro-animations.
* **User Authentication Card**: Renders credentials inputs and transitions to a responsive 6-digit iOS-style OTP verification pane upon suspicious login triggers.
* **Live Telemetry Pipeline (NEW)**: Supports a "Live Telemetry" toggle that queries `api.ipify.org` for the user's real public IP and collects advanced client fingerprint details (screen resolution, OS, browser type, and hardware CPU core count).
* **Developer Telemetry Debugger (NEW)**: A collapsible console pane displaying the active browser properties, raw coordinates, and the exact 7-input array fed to the neural network for transparency.
* **Real-time Live Stream Log**: Stream panel with active dot indicator that appends new login logs on-the-fly and automatically scrolls.
* **Context Gauges**: SVG progress dials calculating and animating Machine Learning Risk Scores and Device Fingerprint Similarity ratios.
* **Impossible Travel Map Indicator**: Connects previous and current locations via an animated arc showing time, distance, and flight velocity.
* **中央 state coordinator (App.jsx)**: Connects frontend to ports, handles tab navigation (Dual View Demo / User Portal / Admin Console), and maintains active Socket.io states.

### Node.js/Express Backend
* **Mongoose Data Schemas**: Defines schemas for User accounts (with bcrypt hashing) and LoginEvent attempts (capturing IP locations, speeds, distances, browser specs, and risk labels).
* **Live Geolocation API Integration (NEW)**: Upgraded the location engine in `geoUtils.js` to asynchronously query the live REST endpoint `ip-api.com/json/{ip}` for real coordinates, with local loopback fail-safes for localhost testing.
* **IP Geo-Velocity Calculator**: Math module utilizing the Haversine formula to compute geodesic distances. Calculates elapsed time, calculates travel speed (km/h), and flags speed exceeding commercial aircraft capabilities (>800 km/h) as "impossible travel".
* **Device fingerprint similarity check**: Compares incoming User-Agent, resolution, OS, and platform attributes against historical logins to compute match metrics.
* **Risk-Based API Routes**:
  * `/api/auth/register`: Adds new accounts.
  * `/api/auth/login`: Runs calculations, checks ML predictions, routes users to success tokens (Low), OTP challenges (Medium), or security blocks (High).
  * `/api/auth/verify-otp`: Validates code inputs.
  * `/api/admin/events`: Sends history logs to dashboard.
  * `/api/admin/override`: Administrative locks/unlocks.
* **Database Seeder**: Seeds default credentials (HaaswithSai / password123) if MongoDB is empty.

### Python ML Service
* **Synthetic Data Generation (generate_data.py)**: Scaffolding for `/ml-service` completed and generator script executed. Successfully generated a balanced dataset `fraudguard_dataset.csv` with 10,000 samples containing geo-velocities, device similarity ratios, login frequencies, IP reputation scores, and risk labels.
* **Model Training (train_model.py)**: Designed, compiled, and trained a Keras Sequential Artificial Neural Network (ANN) classification model achieving 100% test accuracy. Exported the trained network `fraudguard_model.h5` and feature normalization configuration `scaler.pkl`.

---

## 3. Configuration & Ports Summary

* **Frontend Server:** http://localhost:5173/
* **Backend Server:** http://localhost:5000/
* **MongoDB Server:** mongodb://127.0.0.1:27017/fraudguard
* **JWT Secret:** fraudguard_secret_jwt_key_9999_xyz
* **Seeded Credentials:** 
  * Username: HaaswithSai
  * Password: password123

---

## 4. Mathematical Engine Assertions (Verified)

* **Haversine Geodesic Math**: Verified by calculating NYC to Paris distance resulting in `5837.24 km` (Matches expected sphere arc).
* **Impossible Velocity Math**: Verified that calculating a 15-minute travel window between NYC and Paris triggers an impossible speed rating of `23,349 km/h` (`isImpossible: true`).
* **Device Similarity Matching**: Matches 100% on identical User-Agents, and reports `0%` on mismatched device properties.

---

## 5. Machine Learning REST API Integration (Completed)

* **Service URL:** `http://localhost:5005/predict`
* **Features Extracted & Mapped:**
  1. `geo_velocity` (float) -> Speed in km/h derived from physical geo distance delta.
  2. `device_similarity` (float) -> Match percentage ($0.0$ to $1.0$) compared with the user's historical devices.
  3. `time_since_last_login` (float) -> Hours elapsed since last successful auth event.
  4. `login_frequency_anomaly` (float) -> Weight indicator if login window matches short frequencies.
  5. `ip_reputation_score` (float) -> Risk weight score mapping suspicious IP subnets.
  6. `known_device` (binary 0/1) -> Logical flag indicating whether device similarity exceeds the trust threshold.
  7. `region_change` (binary 0/1) -> Logical flag indicating whether location distance is significant.
* **Fallbacks:** Node.js backend handles local rule evaluation heuristics as automatic failover if the Flask service stops responding.
* **Interactive Custom Simulation (NEW):** Integrated custom simulation selector panel allowing dynamic parameters adjustments of city locations, time elapsed gaps, device similarity matching, and IP reputations.
* **Database Reset API (NEW):** Clears MongoDB event histories and unlocks user block states with one click on the Admin Console for a fresh demo.
