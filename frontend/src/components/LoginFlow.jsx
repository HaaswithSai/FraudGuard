import React, { useState, useRef, useEffect } from 'react';
import { Shield, KeyRound, CheckCircle2, XCircle, AlertTriangle, Fingerprint } from 'lucide-react';
import axios from 'axios';

export default function LoginFlow({ onAuthAttempt, socket }) {
  const [username, setUsername] = useState('Fraudguard_demo');
  const [password, setPassword] = useState('password123'); // Default password matching db seed
  const [mode, setMode] = useState('simulation'); // 'simulation', 'live'
  const [scenario, setScenario] = useState('low'); // 'low', 'medium', 'high', 'custom'
  const [customCity, setCustomCity] = useState('London');
  const [customTimeDelta, setCustomTimeDelta] = useState('24'); // in hours
  const [customDevice, setCustomDevice] = useState('trusted'); // 'trusted', 'unrecognized'
  const [customIpRep, setCustomIpRep] = useState('clean'); // 'clean', 'anomalous'
  const [step, setStep] = useState('login'); // 'login', 'otp', 'success', 'blocked'
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const otpRefs = [useRef(), useRef(), useRef(), useRef(), useRef(), useRef()];
  const [shake, setShake] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oobToken, setOobToken] = useState('');
  const [oobExpiresAt, setOobExpiresAt] = useState(null);
  const [countdown, setCountdown] = useState(0);
  const [blockedMessage, setBlockedMessage] = useState('');

  // Focus the first OTP box when transitioning to the OTP step
  useEffect(() => {
    if (step === 'otp') {
      otpRefs[0].current?.focus();
    }
  }, [step]);

  // Handle 60s countdown timer for OOB Email Verification
  useEffect(() => {
    if (step !== 'email_pending' || countdown <= 0) {
      if (step === 'email_pending' && countdown === 0) {
        // Time out -> Auto lock account
        setStep('blocked');
        alert('Authentication request timed out. Account locked for security.');
      }
      return;
    }

    const timer = setTimeout(() => {
      setCountdown(prev => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [step, countdown]);

  // Establish socket listeners for Out-of-Band Email Auth updates
  useEffect(() => {
    if (!socket || step !== 'email_pending') return;

    const handleAuthorized = (data) => {
      if (data.socketId === socket.id) {
        localStorage.setItem('token', data.token);
        setStep('success');
        if (onAuthAttempt && data.event) {
          onAuthAttempt(data.event);
        }
      }
    };

    const handleRejected = (data) => {
      if (data.socketId === socket.id) {
        setStep('blocked');
      }
    };

    socket.on('auth_authorized', handleAuthorized);
    socket.on('auth_rejected', handleRejected);

    return () => {
      socket.off('auth_authorized', handleAuthorized);
      socket.off('auth_rejected', handleRejected);
    };
  }, [socket, step]);

  // Extract browser fingerprint details dynamically
  const extractDeviceFingerprint = () => {
    const ua = navigator.userAgent;
    let browser = 'Safari';
    let os = 'macOS';
    let type = 'Desktop';

    if (ua.includes('Firefox')) browser = 'Firefox';
    else if (ua.includes('Chrome')) browser = 'Chrome';
    else if (ua.includes('Edge')) browser = 'Edge';
    else if (ua.includes('Safari') && !ua.includes('Chrome')) browser = 'Safari';

    if (ua.includes('Windows')) os = 'Windows';
    else if (ua.includes('Macintosh') || ua.includes('Mac OS X')) os = 'macOS';
    else if (ua.includes('Linux')) os = 'Linux';
    else if (ua.includes('Android')) { os = 'Android'; type = 'Mobile'; }
    else if (ua.includes('iPhone') || ua.includes('iPad')) { os = 'iOS'; type = 'Mobile'; }

    return {
      type,
      browser,
      os,
      platform: navigator.platform || 'Unknown',
      resolution: `${window.screen.width}x${window.screen.height}`
    };
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!username) return;

    setLoading(true);
    setShake(false);

    // Extract dynamic hardware fingerprints
    const currentDevice = extractDeviceFingerprint();

    // Map simulation selector to IP overrides for impossible travel evaluation
    let simulatedIp = undefined;
    let devicePayload = undefined;
    let simulatedTimeDeltaHours = undefined;
    let simulatedIpReputationScore = undefined;
    let publicIp = undefined;
    let fingerprint = undefined;

    if (mode === 'live') {
      try {
        const ipRes = await axios.get('https://api.ipify.org?format=json', { timeout: 3500 });
        if (ipRes.data && ipRes.data.ip) {
          publicIp = ipRes.data.ip;
        } else {
          throw new Error('IP response format invalid');
        }
      } catch (ipErr) {
        console.error('Failed to resolve public IP:', ipErr.message);
        alert('Telemetry Error: Failed to fetch your public IP. Falling back to backend detection.');
      }
      
      fingerprint = {
        userAgent: navigator.userAgent || 'Unknown',
        platform: navigator.platform || 'Unknown',
        resolution: `${window.screen.width}x${window.screen.height}`,
        hardwareConcurrency: navigator.hardwareConcurrency || 0
      };
    } else {
      simulatedIp = '104.244.42.1'; // NYC baseline
      devicePayload = currentDevice;

      if (scenario === 'medium') {
        simulatedIp = '82.120.14.9'; // Paris IP (medium risk geo-velocity alert)
      } else if (scenario === 'high') {
        simulatedIp = '185.220.101.4'; // Moscow IP (high risk geo-velocity alert)
        // Mismatch device attributes to force device similarity failure
        devicePayload = {
          type: 'Mobile',
          browser: 'Opera Mini',
          os: 'Symbian',
          platform: 'NokiaOS',
          resolution: '240x320'
        };
      } else if (scenario === 'custom') {
        const cityIpMap = {
          'New York': '104.244.42.1',
          'London': '82.165.1.1',
          'Paris': '82.120.14.9',
          'Moscow': '185.220.101.4',
          'Tokyo': '118.27.0.1',
          'Sydney': '120.151.0.1'
        };
        simulatedIp = cityIpMap[customCity] || '104.244.42.1';

        if (customDevice === 'unrecognized') {
          devicePayload = {
            type: 'Mobile',
            browser: 'Opera Mini',
            os: 'Symbian',
            platform: 'NokiaOS',
            resolution: '240x320'
          };
        }

        simulatedTimeDeltaHours = parseFloat(customTimeDelta);
        simulatedIpReputationScore = customIpRep === 'anomalous' ? 85 : 2;
      }
    }

    try {
      const response = await axios.post(`http://${window.location.hostname}:5000/api/auth/login`, {
        username,
        password,
        device: devicePayload,
        simulatedIp,
        simulatedTimeDeltaHours,
        simulatedIpReputationScore,
        publicIp,
        fingerprint,
        socketId: socket ? socket.id : null
      });

      setLoading(false);
      const data = response.data;

      // Pass attempt data upwards to refresh stream instantly
      if (onAuthAttempt && data.event) {
        onAuthAttempt(data.event);
      }

      if (data.status === 'Granted') {
        localStorage.setItem('token', data.token);
        setStep('success');
      } else if (data.status === 'OTP_Challenge') {
        setStep('otp');
      } else if (data.status === 'Email_Verification_Pending') {
        setStep('email_pending');
        setOobToken(data.token);
        setOobExpiresAt(data.expiresAt);
        setCountdown(60);
      }
    } catch (err) {
      setLoading(false);
      const errorData = err.response?.data;
      const errorMsg = errorData?.error || errorData?.message || 'Authentication failed';

      if (errorData?.status === 'Blocked' || err.response?.status === 403) {
        if (onAuthAttempt && errorData.event) {
          onAuthAttempt(errorData.event);
        }
        setBlockedMessage(errorMsg);
        setStep('blocked');
      } else {
        setShake(true);
        setTimeout(() => setShake(false), 400);
        alert(errorMsg);
      }
    }
  };

  const handleOtpChange = (index, value) => {
    if (isNaN(value) && value !== '') return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    if (value !== '' && index < 5) {
      otpRefs[index + 1].current.focus();
    }

    if (newOtp.every(val => val !== '')) {
      const fullCode = newOtp.join('');
      verifyOtp(fullCode);
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && otp[index] === '' && index > 0) {
      otpRefs[index - 1].current.focus();
    }
  };

  const verifyOtp = async (code) => {
    setLoading(true);
    try {
      const response = await axios.post(`http://${window.location.hostname}:5000/api/auth/verify-otp`, {
        username,
        otp: code
      });

      setLoading(false);
      const data = response.data;

      if (data.status === 'Granted') {
        localStorage.setItem('token', data.token);
        setStep('success');
      }
    } catch (err) {
      setLoading(false);
      setShake(true);
      setTimeout(() => setShake(false), 400);
      setOtp(['', '', '', '', '', '']);
      
      const errorData = err.response?.data;
      const errorMsg = errorData?.error || 'Invalid verification code';

      if (errorData?.status === 'Blocked' || err.response?.status === 403) {
        setBlockedMessage(errorMsg);
        setStep('blocked');
      } else {
        otpRefs[0].current?.focus();
        alert(errorMsg);
      }
    }
  };

  const handleSelfServiceUnlock = async () => {
    setLoading(true);
    try {
      await axios.post(`http://${window.location.hostname}:5000/api/auth/recover`, {
        username
      });
      setLoading(false);
      alert('Simulated email recovery link verified! Account is now unlocked.');
      setStep('login');
    } catch (err) {
      setLoading(false);
      alert(err.response?.data?.error || 'Recovery failed.');
    }
  };

  const resetFlow = () => {
    setStep('login');
    setOtp(['', '', '', '', '', '']);
    setUsername('Fraudguard_demo');
    setBlockedMessage('');
  };

  return (
    <div style={{ maxWidth: '400px', width: '100%', margin: '60px auto 0' }}>
      
      {/* Mode Selector (Simulation vs Live Telemetry) */}
      {step === 'login' && (
        <div style={{
          display: 'flex',
          background: 'rgba(255, 255, 255, 0.02)',
          border: '1px solid var(--border-color)',
          borderRadius: '20px',
          padding: '2px',
          marginBottom: '16px'
        }}>
          <button
            onClick={() => setMode('simulation')}
            type="button"
            style={{
              flex: 1,
              padding: '6px 12px',
              borderRadius: '18px',
              fontSize: '0.8rem',
              fontWeight: 550,
              cursor: 'pointer',
              border: 'none',
              background: mode === 'simulation' ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
              color: mode === 'simulation' ? 'var(--text-primary)' : 'var(--text-secondary)',
              transition: 'all 0.2s'
            }}
          >
            Simulation Presets
          </button>
          <button
            onClick={() => setMode('live')}
            type="button"
            style={{
              flex: 1,
              padding: '6px 12px',
              borderRadius: '18px',
              fontSize: '0.8rem',
              fontWeight: 550,
              cursor: 'pointer',
              border: 'none',
              background: mode === 'live' ? 'rgba(10, 132, 255, 0.15)' : 'transparent',
              color: mode === 'live' ? 'var(--accent-blue)' : 'var(--text-secondary)',
              transition: 'all 0.2s'
            }}
          >
            Live Telemetry Mode
          </button>
        </div>
      )}

      {/* Simulation Selector Bar */}
      {step === 'login' && mode === 'simulation' && (
        <div style={{
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-sm)',
          padding: '8px 12px',
          marginBottom: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }} className="fade-in">
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Context Simulation Mode
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '4px' }}>
            <button
              onClick={() => setScenario('low')}
              type="button"
              style={{
                padding: '6px 2px',
                borderRadius: '6px',
                fontSize: '0.75rem',
                border: '1px solid transparent',
                cursor: 'pointer',
                fontWeight: 500,
                background: scenario === 'low' ? 'rgba(48, 209, 88, 0.15)' : 'transparent',
                color: scenario === 'low' ? 'var(--accent-green)' : 'var(--text-secondary)',
                borderColor: scenario === 'low' ? 'rgba(48, 209, 88, 0.3)' : 'transparent'
              }}
            >
              Low Risk
            </button>
            <button
              onClick={() => setScenario('medium')}
              type="button"
              style={{
                padding: '6px 2px',
                borderRadius: '6px',
                fontSize: '0.75rem',
                border: '1px solid transparent',
                cursor: 'pointer',
                fontWeight: 500,
                background: scenario === 'medium' ? 'rgba(255, 159, 10, 0.15)' : 'transparent',
                color: scenario === 'medium' ? 'var(--accent-orange)' : 'var(--text-secondary)',
                borderColor: scenario === 'medium' ? 'rgba(255, 159, 10, 0.3)' : 'transparent'
              }}
            >
              Medium Risk
            </button>
            <button
              onClick={() => setScenario('high')}
              type="button"
              style={{
                padding: '6px 2px',
                borderRadius: '6px',
                fontSize: '0.75rem',
                border: '1px solid transparent',
                cursor: 'pointer',
                fontWeight: 500,
                background: scenario === 'high' ? 'rgba(255, 69, 58, 0.15)' : 'transparent',
                color: scenario === 'high' ? 'var(--accent-red)' : 'var(--text-secondary)',
                borderColor: scenario === 'high' ? 'rgba(255, 69, 58, 0.3)' : 'transparent'
              }}
            >
              High Risk
            </button>
            <button
              onClick={() => setScenario('custom')}
              type="button"
              style={{
                padding: '6px 2px',
                borderRadius: '6px',
                fontSize: '0.75rem',
                border: '1px solid transparent',
                cursor: 'pointer',
                fontWeight: 500,
                background: scenario === 'custom' ? 'rgba(10, 132, 255, 0.15)' : 'transparent',
                color: scenario === 'custom' ? 'var(--accent-blue)' : 'var(--text-secondary)',
                borderColor: scenario === 'custom' ? 'rgba(10, 132, 255, 0.3)' : 'transparent'
              }}
            >
              Custom
            </button>
          </div>

          {scenario === 'custom' && (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              marginTop: '10px',
              paddingTop: '10px',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)'
            }} className="fade-in">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textAlign: 'left' }}>Simulated Location</label>
                  <select 
                    value={customCity} 
                    onChange={(e) => setCustomCity(e.target.value)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-primary)',
                      borderRadius: '4px',
                      padding: '4px 6px',
                      fontSize: '0.75rem',
                      outline: 'none',
                      textAlign: 'left'
                    }}
                  >
                    <option value="New York" style={{ background: '#1e1e1e' }}>New York (Baseline)</option>
                    <option value="London" style={{ background: '#1e1e1e' }}>London</option>
                    <option value="Paris" style={{ background: '#1e1e1e' }}>Paris</option>
                    <option value="Moscow" style={{ background: '#1e1e1e' }}>Moscow</option>
                    <option value="Tokyo" style={{ background: '#1e1e1e' }}>Tokyo</option>
                    <option value="Sydney" style={{ background: '#1e1e1e' }}>Sydney</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textAlign: 'left' }}>Time Since Last Login</label>
                  <select 
                    value={customTimeDelta} 
                    onChange={(e) => setCustomTimeDelta(e.target.value)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-primary)',
                      borderRadius: '4px',
                      padding: '4px 6px',
                      fontSize: '0.75rem',
                      outline: 'none',
                      textAlign: 'left'
                    }}
                  >
                    <option value="0.083" style={{ background: '#1e1e1e' }}>5 Minutes (Impossible Travel)</option>
                    <option value="0.5" style={{ background: '#1e1e1e' }}>30 Minutes</option>
                    <option value="4" style={{ background: '#1e1e1e' }}>4 Hours</option>
                    <option value="24" style={{ background: '#1e1e1e' }}>24 Hours (Normal flight)</option>
                    <option value="168" style={{ background: '#1e1e1e' }}>7 Days</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textAlign: 'left' }}>Device Fingerprint</label>
                  <select 
                    value={customDevice} 
                    onChange={(e) => setCustomDevice(e.target.value)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-primary)',
                      borderRadius: '4px',
                      padding: '4px 6px',
                      fontSize: '0.75rem',
                      outline: 'none',
                      textAlign: 'left'
                    }}
                  >
                    <option value="trusted" style={{ background: '#1e1e1e' }}>Trusted / Known Device</option>
                    <option value="unrecognized" style={{ background: '#1e1e1e' }}>New / Unrecognized Device</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textAlign: 'left' }}>IP Reputation</label>
                  <select 
                    value={customIpRep} 
                    onChange={(e) => setCustomIpRep(e.target.value)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-primary)',
                      borderRadius: '4px',
                      padding: '4px 6px',
                      fontSize: '0.75rem',
                      outline: 'none',
                      textAlign: 'left'
                    }}
                  >
                    <option value="clean" style={{ background: '#1e1e1e' }}>Clean Subnet</option>
                    <option value="anomalous" style={{ background: '#1e1e1e' }}>Tor exit node / VPN IP</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Glassmorphic Authentication Card */}
      <div className={`apple-card ${shake ? 'shake' : ''} fade-in`} style={{ padding: '36px 30px' }}>
        
        {/* Step 1: Login Form */}
        {step === 'login' && (
          <form onSubmit={handleLoginSubmit}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '32px' }}>
              <div style={{
                background: 'linear-gradient(135deg, var(--accent-blue), #8e2de2)',
                color: 'white',
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '16px',
                boxShadow: '0 8px 20px rgba(10, 132, 255, 0.25)'
              }}>
                <Shield size={24} />
              </div>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '6px' }}>FraudGuard Portal</h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Continuous authentication gateway
              </p>
            </div>

            <div className="apple-input-group">
              <label className="apple-input-label">Username</label>
              <input
                className="apple-input"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                required
                disabled={loading}
              />
            </div>

            <div className="apple-input-group" style={{ marginBottom: '24px' }}>
              <label className="apple-input-label">Password</label>
              <input
                className="apple-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                required
                disabled={loading}
              />
            </div>

            <button
              className="apple-btn apple-btn-primary"
              type="submit"
              style={{ width: '100%', padding: '12px', borderRadius: 'var(--radius-sm)' }}
              disabled={loading}
            >
              {loading ? 'Evaluating security risk...' : 'Sign In'}
            </button>
          </form>
        )}

        {/* Step 2: 6-Digit OTP */}
        {step === 'otp' && (
          <div className="fade-in">
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '24px' }}>
              <div style={{
                background: 'rgba(255, 159, 10, 0.1)',
                color: 'var(--accent-orange)',
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '16px',
                border: '1px solid rgba(255, 159, 10, 0.2)'
              }}>
                <KeyRound size={24} />
              </div>
              <h2 style={{ fontSize: '1.4rem', marginBottom: '6px' }}>Verify Identity</h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                We detected unusual login velocity. Enter the 6-digit code sent to your device.
              </p>
            </div>

            <div className="otp-inputs-row">
              {otp.map((digit, idx) => (
                <input
                  key={idx}
                  ref={otpRefs[idx]}
                  type="text"
                  maxLength="1"
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  className="otp-box"
                  disabled={loading}
                />
              ))}
            </div>

            <button
              className="apple-btn apple-btn-secondary"
              onClick={resetFlow}
              style={{ width: '100%', padding: '10px', borderRadius: 'var(--radius-sm)', border: 'none', background: 'transparent' }}
              disabled={loading}
            >
              Cancel
            </button>
          </div>
        )}

        {/* Step 2.5: Email verification pending */}
        {step === 'email_pending' && (
          <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            <div style={{ color: 'var(--accent-blue)', marginBottom: '16px', display: 'flex', justifyContent: 'center' }}>
              <Shield size={56} strokeWidth={1.5} style={{ animation: 'pulse 1.5s infinite' }} />
            </div>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '8px' }}>Verification Requested</h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '24px', lineSpacing: '1.4' }}>
              A high-risk anomaly was detected. We have dispatched a login authorization link to your registered email address.
            </p>

            <div style={{
              width: '100%',
              background: 'rgba(59, 130, 246, 0.08)',
              border: '1px solid rgba(59, 130, 246, 0.2)',
              borderRadius: 'var(--radius-sm)',
              padding: '16px',
              textAlign: 'center',
              marginBottom: '24px'
            }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--accent-blue)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Pending Authorization
              </span>
              <p style={{ fontSize: '2rem', fontWeight: 600, color: 'var(--text-primary)', margin: '8px 0 0' }}>
                {countdown}s
              </p>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                Please check your Gmail inbox to authorize this login attempt.
              </p>
            </div>

            <button
              className="apple-btn apple-btn-secondary"
              onClick={() => setStep('login')}
              style={{ width: '100%', padding: '10px', borderRadius: 'var(--radius-sm)' }}
            >
              Cancel
            </button>
          </div>
        )}

        {/* Step 3: Success portal */}
        {step === 'success' && (
          <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            <div style={{ color: 'var(--accent-green)', marginBottom: '16px' }}>
              <CheckCircle2 size={56} strokeWidth={1.5} />
            </div>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '8px' }}>Welcome back, {username}!</h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '24px' }}>
              Authentication successful. Context analysis reported low threat.
            </p>

            <div style={{
              width: '100%',
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-sm)',
              padding: '16px',
              textAlign: 'left',
              marginBottom: '24px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <Fingerprint size={28} style={{ color: 'var(--accent-green)' }} />
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Secure Session
                </span>
                <p style={{ fontSize: '0.85rem', fontWeight: 500 }}>Device Identity Registered</p>
              </div>
            </div>

            <button
              className="apple-btn apple-btn-primary"
              onClick={resetFlow}
              style={{ width: '100%', padding: '10px', borderRadius: 'var(--radius-sm)' }}
            >
              Sign Out
            </button>
          </div>
        )}

        {/* Step 4: Blocked portal */}
        {step === 'blocked' && (
          <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            <div style={{ color: 'var(--accent-red)', marginBottom: '16px' }}>
              <XCircle size={56} strokeWidth={1.5} />
            </div>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '8px', color: 'var(--accent-red)' }}>Access Denied</h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '24px' }}>
              {blockedMessage || 'This attempt has been blocked due to high anomalous risk (impossible travel speed and unfamiliar device fingerprint).'}
            </p>

            <div style={{
              width: '100%',
              background: 'rgba(255, 69, 58, 0.08)',
              border: '1px solid rgba(255, 69, 58, 0.2)',
              borderRadius: 'var(--radius-sm)',
              padding: '16px',
              textAlign: 'left',
              marginBottom: '24px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px'
            }}>
              <AlertTriangle size={20} style={{ color: 'var(--accent-red)', marginTop: '2px', flexShrink: 0 }} />
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-red)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Security Alert
                </span>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-primary)', marginTop: '2px' }}>
                  Your account has been locked. An administrator has been notified.
                </p>
              </div>
            </div>

            <button
              className="apple-btn apple-btn-success"
              onClick={handleSelfServiceUnlock}
              style={{ width: '100%', padding: '10px', borderRadius: 'var(--radius-sm)', color: '#fff' }}
              disabled={loading}
            >
              {loading ? 'Unlocking...' : 'Simulate Email Account Unlock'}
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
