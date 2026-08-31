import React from 'react';
import { Mountain, ArrowUpRight, ArrowDownRight, Compass } from 'lucide-react';

export default function ElevationChart({ routeData, selectedRider }) {
  if (!routeData || !routeData.elevationProfile || routeData.elevationProfile.length === 0) {
    return null;
  }

  const { elevationProfile, stats } = routeData;
  const { totalDistance, totalElevGain, totalElevLoss, minEle, maxEle } = stats;

  const width = 600;
  const height = 120;
  const padding = 20;

  const eleRange = Math.max(1, maxEle - minEle);
  const distRange = Math.max(1, totalDistance);

  // Generate SVG path points
  const points = elevationProfile.map(pt => {
    const x = padding + (pt.distance / distRange) * (width - 2 * padding);
    const y = height - padding - ((pt.ele - minEle) / eleRange) * (height - 2 * padding);
    return `${x},${y}`;
  });

  const pathD = `M ${points.join(' L ')}`;
  const areaD = `M ${padding},${height - padding} L ${points.join(' L ')} L ${width - padding},${height - padding} Z`;

  // Rider position on chart if available
  let riderX = null;
  let riderY = null;
  if (selectedRider && typeof selectedRider.distanceTraveled === 'number') {
    const dist = Math.min(totalDistance, Math.max(0, selectedRider.distanceTraveled));
    riderX = padding + (dist / distRange) * (width - 2 * padding);
    const riderEle = selectedRider.ele || minEle;
    riderY = height - padding - ((riderEle - minEle) / eleRange) * (height - 2 * padding);
  }

  return (
    <div className="p-4 rounded-2xl bg-white/98 border-2 border-slate-300 shadow-2xl text-slate-800 backdrop-blur-md">
      {/* Header Info */}
      <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
            <Mountain className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-900 font-heading">
            Profil Elevasi Rute ({totalDistance} km)
          </span>
        </div>

        {/* Elevation Stats Badges */}
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="flex items-center text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md font-bold text-[11px]">
            <ArrowUpRight className="w-3 h-3 mr-0.5" /> +{totalElevGain}m
          </span>
          <span className="flex items-center text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md font-bold text-[11px]">
            <ArrowDownRight className="w-3 h-3 mr-0.5" /> -{totalElevLoss}m
          </span>
          <span className="text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md font-bold text-[11px]">
            {minEle}m – {maxEle}m
          </span>
        </div>
      </div>

      {/* SVG Elevation Graphic */}
      <div className="relative w-full overflow-hidden pt-1">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-24 overflow-visible">
          <defs>
            <linearGradient id="elevationGradLight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284c7" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.05" />
            </linearGradient>
          </defs>

          {/* Area fill */}
          <path d={areaD} fill="url(#elevationGradLight)" />

          {/* Line stroke */}
          <path d={pathD} fill="none" stroke="#0284c7" strokeWidth="2.5" strokeLinecap="round" />

          {/* Selected Rider Dot */}
          {riderX !== null && (
            <g>
              <line
                x1={riderX}
                y1={padding}
                x2={riderX}
                y2={height - padding}
                stroke="#e11d48"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <circle
                cx={riderX}
                cy={riderY || height - padding}
                r="6"
                fill="#e11d48"
                stroke="#ffffff"
                strokeWidth="2"
                className="animate-pulse"
              />
            </g>
          )}
        </svg>

        {selectedRider && (
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>Start (0 km)</span>
            <span className="text-sky-700 font-mono font-bold bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
              Lokasi {selectedRider.name}: {selectedRider.distanceTraveled || 0} km ({selectedRider.ele || 0} mdpl)
            </span>
            <span>Finish ({totalDistance} km)</span>
          </div>
        )}
      </div>
    </div>
  );
}
