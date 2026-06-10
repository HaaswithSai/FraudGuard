# FraudGuard — Technical Study Material & Architecture Guide

This document serves as a complete study guide and reference manual for your mini-project review. It details the **system architecture**, **backend orchestrator**, **machine learning microservice**, and the math engines powering the real-time continuous authentication gateway.

---

## 1. System Architecture Diagram

Below is the interaction layout of the FraudGuard platform. The system operates as a **dual-engine context-aware auth system**, coordinating a Node.js API orchestrator, a local MongoDB database, an external public IP geolocator, and a Python Artificial Neural Network (ANN) classification model.

<img src="architecture_diagram.png" alt="System Architecture Diagram" width="100%" style="display: block; margin: 20px auto; max-width: 100%; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);" />

> **Diagram & PDF Generation Note:** If your PDF exporter or markdown viewer restricts loading local image files due to sandbox security constraints, the complete step-by-step system interaction is detailed in the table below.

### System Components & Interaction Flow

| Step | Source Component | Target Component | Protocol / Port | Interaction & Logic Description |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **React Frontend** | **Express Orchestrator** | HTTP POST (Port `5000`) | Sends user credentials (`Fraudguard_demo` / `password123`), the retrieved `publicIp` from `api.ipify.org`, and browser device fingerprint parameters. |
| **2** | **Express Orchestrator** | **MongoDB Database** | Mongoose (Port `27017`) | Queries user credentials validation status and retrieves historical login event baselines. |
| **3** | **MongoDB Database** | **Express Orchestrator** | Mongoose (Port `27017`) | Returns the verified user record and baseline coordinates of the last successful login. |
| **4** | **Express Orchestrator** | **ip-api.com (Geo API)** | HTTP GET (REST API) | Asynchronously queries coordinates (Latitude, Longitude) for the current public IP. |
| **5** | **ip-api.com (Geo API)** | **Express Orchestrator** | HTTP Response JSON | Returns coordinates (Latitude, Longitude) of the login event's active IP address. |
| **6** | **Express Orchestrator** | **Internal Logic** | Local JavaScript Execution | Computes **Haversine** distance, elapsed time, travel velocity (km/h), and device fingerprint similarity. |
| **7** | **Express Orchestrator** | **Flask ML Predictor** | HTTP POST (Port `5005`) | Submits the compiled 7-feature numerical vector `[geo_velocity, device_similarity, time_since_last_login, login_frequency_anomaly, ip_reputation_score, known_device, region_change]`. |
| **8** | **Flask ML Predictor** | **MinMaxScaler** | Python Object Loader | Normalizes input features using the loaded `scaler.pkl` parameters. |
| **9** | **MinMaxScaler** | **Keras ANN Model** | Python TensorFlow API | Inputs normalized feature array into the Sequential Neural Network. |
| **10** | **Keras ANN Model** | **Flask ML Predictor** | Tensor Evaluation | Computes confidence weights and returns a probability distribution across Low, Medium, and High risk classes using a `Softmax` output layer. |
| **11** | **Flask ML Predictor** | **Express Orchestrator** | HTTP Response JSON | Returns calculated continuous risk score ($\text{Risk} = \text{Prob(High)} + 0.5 \times \text{Prob(Medium)}$) and risk label. |
| **12** | **Express Orchestrator** | **MongoDB Database** | Mongoose Save Call | Persists the login attempt log including raw telemetry arrays with status (`Granted`, `OTP_Pending`, or `Blocked`). |
| **13** | **Express Orchestrator** | **React Frontend** | WebSockets (Socket.io) | Emits real-time notification streams and impossible travel path visualizer maps to the admin dashboard. |
| **14** | **Express Orchestrator** | **React Frontend** | HTTP Response JSON | Returns JWT session token (for direct login) or launches the OTP verification window. |

---

## 2. Machine Learning Microservice (`ml-service/`)

The machine learning folder contains the data pipeline, training script, and inference server. It runs on **Python 3** and leverages **TensorFlow/Keras** for neural network computations, **Scikit-Learn** for normalization, and **Flask** to serve predictions.

### File-by-File Breakdown

