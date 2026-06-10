import React from 'react';
import { Smartphone, Monitor, Shield, Calendar, MapPin } from 'lucide-react';

export default function EventFeed({ events, selectedEventId, onSelectEvent }) {
  return (
    <div className="apple-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', maxHeight: '480px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <div>
          <h4 style={{ fontSize: '0.95rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
            Authentication Stream
          </h4>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
            Real-time access attempts
          </p>
        </div>
        <div className="live-indicator">
          <span className="pulse-dot"></span>
          <span>Live Feed</span>
        </div>
      </div>

      <div style={{
        flexGrow: 1,
        overflowY: 'auto',
        paddingRight: '4px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px'
      }}>
        {events.length === 0 ? (
          <div style={{ display: 'flex', flexGrow: 1, alignItems: 'center', justifyContent: 'center', height: '150px' }}>
            <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>Waiting for attempts...</p>
          </div>
        ) : (
          events.map((event) => {
            const isSelected = event.id === selectedEventId;
            const isDesktop = event.device?.type?.toLowerCase() === 'desktop';

            return (
              <div
                key={event.id}
                onClick={() => onSelectEvent(event)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  background: isSelected ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.01)',
                  border: isSelected ? '1px solid var(--accent-blue)' : '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-sm)',
                  cursor: 'pointer',
                  transition: 'all 0.2s cubic-bezier(0.25, 0.8, 0.25, 1)'
                }}
                className="hoverable"
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1, marginRight: '8px' }}>
                  {/* Device Icon */}
                  <div style={{
                    color: isSelected ? 'var(--accent-blue)' : 'var(--text-secondary)',
                    background: 'rgba(255,255,255,0.03)',
                    padding: '8px',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    {isDesktop ? <Monitor size={16} /> : <Smartphone size={16} />}
                  </div>

                  {/* Device and Location Info */}
                  <div style={{ textAlign: 'left', minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                      <span style={{ fontWeight: '500', fontSize: '0.85rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flexShrink: 1 }}>
                        {event.username || 'Anonymous'}
                      </span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flexShrink: 0 }}>
                        ({event.ip})
                      </span>
                    </div>
                    
                    {/* Location Row */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.75rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      <MapPin size={10} style={{ flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {event.loc2?.city || event.location || 'Unknown'}
                      </span>
                    </div>

                    {/* Browser Row */}
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {event.device?.browser || 'Browser'}
                    </div>
                  </div>
                </div>

                {/* Score and Status Badge */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', minWidth: '70px', flexShrink: 0 }}>
                  <span className={`status-badge ${event.riskLevel?.toLowerCase() || 'low'}`} style={{ fontSize: '0.65rem', padding: '2px 8px' }}>
                    {event.riskLevel || 'Low'}
                  </span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: '500', whiteSpace: 'nowrap' }}>
                    Risk: {event.riskScore?.toFixed(2) || '0.00'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
