import React, { useState, useEffect, useMemo } from 'react';
import { Map, Trophy, Share2, Volume2, VolumeX, Mountain, X, PhoneCall, AlertTriangle, Navigation, Layers } from 'lucide-react';
import LiveMap from '../map/LiveMap';
import ElevationChart from '../map/ElevationChart';
import Leaderboard from './Leaderboard';
import RiderDetailModal from './RiderDetailModal';
import ShareQrModal from './ShareQrModal';
import { audioAlert } from '../../utils/audioAlert';

export default function SpectatorView({
  routeData,
  riders = {},
  activeEvent,
  simulation
}) {
  const [selectedRiderId, setSelectedRiderId] = useState(null);
  const [followSelected, setFollowSelected] = useState(false);
  const [modalRider, setModalRider] = useState(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showElevationDrawer, setShowElevationDrawer] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [mobileTab, setMobileTab] = useState('split');

  const selectedRider = selectedRiderId ? riders[selectedRiderId] : null;

  // SOS riders — sorted by most recent SOS first
  const sosRiders = useMemo(() => {
    return Object.values(riders)
      .filter(r => r.isSOS && r.lat && r.lon)
      .sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
  }, [riders]);

  const handleToggleMute = () => {
    const muted = audioAlert.toggleMute();
    setIsMuted(muted);
  };

  const handleSelectRider = (id) => {
    // If switching to a different rider, reset follow mode
    if (id !== selectedRiderId) setFollowSelected(false);
    setSelectedRiderId(id);
  };

  const handleToggleFollow = () => {
    setFollowSelected(prev => !prev);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-slate-100">

      {/* 🚨 Floating Emergency Dispatcher Bar — appears when any rider triggers SOS */}
      {sosRiders.length > 0 && (
        <div className="shrink-0 z-50">
          {sosRiders.map(rider => (
            <div
              key={rider.id}
              className="bg-red-600 text-white px-4 py-3 flex items-center justify-between gap-3 border-b-2 border-red-800 shadow-lg animate-pulse"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="bg-red-800 rounded-full p-1.5 shrink-0">
                  <AlertTriangle className="w-4 h-4 text-red-100" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black font-heading flex items-center gap-2">
                    🚨 SOS AKTIF — BIB #{rider.bib} · {rider.name}
                  </div>
                  <div className="text-[11px] text-red-200 font-mono truncate">
                    📍 {rider.lat?.toFixed(5)}, {rider.lon?.toFixed(5)}
                    {rider.ele ? ` · ⛰️ ${Math.round(rider.ele)}m` : ''}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {/* Google Maps evacuation link */}
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${rider.lat},${rider.lon}&travelmode=driving`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 bg-white text-red-700 hover:bg-red-50 font-bold text-xs px-3 py-2 rounded-xl shadow-md transition-all active:scale-95"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Evakuasi
                </a>
                {rider.emergencyPhone && (
                  <a
                    href={`tel:${rider.emergencyPhone}`}
                    className="flex items-center gap-1.5 bg-red-800 hover:bg-red-900 text-white font-bold text-xs px-3 py-2 rounded-xl shadow-md transition-all active:scale-95"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    Darurat
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Top Bar for Spectator (Slim on Mobile) */}
      <div className="h-11 sm:h-14 px-3 sm:px-4 bg-white border-b border-slate-200 flex items-center justify-between z-10 shrink-0 shadow-2xs">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span className="text-[11px] sm:text-xs font-mono font-bold text-emerald-700 uppercase tracking-wider">
              LIVE
            </span>
          </div>
          <span className="text-slate-300">|</span>
          <span className="text-xs font-semibold text-slate-800 truncate font-heading">
            {activeEvent?.name || 'CycloTrack Endurance'}
          </span>

          {/* Quick Simulation Active Badge */}
          {simulation?.isRunning && (
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-800 text-[10px] font-mono font-bold animate-pulse">
              <span>🤖 SIMULASI JALAN ({simulation.speedMultiplier}x)</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Elevation Toggle Button on Mobile (Only in Map mode) */}
          {routeData && (
            <button
              onClick={() => setShowElevationDrawer(!showElevationDrawer)}
              title="Lihat Profil Elevasi"
              className={`sm:hidden p-1.5 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-all ${
                showElevationDrawer
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <Mountain className="w-3.5 h-3.5" />
              <span>Elevasi</span>
            </button>
          )}

          {/* Audio Mute Toggle */}
          <button
            onClick={handleToggleMute}
            title={isMuted ? 'Nyalakan Suara Alarm' : 'Matikan Suara Alarm'}
            className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all text-xs"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-600" /> : <Volume2 className="w-4 h-4 text-sky-600" />}
          </button>

          {/* Share QR */}
          <button
            onClick={() => setShowShareModal(true)}
            className="p-1.5 sm:p-2 px-2 sm:px-3 rounded-lg sm:rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 flex items-center gap-1 transition-all text-xs font-bold shadow-2xs"
          >
            <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-600" />
            <span className="hidden sm:inline">Bagikan</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        {/* Left / Top: Interactive Live Map */}
        <div
          className={`h-full relative transition-all duration-200 ${
            mobileTab === 'board'
              ? 'hidden md:flex md:w-3/5 lg:w-2/3'
              : mobileTab === 'map'
              ? 'w-full flex-1'
              : 'w-full md:w-3/5 lg:w-2/3 h-1/2 md:h-full flex-1'
          }`}
        >
          <LiveMap
            routeData={routeData}
            riders={riders}
            selectedRiderId={selectedRiderId}
            onSelectRider={handleSelectRider}
            followSelected={followSelected}
            onToggleFollow={handleToggleFollow}
          />

          {/* Floating Elevation Chart on Desktop */}
          {routeData && (
            <div className="absolute bottom-4 left-4 right-4 z-10 hidden sm:block max-w-md pointer-events-auto">
              <ElevationChart routeData={routeData} selectedRider={selectedRider} />
            </div>
          )}

          {/* Mobile Collapsible Elevation Drawer */}
          {routeData && showElevationDrawer && (
            <div className="sm:hidden absolute bottom-2 left-2 right-2 z-20 pointer-events-auto animate-slide-up">
              <div className="relative">
                <button
                  onClick={() => setShowElevationDrawer(false)}
                  className="absolute top-2 right-2 z-30 p-1 bg-slate-100 hover:bg-slate-200 rounded-full text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
                <ElevationChart routeData={routeData} selectedRider={selectedRider} />
              </div>
            </div>
          )}
        </div>

        {/* Right / Bottom: Leaderboard & Rider Panel */}
        <div
          className={`h-full p-2 md:p-4 overflow-hidden transition-all duration-200 ${
            mobileTab === 'map'
              ? 'hidden md:flex md:w-2/5 lg:w-1/3'
              : mobileTab === 'board'
              ? 'w-full'
              : 'w-full md:w-2/5 lg:w-1/3 h-1/2 md:h-full'
          }`}
        >
          <Leaderboard
            riders={riders}
            selectedRiderId={selectedRiderId}
            onSelectRider={handleSelectRider}
            onOpenDetail={(rider) => setModalRider(rider)}
            routeData={routeData}
          />
        </div>
      </div>

      {/* Mobile Tab Switcher at bottom (Elevated with Safe Area for Gesture Bar) */}
      <div className="md:hidden pt-2.5 pb-safe px-3 bg-white border-t border-slate-200 flex items-center justify-around z-30 shrink-0 shadow-lg">
        <button
          onClick={() => {
            setMobileTab('map');
            setShowElevationDrawer(false);
          }}
          className={`flex items-center gap-1.5 text-xs font-semibold py-2 px-3.5 rounded-xl transition-all ${
            mobileTab === 'map' ? 'bg-sky-600 text-white font-bold shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Map className="w-4 h-4" />
          <span>Peta Full</span>
        </button>

        <button
          onClick={() => {
            setMobileTab('split');
            setShowElevationDrawer(false);
          }}
          className={`flex items-center gap-1.5 text-xs font-semibold py-2 px-3.5 rounded-xl transition-all ${
            mobileTab === 'split' ? 'bg-sky-600 text-white font-bold shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Split View</span>
        </button>

        <button
          onClick={() => {
            setMobileTab('board');
            setShowElevationDrawer(false);
          }}
          className={`flex items-center gap-1.5 text-xs font-semibold py-2 px-3.5 rounded-xl transition-all ${
            mobileTab === 'board' ? 'bg-sky-600 text-white font-bold shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Trophy className="w-4 h-4" />
          <span>Leaderboard</span>
        </button>
      </div>

      {/* Rider Detail Modal */}
      {modalRider && (
        <RiderDetailModal
          rider={modalRider}
          onClose={() => setModalRider(null)}
          onFocusMap={(id) => {
            setSelectedRiderId(id);
            setMobileTab('map');
          }}
        />
      )}

      {/* Share QR Modal */}
      <ShareQrModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
      />
    </div>
  );
}
