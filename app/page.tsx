"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { useEspNowSimulator } from "@/hooks/useEspNowSimulator";
import BedCard from "@/components/BedCard";
import NetworkCanvas from "@/components/NetworkCanvas";
import MasterDashboard from "@/components/MasterDashboard";
import HardwareModal from "@/components/HardwareModal";

export default function Home() {
  const { beds, masterRecords, log, distance, setDistance, pings, simulateDrop, resetAll } =
    useEspNowSimulator();
  const [hwOpen, setHwOpen] = useState(false);

  // Interference label based on distance
  const interferenceLabel = () => {
    if (distance <= 30) return { text: "Excellent", color: "text-emerald-400" };
    if (distance <= 70) return { text: "Good", color: "text-green-400" };
    if (distance <= 120) return { text: "Moderate", color: "text-yellow-400" };
    if (distance <= 160) return { text: "Poor", color: "text-orange-400" };
    return { text: "Critical", color: "text-red-400" };
  };
  const label = interferenceLabel();
  const pktLossPct = Math.min(
    95,
    distance <= 50
      ? Math.round(distance * 0.1)
      : distance <= 120
      ? Math.round(5 + ((distance - 50) / 70) * 35)
      : Math.round(40 + ((distance - 120) / 80) * 55)
  );
  const handleSimulate = (bedId: number) => simulateDrop(bedId);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* ── Top Nav ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="flex flex-col items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 to-indigo-600 shadow-lg shadow-cyan-900/30">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a10 10 0 0 1 10 10" />
                <path d="M12 6v6l4 2" />
                <circle cx="12" cy="12" r="2" fill="white" />
              </svg>
            </div>
            <div>
              <h1 className="text-sm font-bold text-white tracking-wide leading-none">IV Drip Monitor</h1>
              <p className="text-[10px] text-slate-500 leading-none mt-0.5">Multi-Node ESP-NOW Simulation</p>
            </div>
          </div>

          {/* Nav Actions */}
          <div className="flex items-center gap-3">
            <button
              onClick={resetAll}
              className="text-xs text-slate-400 hover:text-slate-200 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 transition-all"
            >
              ↺ Reset
            </button>
            <button
              onClick={() => setHwOpen(true)}
              className="flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-lg shadow-indigo-900/40 transition-all"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <rect x="2" y="3" width="20" height="14" rx="2" />
                <path d="M8 21h8M12 17v4" />
              </svg>
              Get ESP32 Code
            </button>
          </div>
        </div>
      </header>

      {/* ── Main Content ─────────────────────────────────────── */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex flex-col gap-6">

        {/* ── Distance / Interference Slider ────────────────── */}
        <div className="rounded-2xl border border-slate-700/50 bg-slate-900/60 backdrop-blur px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-300 tracking-wide">
                📶 Network Interference Simulation
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Simulates distance / obstacles between bed nodes and master
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <span className={`text-base font-bold font-mono ${label.color}`}>
                  {label.text}
                </span>
                <p className="text-[10px] text-slate-500">Signal Quality</p>
              </div>
              <div className="text-right">
                <span className="text-base font-bold font-mono text-white">{distance}m</span>
                <p className="text-[10px] text-slate-500">Distance</p>
              </div>
              <div className="text-right">
                <span className={`text-base font-bold font-mono ${pktLossPct < 10 ? "text-emerald-400" : pktLossPct < 30 ? "text-yellow-400" : "text-red-400"}`}>
                  ~{pktLossPct}%
                </span>
                <p className="text-[10px] text-slate-500">Pkt Loss</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-[10px] text-slate-600 font-mono shrink-0">0m</span>
            <input
              type="range"
              min={0}
              max={200}
              value={distance}
              onChange={(e) => setDistance(Number(e.target.value))}
              className="flex-1 h-2 appearance-none rounded-full cursor-pointer accent-cyan-500
                [&::-webkit-slider-runnable-track]:bg-gradient-to-r
                [&::-webkit-slider-runnable-track]:from-emerald-500
                [&::-webkit-slider-runnable-track]:via-yellow-500
                [&::-webkit-slider-runnable-track]:to-red-500
                [&::-webkit-slider-runnable-track]:rounded-full"
            />
            <span className="text-[10px] text-slate-600 font-mono shrink-0">200m</span>
          </div>
          {/* Distance tick marks */}
          <div className="flex justify-between mt-1 px-5">
            {["No loss", "5%", "20%", "40%", "95%"].map((t) => (
              <span key={t} className="text-[9px] text-slate-600">{t}</span>
            ))}
          </div>
        </div>

        {/* ── Network Canvas ────────────────────────────────── */}
        <NetworkCanvas pings={pings} />

        {/* ── Lower Grid: Beds + Master ─────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Bed Cards */}
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-4">
            {beds.map((bed) => (
              <BedCard
                key={bed.id}
                bed={bed}
                onSimulateDrop={handleSimulate}
                active={pings.some((p) => p.bedId === bed.id && p.status === "flying")}
              />
            ))}
          </div>

          {/* Master Dashboard */}
          <div className="lg:col-span-3 rounded-2xl border border-indigo-800/30 bg-slate-900/60 backdrop-blur-md p-5 shadow-xl shadow-black/30">
            <MasterDashboard records={masterRecords} log={log} />
          </div>
        </div>

        {/* Keyboard shortcut hint */}
        <p className="text-[10px] text-center text-slate-700">
          Click <strong className="text-slate-500">Simulate Drop</strong> on any bed card to send an ESP-NOW packet · Adjust slider to simulate distance / interference
        </p>
      </main>

      {/* ── Footer ───────────────────────────────────────────── */}
      <footer className="border-t border-slate-800 py-3 text-center text-[10px] text-slate-700">
        Multi-Node Smart IV Drip Monitoring System · ESP-NOW Browser Simulation · BMU IoT Project
      </footer>

      {/* ── Hardware Modal ────────────────────────────────────── */}
      <HardwareModal open={hwOpen} onClose={() => setHwOpen(false)} />
    </div>
  );
}
