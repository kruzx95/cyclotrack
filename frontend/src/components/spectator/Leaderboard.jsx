import React, { useState, useMemo } from 'react';
import { Search, Trophy, Clock, TrendingUp, FileSpreadsheet } from 'lucide-react';
import { exportRaceResultsToCSV } from '../../utils/csvExport';

// Helper: compute total route distance in km from GPX track points
function computeRouteTotalKm(trackPoints) {
  if (!trackPoints || trackPoints.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < trackPoints.length; i++) {
    const a = trackPoints[i - 1];
    const b = trackPoints[i];
    const R = 6371;
    const dLat = (b.lat - a.lat) * Math.PI / 180;
    const dLon = (b.lon - a.lon) * Math.PI / 180;
    const s = Math.sin(dLat / 2) ** 2 +
      Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    total += 2 * R * Math.asin(Math.sqrt(s));
  }
  return total;
}

// Format minutes as "Xj Ym" or "Ym Zd"
function formatMinutes(mins) {
  if (!isFinite(mins) || mins < 0) return null;
  if (mins > 24 * 60) return null; // don't show nonsense ETA
  const h = Math.floor(mins / 60);
  const m = Math.floor(mins % 60);
  if (h > 0) return `${h}j ${m}m lagi`;
  return `${m}m lagi`;
}

