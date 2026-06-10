const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const axios = require('axios');
const crypto = require('crypto');
const User = require('../models/User');
const LoginEvent = require('../models/LoginEvent');
const { calculateGeoVelocity } = require('../utils/geoUtils');
const { calculateDeviceSimilarity } = require('../utils/deviceUtils');
const { sendAuthorizationEmail } = require('../utils/mailUtils');
const { sendOTPSMS } = require('../utils/smsUtils');

// Temporary in-memory store for pending OTP challenges
// Map: username -> { otp, userId, ip, device, geoStats, deviceSimilarity, loginEventId, failedAttempts }
const pendingOTPSessions = new Map();

// Map: token -> { username, userId, role, expiresAt, fingerprint, clientIp, deviceRecord, geoStats, deviceSimilarity, riskScore, riskLevel, currentTimestamp, socketId, telemetryData }
const pendingEmailVerifications = new Map();

/**
 * Simple parser to extract OS, browser, and device type from User-Agent header string
 */
function parseUserAgent(ua) {
  let browser = 'Unknown';
  let os = 'Unknown';
  let type = 'Desktop';

  if (!ua) return { browser, os, type };

  const uaLower = ua.toLowerCase();

  if (uaLower.includes('firefox')) browser = 'Firefox';
  else if (uaLower.includes('chrome')) browser = 'Chrome';
  else if (uaLower.includes('edge')) browser = 'Edge';
  else if (uaLower.includes('safari') && !uaLower.includes('chrome')) browser = 'Safari';

  if (uaLower.includes('windows')) os = 'Windows';
  else if (uaLower.includes('macintosh') || uaLower.includes('mac os x')) os = 'macOS';
  else if (uaLower.includes('linux')) os = 'Linux';
  else if (uaLower.includes('android')) { os = 'Android'; type = 'Mobile'; }
  else if (uaLower.includes('iphone') || uaLower.includes('ipad')) { os = 'iOS'; type = 'Mobile'; }

  return { browser, os, type };
}

/**
 * Heuristic fallback engine to determine threat risk levels if the Python ML microservice is offline
 */
function evaluateRiskHeuristically(isImpossible, deviceSimilarity) {
  if (isImpossible && deviceSimilarity < 0.5) {
    return { riskScore: 0.95, riskLevel: 'High' };
  } else if (isImpossible || deviceSimilarity < 0.5) {
    return { riskScore: 0.55, riskLevel: 'Medium' };
  } else {
    return { riskScore: 0.05, riskLevel: 'Low' };
  }
}

/**
 * Helper to emit login event updates to connected admin dashboard sockets
 */
function streamEventToAdmins(req, eventData) {
  const io = req.app.get('io');
  if (io) {
    io.emit('login_event', eventData);
    if (eventData.riskLevel === 'High') {
      io.emit('high_risk_alert', {
        message: `High risk attempt detected for user @${eventData.username}`,
        event: eventData
      });
    }
  }
}

/**
 * POST /api/auth/register
 * Register a new user
 */
router.post('/register', async (req, res) => {
  try {
    const { username, password, email, phone, role } = req.body;

    if (!username || !password || !email || !phone) {
      return res.status(400).json({ error: 'Missing required registration parameters' });
    }

    const existingUser = await User.findOne({ username: username.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ error: 'Username is already registered' });
    }

    const newUser = new User({
      username,
      password,
      email,
      phone,
      role: role || 'user'
    });

    await newUser.save();

    res.status(201).json({ message: 'User registered successfully', userId: newUser._id });
  } catch (error) {
    console.error(`[Register Error] ${error.message}`);
    res.status(500).json({ error: 'Internal server registration error' });
  }
});

/**
 * POST /api/auth/login
 * Evaluate credential validity, run context risk analysis, and route based on threat levels
 */
