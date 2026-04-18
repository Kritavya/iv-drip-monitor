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
    setBedPosition, addBed, removeBed, resetAll,
  } = useEspNowSimulator();

  const [hwOpen, setHwOpen] = useState(false);
  const anyAlarm = beds.some(b => b.alarmFired);

  return (
    <div className="min-h-screen bg-[#f4f6f8] text-gray-900 flex flex-col relative z-10">

      {/* ── Header ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b-2 border-gray-200 bg-white shadow-sm">
        <div className="max-w-screen-2xl mx-auto px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-green-600 flex items-center justify-center shadow-sm">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a10 10 0 0 1 10 10"/><path d="M12 6v6l4 2"/><circle cx="12" cy="12" r="2" fill="white"/>
              </svg>
            </div>
            <div>
              <h1 className="text-sm font-bold text-gray-900 leading-none">IV Drip Monitor</h1>
              <p className="text-[10px] text-gray-400 mt-0.5 leading-none">ESP-NOW Mesh · {beds.length} beds</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Speed */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">Speed</span>
              <div className="flex rounded-lg border-2 border-gray-200 overflow-hidden">
                {SPEED_OPTIONS.map(s => (
                  <button key={s} onClick={() => setSpeedMultiplier(s as 1|2|5|10)}
                    className={`px-3 py-1.5 text-xs font-mono font-bold transition-all ${
                      speedMultiplier === s ? "bg-blue-600 text-white" : "bg-white text-gray-500 hover:text-gray-800"
                    }`}>{s}×</button>
                ))}
              </div>
            </div>

            {/* Add bed */}
            <button onClick={() => addBed()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-green-50 border-2 border-green-400 text-green-700 hover:bg-green-100 transition-all">
              ＋ Add Bed
            </button>

            {/* Global alarm */}
            {anyAlarm && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 border-2 border-red-400 animate-pulse">
                <span>🚨</span>
                <span className="text-xs font-bold text-red-700">Check Patient</span>
              </div>
            )}

            <button onClick={resetAll}
              className="text-xs font-medium text-gray-600 px-3 py-1.5 rounded-lg border-2 border-gray-200 hover:border-gray-400 bg-white transition-all">
              ↺ Reset All
            </button>

            <button onClick={() => setHwOpen(true)}
              className="flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>
              </svg>
              ESP32 Code
            </button>
          </div>
        </div>
      </header>

      {/* ── Main ───────────────────────────────────────────── */}
      <main className="flex-1 max-w-screen-2xl mx-auto w-full px-5 py-5 flex flex-col gap-5">

        {/* Info bar */}
        <div className="flex flex-wrap items-center gap-3 px-4 py-2 rounded-xl border border-gray-200 bg-white shadow-sm text-xs text-gray-500">
          <span className="flex items-center gap-1.5 font-semibold text-blue-700">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"/>
            {speedMultiplier}× speed
          </span>
          <span className="text-gray-300">|</span>
          <span>Drag beds · hover node → <strong className="text-red-500">×</strong> to remove · drag <strong>🧩</strong> chip to add</span>
          <span className="text-gray-300">|</span>
          <span>Beds &gt;75m from master auto-route via nearest relay</span>
          <span className="text-gray-300">|</span>
          <span>Alert fires ~12s after flow stops</span>
        </div>

        {/* Network canvas — full width, grows with topology */}
        <NetworkCanvas
          beds={beds}
          pings={pings}
          onBedPositionChange={setBedPosition}
          onAddBed={addBed}
          onRemoveBed={removeBed}
        />

        {/* Lower section: bed cards (2-col scrollable) + master dashboard */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Bed cards — 2-column grid, scrollable */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
                Bed Nodes ({beds.length})
              </span>
              <button onClick={() => addBed()}
                className="text-[10px] text-green-700 border border-green-400 px-2 py-0.5 rounded hover:bg-green-50">
                ＋ Add
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 max-h-[68vh] overflow-y-auto pr-1 scrollbar-thin">
              {beds.map(bed => (
                <BedCard
                  key={bed.id}
                  bed={bed}
                  active={pings.some(p => p.bedId === bed.id && p.status === "flying")}
                  allBeds={beds}
                  onStart={startDrip}
                  onStop={stopDrip}
                  onSetDripsPerMin={setDripsPerMin}
                  onRemove={removeBed}
                />
              ))}
            </div>
          </div>

          {/* Master dashboard */}
          <div className="lg:col-span-3 rounded-2xl border-2 border-gray-200 bg-white shadow-sm p-5">
            <MasterDashboard records={masterRecords} log={log} beds={beds} />
          </div>
        </div>
      </main>

      <footer className="border-t border-gray-200 bg-white py-3 text-center text-[10px] text-gray-400">
        Multi-Node Smart IV Drip Monitor · ESP-NOW Mesh Simulation · BMU IoT Project
      </footer>

      <HardwareModal open={hwOpen} onClose={() => setHwOpen(false)} />
    </div>
  );
}
