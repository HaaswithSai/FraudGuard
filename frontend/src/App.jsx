import React, { useState, useEffect } from 'react';
import { Shield, LayoutGrid, User, Cpu, Sun, Moon } from 'lucide-react';
import { io } from 'socket.io-client';
import axios from 'axios';
import LoginFlow from './components/LoginFlow';
import Dashboard from './components/Dashboard';

const BACKEND_URL = `http://${window.location.hostname}:5000`;

export default function App() {
  const [view, setView] = useState('split'); // 'split' (Dual View), 'portal' (User Login), 'admin' (Admin Console)
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [accountStatus, setAccountStatus] = useState({}); // mapping username -> status ('Active', 'Blocked')
  const [theme, setTheme] = useState('dark');
  const [socket, setSocket] = useState(null);

  // Sync theme changes to document dataset
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Fetch historical login events from backend database on mount
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const response = await axios.get(`${BACKEND_URL}/api/admin/events`);
        setEvents(response.data);
        if (response.data.length > 0) {
          setSelectedEvent(response.data[0]);
        }
      } catch (err) {
        console.error('[App Integration] Failed to fetch historical logs:', err.message);
      }
    };
    fetchHistory();
  }, []);

  // Establish real-time Socket.io channels
  useEffect(() => {
    const newSocket = io(BACKEND_URL);
    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('[Socket] Connected to FraudGuard orchestrator:', newSocket.id);
    });

    // Handle incoming real-time login attempts
    newSocket.on('login_event', (newEvent) => {
      console.log('[Socket] Streamed login attempt:', newEvent);
      setEvents((prevEvents) => {
        // Prevent duplicate appending
        if (prevEvents.some(evt => evt._id === newEvent._id)) return prevEvents;
        return [newEvent, ...prevEvents];
      });
      // Automatically highlight the fresh event inside gauges and maps
      setSelectedEvent(newEvent);
    });

    // Handle status changes (e.g. pending OTP verified to 'Granted')
    newSocket.on('login_event_update', (updatedEvent) => {
      console.log('[Socket] Updated login event status:', updatedEvent);
      setEvents((prevEvents) =>
        prevEvents.map((evt) => (evt._id === updatedEvent._id ? updatedEvent : evt))
      );
      setSelectedEvent((currentSelected) => {
        if (currentSelected && currentSelected._id === updatedEvent._id) {
          return updatedEvent;
        }
        return currentSelected;
      });
    });

    // Handle administrative manual lock / unblock overrides
    newSocket.on('account_status_changed', (overrideData) => {
      console.log('[Socket] User override broadcast:', overrideData);
      setAccountStatus((prev) => ({
        ...prev,
        [overrideData.username.toLowerCase()]: overrideData.isBlocked ? 'Blocked' : 'Active'
      }));
    });

    // Handle database reset
    newSocket.on('system_reset', (resetData) => {
      console.log('[Socket] System reset broadcast received:', resetData);
      setEvents([]);
      setSelectedEvent(null);
      setAccountStatus({});
    });

    newSocket.on('disconnect', () => {
      console.log('[Socket] Disconnected from central gateway');
    });

    return () => {
      newSocket.disconnect();
    };
  }, []);

  // Immediate frontend fallback callback for manual login updates
  const handleAuthAttempt = (newAttempt) => {
    setEvents((prevEvents) => {
      if (prevEvents.some(evt => evt._id === newAttempt._id)) return prevEvents;
      return [newAttempt, ...prevEvents];
    });
    setSelectedEvent(newAttempt);
  };

  const handleClearEvents = async () => {
    try {
      await axios.post(`${BACKEND_URL}/api/admin/reset`);
    } catch (err) {
      console.error('[App Integration] Failed to reset database:', err.message);
      // Local fallback in case server fails
      setEvents([]);
      setSelectedEvent(null);
    }
  };

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  return (
    <div className="app-container">
      
      {/* Premium Apple Navigation Header */}
      <header className="app-header">
        <div className="logo-section">
          <div className="logo-badge">FG</div>
          <div style={{ textAlign: 'left' }}>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 600, margin: 0, letterSpacing: '-0.02em' }}>
              FraudGuard
            </h1>
            <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Contextual MFA Shield
            </p>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="nav-tabs">
          <button 
            className={`nav-tab ${view === 'split' ? 'active' : ''}`}
            onClick={() => setView('split')}
          >
            <LayoutGrid size={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'text-bottom' }} />
            Dual View (Demo)
          </button>
          <button 
            className={`nav-tab ${view === 'portal' ? 'active' : ''}`}
            onClick={() => setView('portal')}
          >
            <User size={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'text-bottom' }} />
            User Portal
          </button>
          <button 
            className={`nav-tab ${view === 'admin' ? 'active' : ''}`}
            onClick={() => setView('admin')}
          >
            <Cpu size={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'text-bottom' }} />
            Admin Console
          </button>
        </div>

        {/* Light/Dark Toggle */}
        <button 
          onClick={toggleTheme}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            padding: '8px',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background-color 0.2s'
          }}
          className="hoverable"
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>

      {/* Primary Workspace Panels based on selected tab */}
      <main style={{ flexGrow: 1 }}>
        {view === 'portal' && (
          <div style={{ padding: '20px 0' }} className="fade-in">
            <LoginFlow onAuthAttempt={handleAuthAttempt} socket={socket} />
          </div>
        )}

        {view === 'admin' && (
          <div className="fade-in">
            <Dashboard 
              events={events}
              selectedEvent={selectedEvent}
              onSelectEvent={setSelectedEvent}
              onClearEvents={handleClearEvents}
              accountStatus={accountStatus}
            />
          </div>
        )}

        {view === 'split' && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: '380px 1fr',
            gap: '32px',
            alignItems: 'start',
            marginTop: '12px'
          }} className="fade-in">
            {/* Left Column: Login Flow (sticky for easy testing) */}
            <div style={{ position: 'sticky', top: '20px' }}>
              <div style={{ textAlign: 'left', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                  1. Simulate Authentication
                </h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                  Submit a login with a threat profile below.
                </p>
              </div>
              <LoginFlow onAuthAttempt={handleAuthAttempt} socket={socket} />
            </div>

            {/* Right Column: Admin Dashboard */}
            <div>
              <div style={{ textAlign: 'left', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                    2. Security Dashboard (Real-time logs)
                  </h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
                    Watch the analysis stream and manage sessions.
                  </p>
                </div>
              </div>
              <Dashboard 
                events={events}
                selectedEvent={selectedEvent}
                onSelectEvent={setSelectedEvent}
                onClearEvents={handleClearEvents}
                accountStatus={accountStatus}
              />
            </div>
          </div>
        )}
      </main>

      <footer style={{
        marginTop: '60px',
        paddingTop: '20px',
        borderTop: '1px solid var(--border-color)',
        textAlign: 'center',
        fontSize: '0.75rem',
        color: 'var(--text-tertiary)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center'
      }}>
        <span>FraudGuard Core v1.0.0</span>
      </footer>

    </div>
  );
}
