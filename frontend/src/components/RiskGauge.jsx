import React from 'react';

/**
 * RiskGauge component to render an Apple-style circular progress ring
 * 
 * @param {number} score - Float between 0.0 and 1.0
 * @param {string} label - Title of the metric
 * @param {string} description - Brief subtitle explanation
 * @param {boolean} isSimilarity - True if metric represents device similarity (high score is good, low is bad)
 */
export default function RiskGauge({ score, label, description, isSimilarity = false }) {
  const percentage = Math.min(Math.max(Math.round(score * 100), 0), 100);
  
  // Define circular coordinates
  const radius = 64;
  const strokeWidth = 8;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  // Determine color based on threshold
  let color = 'var(--accent-blue)';
  let statusText = 'Normal';
  
  if (isSimilarity) {
    // For Device Similarity: High is green (safe), Low is red (dangerous)
    if (score >= 0.8) {
      color = 'var(--accent-green)';
      statusText = 'Verified';
    } else if (score >= 0.5) {
      color = 'var(--accent-orange)';
      statusText = 'Recognized';
    } else {
      color = 'var(--accent-red)';
      statusText = 'Unknown';
    }
  } else {
    // For ML Risk Score: Low is green (safe), High is red (dangerous)
    if (score <= 0.3) {
      color = 'var(--accent-green)';
      statusText = 'Low Risk';
    } else if (score <= 0.7) {
      color = 'var(--accent-orange)';
      statusText = 'Medium Risk';
    } else {
      color = 'var(--accent-red)';
      statusText = 'High Risk';
    }
  }

  return (
    <div className="apple-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
      <h4 style={{ fontSize: '0.95rem', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '4px' }}>
        {label}
      </h4>
      <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginBottom: '16px' }}>
        {description}
      </p>

      <div style={{ position: 'relative', width: '150px', height: '150px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}>
        {/* Progress Ring */}
        <svg width="150" height="150" style={{ transform: 'rotate(-90deg)' }}>
          {/* Background circle */}
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="transparent"
            stroke="var(--border-color)"
            strokeWidth={strokeWidth}
          />
          {/* Active progress arc */}
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="transparent"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            style={{
              transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1), stroke 0.8s ease'
            }}
          />
        </svg>

        {/* Center Text */}
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <span style={{ fontSize: '1.8rem', fontWeight: '600', color: 'var(--text-primary)', lineHeight: 1 }}>
            {isSimilarity ? `${percentage}%` : score.toFixed(2)}
          </span>
          <span style={{ 
            fontSize: '0.62rem', 
            color: color, 
            fontWeight: '600', 
            marginTop: '4px', 
            textTransform: 'uppercase', 
            letterSpacing: '0.06em',
            maxWidth: '105px',
            lineHeight: 1.1,
            textAlign: 'center'
          }}>
            {statusText}
          </span>
        </div>
      </div>
    </div>
  );
}