export default function Leaderboard({
  riders = {},
  selectedRiderId = null,
  onSelectRider = () => {},
  onOpenDetail = () => {},
  routeData = null
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Total route distance (km) — computed once from GPX trackpoints
  const totalRouteKm = useMemo(() => {
    return computeRouteTotalKm(routeData?.trackPoints);
  }, [routeData]);

  const riderList = useMemo(() => {
    return Object.values(riders);
  }, [riders]);

  // Counters
  const totalCount = riderList.length;
  const activeCount = riderList.filter(r => r.status === 'active' || (r.lat && !r.isSOS)).length;
  const sosCount = riderList.filter(r => r.isSOS).length;
  const finishCount = riderList.filter(r => r.status === 'finished').length;
  const offcourseCount = riderList.filter(r => r.isOffCourse).length;

  // Filter & Sort
  const filteredRiders = useMemo(() => {
    let list = riderList.filter(rider => {
      const matchSearch =
        rider.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        rider.bib?.toString().includes(searchTerm);

      if (!matchSearch) return false;

      if (statusFilter === 'ACTIVE') return rider.status === 'active' || (rider.lat && !rider.isSOS);
      if (statusFilter === 'SOS') return rider.isSOS;
      if (statusFilter === 'OFFCOURSE') return rider.isOffCourse;
      if (statusFilter === 'FINISHED') return rider.status === 'finished';

      return true;
    });

    // Sort order: SOS first, then Finished, then Distance Traveled DESC, then BIB ASC
    list.sort((a, b) => {
      if (a.isSOS && !b.isSOS) return -1;
      if (!a.isSOS && b.isSOS) return 1;

      if (a.status === 'finished' && b.status !== 'finished') return -1;
      if (a.status !== 'finished' && b.status === 'finished') return 1;

      const distA = a.distanceTraveled || 0;
      const distB = b.distanceTraveled || 0;
      if (distB !== distA) return distB - distA;

      const bibA = parseInt(a.bib) || 999;
      const bibB = parseInt(b.bib) || 999;
      return bibA - bibB;
    });

    return list;
  }, [riderList, searchTerm, statusFilter]);

  return (
    <div className="h-full flex flex-col bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
      {/* Top Header & Summary Stats */}
      <div className="p-4 border-b border-slate-100 bg-slate-50/70">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <h2 className="text-base font-black font-heading tracking-tight text-slate-900">
              Live Leaderboard & Rider
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportRaceResultsToCSV({ riders })}
              title="Unduh Rekapitulasi Hasil Lomba (CSV/Excel)"
              className="p-1 px-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[10px] font-bold font-heading flex items-center gap-1 transition-all active:scale-95 shadow-2xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </button>
            <span className="text-xs font-mono text-slate-500 font-semibold">
              {totalCount} Peserta
            </span>
          </div>
        </div>

        {/* Quick Stat Badges */}
        <div className="grid grid-cols-4 gap-1.5 text-center text-[11px] font-mono mb-3">
          <div className="p-1.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
            <div className="text-slate-500 text-[10px]">Total</div>
            <div className="font-bold text-slate-900 text-xs">{totalCount}</div>
          </div>
          <div className="p-1.5 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="text-emerald-700 text-[10px]">Aktif</div>
            <div className="font-bold text-emerald-800 text-xs">{activeCount}</div>
          </div>
          <div className={`p-1.5 rounded-xl border ${sosCount > 0 ? 'bg-red-100 border-red-400 animate-pulse' : 'bg-white border-slate-200'}`}>
            <div className={sosCount > 0 ? 'text-red-700 font-bold text-[10px]' : 'text-slate-500 text-[10px]'}>SOS</div>
            <div className={`font-bold text-xs ${sosCount > 0 ? 'text-red-700' : 'text-slate-600'}`}>{sosCount}</div>
          </div>
          <div className="p-1.5 rounded-xl bg-sky-50 border border-sky-200">
            <div className="text-sky-700 text-[10px]">Finis</div>
            <div className="font-bold text-sky-800 text-xs">{finishCount}</div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative mb-2.5">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama rider atau nomor BIB..."
            className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-sky-500 transition-colors shadow-2xs"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px] font-heading font-semibold scrollbar-none">
          {[
            { id: 'ALL', label: 'Semua' },
            { id: 'ACTIVE', label: 'Aktif' },
            { id: 'SOS', label: `🚨 SOS (${sosCount})`, alert: sosCount > 0 },
            { id: 'OFFCOURSE', label: `Off-Course (${offcourseCount})` },
            { id: 'FINISHED', label: 'Finis' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1 rounded-lg whitespace-nowrap transition-all ${
                statusFilter === tab.id
                  ? tab.alert
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'bg-sky-600 text-white shadow-sm font-bold'
                  : tab.alert
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Leaderboard List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2 space-y-1">
        {filteredRiders.length === 0 ? (
          <div className="text-center py-10 text-slate-400 text-xs italic">
            Tidak ada rider yang cocok dengan filter
          </div>
        ) : (
          filteredRiders.map((rider, index) => {
            const isSelected = rider.id === selectedRiderId;
            const isSOS = Boolean(rider.isSOS);

            // Medal colors for top 3
            let rankBadge = (
              <span className="text-xs font-mono font-bold text-slate-400 w-5 text-center">
                #{index + 1}
              </span>
            );
            if (index === 0 && !isSOS) {
              rankBadge = <span className="text-base w-5 text-center">🥇</span>;
            } else if (index === 1 && !isSOS) {
              rankBadge = <span className="text-base w-5 text-center">🥈</span>;
            } else if (index === 2 && !isSOS) {
              rankBadge = <span className="text-base w-5 text-center">🥉</span>;
            } else if (isSOS) {
              rankBadge = <span className="text-xs text-red-600 font-bold animate-pulse w-5 text-center">🚨</span>;
            }

            // ─── ETA & Gap to Leader ───────────────────────────────
            const leaderDist = filteredRiders[0]?.distanceTraveled || 0;
            const myDist = rider.distanceTraveled || 0;
            const mySpeed = rider.speed || 0;
            const remainKm = totalRouteKm > 0 ? Math.max(0, totalRouteKm - myDist) : null;
            const etaMins = remainKm !== null && mySpeed > 1 ? (remainKm / mySpeed) * 60 : null;
            const etaStr = etaMins !== null ? formatMinutes(etaMins) : null;

            // Gap from leader (only for non-leader riders)
            const gapKm = index > 0 && !isSOS ? Math.max(0, leaderDist - myDist) : null;
            const gapStr = gapKm !== null && gapKm > 0.01 ? `-${gapKm.toFixed(1)} km` : null;

            return (
              <div
                key={rider.id}
                onClick={() => onSelectRider(rider.id)}
                className={`p-3 rounded-xl transition-all cursor-pointer ${
                  isSOS
                    ? 'bg-red-50 border border-red-300 hover:bg-red-100 glow-sos'
                    : isSelected
                    ? 'bg-sky-50 border border-sky-300 shadow-sm'
                    : 'hover:bg-slate-50 border border-transparent'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {rankBadge}

                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center font-black font-heading text-xs text-white shadow-2xs shrink-0 border border-black/10"
                      style={{ backgroundColor: isSOS ? '#ef4444' : (rider.color || '#38bdf8') }}
                    >
                      {rider.bib || '-'}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 truncate font-heading">{rider.name}</span>
                        {rider.isOffCourse && !isSOS && (
                          <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-mono font-semibold">Off-Course</span>
                        )}
                        {rider.status === 'finished' && (
                          <span className="text-[9px] bg-sky-100 text-sky-800 px-1.5 py-0.5 rounded font-mono font-semibold">FINIS</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 font-mono mt-0.5">
                        <span>⚡ {(rider.speed || 0).toFixed(1)} km/h</span>
                        <span>📍 {myDist.toFixed(1)} km</span>
                        {rider.ele ? <span>⛰️ {Math.round(rider.ele)}m</span> : null}
                        {rider.batteryLevel != null && (
                          <span className={`font-semibold ${
                            rider.batteryLevel <= 15 ? 'text-red-600 animate-pulse' :
                            rider.batteryLevel <= 30 ? 'text-amber-600' : 'text-slate-500'
                          }`}>
                            🔋{rider.batteryLevel}%
                          </span>
                        )}
                      </div>

                      {/* ETA & Gap Row */}
                      {(etaStr || gapStr) && (
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {etaStr && (
                            <span className="flex items-center gap-0.5 text-[10px] bg-sky-50 text-sky-700 border border-sky-200 px-1.5 py-0.5 rounded font-mono font-semibold">
                              <Clock className="w-2.5 h-2.5" />
                              {etaStr}
                            </span>
                          )}
                          {gapStr && (
                            <span className="text-[10px] bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded font-mono font-semibold">
                              {gapStr} dari Leader
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onOpenDetail(rider); }}
                    title="Detail Rider"
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors shrink-0 ml-2"
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
