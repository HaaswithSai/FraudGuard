# FraudGuard — Frontend Application Reference Manual

This document provides a comprehensive breakdown of the **FraudGuard React Frontend**. It details the **component hierarchy**, **state management**, **WebSocket events integration**, **device fingerprinting pipeline**, and the **custom visual elements** (SVG gauges and geo-velocity path maps) powering the dashboard interface.

---

## 1. Frontend Component Architecture Tree

Below is the directory structural layout and rendering tree of the React application:

```
src/
├── main.jsx                 # Application entrypoint & DOM mounting
├── App.jsx                  # Root Coordinator: Tab navigation, WebSockets & Theme States
├── App.css                  # Custom application layout helpers
├── index.css                # Premium Design System (CSS variables, Glassmorphism, Buttons, Inputs)
└── components/
    ├── LoginFlow.jsx        # Credentials card, OTP Challenge panel, Simulation & Live toggles
    ├── Dashboard.jsx        # Admin metrics, user override keys, and Telemetry Debugger
    ├── EventFeed.jsx        # Scrolling real-time audit log stream
    ├── GeoVelocity.jsx      # SVG Impossible Travel map visualizer
    └── RiskGauge.jsx        # SVG circular progress threat dials
```

### Component Rendering Hierarchy
```
             [App.jsx]  <--- (Socket.io Connection & State Manager)
              /       \
     [User Portal]  [Admin Console] (Visible side-by-side in Dual View Mode)
         /               \
 [LoginFlow]     [Dashboard]
                   /     |     \
         [RiskGauge] [GeoVelocity] [EventFeed]
```

---

## 2. Global Styling & Design System ([index.css](file:///d:/OU%20ACADEMICS/Mini%20Project/FraudGuard/frontend/src/index.css))

The application implements a premium, minimalist design system utilizing vanilla CSS custom properties (variables) for seamless dark/light theme switching.

### Key CSS Tokens
* **Typography**: Uses `Outfit` (sans-serif) combined with system fallback fonts (`-apple-system`, `BlinkMacSystemFont`) for a sleek, modern UI look.
* **Glassmorphism**: Achieved using a transparent background, thin borders, and backdrop filtering:
  ```css
  background: var(--bg-card); /* Semi-transparent color */
  backdrop-filter: blur(12px);
  border: 1px solid var(--border-color);
  ```
* **Color Palette**:
  - **Success / Low Risk**: Emerald Green (`#10b981` / `#22c55e`)
  - **Warning / Medium Risk**: Amber Orange (`#f59e0b` / `#fbbf24`)
  - **Danger / High Risk**: Rose Red (`#f43f5e` / `#ef4444`)
  - **Brand Accents**: Royal Blue (`#3b82f6` / `#60a5fa`)

---

## 3. Core Component Analysis

### A. [App.jsx](file:///d:/OU%20ACADEMICS/Mini%20Project/FraudGuard/frontend/src/App.jsx) (Global Coordinator)
* **What it does**: Coordinates the entire frontend application, maintaining active user authentication, websocket subscriptions, and theme toggling.
* **Core Logic & State Hooks**:
  - `activeTab`: Switches between `demo` (split screen view), `portal` (user login screen), and `admin` (dashboard console).
  - `theme`: Manages `'dark'` or `'light'` settings by updating the `data-theme` attribute on the root HTML body tag.
  - `events`: Array holding all authentication events streamed in via WebSockets.
  - `selectedEvent`: Stores the active event clicked by the administrator in the Event Feed to render travel vectors.
* **WebSockets Integration**: Instantiates `socket.io-client` on port `5000`. It registers listeners for:
  - `login_event`: Triggered on login attempts. prepends the new event to `events`.
  - `login_event_update`: Triggered when an event status shifts (e.g. OTP validation goes from `OTP_Pending` to `Granted`).
  - `system_reset`: Flushes all local event logs and locks, forcing a blank dashboard state.

---

### B. [LoginFlow.jsx](file:///d:/OU%20ACADEMICS/Mini%20Project/FraudGuard/frontend/src/components/LoginFlow.jsx) (Authentication Gateway Card)
* **What it does**: Represents the user login form. It contains the logic to switch from standard simulation presets to **Live Telemetry Mode**, extract client device parameters, handle standard logins, and display the verification OTP challenge.
* **Core Operations**:
  1. **Mode Selector**:
     - *Simulation Presets*: Dropdown triggering pre-set parameters (Low Risk, Medium Risk, High Risk) for testing.
     - *Custom Parameters*: Textboxes allowing manual coordinate, time elapsed, and fingerprint match entries.
     - *Live Telemetry*: Bypasses mock data. Fetches your real network footprint and browser signatures.
  2. **Live Telemetry Extraction**:
     - **Public IP**: Performs an asynchronous fetch call to `https://api.ipify.org?format=json` to retrieve the user's real public WAN IP.
     - **Browser fingerprint**: Constructs an object detailing:
       - `userAgent`: `navigator.userAgent` (browser engine detail)
       - `resolution`: `${window.screen.width}x${window.screen.height}` (screen bounds)
       - `platform`: `navigator.platform` (operating system)
       - `hardwareConcurrency`: `navigator.hardwareConcurrency` (logical CPU core count)
  3. **Verification Screen**:
     - If the API return status is `OTP_Challenge`, the card triggers a CSS transition and renders a 6-digit verification code form.
     - Validating the correct code unlocks the screen, returns a JWT token, and logs the user in.

