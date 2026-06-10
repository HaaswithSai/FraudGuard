# FraudGuard — Academic Documentation & Screenshot Guide

This document is your step-by-step workbook to gather the visual evidence (screenshots) and test results for your academic project report. Follow the test cases in sequence to capture the correct states.

---

## Part 1: Required Screenshots for the Documentation

Below is the list of figures you need to include in your project report, along with instructions on how to capture them.

### Fig 1: Dual-View Project Dashboard (Fresh Slate)
* **What to capture:** The default split-screen view showing the Login Portal on the left and the Admin Security Dashboard on the right.
* **How to prepare:** Log in to `http://localhost:5173/` and click the **"Clear Stream Log"** button in the admin console to wipe history.
* **Caption Format:** 
  > **Fig 1:** *Overview of the FraudGuard Dual-View Interface showing the Continuous Authentication Gateway (Left) and the Real-time Admin Monitoring Console (Right) in a cleared state.*

### Fig 2: Low-Risk Login & Direct JWT Issuance
* **What to capture:** The screen state immediately after a successful "Low Risk" login.
* **How to prepare:** Under "Simulation Presets", select **Low Risk**. Log in as `Fraudguard_demo` / `password123`.
* **Visual checklist:** 
  * Left side: User Portal saying "Successfully Logged In" and displaying the parsed JWT.
  * Right side: Green log entry for `@Fraudguard_demo` with a risk score near `0.00` and Location set to Hyderabad, India.
* **Caption Format:**
  > **Fig 2:** *Successful baseline login under a Low-Risk profile. The system grants immediate access and displays the issued JSON Web Token (JWT).*

### Fig 3: Medium-Risk Detection & Real Twilio SMS Delivery
* **What to capture:** The OTP verification modal waiting for the user input.
* **How to prepare:** Select **Medium Risk** in the simulation presets and click **Log In**.
* **Visual checklist:** 
  * The login card changes to "Verify Identity" with six empty OTP input boxes.
  * *Optionally:* Put a photo or secondary screenshot of your mobile phone screen displaying the real Twilio SMS text containing the 6-digit code.
* **Caption Format:**
  > **Fig 3:** *Identity verification prompt triggered by a Medium-Risk profile. The system intercepts the request and dispatches a 6-digit OTP code to the registered mobile device via Twilio.*

### Fig 4: Out-of-Band Email Authorization Alert (Inbox Screen)
* **What to capture:** The security alert email received in your Gmail inbox.
* **How to prepare:** Run a **High Risk** login preset in an **Incognito Browser Window** (to simulate a new device). Check your Gmail inbox for the mail from *"FraudGuard Security"*.
* **Visual checklist:** 
  * The styled HTML email in Gmail showing the warning about a login from an unrecognized device, along with the two buttons: **Allow & Unlock** and **Deny & Lock Account**.
* **Caption Format:**
  > **Fig 4:** *Out-of-Band (OOB) security alert received in the user's Gmail inbox, presenting context details and secure allow/deny options.*

### Fig 5: Pending Out-of-Band Authorization Screen
* **What to capture:** The login portal waiting in the 60-second pending state.
* **How to prepare:** Look at the unrecognized browser tab while the authorization email is waiting to be approved.
* **Visual checklist:** 
  * The portal card showing a loading spinner, **"Pending Authorization"** text, and a circular countdown timer ticking down from 60 seconds.
* **Caption Format:**
  > **Fig 5:** *Gateway locked in a 60-second verification window waiting for the user to click the OOB email link.*

### Fig 6: Successful Dynamic Login via Email Approval
* **What to capture:** The screen state after you clicked "Allow & Unlock" on the email.
* **How to prepare:** Click the **Allow & Unlock** link in your email (on your phone or laptop).
* **Visual checklist:** 
  * The tab that was previously stuck on "Pending Authorization" has automatically refreshed, authorized, and loaded the dashboard.
  * The Admin console logs show a new green event with status "Granted".
* **Caption Format:**
  > **Fig 6:** *Automatic browser authentication release following user approval of the Out-of-Band email link.*

### Fig 7: Device Whitelisting Status in Dashboard
* **What to capture:** The whitelisted device count indicator in the Admin dashboard.
* **How to prepare:** Look at the top statistics row of the Admin Console after completing the email authorization in Fig 6.
* **Visual checklist:** 
  * The card showing "Trusted Devices" has incremented from `0` to `1`.
* **Caption Format:**
  > **Fig 7:** *Admin Dashboard statistics panel showing that the newly authorized device fingerprint has been added to the database whitelist.*

### Fig 8: Account Locked state (3-Strike OTP Lockout)
* **What to capture:** The login screen showing the user account is locked.
* **How to prepare:** Try logging in under **Medium Risk** and intentionally enter the wrong OTP code 3 times consecutively.
* **Visual checklist:**
  * The portal displays a red error box: *"Account locked. Too many failed verification attempts."*
  * The Admin console displays a red alert log indicating that `@Fraudguard_demo` has been locked out.
* **Caption Format:**
  > **Fig 8:** *Account lockout activated by the 3-strike brute-force mitigation engine. The login gateway rejects all credential submissions.*

---

## Part 2: Academic Test Cases & Execution Matrix

Include this table in your project report to document your testing methodology.

| Test Case ID | Test Scenario | Input Telemetry Profile | Actions Performed | Expected Results | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **TC-01** | **Baseline Normal Login** | Low Risk Preset (Hyderabad, Trusted Device) | Enter password and click Log In. | Access granted immediately; JWT returned; Admin log shows green status. | **PASS** |
| **TC-02** | **Continuous Risk MFA Interception** | Medium Risk Preset (New Device / Anomalous Speed) | Enter password and click Log In. | Redirection to OTP verification; Twilio SMS received on phone; entering correct OTP grants access. | **PASS** |
| **TC-03** | **OTP Lockout Policy** | Medium Risk Preset (MFA Challenge) | Enter password, submit incorrect OTP codes 3 times. | Account is locked out; error message displayed; Admin console reports block; further login attempts are rejected. | **PASS** |
| **TC-04** | **Unrecognized Device Lockdown (OOB)** | High Risk Preset from Incognito Window (Unrecognized Device) | Enter password and click Log In. | Gateway locked on 60s countdown; Email sent to Gmail; clicking "Allow & Unlock" logs the user in. | **PASS** |
| **TC-05** | **Device Whitelisting Verification** | High Risk Preset from same whitelisted browser | Try to log in again with the High Risk profile. | System recognizes whitelisted device signatures, overrides the high-risk block, and downgrades it to an SMS OTP. | **PASS** |
| **TC-06** | **Manual Admin Overrides** | Any account status | Admin clicks "Block User" or "Unblock User" in dashboard. | Account status updates in database and updates user portal login access in real-time. | **PASS** |
| **TC-07** | **System State Clear** | Any system history | Admin clicks "Clear Stream Log". | All login logs deleted; all whitelisted devices wiped; all users unlocked. | **PASS** |

---

## Part 3: Quick Setup Reminders for Testing

To make sure your real email and Twilio configurations are running, ensure your [backend/.env](file:///d:/OU%20ACADEMICS/Mini%20Project/FraudGuard/backend/.env) contains:

```ini
# Gmail SMTP
EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=xxxx_xxxx_xxxx_xxxx

# Twilio SMS
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=+1XXXXXXXXXX
USER_PHONE_NUMBER=+91XXXXXXXXXX
```
*(Whenever you change these values, the seeder automatically synchronizes the database user account `@Fraudguard_demo` with your email and phone number on start).*