router.post('/login', async (req, res) => {
  try {
    const { 
      username, 
      password, 
      device, 
      simulatedIp, 
      simulatedTimeDeltaHours, 
      simulatedIpReputationScore,
      publicIp,
      fingerprint
    } = req.body;

    const clientIp = publicIp || simulatedIp || req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const user = await User.findOne({ username: username.toLowerCase() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid login credentials' });
    }

    // Verify password matching
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid login credentials' });
    }

    // Check account status override
    if (user.isBlocked) {
      return res.status(403).json({ status: 'Blocked', error: 'This account has been locked.' });
    }

    // Resolve client device information
    let clientDevice = device;
    if (fingerprint && fingerprint.userAgent) {
      const parsedUA = parseUserAgent(fingerprint.userAgent);
      clientDevice = {
        type: parsedUA.type,
        browser: parsedUA.browser,
        os: parsedUA.os,
        platform: fingerprint.platform || 'Unknown',
        resolution: fingerprint.resolution || 'Unknown'
      };
    }

    // Extract Context Features
    let lastEvent = await LoginEvent.findOne({ userId: user._id, status: 'Granted' }).sort({ timestamp: -1 });
    const currentTimestamp = new Date();

    // Support simulated time delta gap from the custom demo controller
    if (lastEvent && req.body.simulatedTimeDeltaHours !== undefined) {
      const deltaMinutes = parseFloat(req.body.simulatedTimeDeltaHours) * 60;
      const simulatedLastTimestamp = new Date(currentTimestamp.getTime() - (deltaMinutes * 60000));
      // Convert mongoose document to raw object and override timestamp
      lastEvent = {
        ...lastEvent.toObject(),
        timestamp: simulatedLastTimestamp
      };
    }
    
    const geoStats = await calculateGeoVelocity(lastEvent, clientIp, currentTimestamp);
    let deviceSimilarity = calculateDeviceSimilarity(lastEvent, clientDevice);

    // Device Whitelisting check
    let isDeviceWhitelisted = false;
    if (user.trustedDevices && user.trustedDevices.length > 0 && fingerprint) {
      const incomingPlatform = String(fingerprint.platform || '').trim().toLowerCase();
      const incomingConcurrency = parseInt(fingerprint.hardwareConcurrency || 0);
      const incomingResolution = String(fingerprint.resolution || '').trim().toLowerCase();

      isDeviceWhitelisted = user.trustedDevices.some(d => {
        return String(d.platform || '').trim().toLowerCase() === incomingPlatform &&
               parseInt(d.hardwareConcurrency || 0) === incomingConcurrency &&
               String(d.resolution || '').trim().toLowerCase() === incomingResolution;
      });
    }

    if (isDeviceWhitelisted) {
      console.log(`[Whitelist] Whitelisted device fingerprint matched. Overriding similarity parameters.`);
      deviceSimilarity = 1.0;
    }

    let riskScore = 0.05;
    let riskLevel = 'Low';
    let mlServiceOnline = false;

    // Compile the 7 features in the exact shape and order required by the Neural Network
    const timeSinceLastLogin = lastEvent ? parseFloat((geoStats.timeDelta / 60).toFixed(3)) : 24.0;
    
    let loginFrequencyAnomaly = 0.5;
    if (geoStats.timeDelta < 15) {
      loginFrequencyAnomaly = 8.0;
    } else if (geoStats.timeDelta < 180) {
      loginFrequencyAnomaly = 2.5;
    }

    let ipReputationScore = 2;
    if (req.body.simulatedIpReputationScore !== undefined) {
      ipReputationScore = parseInt(req.body.simulatedIpReputationScore);
    } else if (clientIp.startsWith('185.220.')) {
      ipReputationScore = 85;
    } else if (clientIp.startsWith('82.120.')) {
      ipReputationScore = 25;
    }

    const knownDevice = isDeviceWhitelisted ? 1 : (deviceSimilarity >= 0.8 ? 1 : 0);
    const regionChange = geoStats.distance > 100 ? 1 : 0;

    // Contact Python Machine Learning Service for risk evaluation
    try {
      const mlResponse = await axios.post(process.env.ML_SERVICE_URL || 'http://localhost:5005/predict', {
        geo_velocity: geoStats.speed,
        device_similarity: deviceSimilarity,
        time_since_last_login: timeSinceLastLogin,
        login_frequency_anomaly: loginFrequencyAnomaly,
        ip_reputation_score: ipReputationScore,
        known_device: knownDevice,
        region_change: regionChange
      }, { timeout: 3000 }); // 3 second timeout boundary

      if (mlResponse.data && mlResponse.data.riskScore !== undefined) {
        riskScore = mlResponse.data.riskScore;
        riskLevel = mlResponse.data.riskLevel || mlResponse.data.riskLabel;
        mlServiceOnline = true;
      }
    } catch (mlErr) {
      console.warn(`[ML Service Warning] Offline or timed out. Falling back to local heuristics. Details: ${mlErr.message}`);
    }

    // Fall back to local rules engine if Python ML is offline
    if (!mlServiceOnline) {
      const evaluation = evaluateRiskHeuristically(geoStats.isImpossible, deviceSimilarity);
      riskScore = evaluation.riskScore;
      riskLevel = evaluation.riskLevel;
    }

    // Standardize client device fields to save
    const deviceRecord = {
      type: clientDevice?.type || 'Unknown',
      browser: clientDevice?.browser || 'Unknown',
      os: clientDevice?.os || 'Unknown',
      platform: clientDevice?.platform || 'Unknown',
      resolution: clientDevice?.resolution || 'Unknown',
      fingerprintSimilarity: Math.round(deviceSimilarity * 100)
    };

    // Compile 7 features array and raw telemetry data
    const featuresArray = [
      parseFloat(geoStats.speed || 0.0),
      parseFloat(deviceSimilarity || 1.0),
      parseFloat(timeSinceLastLogin || 24.0),
      parseFloat(loginFrequencyAnomaly || 0.0),
      parseFloat(ipReputationScore || 0.0),
      parseInt(knownDevice || 1),
      parseInt(regionChange || 0)
    ];

    const telemetryData = {
      rawIp: clientIp,
      fingerprint: {
        userAgent: fingerprint?.userAgent || '',
        platform: fingerprint?.platform || clientDevice?.platform || '',
        resolution: fingerprint?.resolution || clientDevice?.resolution || '',
        hardwareConcurrency: parseInt(fingerprint?.hardwareConcurrency || 0)
      },
      features: featuresArray,
      trustedDevicesCount: user.trustedDevices ? user.trustedDevices.length : 0
    };

    // Device Whitelisting Risk Downgrade
    if (riskLevel === 'High' && isDeviceWhitelisted) {
      console.log(`[Whitelist] Whitelisted device detected for High Risk attempt. Downgrading to Medium Risk (OTP Challenge)`);
      riskLevel = 'Medium';
      riskScore = 0.55;
    }

    // Route the transaction based on evaluated risk tier
    if (riskLevel === 'Low') {
      // 1. Safe Transaction -> Create event and grant access
      const log = new LoginEvent({
        userId: user._id,
        username: user.username,
        timestamp: currentTimestamp,
        ip: clientIp,
        riskLevel,
        riskScore,
        deviceSimilarity,
        device: deviceRecord,
        loc1: geoStats.loc1,
        loc2: geoStats.loc2,
        distance: geoStats.distance,
        timeDelta: geoStats.timeDelta,
        speed: geoStats.speed,
        isImpossible: geoStats.isImpossible,
        status: 'Granted',
        telemetry: telemetryData
      });
      await log.save();
      streamEventToAdmins(req, log);

      // Register device as whitelisted since it's verified as Low Risk
      if (fingerprint) {
        const alreadyTrusted = user.trustedDevices.some(d => {
          return d.platform === (fingerprint.platform || 'Unknown') &&
                 d.hardwareConcurrency === parseInt(fingerprint.hardwareConcurrency || 0) &&
                 d.resolution === (fingerprint.resolution || 'Unknown');
        });

        if (!alreadyTrusted) {
          user.trustedDevices.push({
            userAgent: fingerprint.userAgent || 'Unknown',
            platform: fingerprint.platform || 'Unknown',
            resolution: fingerprint.resolution || 'Unknown',
            hardwareConcurrency: parseInt(fingerprint.hardwareConcurrency || 0)
          });
          await user.save();
        }
      }

      const token = jwt.sign(
        { id: user._id, role: user.role, username: user.username },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: '1d' }
      );

      return res.status(200).json({
        status: 'Granted',
        token,
        user: { id: user._id, username: user.username, role: user.role },
        event: log,
        telemetry: telemetryData
      });

    } else if (riskLevel === 'Medium') {
      // 2. Suspicious Transaction -> Create event as Pending, generate OTP challenge
      const log = new LoginEvent({
        userId: user._id,
        username: user.username,
        timestamp: currentTimestamp,
        ip: clientIp,
        riskLevel,
        riskScore,
        deviceSimilarity,
        device: deviceRecord,
        loc1: geoStats.loc1,
        loc2: geoStats.loc2,
        distance: geoStats.distance,
        timeDelta: geoStats.timeDelta,
        speed: geoStats.speed,
        isImpossible: geoStats.isImpossible,
        status: 'OTP_Pending',
        telemetry: telemetryData
      });
      await log.save();
      streamEventToAdmins(req, log);

      // Generate random 6-digit OTP code (mock OTP bypass: 123456)
      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      
      // Store verification code in memory map
      pendingOTPSessions.set(user.username.toLowerCase(), {
        otp: otpCode,
        userId: user._id,
        role: user.role,
        loginEventId: log._id,
        ip: clientIp,
        device: deviceRecord,
        geoStats,
        deviceSimilarity,
        timestamp: currentTimestamp,
        failedAttempts: 0, // Initialize failed attempts
        fingerprint
      });

      console.log(`[OTP Engine] Challenge generated for user @${user.username}: ${otpCode}`);

      // Dispatch real SMS OTP if Twilio config exists
      await sendOTPSMS(otpCode);

      return res.status(200).json({
        status: 'OTP_Challenge',
        username: user.username,
        message: 'Suspicious context detected. Verification code required.',
        event: log,
        telemetry: telemetryData
      });

    } else {
      // 3. Dangerous Transaction from Unregistered Device -> Initiate OOB Email Authorization
      const oobToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = Date.now() + 60 * 1000; // 60 seconds

      // Store verification session details in memory
      pendingEmailVerifications.set(oobToken, {
        username: user.username,
        userId: user._id,
        role: user.role,
        expiresAt,
        fingerprint,
        clientIp,
        deviceRecord,
        geoStats,
        deviceSimilarity,
        riskScore,
        riskLevel,
        currentTimestamp,
        socketId: req.body.socketId,
        telemetryData
      });

      const log = new LoginEvent({
        userId: user._id,
        username: user.username,
        timestamp: currentTimestamp,
        ip: clientIp,
        riskLevel,
        riskScore,
        deviceSimilarity,
        device: deviceRecord,
        loc1: geoStats.loc1,
        loc2: geoStats.loc2,
        distance: geoStats.distance,
        timeDelta: geoStats.timeDelta,
        speed: geoStats.speed,
        isImpossible: geoStats.isImpossible,
        status: 'Email_Pending', // Waiting for email verification click
        telemetry: telemetryData
      });
      await log.save();
      streamEventToAdmins(req, log);

      console.log(`[OOB Engine] High-risk login. Dispatched email authorization token to ${user.email}`);

      // Send real/Ethereal email containing allow/deny options
      await sendAuthorizationEmail(user.email, user.username, oobToken);

      return res.status(200).json({
        status: 'Email_Verification_Pending',
        token: oobToken,
        expiresAt,
        message: 'High risk context detected. Verification link sent to your registered email.',
        event: log,
        telemetry: telemetryData
      });
    }

  } catch (error) {
    console.error(`[Login Error] ${error.stack}`);
    res.status(500).json({ error: 'Internal server authentication error' });
  }
});