#### A. `generate_data.py` (Synthetic Data Generator)
* **What it does**: Programmatically creates a balanced dataset of 10,000 samples (`fraudguard_dataset.csv`) to train our Neural Network.
* **Why it exists**: In real-world security, fraud logs are highly imbalanced (99.9% of logins are low-risk). Training a neural network on imbalanced data causes it to ignore fraud. This script uses mathematical rules to generate balanced distributions of 'Low', 'Medium', and 'High' risk scenarios.
* **Feature Generation Rules**:
  * **Low Risk**: Geo-velocity $\le 100$ km/h, device similarity $\ge 0.8$, time elapsed $\ge 2$ hours, reputation score $\le 10$, known device $= 1$, region change $= 0$.
  * **Medium Risk**: Geo-velocity $> 800$ km/h (impossible travel) OR device similarity $< 0.5$ (new device) OR suspicious IP (reputation $\approx 25$). Known device $= 0$.
  * **High Risk**: Impossible travel ($>800$ km/h) AND unrecognized device ($<0.3$ similarity) AND blacklisted subnet IP (reputation $> 70$). Known device $= 0$, region change $= 1$.
* **Outputs**: `fraudguard_dataset.csv`

#### B. `train_model.py` (Model Training & Serialization)
* **What it does**: Loads the dataset, builds a Keras Sequential Artificial Neural Network (ANN), trains it, and exports the model and scaler.
* **Core Logic**:
  1. **Preprocessing**: Separates the 7 inputs from the target risk classes. Normalizes numerical features to a $[0, 1]$ range using a `MinMaxScaler` (critical for neural network convergence).
  2. **Model Architecture**:
     * **Input layer**: Matches the 7 input features.
     * **Hidden Layer 1**: 16 neurons with `ReLU` activation.
     * **Hidden Layer 2**: 8 neurons with `ReLU` activation.
     * **Output Layer**: 3 neurons (representing Low, Medium, and High) with a `Softmax` activation function to output a probability distribution.
  3. **Compilation**: Uses the `adam` optimizer and `sparse_categorical_crossentropy` loss function.
  4. **Outputs**:
     * `fraudguard_model.h5`: The compiled weights and architecture of the trained model.
     * `scaler.pkl`: The serialized MinMaxScaler mapping parameters so inputs at runtime are normalized exactly like the training data.

#### C. `app.py` (REST Prediction Server)
* **What it does**: Boots a Flask server on port `5005`. It exposes a single POST endpoint `/predict` that parses input features, processes them, runs them through the ANN, and returns predictions.
* **Inference Pipeline**:
  1. Receives JSON payload with 7 features.
  2. Arranges them into a 2D NumPy array: `[[geo_velocity, device_similarity, time_since_last_login, login_frequency_anomaly, ip_reputation_score, known_device, region_change]]`.
  3. normalizes the vector using the loaded `scaler.pkl`.
  4. Runs `model.predict()` to obtain softmax confidence scores: `[prob_low, prob_medium, prob_high]`.
  5. Computes a continuous risk score between `0.0` and `1.0`:
     $$\text{Risk Score} = \text{Prob(High)} + 0.5 \times \text{Prob(Medium)}$$
  6. Maps the highest probability class index to the corresponding string label: `0 -> Low`, `1 -> Medium`, `2 -> High`.
* **Example Payload & Response**:
  * **POST `/predict` Input**:
    ```json
    {
      "geo_velocity": 23349.0,
      "device_similarity": 1.0,
      "time_since_last_login": 0.25,
      "login_frequency_anomaly": 8.0,
      "ip_reputation_score": 2.0,
      "known_device": 1,
      "region_change": 1
    }
    ```
  * **JSON Output**:
    ```json
    {
      "riskScore": 0.5,
      "riskLabel": "Medium",
      "riskLevel": "Medium"
    }
    ```

---

## 3. Node.js Backend Orchestrator (`backend/`)

The backend is built with **Node.js, Express, Socket.io, and Mongoose**. It orchestrates user registration, context parsing, database persistence, and WebSocket broadcasting.

### File-by-File Breakdown

#### A. `src/server.js` (Server Initialization)
* **What it does**: Configures the Express application, hooks up Socket.io, establishes connection to MongoDB, and binds the REST routes.
* **Why it exists**: The server mounts the Mongoose connection database wrapper and attaches the Socket.io instance to the Express request pipeline (`req.app.set('io', io)`) so auth routes can emit WebSocket messages to the dashboard in real-time.

