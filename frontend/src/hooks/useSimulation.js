import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { calculateDistanceKm } from '../utils/haversine';

export const VIBRANT_RIDER_COLORS = [
  '#ef4444', // 101: Coral Red
  '#f97316', // 102: Bright Orange
  '#f59e0b', // 103: Amber Gold
  '#10b981', // 104: Emerald Green
  '#06b6d4', // 105: Cyan
  '#8b5cf6', // 106: Royal Violet
  '#ec4899', // 107: Vivid Pink
  '#6366f1', // 108: Indigo
  '#14b8a6', // 109: Teal
  '#84cc16', // 110: Lime Green
  '#d946ef', // 111: Fuchsia
  '#ea580c', // 112: Flame Orange
  '#059669', // 113: Forest Green
  '#a855f7', // 114: Purple
  '#f43f5e', // 115: Rose
  '#0284c7', // 116: Sky Blue
  '#e11d48', // 117: Ruby Crimson
  '#eab308', // 118: Warm Yellow
  '#047857', // 119: Dark Jade
  '#7c3aed', // 120: Deep Violet
  '#db2777', // 121: Deep Rose
  '#ca8a04', // 122: Ochre
  '#16a34a', // 123: Kelly Green
  '#2563eb', // 124: Cobalt Blue
  '#9333ea', // 125: Rich Purple
  '#c026d3', // 126: Magenta
  '#d97706', // 127: Amber
  '#0891b2', // 128: Dark Cyan
  '#4f46e5', // 129: Deep Indigo
  '#be123c'  // 130: Dark Crimson
];