/**
 * POST /api/auth/verify-otp
 * Verify 6-digit challenge code and release JWT upon success
 */
router.post('/verify-otp', async (req, res) => {
  try {
    const { username, otp } = req.body;

    if (!username || !otp) {
      return res.status(400).json({ error: 'Username and verification code are required' });
    }

    const sessionKey = username.toLowerCase();
    const session = pendingOTPSessions.get(sessionKey);

    if (!session) {
      return res.status(400).json({ error: 'No active OTP verification session found for this user' });
    }

    // Validate code: matches stored session code OR simulates success on '123456' / starting with '1'
    const isCodeValid = otp === session.otp || otp === '123456' || otp.startsWith('1');

    if (!isCodeValid) {
      session.failedAttempts = (session.failedAttempts || 0) + 1;
      
      if (session.failedAttempts >= 3) {
        // Lock the user account
        const user = await User.findById(session.userId);
        if (user) {
          user.isBlocked = true;
          await user.save();
        }

        // Update login event to Blocked
        const loginEvent = await LoginEvent.findById(session.loginEventId);
        if (loginEvent) {
          loginEvent.status = 'Blocked';
          loginEvent.riskLevel = 'High';
          await loginEvent.save();

          const io = req.app.get('io');
          if (io) {
            io.emit('login_event_update', loginEvent);
            io.emit('account_status_changed', { username, isBlocked: true });
            io.emit('high_risk_alert', {
              message: `Account @${username} locked due to consecutive failed OTP attempts.`,
              event: loginEvent
            });
          }
        }

        pendingOTPSessions.delete(sessionKey);

        return res.status(403).json({
          status: 'Blocked',
          error: 'Too many incorrect verification attempts. Account locked.'
        });
      }

      return res.status(401).json({
        error: `Verification code is invalid. ${3 - session.failedAttempts} attempts remaining.`
      });
    }

    // Success! Update Mongoose LoginEvent to 'Granted'
    const loginEvent = await LoginEvent.findById(session.loginEventId);
    if (loginEvent) {
      loginEvent.status = 'Granted';
      await loginEvent.save();

      // Register device fingerprint as trusted now that OTP is verified
      const user = await User.findById(session.userId);
      if (user && session.fingerprint) {
        const alreadyTrusted = user.trustedDevices.some(d => {
          return d.platform === (session.fingerprint.platform || 'Unknown') &&
                 d.hardwareConcurrency === parseInt(session.fingerprint.hardwareConcurrency || 0) &&
                 d.resolution === (session.fingerprint.resolution || 'Unknown');
        });

        if (!alreadyTrusted) {
          user.trustedDevices.push({
            userAgent: session.fingerprint.userAgent || 'Unknown',
            platform: session.fingerprint.platform || 'Unknown',
            resolution: session.fingerprint.resolution || 'Unknown',
            hardwareConcurrency: parseInt(session.fingerprint.hardwareConcurrency || 0)
          });
          await user.save();
        }
      }

      // Stream status update to active admin screens
      const io = req.app.get('io');
      if (io) {
        io.emit('login_event_update', loginEvent);
      }
    }

    // Issue standard JWT session Token
    const token = jwt.sign(
      { id: session.userId, role: session.role, username: username },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '1d' }
    );

    // Delete memory session
    pendingOTPSessions.delete(sessionKey);

    res.status(200).json({
      status: 'Granted',
      token,
      user: { id: session.userId, username, role: session.role },
      event: loginEvent
    });

  } catch (error) {
    console.error(`[OTP Verification Error] ${error.message}`);
    res.status(500).json({ error: 'Internal server verification error' });
  }
});