---

### C. [Dashboard.jsx](file:///d:/OU%20ACADEMICS/Mini%20Project/FraudGuard/frontend/src/components/Dashboard.jsx) (Administrative Console)
* **What it does**: Displays the aggregate statistics, active locks list, custom admin overrides, and the developer diagnostics stream.
* **Internal Sub-components**:
  - **Metric Cards**: Calculates aggregate totals:
    - *Total attempts*: `events.length`
    - *Blocked accounts*: Count of events with status `Blocked`.
    - *Average Risk Score*: Average of neural network prediction outputs.
    - *OTP Bypass Rate*: Ratio of pending attempts successfully unlocked via OTP verification.
  - **User Lock Management**: Displays a list of blocked users. Includes buttons to perform a backend POST call to `/api/admin/override` to instantly unlock or manually lock accounts.
  - **Live Telemetry Debugger**:
    - An accordion drawer displaying detailed diagnostics.
    - Renders the user's captured IP, hardware CPU cores, exact User-Agent header, and the formatted **7-input array** sent directly to the Keras ANN model:
      ```json
      [
        "geo_velocity", 
        "device_similarity", 
        "time_since_last_login", 
        "login_frequency_anomaly", 
        "ip_reputation_score", 
        "known_device", 
        "region_change"
      ]
      ```

---

### D. [GeoVelocity.jsx](file:///d:/OU%20ACADEMICS/Mini%20Project/FraudGuard/frontend/src/components/GeoVelocity.jsx) (Impossible Travel Path Map)
* **What it does**: Renders a vector line linking Chennai, India (the historical login baseline coordinates: `13.0827, 80.2707`) to the coordinates of the incoming login attempt.
* **Visual Math**:
  - Maps real coordinates to SVG pixel coordinates:
    $$\text{X} = \frac{\text{Longitude} + 180}{360} \times \text{SVG Width}$$
    $$\text{Y} = \frac{90 - \text{Latitude}}{180} \times \text{SVG Height}$$
  - Connects baseline and current coordinates with a curved SVG quadratic bezier path:
    ```html
    <path d={`M ${x1} ${y1} Q ${(x1+x2)/2} ${Math.min(y1,y2)-40} ${x2} ${y2}`} ... />
    ```
  - Animates travel direction along the path using an SVG pulse circle.
  - Displays computed speeds (km/h) and distances (km) overlaying the path indicators.

---

### E. [RiskGauge.jsx](file:///d:/OU%20ACADEMICS/Mini%20Project/FraudGuard/frontend/src/components/RiskGauge.jsx) (SVG Circular Dials)
* **What it does**: Animates radial gauges indicating the ML Risk Probability and Device Fingerprint Similarity ratio.
* **Visual Math**:
  - Leverages SVG `strokeDasharray` and `strokeDashoffset` attributes to reveal progress rings relative to numerical float values:
    $$\text{Offset} = \text{Circumference} \times (1 - \text{Value})$$
  - Color-codes the progress circle dynamically: Green for values $<0.35$, Amber for values between $0.35$ and $0.70$, and Red for values $\ge 0.70$.

---

## 4. Web Review Defense Q&A (Frontend Focus)

#### Q1: Why did you choose React.js instead of native HTML/JS for this system?
> **Answer**: React's component-based virtual DOM architecture is ideal for real-time dashboards. As WebSocket events arrive from the backend orchestrator, React updates the local component state, triggering re-renders only on the affected widgets (e.g. appending a row to the event feed, animating the gauge, or drawing an impossible travel arc). This makes the interface fluid and performant.

#### Q2: How does the "Live Telemetry" mode gather the client's public IP?
> **Answer**: Since the system runs locally, a client browser hitting `localhost` does not route packets over physical internet nodes, returning loopback addresses (`127.0.0.1` or `::1`) which prevent real geolocation calculations. To solve this, the React client makes an external async REST fetch call to `https://api.ipify.org?format=json` directly from the browser. This queries a public DNS name server to fetch the client's public gateway IP before dispatching it to the backend.

#### Q3: How is the Impossible Travel Map drawn dynamically?
> **Answer**: It is implemented using standard, responsive SVG vector graphics. The component maps incoming Latitude/Longitude values into an SVG canvas. The canvas maps Chennai (`13.0827, 80.2707`) as the fixed anchor, calculates the target coordinate's pixel offset, and draws a curved Bezier vector path between them. Standard CSS keyframes animate an active signal dot traveling across this path in real-time.

#### Q4: How are WebSockets coordinated between registration events and dashboard feeds?
> **Answer**: The root `App.jsx` component boots an active WebSocket client on load. The Node.js backend broadcasts events on successful auth status updates. The React client listens for `login_event` and `login_event_update`. When received, it updates its central `events` state array. This triggers updates down the tree, showing new attempts on the scrollable audit log feed and re-rendering the metric gauges immediately.