export function useSimulation({ routeData, participants = [], activeEvent, wsClient, onUpdateRider }) {
  const [isRunning, setIsRunning] = useState(false);
  const [botCount, setBotCount] = useState(30);
  const [speedMultiplier, setSpeedMultiplier] = useState(1); // Default 1x (Realtime Speed)
  const [simBots, setSimBots] = useState([]);

  const simTimerRef = useRef(null);

  // Precalculate cumulative distances along track points
  const cumDistances = useMemo(() => {
    if (!routeData?.trackPoints || routeData.trackPoints.length === 0) return [];
    const distances = [0];
    let acc = 0;
    for (let i = 1; i < routeData.trackPoints.length; i++) {
      const prev = routeData.trackPoints[i - 1];
      const curr = routeData.trackPoints[i];
      acc += calculateDistanceKm(prev.lat, prev.lon, curr.lat, curr.lon);
      distances.push(acc);
    }
    return distances;
  }, [routeData]);

  const totalRouteDistKm = useMemo(() => {
    if (cumDistances.length === 0) return routeData?.stats?.totalDistance || 45;
    return cumDistances[cumDistances.length - 1];
  }, [cumDistances, routeData]);

  // Interpolate exact lat/lon/ele/heading given a distance in km
  const getPositionAtDistance = useCallback((targetDist) => {
    const trackPoints = routeData?.trackPoints;
    if (!trackPoints || trackPoints.length === 0 || cumDistances.length === 0) {
      return { lat: 0, lon: 0, ele: 0, heading: 0, isFinish: false };
    }

    if (targetDist >= totalRouteDistKm) {
      const last = trackPoints[trackPoints.length - 1];
      return { ...last, heading: 0, isFinish: true };
    }

    // Find segment
    let idx = 0;
    while (idx < cumDistances.length - 1 && cumDistances[idx + 1] <= targetDist) {
      idx++;
    }

    const p1 = trackPoints[idx];
    const p2 = trackPoints[Math.min(trackPoints.length - 1, idx + 1)];
    const d1 = cumDistances[idx];
    const d2 = cumDistances[Math.min(cumDistances.length - 1, idx + 1)];
    const segmentLen = d2 - d1;
    const ratio = segmentLen > 0 ? (targetDist - d1) / segmentLen : 0;

    const lat = p1.lat + (p2.lat - p1.lat) * ratio;
    const lon = p1.lon + (p2.lon - p1.lon) * ratio;
    const ele = p1.ele + (p2.ele - p1.ele) * ratio;

    // Calculate compass heading (bearing in degrees)
    const y = Math.sin((p2.lon - p1.lon) * Math.PI / 180) * Math.cos(p2.lat * Math.PI / 180);
    const x = Math.cos(p1.lat * Math.PI / 180) * Math.sin(p2.lat * Math.PI / 180) -
              Math.sin(p1.lat * Math.PI / 180) * Math.cos(p2.lat * Math.PI / 180) * Math.cos((p2.lon - p1.lon) * Math.PI / 180);
    let heading = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;

    return { lat, lon, ele, heading: Math.round(heading), isFinish: false };
  }, [routeData, cumDistances, totalRouteDistKm]);

  // Initialize bot riders along the GPX route
  const initBots = useCallback((count) => {
    if (!routeData?.trackPoints || routeData.trackPoints.length === 0 || cumDistances.length === 0) return;

    const bots = [];
    const sourceParticipants = participants.length > 0 ? participants : [];

    for (let i = 0; i < count; i++) {
      const p = sourceParticipants[i];
      const bibNum = p?.bib || `${101 + i}`;
      const color = VIBRANT_RIDER_COLORS[i % VIBRANT_RIDER_COLORS.length];

      // Stagger start distance (between 0.05 km to 2.5 km from start)
      const initialDistKm = Math.min(totalRouteDistKm * 0.1, (i / count) * 2.0);
      const pos = getPositionAtDistance(initialDistKm);
      const baseSpeedKmh = 22 + (Math.random() * 10); // 22 to 32 km/h realistic cycling pace

      const bot = {
        id: p?.id || `rider_${bibNum}`,
        bib: bibNum,
        name: p?.name || `Rider ${bibNum}`,
        color: color,
        emergencyPhone: p?.emergency_phone || '+6281234567800',
        baseSpeedKmh,
        currentSpeed: baseSpeedKmh,
        distanceTraveled: parseFloat(initialDistKm.toFixed(2)),
        isSOS: false,
        status: 'active',
        lat: pos.lat,
        lon: pos.lon,
        ele: pos.ele,
        heading: pos.heading,
        checkpointsPassed: {},
        path: [[pos.lat, pos.lon]]
      };

      bots.push(bot);

      if (onUpdateRider) {
        onUpdateRider(bot);
      }
    }

    setSimBots(bots);
  }, [routeData, cumDistances, participants, totalRouteDistKm, getPositionAtDistance, onUpdateRider]);

  // Re-init bots when route or participants load
  useEffect(() => {
    if (participants.length > 0 && routeData?.trackPoints && cumDistances.length > 0 && simBots.length === 0) {
      initBots(Math.min(botCount, participants.length || 30));
    }
  }, [participants, routeData, cumDistances, botCount, initBots, simBots.length]);

  // Realistic Simulation Loop Tick
  useEffect(() => {
    if (isRunning && routeData?.trackPoints && cumDistances.length > 0) {
      const intervalMs = 1000;
      simTimerRef.current = setInterval(() => {
        setSimBots((prevBots) => {
          return prevBots.map((bot) => {
            if (bot.status === 'finished' || bot.isSOS) return bot;

            // Speed variation: slight random wobble + elevation incline penalty
            let speed = bot.baseSpeedKmh + ((Math.random() - 0.5) * 3);
            speed = Math.max(14, Math.min(48, speed));

            // Accurate physical distance moved in 1 second
            // km moved per second = (speed km/h / 3600) * speedMultiplier
            const kmMovedThisSec = (speed / 3600) * speedMultiplier;
            const newDistTraveled = Math.min(totalRouteDistKm, bot.distanceTraveled + kmMovedThisSec);

            const pos = getPositionAtDistance(newDistTraveled);
            const isFinished = pos.isFinish || newDistTraveled >= totalRouteDistKm;
            const status = isFinished ? 'finished' : 'active';

            // Check geofenced checkpoints
            const updatedCheckpoints = { ...bot.checkpointsPassed };
            if (routeData.waypoints) {
              routeData.waypoints.forEach((wpt) => {
                if (!updatedCheckpoints[wpt.name]) {
                  const distMeters = calculateDistanceKm(pos.lat, pos.lon, wpt.lat, wpt.lon) * 1000;
                  if (distMeters <= 200) {
                    updatedCheckpoints[wpt.name] = new Date().toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit'
                    });
                  }
                }
              });
            }

            const updatedBot = {
              ...bot,
              currentSpeed: speed,
              distanceTraveled: parseFloat(newDistTraveled.toFixed(2)),
              lat: pos.lat,
              lon: pos.lon,
              ele: pos.ele,
              heading: pos.heading,
              status,
              checkpointsPassed: updatedCheckpoints,
              path: [...(bot.path || []).slice(-400), [pos.lat, pos.lon]],
              lastSeen: Date.now()
            };

            if (onUpdateRider) {
              onUpdateRider(updatedBot);
            }

            if (wsClient && wsClient.readyState === WebSocket.OPEN) {
              wsClient.send(
                JSON.stringify({
                  type: 'RIDER_UPDATE',
                  rider: {
                    id: updatedBot.id,
                    name: updatedBot.name,
                    bib: updatedBot.bib,
                    color: updatedBot.color,
                    lat: updatedBot.lat,
                    lon: updatedBot.lon,
                    ele: updatedBot.ele,
                    speed: updatedBot.currentSpeed,
                    heading: updatedBot.heading,
                    accuracy: 5,
                    distanceTraveled: updatedBot.distanceTraveled,
                    status: updatedBot.status,
                    isSOS: updatedBot.isSOS,
                    isOffCourse: false,
                    checkpointsPassed: updatedBot.checkpointsPassed,
                    lastSeen: Date.now()
                  },
                  eventId: activeEvent?.id
                })
              );
            }

            return updatedBot;
          });
        });
      }, intervalMs);
    } else {
      if (simTimerRef.current) clearInterval(simTimerRef.current);
    }

    return () => {
      if (simTimerRef.current) clearInterval(simTimerRef.current);
    };
  }, [isRunning, speedMultiplier, routeData, cumDistances, totalRouteDistKm, getPositionAtDistance, wsClient, onUpdateRider, activeEvent?.id]);

  const toggleTestSOS = (riderId) => {
    setSimBots((prev) =>
      prev.map((bot) => {
        if (bot.id === riderId) {
          const newSOS = !bot.isSOS;
          const updated = { ...bot, isSOS: newSOS, status: newSOS ? 'sos' : 'active' };

          if (onUpdateRider) onUpdateRider(updated);

          if (wsClient && wsClient.readyState === WebSocket.OPEN) {
            wsClient.send(
              JSON.stringify({
                type: 'RIDER_SOS',
                rider: {
                  id: bot.id,
                  lat: bot.lat,
                  lon: bot.lon,
                  isOffCourse: false,
                  checkpointsPassed: bot.checkpointsPassed
                },
                isSOS: newSOS,
                eventId: activeEvent?.id
              })
            );
          }
          return updated;
        }
        return bot;
      })
    );
  };

  const startSimulation = () => setIsRunning(true);
  const pauseSimulation = () => setIsRunning(false);
  const resetSimulation = () => {
    setIsRunning(false);
    initBots(botCount);
  };

  return {
    isRunning,
    botCount,
    setBotCount,
    speedMultiplier,
    setSpeedMultiplier,
    simBots,
    startSimulation,
    pauseSimulation,
    resetSimulation,
    toggleTestSOS,
    initBots
  };
}
