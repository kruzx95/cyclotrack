import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Maximize2, Layers, Check, Crosshair, Lock } from 'lucide-react';
import { createRiderMarkerIcon, createWaypointMarkerIcon } from './MarkerIcons';

// Fix default Leaflet icon paths
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Map Tile Providers (100% Clean, Free & No Watermark)
const MAP_LAYERS = {
  osm: {
    name: '☀️ Jalan Raya (Terang)',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }
  },
  satellite: {
    name: '🛰️ Satelit Asli (Esri)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    options: {
      maxZoom: 19,
      attribution: 'Tiles &copy; Esri'
    }
  },
  topo: {
    name: '⛰️ Topografi (OpenTopo)',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    options: {
      maxZoom: 17,
      attribution: 'Map data: &copy; OpenStreetMap'
    }
  },
  dark: {
    name: '🌙 Mode Gelap (Dark)',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: {
      maxZoom: 19,
      className: 'dark-tiles-clean',
      attribution: '&copy; OpenStreetMap contributors'
    }
  }
};

// ─── Smooth Gliding Helper ────────────────────────────────────────────────────
// Animate a Leaflet marker from its current position to [targetLat, targetLng]
// over `durationMs` milliseconds using ease-out cubic via requestAnimationFrame.
function animateMarkerTo(marker, targetLat, targetLng, durationMs = 950) {
  if (!marker) return;
  const startLatLng = marker.getLatLng();
  const startLat = startLatLng.lat;
  const startLng = startLatLng.lng;
  const deltaLat = targetLat - startLat;
  const deltaLng = targetLng - startLng;

  // Skip if already at target (avoid jitter on no-movement ticks)
  if (Math.abs(deltaLat) < 1e-8 && Math.abs(deltaLng) < 1e-8) return;

  // Cancel any existing animation on this marker
  if (marker._animFrame) cancelAnimationFrame(marker._animFrame);

  let startTime = null;
  function step(timestamp) {
    if (!startTime) startTime = timestamp;
    const progress = Math.min((timestamp - startTime) / durationMs, 1);
    // Ease-out cubic: feels natural for GPS tracking
    const ease = 1 - Math.pow(1 - progress, 3);
    marker.setLatLng([startLat + deltaLat * ease, startLng + deltaLng * ease]);
    if (progress < 1) {
      marker._animFrame = requestAnimationFrame(step);
    } else {
      marker._animFrame = null;
    }
  }
  marker._animFrame = requestAnimationFrame(step);
}

