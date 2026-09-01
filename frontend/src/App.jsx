import React, { useState, useEffect, useRef, useCallback } from 'react';
import Navbar from './components/common/Navbar';
import OfflineBanner from './components/common/OfflineBanner';
import RoleGate from './components/common/RoleGate';
import SpectatorView from './components/spectator/SpectatorView';
import RiderTracker from './components/rider/RiderTracker';
import AdminPanel from './components/admin/AdminPanel';
import PwaInstallPrompt from './components/common/PwaInstallPrompt';
import { audioAlert } from './utils/audioAlert';
import { useSimulation } from './hooks/useSimulation';

export default function App() {
  const [currentRole, setCurrentRole] = useState(() => {
    return localStorage.getItem('cyclotrack_last_role') || 'gate';
  });

  const [activeEvent, setActiveEvent] = useState(null);
  const [riders, setRiders] = useState({});
  const [participants, setParticipants] = useState([]);
  const [isWsConnected, setIsWsConnected] = useState(false);

  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);

  // 1. Fetch Active Event & Master Data on Initial Load
  const fetchActiveEvent = async () => {
    try {
      const res = await fetch('/api/event/active');
      if (res.ok) {
        const data = await res.json();
        setActiveEvent(data);
        fetchHistory(data.id);
        fetchParticipants(data.id);
      }
    } catch (err) {
      console.error('Fetch event error:', err);
    }
  };

  const fetchParticipants = async (eventId) => {
    try {
      const res = await fetch(`/api/participants?eventId=${eventId || 'default_event'}`);
      if (res.ok) {
        const data = await res.json();
        setParticipants(data || []);
      }
    } catch (err) {
      console.error('Fetch participants error:', err);
    }
  };

  // Fetch full historical breadcrumbs for all riders from SQLite
  const fetchHistory = async (eventId) => {
    try {
      const res = await fetch(`/api/event/history/${eventId || 'default_event'}`);
      if (res.ok) {
        const data = await res.json();
        setRiders(data || {});
      }
    } catch (err) {
      console.error('Fetch history error:', err);
    }
  };

  useEffect(() => {
    fetchActiveEvent();
  }, []);

  // 2. Establish WebSocket Connection with Auto-Reconnect
  useEffect(() => {
    let isSubscribed = true;

    const connectWebSocket = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!isSubscribed) return;
        setIsWsConnected(true);
        console.log('📡 CycloTrack WebSocket Connected.');
      };

      ws.onmessage = (event) => {
        if (!isSubscribed) return;
        try {
          const msg = JSON.parse(event.data);

          switch (msg.type) {
            case 'RIDER_UPDATE': {
              const { rider } = msg;
              if (!rider || !rider.id) break;

              setRiders((prev) => {
                const existing = prev[rider.id] || {};
                const prevPath = existing.path || [];
                const newCoord = [rider.lat, rider.lon];

                // Append new breadcrumb point if valid and changed
                let newPath = prevPath;
                if (typeof rider.lat === 'number' && typeof rider.lon === 'number') {
                  if (
                    prevPath.length === 0 ||
                    prevPath[prevPath.length - 1][0] !== rider.lat ||
                    prevPath[prevPath.length - 1][1] !== rider.lon
                  ) {
                    newPath = [...prevPath.slice(-500), newCoord];
                  }
                }

                return {
                  ...prev,
                  [rider.id]: {
                    ...existing,
                    ...rider,
                    path: newPath
                  }
                };
              });
              break;
            }

            case 'RIDER_SOS': {
              const { riderId, isSOS, lat, lon } = msg;
              if (isSOS) {
                audioAlert.playSosSiren();
              }

              setRiders((prev) => {
                const existing = prev[riderId];
                if (!existing) return prev;
                return {
                  ...prev,
                  [riderId]: {
                    ...existing,
                    isSOS: Boolean(isSOS),
                    status: isSOS ? 'sos' : 'active',
                    lat: lat || existing.lat,
                    lon: lon || existing.lon
                  }
                };
              });
              break;
            }

            case 'ROUTE_UPDATE': {
              if (msg.routeData) {
                setActiveEvent((prev) => ({
                  ...prev,
                  gpx_data: msg.routeData,
                  name: msg.routeData.name || prev?.name
                }));
              }
              break;
            }

            case 'PARTICIPANTS_UPDATE': {
              if (activeEvent?.id) {
                fetchParticipants(activeEvent.id);
              }
              break;
            }

            case 'CLEAR_ALL_RIDERS': {
              setRiders({});
              if (activeEvent?.id) {
                fetchHistory(activeEvent.id);
              }
              break;
            }

            default:
              break;
          }
        } catch (err) {
          console.error('WS Parse Error:', err);
        }
      };

      ws.onclose = () => {
        if (!isSubscribed) return;
        setIsWsConnected(false);
        // Reconnect after 3s
        reconnectTimeoutRef.current = setTimeout(connectWebSocket, 3000);
      };

      ws.onerror = (err) => {
        console.warn('WS error:', err);
        ws.close();
      };
    };

    connectWebSocket();

    return () => {
      isSubscribed = false;
      if (wsRef.current) wsRef.current.close();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    };
  }, [activeEvent?.id]);

  // Root-Level Multi-Rider Simulation Engine
  const handleUpdateSimRider = useCallback((bot) => {
    setRiders((prev) => {
      const existing = prev[bot.id] || {};
      const prevPath = existing.path || [];
      let newPath = prevPath;
      if (typeof bot.lat === 'number' && typeof bot.lon === 'number') {
        if (
          prevPath.length === 0 ||
          prevPath[prevPath.length - 1][0] !== bot.lat ||
          prevPath[prevPath.length - 1][1] !== bot.lon
        ) {
          newPath = [...prevPath.slice(-500), [bot.lat, bot.lon]];
        }
      }
      return {
        ...prev,
        [bot.id]: {
          ...existing,
          ...bot,
          path: newPath
        }
      };
    });
  }, []);

  const simulation = useSimulation({
    routeData: activeEvent?.gpx_data,
    participants,
    activeEvent,
    wsClient: wsRef.current,
    onUpdateRider: handleUpdateSimRider
  });

  const handleRoleChange = (role) => {
    setCurrentRole(role);
    localStorage.setItem('cyclotrack_last_role', role);
  };

  const routeData = activeEvent?.gpx_data || null;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-100 text-slate-900 select-none">
      <Navbar
        currentRole={currentRole}
        onRoleChange={handleRoleChange}
        isWsConnected={isWsConnected}
      />
      <OfflineBanner />

      <main className="flex-1 overflow-hidden relative">
        {currentRole === 'gate' && (
          <RoleGate
            onSelectRole={handleRoleChange}
            activeEvent={activeEvent}
            totalRiders={participants.length || 30}
          />
        )}

        {currentRole === 'spectator' && (
          <SpectatorView
            routeData={routeData}
            riders={riders}
            activeEvent={activeEvent}
            simulation={simulation}
          />
        )}

        {currentRole === 'rider' && (
          <RiderTracker
            routeData={routeData}
            activeEvent={activeEvent}
            onBackToGate={() => handleRoleChange('gate')}
            wsClient={wsRef.current}
          />
        )}

        {currentRole === 'admin' && (
          <AdminPanel
            routeData={routeData}
            activeEvent={activeEvent}
            participants={participants}
            riders={riders}
            simulation={simulation}
            onRouteUpdated={(newRoute) => {
              setActiveEvent((prev) => ({ ...prev, gpx_data: newRoute, name: newRoute.name }));
            }}
            onParticipantsUpdated={() => {
              if (activeEvent?.id) {
                fetchParticipants(activeEvent.id);
                fetchHistory(activeEvent.id);
              }
            }}
            onClearLogs={() => {
              if (activeEvent?.id) fetchHistory(activeEvent.id);
            }}
            onBackToGate={() => handleRoleChange('gate')}
            onViewAsSpectator={() => handleRoleChange('spectator')}
            wsClient={wsRef.current}
          />
        )}
      </main>

      {/* 📱 1-Click PWA Install Prompt for Mobile & Desktop */}
      <PwaInstallPrompt />
    </div>
  );
}
