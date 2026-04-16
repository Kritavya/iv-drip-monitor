"use client";
import { useState } from "react";
import { useEspNowSimulator } from "@/hooks/useEspNowSimulator";
import BedCard from "@/components/BedCard";
import NetworkCanvas from "@/components/NetworkCanvas";
import MasterDashboard from "@/components/MasterDashboard";
import HardwareModal from "@/components/HardwareModal";

const SPEED_OPTIONS = [1, 2, 5, 10] as const;

export default function Home() {
  const {
    beds, masterRecords, log, pings,
    speedMultiplier, setSpeedMultiplier,
    startDrip, stopDrip, setDripsPerMin,
    setBedPosition, resetAll,
  } = useEspNowSimulator();

  const [hwOpen, setHwOpen] = useState(false);

  const anyAlarm = beds.some((b) => b.alarmFired);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* ── Header ──────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 to-indigo-600 shadow-lg shadow-cyan-900/30">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a10 10 0 0 1 10 10" /><path d="M12 6v6l4 2" />
                <circle cx="12" cy="12" r="2" fill="white" />
              </svg>
            </div>
            <div>
              <h1 className="text-sm font-bold text-white tracking-wide leading-none">IV Drip Monitor</h1>
              <p className="text-[10px] text-slate-500 leading-none mt-0.5">Multi-Node ESP-NOW Simulation</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Speed Multiplier */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider shrink-0">Speed</span>
              <div className="flex rounded-lg border border-slate-700 overflow-hidden">
                {SPEED_OPTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => setSpeedMultiplier(s as 1 | 2 | 5 | 10)}
                    className={`px-2.5 py-1 text-xs font-mono font-semibold transition-all ${
                      speedMultiplier === s
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-900 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {s}×
                  </button>
                ))}
              </div>
            </div>

            {/* Alarm indicator */}
            {anyAlarm && (
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-500/20 border border-red-500/40 animate-pulse">
                <span className="text-sm">🚨</span>
                <span className="text-xs font-semibold text-red-300">Check Patient</span>
              </div>
            )}

            <button
              onClick={resetAll}
              className="text-xs text-slate-400 hover:text-slate-200 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 transition-all"
            >
              ↺ Reset All
            </button>

            <button
              onClick={() => setHwOpen(true)}
              className="flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-lg shadow-indigo-900/40 transition-all"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <rect x="2" y="3" width="20" height="14" rx="2" />
                <path d="M8 21h8M12 17v4" />
              </svg>
              Get ESP32 Code
            </button>
          </div>
        </div>
      </header>

      {/* ── Main ────────────────────────────────────────────── */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex flex-col gap-5">

        {/* Speed info bar */}
        <div className="flex items-center gap-3 px-4 py-2 rounded-xl border border-slate-700/40 bg-slate-900/50 text-xs text-slate-400">
          <span className="font-mono text-indigo-400 font-bold">{speedMultiplier}× Speed</span>
          <span className="text-slate-700">|</span>
          <span>Simulation runs {speedMultiplier}× faster than real-time</span>
          <span className="text-slate-700">|</span>
          <span>Drag bed nodes on the canvas to adjust distance &amp; packet loss</span>
          <span className="text-slate-700">|</span>
          <span>Capacity: <strong className="text-slate-300">200 drops</strong> per IV bag</span>
        </div>

        {/* Network Canvas — draggable beds */}
        <NetworkCanvas
          beds={beds}
          pings={pings}
          onBedPositionChange={setBedPosition}
        />

        {/* Lower grid: Bed Cards + Master */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Bed Cards */}
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4">
            {beds.map((bed) => (
              <BedCard
                key={bed.id}
                bed={bed}
                active={pings.some((p) => p.bedId === bed.id && p.status === "flying")}
                onStart={startDrip}
                onStop={stopDrip}
                onSetDripsPerMin={setDripsPerMin}
              />
            ))}
          </div>

          {/* Master Dashboard */}
          <div className="lg:col-span-3 rounded-2xl border border-indigo-800/30 bg-slate-900/60 backdrop-blur-md p-5 shadow-xl shadow-black/30">
            <MasterDashboard records={masterRecords} log={log} beds={beds} />
          </div>
        </div>

        <p className="text-[10px] text-center text-slate-700">
          Start a bed drip · adjust drip rate · drag beds closer/farther from master · use speed multiplier to fast-forward
        </p>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-3 text-center text-[10px] text-slate-700">
        Multi-Node Smart IV Drip Monitoring System · ESP-NOW Browser Simulation · BMU IoT Project
      </footer>

      <HardwareModal open={hwOpen} onClose={() => setHwOpen(false)} />
    </div>
  );
}
