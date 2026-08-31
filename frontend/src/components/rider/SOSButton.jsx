import React, { useState, useEffect, useRef } from 'react';
import { AlertCircle, PhoneCall, Share2, X, AlertTriangle } from 'lucide-react';
import { audioAlert } from '../../utils/audioAlert';

export default function SOSButton({ rider, currentCoord, onTriggerSOS, isSOS = false }) {
  const [showModal, setShowModal] = useState(false);
  const [holding, setHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const holdTimerRef = useRef(null);

  // Handle Hold-to-activate 2 seconds
  const startHold = () => {
    if (isSOS) return; // If already SOS, tap to open modal to cancel or share
    setHolding(true);
    setHoldProgress(0);

    const startTime = Date.now();
    holdTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(100, (elapsed / 1800) * 100);
      setHoldProgress(progress);

      if (elapsed >= 1800) {
        clearInterval(holdTimerRef.current);
        setHolding(false);
        setHoldProgress(0);
        triggerEmergency(true);
      }
    }, 30);
  };

  const cancelHold = () => {
    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
    }
    setHolding(false);
    setHoldProgress(0);
  };

  const triggerEmergency = (sosState) => {
    if (sosState) {
      audioAlert.playSosSiren();
      if (navigator.vibrate) {
        navigator.vibrate([300, 100, 300, 100, 500]);
      }
    }
    onTriggerSOS(sosState);
    setShowModal(true);
  };

  const generateWhatsAppEmergencyUrl = () => {
    const lat = currentCoord?.lat || rider?.lat || 0;
    const lon = currentCoord?.lon || rider?.lon || 0;
    const mapsLink = `https://maps.google.com/?q=${lat},${lon}`;
    const text = encodeURIComponent(
      `🚨 *DARURAT CYCLOTRACK!*\n` +
      `Peserta: *${rider?.name || 'Rider'}* (BIB: *${rider?.bib || '-'}*)\n` +
      `Membutuhkan bantuan darurat / medis segera!\n\n` +
      `📍 *Titik Lokasi GPS:*\n${mapsLink}\n` +
      `🕒 *Waktu:* ${new Date().toLocaleTimeString('id-ID')}`
    );
    return `https://wa.me/?text=${text}`;
  };

  return (
    <>
      {/* SOS Trigger Button */}
      <button
        type="button"
        onMouseDown={startHold}
        onMouseUp={cancelHold}
        onMouseLeave={cancelHold}
        onTouchStart={startHold}
        onTouchEnd={cancelHold}
        onClick={() => {
          if (isSOS) setShowModal(true);
        }}
        className={`relative overflow-hidden w-full py-4 px-6 rounded-2xl font-heading font-black text-lg tracking-wider uppercase transition-all shadow-xl flex items-center justify-center gap-3 select-none active:scale-95 ${
          isSOS
            ? 'bg-red-600 text-white glow-sos'
            : 'bg-red-500/20 border-2 border-red-500/60 text-red-400 hover:bg-red-500/30'
        }`}
      >
        {/* Hold progress bar fill */}
        {holding && (
          <div
            className="absolute inset-0 bg-red-600/80 transition-all duration-75 z-0"
            style={{ width: `${holdProgress}%` }}
          />
        )}

        <div className="relative z-10 flex items-center gap-2">
          <AlertCircle className={`w-6 h-6 ${isSOS ? 'animate-spin' : holding ? 'animate-bounce' : ''}`} />
          <span>
            {isSOS
              ? '🚨 SOS AKTIF (KLIK UNTUK INFO)'
              : holding
              ? `TAHAN UNTUK DARURAT...`
              : 'TOMBOL DARURAT (SOS)'}
          </span>
        </div>
      </button>

      {/* Emergency Modal Info & WhatsApp direct sender */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="glass-panel border-red-500/50 max-w-sm w-full p-6 rounded-3xl text-center shadow-2xl relative">
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-2"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-16 h-16 bg-red-500/20 border-2 border-red-500 rounded-full flex items-center justify-center mx-auto mb-4 text-red-400 animate-pulse">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <h3 className="text-xl font-black font-heading text-red-400 uppercase tracking-wide">
              {isSOS ? 'Sinyal Darurat Dipancarkan!' : 'Konfirmasi Bantuan Darurat'}
            </h3>

            <p className="text-xs text-slate-300 mt-2 mb-6">
              Sinyal SOS Anda telah disiarkan ke dashboard panitia dan tim medis dengan koordinat GPS terkini.
            </p>

            <div className="flex flex-col gap-3">
              {/* WhatsApp Direct */}
              <a
                href={generateWhatsAppEmergencyUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95"
              >
                <Share2 className="w-4 h-4" />
                <span>Kirim Lokasi via WhatsApp Panitia</span>
              </a>

              {/* Cancel SOS */}
              {isSOS ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerEmergency(false);
                    setShowModal(false);
                  }}
                  className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl border border-slate-600 transition-all text-xs"
                >
                  Batalkan Status SOS (Kondisi Aman)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => triggerEmergency(true)}
                  className="w-full py-3 px-4 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl shadow-lg transition-all"
                >
                  Pancarkan Sinyal SOS Sekarang
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
