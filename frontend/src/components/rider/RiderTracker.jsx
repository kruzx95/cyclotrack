import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { 
  Play, Pause, Square, Moon, ShieldAlert, Navigation, 
  Wifi, WifiOff, Clock, Activity, ArrowLeft, RefreshCw, AlertTriangle 
} from 'lucide-react';
import { calculateDistanceKm, calculateDistanceMeters, minDistanceToPath, calculateRouteProgress } from '../../utils/haversine';
import { enqueueOfflinePoint, getPendingOfflinePoints, removePendingPoints, getPendingCount } from '../../utils/offlineDb';
import { audioAlert } from '../../utils/audioAlert';
import SOSButton from './SOSButton';
import AmoledSaverView from './AmoledSaverView';

export default function RiderTracker({
  routeData,
  activeEvent,
  onBackToGate,
  wsClient
}) {
  // Auth state
  const [authData, setAuthData] = useState(() => {
    const saved = localStorage.getItem('cyclotrack_rider_auth');
    return saved ? JSON.parse(saved) : null;
  });

  const [bibInput, setBibInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Tracking state
  const [isTracking, setIsTracking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isAmoledMode, setIsAmoledMode] = useState(false);
  const [isSOS, setIsSOS] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [offlinePendingCount, setOfflinePendingCount] = useState(0);
  const [batteryLevel, setBatteryLevel] = useState(null); // 0-100 or null if unsupported
  const batteryRef = useRef(null);


  // Telemetry
  const [telemetry, setTelemetry] = useState({
    lat: null,
    lon: null,
    ele: 0,
    speed: 0,
    heading: 0,
    accuracy: 0,
    distanceTraveled: 0,
    distanceToFinish: routeData?.stats?.totalDistance || 0,
    progressPercent: 0,
    isOffCourse: false,
    checkpointsPassed: {}
  });

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showFinishModal, setShowFinishModal] = useState(false);

  const prevCoordRef = useRef(null);
  const watchIdRef = useRef(null);
  const wakeLockRef = useRef(null);
  const timerRef = useRef(null);

  // Online / Offline monitor
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      flushOfflineBatch();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    getPendingCount().then(count => setOfflinePendingCount(count));

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Battery Telemetry — reads HP battery level and listens for changes
  useEffect(() => {
    let battery = null;
    const handleBatteryChange = () => {
      if (battery) setBatteryLevel(Math.round(battery.level * 100));
    };
    if ('getBattery' in navigator) {
      navigator.getBattery().then(bat => {
        battery = bat;
        batteryRef.current = bat;
        setBatteryLevel(Math.round(bat.level * 100));
        bat.addEventListener('levelchange', handleBatteryChange);
        bat.addEventListener('chargingchange', handleBatteryChange);
      }).catch(() => {}); // silently ignore on unsupported browsers
    }
    return () => {
      if (batteryRef.current) {
        batteryRef.current.removeEventListener('levelchange', handleBatteryChange);
        batteryRef.current.removeEventListener('chargingchange', handleBatteryChange);
      }
    };
  }, []);


  // Flush offline IndexedDB queue when online
  const flushOfflineBatch = async () => {
    if (!wsClient || wsClient.readyState !== WebSocket.OPEN) return;
    const points = await getPendingOfflinePoints(50);
    if (points.length === 0) {
      setOfflinePendingCount(0);
      return;
    }

    wsClient.send(
      JSON.stringify({
        type: 'BATCH_FLUSH',
        batch: points,
        eventId: activeEvent?.id,
        participantId: authData?.id
      })
    );

    const ids = points.map(p => p.id);
    await removePendingPoints(ids);
    const remCount = await getPendingCount();
    setOfflinePendingCount(remCount);
  };

  // Timer counter for moving elapsed time
  useEffect(() => {
    if (isTracking && !isPaused) {
      timerRef.current = setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isTracking, isPaused]);

  // Screen WakeLock helper
  const requestWakeLock = async () => {
    try {
      if ('wakeLock' in navigator) {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
      }
    } catch (err) {
      console.warn('Wake Lock error:', err);
    }
  };

  const releaseWakeLock = () => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  };

  // Handle Rider Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setIsLoggingIn(true);

    try {
      const res = await fetch('/api/auth/rider', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bib: bibInput.trim(),
          pin: pinInput.trim(),
          eventId: activeEvent?.id
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal login');
      }

      setAuthData(data.participant);
      localStorage.setItem('cyclotrack_rider_auth', JSON.stringify(data.participant));
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    stopTracking();
    setAuthData(null);
    localStorage.removeItem('cyclotrack_rider_auth');
  };

  // Start GPS Watcher
  const startTracking = () => {
    if (!navigator.geolocation) {
      alert('Browser Anda tidak mendukung Geolocation GPS');
      return;
    }

    setIsTracking(true);
    setIsPaused(false);
    requestWakeLock();

    watchIdRef.current = navigator.geolocation.watchPosition(
      handleGpsPosition,
      handleGpsError,
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  };

  const pauseTracking = () => {
    setIsPaused(true);
    if (watchIdRef.current) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    broadcastTelemetry({ ...telemetry, status: 'paused' });
  };

  const resumeTracking = () => {
    setIsPaused(false);
    watchIdRef.current = navigator.geolocation.watchPosition(
      handleGpsPosition,
      handleGpsError,
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
    broadcastTelemetry({ ...telemetry, status: 'active' });
  };

  const stopTracking = () => {
    setIsTracking(false);
    setIsPaused(false);
    releaseWakeLock();
    if (watchIdRef.current) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  };

  // Core GPS Position Processor
  const handleGpsPosition = async (pos) => {
    const { latitude, longitude, altitude, speed, heading, accuracy } = pos.coords;

    // Filter accuracy noise > 150m
    if (accuracy > 150) {
      console.warn('GPS accuracy low (>150m), skipping point:', accuracy);
      return;
    }

    const currentSpeedKmh = speed !== null && speed > 0 ? (speed * 3.6) : 0;
    const currentEle = altitude !== null ? altitude : telemetry.ele;

    // Calculate incremental distance from last valid coordinate
    let deltaKm = 0;
    if (prevCoordRef.current) {
      deltaKm = calculateDistanceKm(
        prevCoordRef.current.lat,
        prevCoordRef.current.lon,
        latitude,
        longitude
      );
      if (deltaKm > 0.5) deltaKm = 0;
    }
    prevCoordRef.current = { lat: latitude, lon: longitude };

    const newDistTraveled = parseFloat((telemetry.distanceTraveled + deltaKm).toFixed(2));

    const totalDist = routeData?.stats?.totalDistance || 45;
    const progress = calculateRouteProgress(latitude, longitude, routeData?.trackPoints, totalDist);

    let isOffCourse = false;
    if (routeData?.trackPoints && routeData.trackPoints.length > 0) {
      const distToLine = minDistanceToPath(latitude, longitude, routeData.trackPoints);
      isOffCourse = distToLine > 200;
    }

    const updatedCheckpoints = { ...telemetry.checkpointsPassed };
    if (routeData?.waypoints) {
      routeData.waypoints.forEach(wpt => {
        if (!updatedCheckpoints[wpt.name]) {
          const distToWpt = calculateDistanceMeters(latitude, longitude, wpt.lat, wpt.lon);
          if (distToWpt <= 150) {
            const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
            updatedCheckpoints[wpt.name] = timeStr;
            audioAlert.playCheckpointChime();
            
            if (wpt.type === 'finish') {
              triggerFinishCelebration();
            }
          }
        }
      });
    }

    const updatedTelemetry = {
      lat: latitude,
      lon: longitude,
      ele: currentEle,
      speed: currentSpeedKmh,
      heading: heading || 0,
      accuracy: accuracy,
      distanceTraveled: newDistTraveled,
      distanceToFinish: progress.distanceToFinishKm,
      progressPercent: progress.progressPercent,
      isOffCourse,
      checkpointsPassed: updatedCheckpoints
    };

    setTelemetry(updatedTelemetry);
    broadcastTelemetry({
      ...updatedTelemetry,
      status: isSOS ? 'sos' : isOffCourse ? 'offcourse' : 'active'
    });
  };

  const handleGpsError = (err) => {
    console.error('GPS Geolocation Error:', err);
  };

  const broadcastTelemetry = async (data) => {
    const payload = {
      id: authData?.id,
      name: authData?.name,
      bib: authData?.bib,
      color: authData?.color,
      emergencyPhone: authData?.emergencyPhone,
      lat: data.lat,
      lon: data.lon,
      ele: data.ele,
      speed: data.speed,
      heading: data.heading,
      accuracy: data.accuracy,
      distanceTraveled: data.distanceTraveled,
      status: data.status,
      isSOS: isSOS,
      isOffCourse: data.isOffCourse,
      checkpointsPassed: data.checkpointsPassed,
      batteryLevel: batteryLevel,
      lastSeen: Date.now()
    };

    if (navigator.onLine && wsClient && wsClient.readyState === WebSocket.OPEN) {
      wsClient.send(
        JSON.stringify({
          type: 'RIDER_UPDATE',
          rider: payload,
          eventId: activeEvent?.id
        })
      );
    } else {
      await enqueueOfflinePoint({
        ...payload,
        participantId: authData?.id,
        timestamp: Date.now()
      });
      const c = await getPendingCount();
      setOfflinePendingCount(c);
    }
  };

  const handleTriggerSOS = (sosState) => {
    setIsSOS(sosState);
    if (wsClient && wsClient.readyState === WebSocket.OPEN) {
      wsClient.send(
        JSON.stringify({
          type: 'RIDER_SOS',
          rider: {
            id: authData?.id,
            lat: telemetry.lat,
            lon: telemetry.lon,
            isOffCourse: telemetry.isOffCourse,
            checkpointsPassed: telemetry.checkpointsPassed
          },
          isSOS: sosState,
          eventId: activeEvent?.id
        })
      );
    }
  };

  const triggerFinishCelebration = () => {
    setShowFinishModal(true);
    confetti({
      particleCount: 150,
      spread: 80,
      origin: { y: 0.6 }
    });
  };

  const formatTime = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // If in AMOLED Saver Mode
  if (isAmoledMode) {
    return (
      <AmoledSaverView
        rider={authData}
        telemetry={telemetry}
        isOnline={isOnline}
        isSOS={isSOS}
        onTriggerSOS={handleTriggerSOS}
        onExitSaver={() => setIsAmoledMode(false)}
      />
    );
  }

  // If Not Authenticated -> Show BIB Login Form
  if (!authData) {
    return (
      <div className="min-h-full flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 max-w-md w-full p-8 rounded-3xl shadow-xl">
          <button
            onClick={onBackToGate}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-sky-600 mb-6 transition-colors font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Pilih Peran</span>
          </button>

          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-sky-50 border border-sky-200 rounded-2xl flex items-center justify-center mx-auto mb-3 text-sky-600 shadow-sm">
              <Navigation className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-black font-heading tracking-tight text-slate-900">
              Otentikasi Peserta Rider
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Masukkan Nomor Dada (BIB) dan PIN untuk memulai live tracking
            </p>
          </div>

          {authError && (
            <div className="mb-6 p-3 bg-red-50 border border-red-300 rounded-xl text-red-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5 font-heading">
                Nomor Dada (BIB)
              </label>
              <input
                type="text"
                value={bibInput}
                onChange={(e) => setBibInput(e.target.value)}
                placeholder="Contoh: 101"
                required
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-slate-900 font-mono text-lg focus:outline-none focus:border-sky-500 focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5 font-heading">
                PIN Peserta
              </label>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="PIN 4-digit"
                required
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-slate-900 font-mono text-lg focus:outline-none focus:border-sky-500 focus:bg-white transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-4 bg-gradient-to-r from-sky-600 to-emerald-600 hover:from-sky-700 hover:to-emerald-700 text-white font-black font-heading text-base rounded-xl shadow-md transition-all active:scale-98 mt-2"
            >
              {isLoggingIn ? 'Memverifikasi...' : 'MASUK KE TRACKER RIDER'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <span className="text-[11px] text-slate-400">
              *Tips: Gunakan BIB 101 s/d 130 (PIN default sama dengan nomor BIB).
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 max-w-2xl mx-auto space-y-4 pb-28 pb-safe">
      {/* Top Header Card */}
      <div className="bg-white border border-slate-200 p-5 rounded-2xl flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center font-black font-heading text-lg text-slate-900 shadow-sm border border-black/10"
            style={{ backgroundColor: authData.color || '#38bdf8' }}
          >
            #{authData.bib}
          </div>
          <div>
            <div className="text-base font-bold text-slate-900 font-heading">{authData.name}</div>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
              <span>BIB {authData.bib}</span>
              <span>•</span>
              <span className={isOnline ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold flex items-center gap-1'}>
                {isOnline ? '🟢 Online' : '🟠 Blank Spot Offline'}
              </span>
              {batteryLevel !== null && (
                <>
                  <span>•</span>
                  <span className={`font-semibold ${batteryLevel <= 15 ? 'text-red-600 animate-pulse' : batteryLevel <= 30 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {batteryLevel <= 15 ? '🪫' : batteryLevel <= 30 ? '🔋' : '🔋'} {batteryLevel}%
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAmoledMode(true)}
            title="Mode AMOLED Layar Gelap (Hemat Baterai)"
            className="p-2.5 rounded-xl bg-slate-900 hover:bg-black text-cyan-400 transition-all text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <Moon className="w-4 h-4" />
            <span className="hidden sm:inline">AMOLED Mode</span>
          </button>
          <button
            onClick={handleLogout}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-all text-xs font-semibold"
          >
            Keluar
          </button>
        </div>
      </div>

      {/* Offline Pending Queue Banner */}
      {offlinePendingCount > 0 && (
        <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-amber-600" />
            <span>Menyimpan <strong>{offlinePendingCount} titik offline</strong> di memori HP (akan dikirim saat ada sinyal).</span>
          </div>
          {isOnline && (
            <button
              onClick={flushOfflineBatch}
              className="text-[11px] bg-amber-600 text-white font-bold px-2.5 py-1 rounded-lg shadow-2xs"
            >
              Kirim Sekarang
            </button>
          )}
        </div>
      )}

      {/* 🔋 Low Battery Warning Banner */}
      {batteryLevel !== null && batteryLevel <= 20 && (
        <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-red-900 text-xs flex items-center gap-2 animate-pulse">
          <span className="text-base shrink-0">🪫</span>
          <span>
            <strong>Baterai Kritis: {batteryLevel}%!</strong>{' '}
            Aktifkan mode hemat daya atau segera isi daya agar pelacakan GPS tidak terputus.
          </span>
        </div>
      )}

      {/* Off-Course Alert */}
      {telemetry.isOffCourse && (
        <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs flex items-center gap-2 animate-bounce">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          <span><strong>PERINGATAN:</strong> Anda berada di luar jalur rute resmi (&gt;200 meter)!</span>
        </div>
      )}

      {/* Primary Speed & Elevation HUD Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 p-4 rounded-2xl text-center shadow-sm">
          <div className="text-3xl sm:text-4xl font-black font-mono text-sky-600">
            {telemetry.speed.toFixed(1)}
          </div>
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-heading font-semibold mt-1">
            Speed (km/h)
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl text-center shadow-sm">
          <div className="text-3xl sm:text-4xl font-black font-mono text-emerald-600">
            {telemetry.distanceTraveled.toFixed(1)}
          </div>
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-heading font-semibold mt-1">
            Jarak (km)
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl text-center shadow-sm">
          <div className="text-3xl sm:text-4xl font-black font-mono text-slate-800">
            {Math.round(telemetry.ele)}
          </div>
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-heading font-semibold mt-1">
            Elevasi (mdpl)
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-4 rounded-2xl text-center shadow-sm">
          <div className="text-3xl sm:text-4xl font-black font-mono text-amber-600">
            {telemetry.distanceToFinish.toFixed(1)}
          </div>
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-heading font-semibold mt-1">
            Sisa Finish (km)
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-sm">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="text-slate-600 font-medium">Kemajuan Rute</span>
          <span className="font-mono text-sky-600 font-bold">{telemetry.progressPercent}%</span>
        </div>
        <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
          <div
            className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 rounded-full transition-all duration-300"
            style={{ width: `${telemetry.progressPercent}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2 font-mono">
          <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {formatTime(elapsedSeconds)}</span>
          <span>Akurasi GPS: ±{Math.round(telemetry.accuracy)}m</span>
        </div>
      </div>

      {/* Main Tracking Control Action */}
      <div className="space-y-3 pt-2">
        {!isTracking ? (
          <button
            type="button"
            onClick={startTracking}
            className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black font-heading text-lg rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 active:scale-98"
          >
            <Play className="w-6 h-6 fill-current" />
            <span>MULAI LIVE TRACKING GPS</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {isPaused ? (
              <button
                type="button"
                onClick={resumeTracking}
                className="py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold font-heading rounded-2xl flex items-center justify-center gap-2 shadow-sm"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>Lanjutkan</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={pauseTracking}
                className="py-4 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold font-heading rounded-2xl flex items-center justify-center gap-2 shadow-sm"
              >
                <Pause className="w-5 h-5 fill-current" />
                <span>Jeda Tracking</span>
              </button>
            )}

            <button
              type="button"
              onClick={stopTracking}
              className="py-4 bg-white hover:bg-red-50 text-red-600 border border-red-200 font-bold font-heading rounded-2xl flex items-center justify-center gap-2 shadow-sm"
            >
              <Square className="w-5 h-5 fill-current" />
              <span>Selesai Gowes</span>
            </button>
          </div>
        )}

        {/* SOS Emergency Button */}
        <SOSButton
          rider={authData}
          currentCoord={{ lat: telemetry.lat, lon: telemetry.lon }}
          onTriggerSOS={handleTriggerSOS}
          isSOS={isSOS}
        />
      </div>

      {/* Finish Celebration Modal */}
      {showFinishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white border border-sky-200 max-w-sm w-full p-6 rounded-3xl text-center shadow-2xl">
            <div className="text-5xl mb-3">🏆</div>
            <h3 className="text-2xl font-black font-heading text-sky-600 uppercase">
              Selamat Anda Finis!
            </h3>
            <p className="text-xs text-slate-600 mt-2 mb-4">
              Anda telah berhasil menyelesaikan rute {activeEvent?.name || 'CycloTrack'}.
            </p>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-left font-mono text-xs text-slate-700 space-y-1.5 mb-6">
              <div>📍 Total Jarak: <strong>{telemetry.distanceTraveled.toFixed(1)} km</strong></div>
              <div>⏱️ Total Waktu: <strong>{formatTime(elapsedSeconds)}</strong></div>
            </div>
            <button
              onClick={() => setShowFinishModal(false)}
              className="w-full py-3 bg-gradient-to-r from-sky-600 to-emerald-600 text-white font-bold rounded-xl shadow-md"
            >
              Tutup & Lihat Peta
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
