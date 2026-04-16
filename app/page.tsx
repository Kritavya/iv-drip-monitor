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
    <div className="min-h-screen bg-[#f4f6f8] text-gray-900 flex flex-col relative z-10">

      {/* ── Header ──────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b-2 border-gray-200 bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-600 flex items-center justify-center shadow-sm">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a10 10 0 0 1 10 10" /><path d="M12 6v6l4 2" /><circle cx="12" cy="12" r="2" fill="white" />
              </svg>
            </div>
            <div>
              <h1 className="text-sm font-bold text-gray-900 tracking-tight leading-none">IV Drip Monitor</h1>
              <p className="text-[10px] text-gray-400 mt-0.5 leading-none">Multi-Node ESP-NOW Simulation</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Speed */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">Speed</span>
              <div className="flex rounded-lg border-2 border-gray-200 overflow-hidden">
                {SPEED_OPTIONS.map((s) => (
                  <button key={s} onClick={() => setSpeedMultiplier(s as 1|2|5|10)}
                    className={`px-3 py-1.5 text-xs font-mono font-bold transition-all ${
                      speedMultiplier === s
                        ? "bg-blue-600 text-white"
                        : "bg-white text-gray-500 hover:text-gray-800"
                    }`}>
                    {s}×
                  </button>
                ))}
              </div>
            </div>

            {/* Alarm */}
            {anyAlarm && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 border-2 border-red-400">
                <span className="text-sm">🚨</span>
                <span className="text-xs font-bold text-red-700">Check Patient</span>
              </div>
            )}

            <button onClick={resetAll}
              className="text-xs font-medium text-gray-600 hover:text-gray-900 px-3 py-1.5 rounded-lg border-2 border-gray-200 hover:border-gray-400 bg-white transition-all">
              ↺ Reset All
            </button>

            <button onClick={() => setHwOpen(true)}
              className="flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" />
              </svg>
              Get ESP32 Code
            </button>
          </div>
        </div>
      </header>

      {/* ── Main ────────────────────────────────────────────── */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-5 py-6 flex flex-col gap-6">

        {/* Info bar */}
        <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-xl border border-gray-200 bg-white shadow-sm text-xs text-gray-500">
          <span className="flex items-center gap-1.5 font-semibold text-blue-700">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            {speedMultiplier}× Simulation Speed
          </span>
          <span className="text-gray-300">|</span>
          <span>Drag beds on canvas to change distance and packet loss</span>
          <span className="text-gray-300">|</span>
          <span>Alert fires <strong className="text-gray-700">~12 s</strong> after flow stops</span>
          <span className="text-gray-300">|</span>
          <span>200 drops per bag (internal)</span>
        </div>

        {/* Network canvas — bigger */}
        <NetworkCanvas beds={beds} pings={pings} onBedPositionChange={setBedPosition} />

        {/* Lower grid */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Bed cards — 3 vertically stacked, bigger */}
          <div className="lg:col-span-2 flex flex-col gap-5">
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

          {/* Master dashboard */}
          <div className="lg:col-span-3 rounded-2xl border-2 border-gray-200 bg-white shadow-sm p-6">
            <MasterDashboard records={masterRecords} log={log} beds={beds} />
          </div>
        </div>

        <p className="text-[10px] text-center text-gray-400">
          Start bed drip → adjust rate → drag closer/farther → use speed multiplier to fast-forward · Alert fires ~12 s after flow stops
        </p>
      </main>

      {/* ── Footer ──────────────────────────────────────────── */}
      <footer className="border-t border-gray-200 bg-white py-3 text-center text-[10px] text-gray-400">
        Multi-Node Smart IV Drip Monitoring System · ESP-NOW Browser Simulation · BMU IoT Project
      </footer>

      <HardwareModal open={hwOpen} onClose={() => setHwOpen(false)} />
    </div>
  );
}