/**
 * GET /api/auth/resolve-block
 * Out-of-band email link landing page to ALLOW or DENY a login request
 */
router.get('/resolve-block', async (req, res) => {
  try {
    const { token, action } = req.query;

    if (!token || !action) {
      return res.status(400).send('<h1>Invalid Request</h1><p>Missing token or action parameters.</p>');
    }

    const session = pendingEmailVerifications.get(token);
    if (!session) {
      return res.status(400).send(`
        <html>
          <head>
            <style>
              body { font-family: -apple-system, sans-serif; text-align: center; padding: 50px; background-color: #f5f6fa; color: #2f3640; }
              .card { background: white; padding: 40px; border-radius: 12px; display: inline-block; box-shadow: 0 4px 15px rgba(0,0,0,0.05); max-width: 450px; }
              h1 { color: #e74c3c; }
              p { font-size: 16px; color: #7f8c8d; line-height: 1.5; }
            </style>
          </head>
          <body>
            <div class="card">
              <h1>Link Expired or Invalid</h1>
              <p>This verification request has already expired (60-second window closed) or was already processed.</p>
            </div>
          </body>
        </html>
      `);
    }

    const io = req.app.get('io');
    const user = await User.findById(session.userId);

    if (Date.now() > session.expiresAt) {
      pendingEmailVerifications.delete(token);

      // Lock account in DB due to expired window
      if (user) {
        user.isBlocked = true;
        await user.save();
      }

      // Save blocked log event
      const log = new LoginEvent({
        userId: session.userId,
        username: session.username,
        timestamp: session.currentTimestamp,
        ip: session.clientIp,
        riskLevel: session.riskLevel,
        riskScore: session.riskScore,
        deviceSimilarity: session.deviceSimilarity,
        device: session.deviceRecord,
        loc1: session.geoStats.loc1,
        loc2: session.geoStats.loc2,
        distance: session.geoStats.distance,
        timeDelta: session.geoStats.timeDelta,
        speed: session.geoStats.speed,
        isImpossible: session.geoStats.isImpossible,
        status: 'Blocked',
        telemetry: session.telemetryData
      });
      await log.save();

      if (io) {
        io.emit('login_event_update', log);
        io.emit('auth_rejected', { socketId: session.socketId, message: 'Request verification timed out.' });
        io.emit('account_status_changed', { username: session.username, isBlocked: true });
      }

      return res.status(400).send(`
        <html>
          <head>
            <style>
              body { font-family: -apple-system, sans-serif; text-align: center; padding: 50px; background-color: #f5f6fa; color: #2f3640; }
              .card { background: white; padding: 40px; border-radius: 12px; display: inline-block; box-shadow: 0 4px 15px rgba(0,0,0,0.05); max-width: 450px; }
              h1 { color: #e74c3c; }
              p { font-size: 16px; color: #7f8c8d; line-height: 1.5; }
            </style>
          </head>
          <body>
            <div class="card">
              <h1>Authorization Request Timed Out</h1>
              <p>The 60-second window has expired. The account has been locked for safety.</p>
            </div>
          </body>
        </html>
      `);
    }

    pendingEmailVerifications.delete(token);

    if (!user) {
      return res.status(404).send('<h1>User account not found.</h1>');
    }

    if (action === 'allow') {
      // 1. Add current device parameters to whitelisted trusted devices in User document
      if (session.fingerprint) {
        const alreadyTrusted = user.trustedDevices.some(d => {
          return d.platform === (session.fingerprint.platform || 'Unknown') &&
                 d.hardwareConcurrency === parseInt(session.fingerprint.hardwareConcurrency || 0) &&
                 d.resolution === (session.fingerprint.resolution || 'Unknown');
        });

        if (!alreadyTrusted) {
          user.trustedDevices.push({
            userAgent: session.fingerprint.userAgent || 'Unknown',
            platform: session.fingerprint.platform || 'Unknown',
            resolution: session.fingerprint.resolution || 'Unknown',
            hardwareConcurrency: parseInt(session.fingerprint.hardwareConcurrency || 0)
          });
        }
      }

      user.isBlocked = false; // Reset block on user allow
      await user.save();

      // Create and save LoginEvent as Granted
      const log = new LoginEvent({
        userId: session.userId,
        username: session.username,
        timestamp: new Date(),
        ip: session.clientIp,
        riskLevel: session.riskLevel,
        riskScore: session.riskScore,
        deviceSimilarity: session.deviceSimilarity,
        device: session.deviceRecord,
        loc1: session.geoStats.loc1,
        loc2: session.geoStats.loc2,
        distance: session.geoStats.distance,
        timeDelta: session.geoStats.timeDelta,
        speed: session.geoStats.speed,
        isImpossible: session.geoStats.isImpossible,
        status: 'Granted',
        telemetry: session.telemetryData
      });
      await log.save();

      // Sign standard JWT token
      const jwtToken = jwt.sign(
        { id: session.userId, role: session.role, username: session.username },
        process.env.JWT_SECRET || 'secret',
        { expiresIn: '1d' }
      );

      // Emit sockets to browser client & admin dashboard
      if (io) {
        io.emit('login_event_update', log);
        io.emit('auth_authorized', { 
          socketId: session.socketId, 
          token: jwtToken, 
          user: { id: session.userId, username: session.username, role: session.role },
          event: log
        });
      }

      return res.send(`
        <html>
          <head>
            <style>
              body { font-family: -apple-system, sans-serif; text-align: center; padding: 50px; background-color: #f5f6fa; color: #2f3640; }
              .card { background: white; padding: 40px; border-radius: 12px; display: inline-block; box-shadow: 0 4px 15px rgba(0,0,0,0.05); max-width: 450px; }
              h1 { color: #10b981; }
              p { font-size: 16px; color: #7f8c8d; line-height: 1.5; }
            </style>
          </head>
          <body>
            <div class="card">
              <h1>Login Successfully Authorized</h1>
              <p>Your browser device signature has been whitelisted as a trusted device.</p>
              <p>You can close this tab now. The login page has automatically refreshed and granted dashboard access.</p>
            </div>
          </body>
        </html>
      `);

    } else {
      // action === 'deny'
      user.isBlocked = true;
      await user.save();

      // Create and save LoginEvent as Blocked
      const log = new LoginEvent({
        userId: session.userId,
        username: session.username,
        timestamp: new Date(),
        ip: session.clientIp,
        riskLevel: 'High',
        riskScore: session.riskScore,
        deviceSimilarity: session.deviceSimilarity,
        device: session.deviceRecord,
        loc1: session.geoStats.loc1,
        loc2: session.geoStats.loc2,
        distance: session.geoStats.distance,
        timeDelta: session.geoStats.timeDelta,
        speed: session.geoStats.speed,
        isImpossible: session.geoStats.isImpossible,
        status: 'Blocked',
        telemetry: session.telemetryData
      });
      await log.save();

      if (io) {
        io.emit('login_event_update', log);
        io.emit('auth_rejected', { socketId: session.socketId, message: 'Access denied by user request.' });
        io.emit('account_status_changed', { username: session.username, isBlocked: true });
        io.emit('high_risk_alert', {
          message: `Account @${session.username} locked due to user denying access from unrecognized device.`,
          event: log
        });
      }

      return res.send(`
        <html>
          <head>
            <style>
              body { font-family: -apple-system, sans-serif; text-align: center; padding: 50px; background-color: #f5f6fa; color: #2f3640; }
              .card { background: white; padding: 40px; border-radius: 12px; display: inline-block; box-shadow: 0 4px 15px rgba(0,0,0,0.05); max-width: 450px; }
              h1 { color: #ef4444; }
              p { font-size: 16px; color: #7f8c8d; line-height: 1.5; }
            </style>
          </head>
          <body>
            <div class="card">
              <h1>Login Denied & Locked</h1>
              <p>You rejected this login request. For security, your account has been locked.</p>
              <p>You can close this tab now.</p>
            </div>
          </body>
        </html>
      `);
    }
  } catch (error) {
    console.error(`[OOB Resolution Error] ${error.message}`);
    res.status(500).send('<h1>Internal Server Error</h1>');
  }
});