export default function LiveMap({
  routeData,
  riders = {},
  selectedRiderId = null,
  onSelectRider = () => {},
  followSelected = false,
  onToggleFollow = () => {}
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const routeLayerRef = useRef(null);
  const waypointsLayerRef = useRef(null);
  const ridersLayerRef = useRef(null);
  const trailsLayerRef = useRef(null);

  // Persistent marker map: riderId -> Leaflet marker instance (enables smooth gliding)
  const markerMapRef = useRef({});
  // Previous positions to skip no-movement frames
  const prevPositionsRef = useRef({});

  const [activeLayerKey, setActiveLayerKey] = useState('osm');
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const tileLayerRef = useRef(null);

  // 1. Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-7.68, 110.42],
      zoom: 12,
      zoomControl: false,
      attributionControl: false
    });

    // Default clean light tile layer
    const lightConfig = MAP_LAYERS.osm;
    const tileLayer = L.tileLayer(lightConfig.url, lightConfig.options).addTo(map);
    tileLayerRef.current = tileLayer;

    // Feature Layers
    routeLayerRef.current = L.layerGroup().addTo(map);
    waypointsLayerRef.current = L.layerGroup().addTo(map);
    trailsLayerRef.current = L.layerGroup().addTo(map);
    ridersLayerRef.current = L.layerGroup().addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    mapInstanceRef.current = map;

    // Trigger immediate tile invalidate
    setTimeout(() => {
      map.invalidateSize({ pan: false });
    }, 100);

    return () => {
      // Cancel all pending animations before destroying map
      Object.values(markerMapRef.current).forEach(m => {
        if (m._animFrame) cancelAnimationFrame(m._animFrame);
      });
      markerMapRef.current = {};
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // 2. ResizeObserver for Automatic Mobile Container Resizing & Tile Reloading
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const resizeObserver = new ResizeObserver(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize({ pan: false });
      }
    });

    resizeObserver.observe(mapContainerRef.current);

    const handleWindowResize = () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize({ pan: false });
      }
    };

    window.addEventListener('resize', handleWindowResize);
    window.addEventListener('orientationchange', handleWindowResize);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      window.removeEventListener('orientationchange', handleWindowResize);
    };
  }, []);

  // 3. Render GPX Route & Waypoints
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !routeData) return;

    routeLayerRef.current.clearLayers();
    waypointsLayerRef.current.clearLayers();

    const { trackPoints, waypoints, bounds } = routeData;

    if (trackPoints && trackPoints.length > 0) {
      const latlngs = trackPoints.map(p => [p.lat, p.lon]);

      // Outer casing line for crisp road contrast
      const glowLine = L.polyline(latlngs, {
        color: '#0f172a',
        weight: 6,
        opacity: 0.85,
        lineCap: 'round',
        lineJoin: 'round'
      });

      // Core route polyline
      const mainLine = L.polyline(latlngs, {
        color: '#38bdf8',
        weight: 3,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round'
      });

      routeLayerRef.current.addLayer(glowLine);
      routeLayerRef.current.addLayer(mainLine);

      // Fit map to bounds on initial load
      if (bounds && (!selectedRiderId || !riders[selectedRiderId]?.lat)) {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
      }
    }

    // Add Waypoint Badges
    if (waypoints && waypoints.length > 0) {
      waypoints.forEach(wpt => {
        const marker = L.marker([wpt.lat, wpt.lon], {
          icon: createWaypointMarkerIcon(wpt),
          zIndexOffset: 50
        });

        marker.bindPopup(`
          <div style="font-family: 'Inter', sans-serif; padding: 4px;">
            <div style="font-weight: 800; color: #0284c7; font-size: 13px; font-family: 'Outfit';">${wpt.name}</div>
            ${wpt.desc ? `<div style="font-size: 11px; color: #64748b; margin-top: 2px;">${wpt.desc}</div>` : ''}
            <div style="font-size: 10px; color: #94a3b8; margin-top: 4px; font-family: 'JetBrains Mono';">${wpt.lat.toFixed(5)}, ${wpt.lon.toFixed(5)}</div>
          </div>
        `);

        waypointsLayerRef.current.addLayer(marker);
      });
    }

    map.invalidateSize({ pan: false });
  }, [routeData]);

  // 4. ── SMART RIDER RENDERING (Smooth Gliding + Selective Marker Updates) ──
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const riderList = Object.values(riders);
    const currentRiderIds = new Set(riderList.map(r => String(r.id)));

    // Remove markers for riders who left the event
    Object.keys(markerMapRef.current).forEach(id => {
      if (!currentRiderIds.has(id)) {
        const m = markerMapRef.current[id];
        if (m._animFrame) cancelAnimationFrame(m._animFrame);
        ridersLayerRef.current.removeLayer(m);
        delete markerMapRef.current[id];
        delete prevPositionsRef.current[id];
      }
    });

    // Redraw breadcrumb trails (cheap full clear — trails change every tick)
    trailsLayerRef.current.clearLayers();

    riderList.forEach(rider => {
      const riderId = String(rider.id);
      const hasCoords = typeof rider.lat === 'number' && typeof rider.lon === 'number'
        && !isNaN(rider.lat) && !isNaN(rider.lon);

      // Draw breadcrumb trail
      if (rider.path && rider.path.length > 1) {
        const trail = L.polyline(rider.path, {
          color: rider.color || '#0284c7',
          weight: 2.5,
          opacity: 0.6,
          dashArray: '4, 6'
        });
        trailsLayerRef.current.addLayer(trail);
      }

      if (!hasCoords) return;

      const isSOS = Boolean(rider.isSOS);
      const lastSeenText = rider.lastSeen ? new Date(rider.lastSeen).toLocaleTimeString('id-ID') : '-';

      const buildPopup = () => `
        <div style="font-family: 'Inter', sans-serif; min-width: 180px;">
          <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e2e8f0;padding-bottom:6px;margin-bottom:6px;">
            <span style="font-weight:800;color:${rider.color || '#0284c7'};font-size:14px;font-family:'Outfit';">
              BIB ${rider.bib || '-'}
            </span>
            <span style="font-size:10px;padding:2px 6px;border-radius:4px;font-weight:700;background:${isSOS ? '#fee2e2' : '#f1f5f9'};color:${isSOS ? '#dc2626' : '#0369a1'};">
              ${isSOS ? '🚨 SOS' : (rider.status || 'ACTIVE').toUpperCase()}
            </span>
          </div>
          <div style="font-weight:600;font-size:12px;color:#0f172a;margin-bottom:6px;">${rider.name}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:11px;color:#475569;font-family:'JetBrains Mono';">
            <div>⚡ <strong style="color:#0f172a;">${(rider.speed || 0).toFixed(1)} km/h</strong></div>
            <div>📍 <strong style="color:#0f172a;">${(rider.distanceTraveled || 0).toFixed(1)} km</strong></div>
            <div>⛰️ <strong style="color:#0f172a;">${Math.round(rider.ele || 0)} m</strong></div>
            <div>🕒 <strong style="color:#0f172a;">${lastSeenText}</strong></div>
          </div>
          ${rider.eta ? `
            <div style="margin-top:6px;padding:4px 6px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:6px;font-size:10px;color:#0369a1;font-weight:600;">
              🏁 ETA Finis: <strong>${rider.eta}</strong>
            </div>
          ` : ''}
          ${rider.isOffCourse ? `
            <div style="margin-top:6px;padding:3px 6px;background:#fef3c7;border:1px solid #f59e0b;border-radius:4px;font-size:10px;color:#b45309;font-weight:600;">
              ⚠️ Keluar Jalur Rute (&gt;200m)
            </div>
          ` : ''}
        </div>
      `;

      const existingMarker = markerMapRef.current[riderId];

      if (existingMarker) {
        // UPDATE existing: animate to new position if changed
        const prev = prevPositionsRef.current[riderId];
        if (!prev || prev.lat !== rider.lat || prev.lon !== rider.lon) {
          animateMarkerTo(existingMarker, rider.lat, rider.lon, 950);
          prevPositionsRef.current[riderId] = { lat: rider.lat, lon: rider.lon };
        }
        // Refresh icon and z-index (handles SOS / selection highlights)
        existingMarker.setIcon(createRiderMarkerIcon(rider));
        existingMarker.setZIndexOffset(isSOS ? 1000 : (riderId === String(selectedRiderId) ? 500 : 100));
        existingMarker.setPopupContent(buildPopup());
      } else {
        // CREATE new marker
        const marker = L.marker([rider.lat, rider.lon], {
          icon: createRiderMarkerIcon(rider),
          zIndexOffset: isSOS ? 1000 : (riderId === String(selectedRiderId) ? 500 : 100)
        });
        marker.bindPopup(buildPopup());
        marker.on('click', () => onSelectRider(rider.id));
        ridersLayerRef.current.addLayer(marker);
        markerMapRef.current[riderId] = marker;
        prevPositionsRef.current[riderId] = { lat: rider.lat, lon: rider.lon };
      }
    });

    // Auto-Follow selected rider with smooth pan
    if (followSelected && selectedRiderId && riders[selectedRiderId]?.lat) {
      const sel = riders[selectedRiderId];
      map.panTo([sel.lat, sel.lon], { animate: true, duration: 0.8, easeLinearity: 0.3 });
    }
  }, [riders, selectedRiderId, followSelected, onSelectRider]);

  // Center whole route
  const handleFitRoute = () => {
    if (mapInstanceRef.current && routeData?.bounds) {
      mapInstanceRef.current.fitBounds(routeData.bounds, { padding: [50, 50], maxZoom: 15 });
    }
  };

  // Change Map Layer
  const handleSelectLayer = (key) => {
    if (!mapInstanceRef.current) return;
    const config = MAP_LAYERS[key];
    if (!config) return;

    if (tileLayerRef.current) {
      mapInstanceRef.current.removeLayer(tileLayerRef.current);
    }

    const newLayer = L.tileLayer(config.url, config.options).addTo(mapInstanceRef.current);
    tileLayerRef.current = newLayer;
    setActiveLayerKey(key);
    setShowLayerMenu(false);
  };

  const selectedRider = selectedRiderId ? riders[selectedRiderId] : null;

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Map Container */}
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* ── Auto-Follow Lock-On Button (top-left, only when rider selected) ── */}
      {selectedRider && (
        <div className="absolute top-3 left-3 z-10">
          <button
            onClick={onToggleFollow}
            title={followSelected ? 'Lepas Kunci Kamera' : `Ikuti BIB #${selectedRider.bib}`}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shadow-lg border-2 transition-all active:scale-95 ${
              followSelected
                ? 'bg-sky-600 text-white border-sky-700'
                : 'bg-white text-slate-700 border-slate-300 hover:border-sky-400 hover:text-sky-700'
            }`}
          >
            {followSelected
              ? <><Lock className="w-3.5 h-3.5" /><span>Mengikuti {selectedRider.name || `BIB #${selectedRider.bib}`}</span></>
              : <><Crosshair className="w-3.5 h-3.5" /><span>Ikuti BIB #{selectedRider.bib}</span></>
            }
          </button>
        </div>
      )}

      {/* Floating Control Buttons (top-right) */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
        <button
          onClick={handleFitRoute}
          title="Fokuskan ke Rute GPX"
          className="p-2.5 rounded-xl bg-white text-sky-600 hover:text-sky-700 hover:bg-slate-50 shadow-lg border-2 border-slate-300 transition-all active:scale-95 flex items-center justify-center"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        <div className="relative">
          <button
            onClick={() => setShowLayerMenu(!showLayerMenu)}
            title="Pilih Gaya Peta (Terang / Satelit / Topo / Gelap)"
            className={`p-2.5 rounded-xl bg-white shadow-lg border-2 transition-all active:scale-95 flex items-center justify-center ${
              showLayerMenu ? 'text-sky-600 border-sky-500' : 'text-slate-700 hover:text-slate-900 border-slate-300'
            }`}
          >
            <Layers className="w-4 h-4" />
          </button>

          {/* Layer Selection Dropdown Menu */}
          {showLayerMenu && (
            <div className="absolute top-0 right-12 bg-white border-2 border-slate-300 rounded-2xl p-2 min-w-[190px] shadow-2xl space-y-1 z-30 animate-fadeIn font-heading">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2.5 py-1 border-b border-slate-100">
                Pilih Tampilan Peta
              </div>
              {Object.entries(MAP_LAYERS).map(([key, item]) => (
                <button
                  key={key}
                  onClick={() => handleSelectLayer(key)}
                  className={`w-full text-left text-xs font-semibold px-3 py-2 rounded-xl flex items-center justify-between transition-all ${
                    activeLayerKey === key
                      ? 'bg-sky-600 text-white font-bold shadow-sm'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{item.name}</span>
                  {activeLayerKey === key && <Check className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
