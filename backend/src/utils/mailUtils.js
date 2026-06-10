const nodemailer = require('nodemailer');
const os = require('os');

let transporter;
let isEthereal = false;

function getBackendBaseUrl() {
  if (process.env.BACKEND_URL) {
    return process.env.BACKEND_URL;
  }
  
  // Resolve local IP address
  const interfaces = os.networkInterfaces();
  let localIp = 'localhost';
  for (const name in interfaces) {
    for (const net of interfaces[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        // Prefer Wi-Fi or Ethernet subnets (192.168.x.x, 10.x.x.x, 172.x.x.x) over VirtualBox
        if (net.address.startsWith('192.168.1.') || net.address.startsWith('192.168.0.') || net.address.startsWith('10.') || net.address.startsWith('172.')) {
          return `http://${net.address}:5000`;
        }
        localIp = net.address;
      }
    }
  }
  return `http://${localIp}:5000`;
}

/**
 * Initializes the appropriate Nodemailer transporter: Gmail SMTP if env config exists, 
 * otherwise fallback to Ethereal dynamic test accounts.
 */
async function getTransporter() {
  if (transporter) return transporter;

  // Option 1: Gmail SMTP Setup via App Passwords
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    console.log('[Mail] Configuring Gmail SMTP Transport...');
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
    return transporter;
  }

  // Option 2: Ethereal dynamic developer sandbox setup
  console.log('[Mail] Credentials missing in .env. Creating Ethereal Test Account...');
  try {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass
      }
    });
    isEthereal = true;
    return transporter;
  } catch (err) {
    console.error('[Mail] Failed to create Ethereal account, falling back to console prints:', err.message);
    return null;
  }
}

/**
 * Dispatches the login authorization link to the user's email.
 */
async function sendAuthorizationEmail(to, username, token) {
  const baseUrl = getBackendBaseUrl();
  const allowUrl = `${baseUrl}/api/auth/resolve-block?token=${token}&action=allow`;
  const denyUrl = `${baseUrl}/api/auth/resolve-block?token=${token}&action=deny`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e1e8ed; border-radius: 12px; background-color: #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.08);">
      <h2 style="color: #2c3e50; font-size: 20px; font-weight: 600; margin-top: 0; border-bottom: 2px solid #ecf0f1; padding-bottom: 12px;">FraudGuard Security Alert</h2>
      <p style="color: #555555; font-size: 14px; line-height: 1.5;">We detected a suspicious, high-risk login attempt on your account <strong>@${username}</strong> from an unrecognized device.</p>
      
      <div style="background-color: #f8f9fa; border-radius: 8px; padding: 16px; margin: 20px 0; border-left: 4px solid #f39c12; font-size: 13px;">
        <h4 style="margin: 0 0 8px 0; font-size: 11px; color: #7f8c8d; text-transform: uppercase; letter-spacing: 0.5px;">Login Request Details</h4>
        <p style="margin: 0; color: #2c3e50;"><strong>User Account:</strong> @${username}</p>
        <p style="margin: 4px 0 0 0; color: #2c3e50;"><strong>Authorization Window:</strong> 60 Seconds</p>
      </div>

      <p style="color: #555555; font-size: 14px; margin-bottom: 24px; line-height: 1.5;">If this attempt was initiated by you, please click the <strong>Allow & Unlock</strong> button. If this was a malicious attempt, click <strong>Deny & Lock Account</strong> to secure your credentials.</p>

      <div style="text-align: center; margin: 24px 0;">
        <a href="${allowUrl}" style="display: inline-block; padding: 12px 24px; background-color: #10b981; color: white; text-decoration: none; font-weight: bold; border-radius: 6px; font-size: 14px; margin-right: 12px; box-shadow: 0 2px 4px rgba(16,185,129,0.3);">Allow & Unlock</a>
        <a href="${denyUrl}" style="display: inline-block; padding: 12px 24px; background-color: #ef4444; color: white; text-decoration: none; font-weight: bold; border-radius: 6px; font-size: 14px; box-shadow: 0 2px 4px rgba(239,68,68,0.3);">Deny & Lock Account</a>
      </div>
      
      <p style="font-size: 11px; color: #95a5a6; margin-top: 24px; text-align: center; border-top: 1px solid #ecf0f1; padding-top: 16px;">This authorization token will automatically expire in 60 seconds.</p>
    </div>
  `;

  const mailOptions = {
    from: '"FraudGuard Security" <security@fraudguard.io>',
    to,
    subject: `[ALERT] FraudGuard Login Authorization Request`,
    html
  };

  const client = await getTransporter();
  if (!client) {
    printSimulatedOutbox(to, username, allowUrl, denyUrl);
    return null;
  }

  try {
    const info = await client.sendMail(mailOptions);
    if (isEthereal) {
      const testUrl = nodemailer.getTestMessageUrl(info);
      console.log('\n----------------[ ETHEREAL EMAIL DISPATCHED ]----------------');
      console.log(`To: ${to}`);
      console.log(`Subject: ${mailOptions.subject}`);
      console.log(`Ethereal Inbox Viewer Link: ${testUrl}`);
      console.log('-------------------------------------------------------------\n');
      return testUrl;
    } else {
      console.log(`[Mail] Real email successfully sent to ${to}. Message ID: ${info.messageId}`);
      return true;
    }
  } catch (err) {
    console.error('[Mail] Failed to send email via SMTP, printing backup to console:', err.message);
    printSimulatedOutbox(to, username, allowUrl, denyUrl);
    return null;
  }
}

function printSimulatedOutbox(to, username, allowUrl, denyUrl) {
  console.log('\n----------------[ SIMULATED EMAIL OUTBOX (BACKUP) ]----------------');
  console.log(`To: ${to}`);
  console.log(`Subject: [ALERT] FraudGuard Login Authorization Request`);
  console.log(`Allow Link: ${allowUrl}`);
  console.log(`Deny Link:  ${denyUrl}`);
  console.log('--------------------------------------------------------------------\n');
}

module.exports = {
  sendAuthorizationEmail
};
