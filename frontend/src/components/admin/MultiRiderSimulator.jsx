import React from 'react';
import { Play, Pause, RotateCcw, Bot, Zap, FastForward } from 'lucide-react';

export default function MultiRiderSimulator({ simulation }) {
  if (!simulation) {
    return (
      <div className="p-6 bg-white border border-slate-200 rounded-2xl text-center text-slate-500 text-xs">
        Memuat modul simulator...
      </div>
    );
  }

  const {
    isRunning,
    botCount,
    setBotCount,
    speedMultiplier,
    setSpeedMultiplier,
    simBots = [],
    startSimulation,
    pauseSimulation,
    resetSimulation,
    toggleTestSOS,
    initBots
  } = simulation;

  return (
    <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-sky-600" />
            <h3 className="text-lg font-black font-heading text-slate-900">
              Simulator Multi-Rider ({simBots.length} Rider)
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Simulasi berjalan di latar belakang secara berkelanjutan ke seluruh peta, penonton, dan perangkat lain.
          </p>
        </div>

        {/* Play/Pause/Reset Action */}
        <div className="flex items-center gap-2">
          {!isRunning ? (
            <button
              onClick={startSimulation}
              className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold font-heading text-xs rounded-xl flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Jalankan Simulasi</span>
            </button>
          ) : (
            <button
              onClick={pauseSimulation}
              className="py-2.5 px-4 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold font-heading text-xs rounded-xl flex items-center gap-1.5 active:scale-95 transition-all shadow-sm"
            >
              <Pause className="w-4 h-4 fill-current" />
              <span>Jeda Simulasi</span>
            </button>
          )}

          <button
            onClick={resetSimulation}
            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl border border-slate-300 transition-all text-xs"
            title="Reset Posisi Awal"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Simulator Config Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
        {/* Bot Count */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-2 font-heading">
            Jumlah Rider Simulasi
          </label>
          <div className="flex gap-2">
            {[5, 10, 30].map((num) => (
              <button
                key={num}
                onClick={() => {
                  setBotCount(num);
                  initBots(num);
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-bold font-mono transition-all ${
                  botCount === num
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {num} Rider
              </button>
            ))}
          </div>
        </div>

        {/* Speed Multiplier */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-2 font-heading">
            Kecepatan Simulasi ({speedMultiplier}x)
          </label>
          <div className="flex gap-1.5">
            {[1, 2, 5, 10, 20].map((multiplier) => (
              <button
                key={multiplier}
                onClick={() => setSpeedMultiplier(multiplier)}
                className={`flex-1 py-2 rounded-lg text-xs font-bold font-mono transition-all ${
                  speedMultiplier === multiplier
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {multiplier}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bot List with Test SOS buttons */}
      <div>
        <div className="text-xs font-bold text-slate-700 font-heading mb-2">
          Daftar Rider Bot & Uji Tombol SOS
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
          {simBots.map((bot) => (
            <div
              key={bot.id}
              className={`p-2.5 rounded-xl border flex items-center justify-between text-xs font-mono transition-all ${
                bot.isSOS
                  ? 'bg-red-50 border-red-300 animate-pulse'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-6 h-6 rounded-md flex items-center justify-center font-bold text-[10px] text-slate-900 shrink-0 border border-black/10"
                  style={{ backgroundColor: bot.color }}
                >
                  #{bot.bib}
                </span>
                <div className="min-w-0">
                  <div className="font-sans font-bold text-slate-900 truncate">{bot.name}</div>
                  <div className="text-[10px] text-slate-500 font-mono">
                    {(bot.distanceTraveled || 0).toFixed(1)} km • {Math.round(bot.currentSpeed || 0)} km/h
                  </div>
                </div>
              </div>

              <button
                onClick={() => toggleTestSOS(bot.id)}
                className={`py-1 px-2 rounded-lg text-[10px] font-bold transition-all ${
                  bot.isSOS
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'bg-white hover:bg-red-50 text-slate-600 hover:text-red-600 border border-slate-200'
                }`}
              >
                {bot.isSOS ? 'Batalkan SOS' : '🚨 Tes SOS'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
