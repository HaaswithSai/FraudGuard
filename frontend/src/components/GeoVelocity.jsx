import React from 'react';
import { MapPin, ArrowRight, AlertTriangle, Zap } from 'lucide-react';

export default function GeoVelocity({ data }) {
  if (!data) {
    return (
      <div className="apple-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '220px' }}>
        <p style={{ color: 'var(--text-tertiary)' }}>No geo-velocity data available</p>
      </div>
    );
  }

  const {
    loc1 = { city: 'New York', country: 'US', time: '11:15 AM', ip: '104.244.42.1' },
    loc2 = { city: 'Paris', country: 'FR', time: '11:30 AM', ip: '82.120.14.9' },
    distance = 5840, // in km
    timeDelta = 15, // in minutes
    speed = 23360, // in km/h
    isImpossible = true
  } = data;

  return (
    <div className="apple-card" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h4 style={{ fontSize: '0.95rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
            Geo-Velocity Context
          </h4>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
            Impossible travel analysis
          </p>
        </div>
        {isImpossible && (
          <span className="status-badge high" style={{ gap: '4px' }}>
            <AlertTriangle size={12} /> Impossible
          </span>
        )}
      </div>

      {/* SVG Impossible Travel Visualizer */}
      <div style={{
        position: 'relative',
        height: '90px',
        background: 'rgba(0,0,0,0.15)',
        borderRadius: 'var(--radius-sm)',
        marginBottom: '20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        border: '1px solid var(--border-color)'
      }}>
        {/* Glow backdrop */}
        <div style={{
          position: 'absolute',
          width: '120px',
          height: '40px',
          background: isImpossible ? 'rgba(255, 69, 58, 0.08)' : 'rgba(10, 132, 255, 0.05)',
          filter: 'blur(15px)',
          borderRadius: '50%'
        }} />

        <svg width="260" height="70" viewBox="0 0 260 70" style={{ zIndex: 1 }}>
          {/* Connection Arc */}
          <path
            d="M 40 45 Q 130 15 220 45"
            fill="none"
            stroke={isImpossible ? 'rgba(255, 69, 58, 0.25)' : 'rgba(10, 132, 255, 0.25)'}
            strokeWidth="2"
            strokeDasharray="4 4"
          />

          {/* Connected solid arc for animation */}
          <path
            id="travel-arc"
            d="M 40 45 Q 130 15 220 45"
            fill="none"
            stroke={isImpossible ? 'var(--accent-red)' : 'var(--accent-blue)'}
            strokeWidth="2"
            strokeDasharray="260"
            strokeDashoffset="260"
            style={{
              animation: 'dash 3s linear infinite'
            }}
          />

          {/* Animated Light Pulse */}
          <circle r="4" fill={isImpossible ? 'var(--accent-red)' : 'var(--accent-blue)'}>
            <animateMotion
              dur="3s"
              repeatCount="indefinite"
              path="M 40 45 Q 130 15 220 45"
            />
          </circle>

          {/* Node 1 */}
          <circle cx="40" cy="45" r="5" fill="var(--text-secondary)" />
          <circle cx="40" cy="45" r="8" fill="none" stroke="var(--border-color)" strokeWidth="1" />

          {/* Node 2 */}
          <circle cx="220" cy="45" r="5" fill={isImpossible ? 'var(--accent-red)' : 'var(--accent-blue)'} />
          <circle cx="220" cy="45" r="8" fill="none" stroke={isImpossible ? 'rgba(255, 69, 58, 0.4)' : 'rgba(10, 132, 255, 0.4)'} strokeWidth="1" />

          {/* Node labels */}
          <text x="40" y="62" fill="var(--text-secondary)" fontSize="9" textAnchor="middle" fontWeight="500">
            {loc1.city}
          </text>
          <text x="220" y="62" fill={isImpossible ? 'var(--accent-red)' : 'var(--accent-blue)'} fontSize="9" textAnchor="middle" fontWeight="600">
            {loc2.city}
          </text>
        </svg>

        {/* Global travel speed tag */}
        <div style={{
          position: 'absolute',
          top: '8px',
          right: '8px',
          display: 'flex',
          alignItems: 'center',
          gap: '3px',
          background: 'rgba(0,0,0,0.4)',
          padding: '2px 6px',
          borderRadius: '4px',
          fontSize: '0.65rem',
          color: 'var(--text-secondary)',
          border: '1px solid var(--border-color)'
        }}>
          <Zap size={10} style={{ color: 'var(--accent-orange)' }} />
          <span>{speed.toLocaleString()} km/h</span>
        </div>
      </div>

      {/* Travel stats */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', flexGrow: 1 }}>
        <div style={{
          padding: '12px',
          background: 'rgba(255,255,255,0.02)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-sm)'
        }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Previous Login
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', margin: '4px 0', fontWeight: '500', fontSize: '0.9rem' }}>
            <MapPin size={12} style={{ color: 'var(--text-secondary)' }} />
            <span>{loc1.city}, {loc1.country}</span>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
            IP: {loc1.ip}
          </p>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
            Time: {loc1.time}
          </p>
        </div>

        <div style={{
          padding: '12px',
          background: 'rgba(255,255,255,0.02)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-sm)'
        }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Current Attempt
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', margin: '4px 0', fontWeight: '600', fontSize: '0.9rem', color: isImpossible ? 'var(--accent-red)' : 'var(--accent-blue)' }}>
            <MapPin size={12} />
            <span>{loc2.city}, {loc2.country}</span>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
            IP: {loc2.ip}
          </p>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
            Time: {loc2.time}
          </p>
        </div>
      </div>

      <div style={{
        marginTop: '16px',
        paddingTop: '16px',
        borderTop: '1px solid var(--border-color)',
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: '0.8rem'
      }}>
        <div>
          <span style={{ color: 'var(--text-secondary)' }}>Distance: </span>
          <span style={{ fontWeight: '600' }}>{distance.toLocaleString()} km</span>
        </div>
        <div>
          <span style={{ color: 'var(--text-secondary)' }}>Time Window: </span>
          <span style={{ fontWeight: '600' }}>{timeDelta} min</span>
        </div>
      </div>

      {/* Embedded CSS animation for fallback of path fill dash */}
      <style>{`
        @keyframes dash {
          to {
            stroke-dashoffset: 0;
          }
        }
      `}</style>
    </div>
  );
}