#### B. `src/config/db.js` (Database Seeder & Sync)
* **What it does**: Establishes the database connection and runs a seeder script.
* **Seeder Logic**: Checks if user `Fraudguard_demo` exists in the `users` collection. If not, it programmatically seeds `Fraudguard_demo` with password `password123`. 
* **Dynamic Environment Sync**: On startup, it automatically updates the user's email and phone number in MongoDB to match `EMAIL_USER` and `USER_PHONE_NUMBER` from `.env`. This ensures your real contacts are kept in sync without manual database overrides.

#### C. `src/models/User.js` (User Schema & Device Whitelist)
* **What it does**: Defines the schema for user accounts.
* **Device Whitelisting**: Contains a `trustedDevices` array schema. Each whitelisted device stores its `userAgent`, `platform`, `resolution`, and `hardwareConcurrency` (logical cores).
* **Security Design**: Leverages **bcryptjs** in a pre-save hook. When a user is registered (or updated), the schema intercepts the plaintext password, generates a cryptographic salt, hashes the password, and saves the hash. It also provides a helper instance method `comparePassword(candidatePassword)` to verify logins securely.

#### D. `src/models/LoginEvent.js` (Audit Log Schema)
* **What it does**: Stores every authentication attempt, capturing IP locations, travel speeds, distance deltas, device browser information, threat levels, and raw telemetry arrays.
* **Design Detail**: Includes a `telemetry` subschema storing the client's public IP, raw User-Agent, platform, hardware concurrency (CPU cores), and the exact 7-input array sent to the Neural Network. The `status` field supports `['Granted', 'OTP_Pending', 'Email_Pending', 'Blocked']` for state-tracking.

#### E. `src/utils/geoUtils.js` (The Geolocation & Travel Math Engine)
* **What it does**: Resolves IP addresses to coordinates and calculates physical travel statistics.
* **Core Functions**:
  1. `resolveIP(ip)`: Asynchronously queries the external `ip-api.com` service for any public IP. If the IP is a local subnet or loopback (`127.0.0.1`, `::1`), it falls back to a default New York coordinate baseline.
  2. `calculateDistance(lat1, lon1, lat2, lon2)`: Employs the **Haversine Formula** to compute the shortest distance over the Earth's surface between two points:
     $$d = 2R \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta \phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta \lambda}{2}\right)}\right)$$
     Where $R = 6371$ km, $\phi$ is latitude, and $\lambda$ is longitude.
  3. `calculateGeoVelocity(lastEvent, currentIp, currentTimestamp)`:
     * Resolves the coordinates for the current IP.
     * Computes the distance from the last successful login location.
     * Computes the elapsed time delta: $t_2 - t_1$.
     * Calculates speed: $\text{Speed} = \text{Distance} / \text{Hours}$.
     * Flags `isImpossible = true` if the speed exceeds typical airliner speeds ($>800$ km/h) over a significant distance ($>100$ km).

#### F. `src/utils/deviceUtils.js` (Device Similarity Engine)
* **What it does**: Compares current browser properties with historical success logs.
* **Core Logic**:
  * Fields checked: `['type', 'browser', 'os', 'platform', 'resolution']`.
  * Normalizes string inputs (trims whitespace, converts to lowercase) and counts match ratios.
  * **Example**: If 4 out of 5 attributes match (e.g., same browser, OS, platform, and resolution, but device type changed), it outputs a device similarity score of `0.80`.

#### G. `src/utils/mailUtils.js` (Out-of-Band Email Alert Engine)
* **What it does**: Manages Gmail SMTP transport (via Google App Passwords) or falls back to simulated Ethereal test inbox viewers.
* **Dynamic Network IP Resolution**: Uses the `os` module to fetch the laptop's actual Wi-Fi/local network IP (e.g., `192.168.1.3`) instead of `localhost`. This generates links (Allow/Deny) that are fully clickable from a separate device, like your phone, connected to the same Wi-Fi.

