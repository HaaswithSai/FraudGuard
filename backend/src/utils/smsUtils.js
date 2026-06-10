const twilio = require('twilio');

let twilioClient;

/**
 * Initializes the Twilio client if the necessary environment variables exist.
 */
function getTwilioClient() {
  if (twilioClient) return twilioClient;

  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;

  if (sid && token) {
    console.log('[SMS] Configuring Twilio client...');
    try {
      twilioClient = twilio(sid, token);
      return twilioClient;
    } catch (err) {
      console.error('[SMS] Failed to initialize Twilio client:', err.message);
      return null;
    }
  }
  return null;
}

/**
 * Sends a real SMS verification code via Twilio, or falls back to simulated printouts.
 */
async function sendOTPSMS(otpCode) {
  const client = getTwilioClient();
  const from = process.env.TWILIO_PHONE_NUMBER;
  const to = process.env.USER_PHONE_NUMBER;

  if (!client || !from || !to) {
    printSimulatedSMS(otpCode);
    return null;
  }

  try {
    const message = await client.messages.create({
      body: `Your FraudGuard OTP verification code is: ${otpCode}. It is valid for 5 minutes.`,
      from,
      to
    });
    console.log(`[SMS] Real SMS OTP sent successfully to ${to}. Message SID: ${message.sid}`);
    return true;
  } catch (err) {
    console.error('[SMS] Failed to send SMS via Twilio, printing backup to console:', err.message);
    printSimulatedSMS(otpCode);
    return null;
  }
}

function printSimulatedSMS(otpCode) {
  console.log('\n----------------[ SIMULATED SMS OUTBOX ]----------------');
  console.log(`To: ${process.env.USER_PHONE_NUMBER || '+91XXXXXXXXXX (Mock Phone)'}`);
  console.log(`Body: Your FraudGuard OTP verification code is: ${otpCode}. It is valid for 5 minutes.`);
  console.log('--------------------------------------------------------\n');
}

module.exports = {
  sendOTPSMS
};
