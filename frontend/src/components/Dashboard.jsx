import React, { useState } from 'react';
import { ShieldCheck, ShieldAlert, Key, Percent, Users, UserX, UserCheck, RefreshCw, Cpu } from 'lucide-react';
import axios from 'axios';
import RiskGauge from './RiskGauge';
import GeoVelocity from './GeoVelocity';
import EventFeed from './EventFeed';

export default function Dashboard({ events, selectedEvent, onSelectEvent, onClearEvents, accountStatus }) {
  const [notification, setNotification] = useState(null);

  // Compute live statistics
  const totalAttempts = events.length;
  const blockedAttempts = events.filter(e => e.riskLevel === 'High' || accountStatus[e.username] === 'Blocked').length;
  const otpChallenges = events.filter(e => e.riskLevel === 'Medium').length;
  const averageRisk = totalAttempts > 0 
    ? events.reduce((sum, e) => sum + e.riskScore, 0) / totalAttempts 
    : 0.0;

  // Retrieve current active/selected event details
  const activeEvent = selectedEvent || events[0];

  const handleBlockUser = async (username) => {
    if (!username) return;
    try {
      await axios.post(`http://${window.location.hostname}:5000/api/admin/override`, {
        username,
        action: 'block'
      });
      showNotification(`User account @${username} has been manually BLOCKED.`);
    } catch (err) {
      console.error(err);
      alert('Failed to override user status');
    }
  };

  const handleUnblockUser = async (username) => {
    if (!username) return;
    try {
      await axios.post(`http://${window.location.hostname}:5000/api/admin/override`, {
        username,
        action: 'unblock'
      });
      showNotification(`User account @${username} has been manually UNBLOCKED.`);
    } catch (err) {
      console.error(err);
      alert('Failed to override user status');
    }
  };

  const showNotification = (message) => {
    setNotification(message);
    setTimeout(() => setNotification(null), 3500);
  };

  const currentStatus = activeEvent 
    ? (accountStatus[activeEvent.username] || (activeEvent.riskLevel === 'High' ? 'Blocked' : 'Active'))
    : 'No Active Attempt';

  return (
    <div className="fade-in">
      
      {/* Dynamic Toast Notifications */}
      {notification && (
        <div style={{
          position: 'fixed',
          top: '24px',
          right: '24px',
          zIndex: 9999,
          background: 'rgba(28, 28, 30, 0.9)',
          border: '1px solid var(--accent-blue)',
          boxShadow: 'var(--shadow-lg)',
          borderRadius: 'var(--radius-sm)',
          padding: '12px 20px',
          color: 'var(--text-primary)',
          fontSize: '0.85rem',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          backdropFilter: 'blur(10px)'
        }} className="fade-in">
          <ShieldAlert size={16} style={{ color: 'var(--accent-blue)' }} />
          <span>{notification}</span>
        </div>
      )}

      {/* Grid: 4 Metric Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '20px',
        marginBottom: '24px'
      }}>
        {/* KPI 1 */}
        <div className="apple-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
          <div style={{
            background: 'rgba(10, 132, 255, 0.1)',
            color: 'var(--accent-blue)',
            padding: '12px',
            borderRadius: '10px'
          }}>
            <Users size={20} />
          </div>
          <div style={{ textAlign: 'left' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Total Attempts
            </span>
            <h3 style={{ fontSize: '1.4rem', marginTop: '2px' }}>{totalAttempts}</h3>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="apple-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
          <div style={{
            background: 'rgba(255, 69, 58, 0.1)',
            color: 'var(--accent-red)',
            padding: '12px',
            borderRadius: '10px'
          }}>
            <ShieldAlert size={20} />
          </div>
          <div style={{ textAlign: 'left' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Blocked Attempts
            </span>
            <h3 style={{ fontSize: '1.4rem', marginTop: '2px' }}>{blockedAttempts}</h3>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="apple-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
          <div style={{
            background: 'rgba(255, 159, 10, 0.1)',
            color: 'var(--accent-orange)',
            padding: '12px',
            borderRadius: '10px'
          }}>
            <Key size={20} />
          </div>
          <div style={{ textAlign: 'left' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              OTP Challenges
            </span>
            <h3 style={{ fontSize: '1.4rem', marginTop: '2px' }}>{otpChallenges}</h3>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="apple-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
          <div style={{
            background: 'rgba(48, 209, 88, 0.1)',
            color: 'var(--accent-green)',
            padding: '12px',
            borderRadius: '10px'
          }}>
            <Percent size={20} />
          </div>
          <div style={{ textAlign: 'left' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Avg Risk Level
            </span>
            <h3 style={{ fontSize: '1.4rem', marginTop: '2px' }}>
              {averageRisk.toFixed(2)}
            </h3>
          </div>
        </div>
      </div>

      {/* Primary Panels */}
      <div className="dashboard-grid">
        
        {/* Live Stream Section (Col-4) */}
        <div className="col-4" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <EventFeed 
            events={events} 
            selectedEventId={activeEvent?.id}
            onSelectEvent={onSelectEvent}
          />
          
          <button 
            className="apple-btn apple-btn-secondary" 
            onClick={onClearEvents}
            style={{ width: '100%', gap: '6px', fontSize: '0.85rem' }}
          >
            <RefreshCw size={14} /> Clear Stream Log
          </button>
        </div>

        {/* Context Details (Col-8) */}
        <div className="col-8" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {activeEvent ? (
            <>
              {/* Risk Gauges Row */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <RiskGauge 
                  score={activeEvent.riskScore}
                  label="ML Contextual Risk Score"
                  description="Weighted mathematical threat assessment"
                  isSimilarity={false}
                />
                <RiskGauge 
                  score={activeEvent.deviceSimilarity}
                  label="Device Similarity Score"
                  description="Comparison vs registered hardware fingerprint"
                  isSimilarity={true}
                />
              </div>

              {/* Geo-Velocity impossible travel section */}
              <GeoVelocity 
                data={{
                  loc1: activeEvent.loc1,
                  loc2: activeEvent.loc2,
                  distance: activeEvent.distance,
                  timeDelta: activeEvent.timeDelta,
                  speed: activeEvent.speed,
                  isImpossible: activeEvent.isImpossible
                }}
              />

              {/* Quick Action Overrides Card */}
              <div className="apple-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div style={{ textAlign: 'left' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.95rem', fontWeight: 600 }}>Account Access Override</span>
                    <span className={`status-badge ${currentStatus.toLowerCase() === 'active' ? 'low' : 'high'}`} style={{ fontSize: '0.65rem' }}>
                      {currentStatus}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Active User: <strong style={{ color: 'var(--text-primary)' }}>@{activeEvent.username}</strong> | Last IP: {activeEvent.ip}
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button 
                    onClick={() => handleUnblockUser(activeEvent.username)}
                    className="apple-btn apple-btn-success"
                    style={{ fontSize: '0.8rem', padding: '8px 14px' }}
                    disabled={currentStatus === 'Active'}
                  >
                    <UserCheck size={14} /> Unblock Session
                  </button>
                  <button 
                    onClick={() => handleBlockUser(activeEvent.username)}
                    className="apple-btn apple-btn-danger"
                    style={{ fontSize: '0.8rem', padding: '8px 14px' }}
                    disabled={currentStatus === 'Blocked'}
                  >
                    <UserX size={14} /> Lock Account
                  </button>
                </div>
              </div>

              {/* Collapsible Telemetry Debugger Panel */}
              <TelemetryDebugger event={activeEvent} />
            </>
          ) : (
            <div className="apple-card" style={{ display: 'flex', flexGrow: 1, alignItems: 'center', justifyContent: 'center', minHeight: '380px' }}>
              <div style={{ textAlign: 'center' }}>
                <ShieldCheck size={48} style={{ color: 'var(--text-tertiary)', marginBottom: '16px' }} />
                <h3 style={{ color: 'var(--text-secondary)', fontSize: '1.1rem', marginBottom: '4px' }}>No Authentication Data</h3>
                <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>
                  Simulate a login attempt in the User Portal to populate dashboard logs.
                </p>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

function TelemetryDebugger({ event }) {
  const [isOpen, setIsOpen] = useState(false);
  const telemetry = event?.telemetry;

  if (!telemetry) {
    return (
      <div className="apple-card" style={{ padding: '16px 20px', textAlign: 'left', marginTop: '16px' }}>
        <span style={{ fontSize: '0.85rem', fontWeight: 550, color: 'var(--text-secondary)' }}>
          Session Telemetry Debugger
        </span>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: '4px' }}>
          No telemetry data associated with this event. Try using Live Telemetry Mode to capture browser hardware headers.
        </p>
      </div>
    );
  }

  // Extract variables
  const { rawIp, fingerprint, features } = telemetry;
  const osName = fingerprint?.os || event.device?.os || 'Unknown';
  const browserName = fingerprint?.browser || event.device?.browser || 'Unknown';

  return (
    <div className="apple-card" style={{ padding: '16px 20px', textAlign: 'left', marginTop: '16px', transition: 'all 0.3s' }}>
      <div 
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'pointer'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            background: 'rgba(10, 132, 255, 0.1)',
            color: 'var(--accent-blue)',
            padding: '6px',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center'
          }}>
            <Cpu size={14} />
          </div>
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>
            Live Telemetry Debugger
          </span>
        </div>
        <span style={{ fontSize: '0.75rem', color: 'var(--accent-blue)', fontWeight: 500 }}>
          {isOpen ? 'Collapse Details' : 'Expand Details'}
        </span>
      </div>

      {isOpen && (
        <div style={{
          marginTop: '16px',
          paddingTop: '16px',
          borderTop: '1px solid var(--border-color)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px'
        }} className="fade-in">
          
          {/* Fingerprint & Hardware */}
          <div>
            <h4 style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              Extracted Hardware Fingerprint
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '10px 12px' }}>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>IP Address</span>
                <p style={{ fontSize: '0.8rem', fontWeight: 500, fontFamily: 'monospace', marginTop: '2px' }}>{rawIp || event.ip}</p>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>System Platform</span>
                <p style={{ fontSize: '0.8rem', fontWeight: 500, marginTop: '2px' }}>{fingerprint?.platform || event.device?.platform || 'Unknown'}</p>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Browser & OS</span>
                <p style={{ fontSize: '0.8rem', fontWeight: 500, marginTop: '2px' }}>{browserName} on {osName}</p>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Resolution / CPU Cores</span>
                <p style={{ fontSize: '0.8rem', fontWeight: 500, marginTop: '2px' }}>
                  {fingerprint?.resolution || event.device?.resolution || 'Unknown'} / {fingerprint?.hardwareConcurrency ? `${fingerprint.hardwareConcurrency} Cores` : 'Unknown'}
                </p>
              </div>
              <div style={{ gridColumn: 'span 2', borderTop: '1px solid var(--border-color)', paddingTop: '8px', marginTop: '4px' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Trusted Devices Registered</span>
                <p style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent-blue)', marginTop: '2px' }}>
                  {telemetry.trustedDevicesCount !== undefined ? `${telemetry.trustedDevicesCount} Verified Device(s)` : '1 Verified Device'}
                </p>
              </div>
            </div>
            {fingerprint?.userAgent && (
              <div style={{ marginTop: '8px' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Raw User Agent String</span>
                <p style={{ fontSize: '0.7rem', fontFamily: 'monospace', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '6px 8px', marginTop: '2px', wordBreak: 'break-all' }}>
                  {fingerprint.userAgent}
                </p>
              </div>
            )}
          </div>

          {/* Model Features Vector */}
          <div>
            <h4 style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              Processed Neural Network Features
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '10px 12px' }}>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Geo-Velocity (feature 1)</span>
                <p style={{ fontSize: '0.8rem', fontWeight: 500, marginTop: '2px' }}>{event.speed} km/h</p>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Device Similarity (feature 2)</span>
                <p style={{ fontSize: '0.8rem', fontWeight: 500, marginTop: '2px' }}>{(event.deviceSimilarity * 100).toFixed(0)}% match</p>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Time Since Last Login (feature 3)</span>
                <p style={{ fontSize: '0.8rem', fontWeight: 500, marginTop: '2px' }}>{(event.timeDelta / 60).toFixed(2)} hours</p>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>IP Reputation Score (feature 5)</span>
                <p style={{ fontSize: '0.8rem', fontWeight: 500, marginTop: '2px' }}>{features && features[4] !== undefined ? features[4] : 'Clean (2/100)'}</p>
              </div>
            </div>
          </div>

          {/* Raw feature vector array output */}
          {features && (
            <div>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Model Input Feature Array (7 inputs)</span>
              <div style={{
                fontFamily: 'monospace',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: 'var(--accent-blue)',
                background: 'rgba(10, 132, 255, 0.05)',
                border: '1px solid rgba(10, 132, 255, 0.15)',
                borderRadius: '4px',
                padding: '6px 12px',
                marginTop: '4px',
                display: 'inline-block'
              }}>
                [{features.join(', ')}]
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
}