#### H. `src/utils/smsUtils.js` (SMS OTP Engine)
* **What it does**: Connects to the **Twilio API** to dispatch real-time 6-digit OTP verification codes directly to the user's mobile device. It falls back to printing the code to the console if Twilio variables are not set in `.env`.

#### I. `src/routes/auth.js` (MFA Gatekeeper API)
* **What it does**: Handles `/register`, `/login`, `/verify-otp`, `/resolve-block`, and `/recover`.
* **Login Pipeline Flow**:
  1. Accepts credentials, `publicIp`, and `fingerprint`.
  2. Validates password and checks if user is blocked or locked out.
  3. Runs geolocation and device similarity checks.
  4. **Device Whitelisting Check**: Compares the incoming device fingerprint against the user's `trustedDevices`. If it matches a trusted device, high-risk blocks are automatically downgraded to a Medium-Risk OTP challenge.
  5. Computes the 7 numerical features and query the ANN.
  6. **Low Risk**: Saves event as `Granted`, signs JWT, and logs user in directly.
  7. **Medium Risk (or Downgraded High Risk)**: Generates a 6-digit OTP, increments strike counters, dispatches real Twilio SMS text, and returns `OTP_Challenge`.
  8. **High Risk (Unrecognized Device)**: Saves event as `Email_Pending`, generates a secure token, maps the browser's `socketId`, and dispatches the authorization email.
  9. **Strike Lockout Policy**: If the user fails the OTP verification 3 times consecutively, the account is locked (`isBlocked = true`) until manually unlocked or recovered.

#### J. `src/routes/admin.js` (Administrative Portal)
* **What it does**: Exposes `/events`, `/override`, and `/reset`.
* **Core operations**:
  - `/events`: Fetches historical login records for the dashboard feed.
  - `/override`: Allows admins to lock/unlock specific accounts (setting `isBlocked` flag to true/false).
  - `/reset`: Clears all login attempts, unlocks accounts, and **completely clears whitelisted devices** (`trustedDevices: []`) to restore a fresh slate for testing.

---

## 4. Execution Lifecycle: The Real-World Trace

Here are three core execution traces representing how the system resolves authentication context dynamically:

### **Trace A: Baseline Normal Login (Low Risk)**
1. **Fraudguard_demo** logs in from their home location (Chennai) on their primary laptop.
2. The distance delta is `0 km`, and device similarity is `1.0`.
3. The Flask ANN scores the attempt as **Low Risk** (Score: `0.02`).
4. The system logs `"Granted"`, generates a JWT, and logs the user in directly.

### **Trace B: Known Device, Impossible Velocity (Medium Risk - SMS OTP)**
1. **Fraudguard_demo** connects to a London VPN 5 minutes later and attempts to log in.
2. **Haversine Math** calculates distance as `8,000 km` and travel velocity as `96,000 km/h` (Impossible Travel).
3. The Flask ANN flags this as a **High Risk** context.
4. However, the system detects that the device signature matches the whitelisted `trustedDevices` array.
5. **Mitigation Downgrade**: The whitelisted device signature overrides the threat block, downgrading it to **Medium Risk (OTP Challenge)**.
6. The backend generates a 6-digit OTP and sends a real SMS to `+918639379719` using Twilio.
7. The user enters the OTP on the UI, updating the database log status to `"Granted"`.

### **Trace C: Unrecognized Device, High Velocity (High Risk - Out-of-Band Email)**
1. An attacker in London tries logging in using a different laptop model.
2. The travel velocity is impossible, and device similarity is `0.0` (Unrecognized device).
3. The Flask ANN calculates a **High Risk** score.
4. Because the device is unrecognized, the backend halts the login and sets the status to `"Email_Pending"`.
5. The backend dispatches a real alert email to `haaswithsai417@gmail.com` with two links containing the browser's dynamic `socketId`.
6. **Authorization Process**:
   * **Deny Link**: If the user clicks Deny (or the 60-second window expires), the account is locked (`isBlocked = true`) and WebSocket rejects the login.
   * **Allow Link**: If the user taps Allow on their phone, the backend resets any blocks, registers the attacker's device signature as a new trusted device, and pushes an `auth_authorized` command over Socket.io. The laptop browser window instantly logs in!

---

## 5. Review Defense Q&A

Use this list of likely external examiner questions to prepare for your project defense:

#### Q1: What is the main objective of FraudGuard?
> **Answer**: FraudGuard is a context-aware authentication system. Instead of relying solely on username and password (which can be leaked or phished), it continuously analyzes the **context** of the login attempt (location, time, device similarity, and IP reputation) to determine threat risk. It dynamically decides whether to grant access directly (Low Risk), request multi-factor authentication (Medium Risk), or block the attempt immediately (High Risk).

#### Q2: Why did you choose an Artificial Neural Network (ANN) instead of standard heuristic if/else statements?
> **Answer**: Heuristic rules are rigid, easy to bypass, and difficult to scale as more features are added. An ANN acts as a non-linear classifier. It maps complex relationships between multiple features (e.g., combining high travel speed with a trusted device vs. low travel speed with an anomalous IP reputation) to output a probability distribution. This makes the system more robust, adaptive, and capable of identifying composite threat vectors that simple rules engines miss.

#### Q3: Why do you have a Flask python service running separately from your Express node server?
> **Answer**: This follows a **microservice architecture**. Node.js/Express is highly performant for handling I/O operations, managing WebSocket connections, and acting as an API gateway. Python is the industry standard for machine learning, providing optimized numerical libraries (TensorFlow, NumPy, Scikit-Learn). Separating them allows each engine to execute its core strengths, prevents ML models from blocking the Node event loop, and makes the system modular and scalable.

#### Q4: How does your system handle database history persistence during calculations?
> **Answer**: The backend geolocator always queries MongoDB for the user's **last successful login event** (`status: 'Granted'`). All context parameters (like travel speed and device similarity) are calculated dynamically relative to this last successful event. Once a user successfully authenticates (e.g. completes an OTP challenge), that attempt becomes the new baseline. This ensures security is continuous and updates dynamically as the user moves.

#### Q5: What happens if the Python ML microservice crashes or goes offline?
> **Answer**: FraudGuard has a built-in **heuristic rules engine fallback** in the Node.js API gateway. If the backend fails to connect to the Flask server on port 5005 (network timeout or connection error), it catches the error and executes local evaluation rules (`evaluateRiskHeuristically`), ensuring the login portal remains functional and secure even during ML microservice outages.

#### Q6: How does the system handle high-risk attempts?
> **Answer**: When an unrecognized device triggers a high-risk attempt (such as impossible travel), FraudGuard initiates **Out-of-Band (OOB) authorization**. It creates a blocked entry in the database, maps the browser tab's `socketId`, and dispatches an HTML email via Gmail SMTP containing dynamic **Allow** and **Deny** links. The login tab stays locked in a 60-second pending state. If the user clicks "Allow", the system resets the block, Whitelists the new device signature, and logs the user in instantly via Socket.io. If they click "Deny" or the timer runs out, the account is blocked.

#### Q7: How is brute-forcing prevented during the SMS OTP challenge?
> **Answer**: The backend implements a **3-strike lockout policy** for OTP challenges. The server tracks consecutive failures in-memory. If a user submits incorrect OTP codes 3 times, the server flags the account (`isBlocked = true`) in the database, locks them out of future authentication, and sends a real-time account status alert to the admin console. The user must then trigger a recovery process or ask an administrator to unlock their account.

#### Q8: How did you solve testing email approvals from a separate mobile device during local development?
> **Answer**: During development, `localhost` links do not work on a separate mobile device because the phone tries to reach itself. I integrated a dynamic local IP resolution helper in `mailUtils.js` using Node's `os` module. It replaces `localhost` in the email links with the laptop's actual network IP address (e.g., `192.168.1.3`). As long as the phone and laptop are on the same local Wi-Fi, the phone's clicks are successfully routed to the laptop's server. In a production environment, this is solved by deploying the API gateway on a public cloud server with a global domain.

#### Q9: What happens if you want to wipe the whitelisted devices to test the security gateway from scratch?
> **Answer**: The system reset endpoint `/api/admin/reset` has been updated to reset not only login attempt logs but also to clear the `trustedDevices` array in the user collection. Clicking the **"Clear Stream Log"** button on the admin console completely wipes whitelisted devices, letting us easily simulate new-device high-risk blocks on our own browsers without manual database edits.