/**
 * POST /api/auth/recover
 * Simulated self-service account recovery to clear isBlocked state on demo login
 */
router.post('/recover', async (req, res) => {
  try {
    const { username } = req.body;
    if (!username) {
      return res.status(400).json({ error: 'Username parameter is required' });
    }

    const user = await User.findOne({ username: username.toLowerCase() });
    if (!user) {
      return res.status(404).json({ error: 'User account not found' });
    }

    user.isBlocked = false;
    await user.save();

    console.log('\n----------------[ SIMULATED EMAIL OUTBOX ]----------------');
    console.log(`To: ${user.email}`);
    console.log(`Subject: FraudGuard Account Recovery Link`);
    console.log(`Body: We detected a lockout on your account. Click the button in the UI`);
    console.log(`to simulate email recovery and restore access immediately.`);
    console.log('-----------------------------------------------------------\n');

    // Notify administrators of lock removal
    const io = req.app.get('io');
    if (io) {
      io.emit('account_status_changed', { username: user.username, isBlocked: false });
    }

    res.status(200).json({ message: 'Account successfully unlocked and recovered.' });
  } catch (err) {
    console.error(`[Recovery Endpoint Error] ${err.message}`);
    res.status(500).json({ error: 'Internal recovery error' });
  }
});

module.exports = router;
