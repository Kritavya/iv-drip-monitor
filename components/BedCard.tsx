"use client";
import { motion, AnimatePresence } from "framer-motion";
import { BedNode, PacketStatus } from "@/hooks/useEspNowSimulator";
import { svgToMeters } from "@/lib/constants";

interface BedCardProps {
  bed: BedNode;
  active: boolean; // packet in-flight
  onStart: (bedId: number) => void;
  onStop: (bedId: number) => void;
  onSetDripsPerMin: (bedId: number, rate: number) => void;
}

const statusColors: Record<PacketStatus, string> = {
  idle:    "text-slate-400",
  sending: "text-yellow-400",
  success: "text-emerald-400",
  failed:  "text-red-400",
};
const statusLabels: Record<PacketStatus, string> = {
  idle:    "Idle",
  sending: "TX…",
  success: "Delivered",
  failed:  "Pkt Lost",
};

function formatTimeLeft(drops: number, capacity: number, dripsPerMin: number): string {
  if (dripsPerMin === 0) return "∞";
  const remaining = Math.max(0, capacity - drops);
  const totalSec = Math.round((remaining / dripsPerMin) * 60);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

function meterColor(m: number) {
  if (m <= 40)  return { text: "text-emerald-400", bg: "bg-emerald-500/20", border: "border-emerald-500/40" };
  if (m <= 110) return { text: "text-yellow-400",  bg: "bg-yellow-500/20",  border: "border-yellow-500/40" };
  if (m <= 160) return { text: "text-orange-400",  bg: "bg-orange-500/20",  border: "border-orange-500/40" };
  return           { text: "text-red-400",    bg: "bg-red-500/20",    border: "border-red-500/40" };
}

export default function BedCard({ bed, active, onStart, onStop, onSetDripsPerMin }: BedCardProps) {
  const meters = svgToMeters(bed.position);
  const mc = meterColor(meters);
  const pktLoss = bed.totalDropsSent > 0
    ? Math.round((bed.totalPacketsLost / bed.totalDropsSent) * 100)
    : 0;
  const fillPct = Math.min(100, Math.round((bed.drops / bed.capacity) * 100));
  const timeLeft = formatTimeLeft(bed.drops, bed.capacity, bed.dripsPerMin);
  const bagEmpty = bed.drops >= bed.capacity;

  return (
    <motion.div
      layout
      className={`relative flex flex-col gap-3 rounded-2xl border backdrop-blur-md p-4 shadow-xl shadow-black/40 transition-colors duration-300 ${
        bed.alarmFired
          ? "border-red-500/60 bg-red-950/30"
          : active
          ? "border-cyan-500/60 bg-slate-900/90"
          : "border-slate-700/60 bg-slate-900/80"
      }`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* 🚨 Alarm Banner */}
      <AnimatePresence>
        {bed.alarmFired && (
          <motion.div
            key="alarm"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-500/20 border border-red-500/40"
          >
            <motion.span
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ repeat: Infinity, duration: 0.8 }}
              className="text-base"
            >🚨</motion.span>
            <div>
              <p className="text-xs font-bold text-red-300">IV Bag Empty</p>
              <p className="text-[10px] text-red-400/80">Please check patient</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-cyan-300 tracking-wide">{bed.name}</h3>
          <div className="flex items-center gap-2 mt-0.5">
            <p className="text-[10px] text-slate-500">Node 0x0{bed.id}</p>
            {/* Distance chip */}
            <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${mc.text} ${mc.bg} ${mc.border}`}>
              📡 {meters} m
            </span>
          </div>
        </div>
        {/* Packet status */}
        <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
          bed.lastPacketStatus === "success" ? "border-emerald-500/40 bg-emerald-500/10"
          : bed.lastPacketStatus === "failed"  ? "border-red-500/40 bg-red-500/10"
          : bed.lastPacketStatus === "sending" ? "border-yellow-500/40 bg-yellow-500/10"
          : "border-slate-600/40 bg-slate-800/50"
        } ${statusColors[bed.lastPacketStatus]}`}>
          {statusLabels[bed.lastPacketStatus]}
        </span>
      </div>

      {/* IV Bag + Chamber */}
      <IVDripChamber drops={bed.drops} capacity={bed.capacity} sending={active} lastStatus={bed.lastPacketStatus} />

      {/* Progress Bar */}
      <div>
        <div className="flex justify-between text-[9px] text-slate-500 mb-1">
          <span>IV Bag Level</span>
          <span className={bagEmpty ? "text-red-400 font-bold" : ""}>{100 - fillPct}% remaining</span>
        </div>
        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
          <motion.div
            className={`h-full rounded-full ${
              fillPct < 50 ? "bg-cyan-500" : fillPct < 80 ? "bg-yellow-500" : "bg-red-500"
            }`}
            animate={{ width: `${fillPct}%` }}
            transition={{ type: "spring", stiffness: 60 }}
          />
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Drops" value={`${bed.drops}/${bed.capacity}`} />
        <Stat label="Flow" value={bed.flowRate > 0 ? `${bed.flowRate}` : "—"} unit="d/min" />
        <Stat label="Pkt Loss" value={`${pktLoss}%`} highlight={pktLoss > 20} />
      </div>

      {/* Time Remaining */}
      <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800/50 border border-slate-700/40">
        <span className="text-[10px] text-slate-500 uppercase tracking-wider">⏱ Est. Time Left</span>
        <span className={`text-sm font-mono font-bold ${bagEmpty ? "text-red-400" : "text-white"}`}>
          {bagEmpty ? "EMPTY" : timeLeft}
        </span>
      </div>

      {/* Drip Rate Slider */}
      <div>
        <div className="flex justify-between text-[10px] mb-1">
          <span className="text-slate-500">Drip Rate</span>
          <span className="text-cyan-400 font-mono font-bold">{bed.dripsPerMin} d/min</span>
        </div>
        <input
          type="range"
          min={1} max={60}
          value={bed.dripsPerMin}
          disabled={bed.isRunning}
          onChange={(e) => onSetDripsPerMin(bed.id, Number(e.target.value))}
          className="w-full cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        />
        <div className="flex justify-between text-[9px] text-slate-700 mt-0.5">
          <span>1</span><span>30</span><span>60 d/min</span>
        </div>
      </div>

      {/* Start / Stop Button */}
      <button
        onClick={() => bed.isRunning ? onStop(bed.id) : onStart(bed.id)}
        disabled={bagEmpty}
        className={`w-full py-2.5 rounded-xl font-semibold text-sm tracking-wider transition-all duration-200 shadow-md text-white ${
          bagEmpty
            ? "bg-slate-700 cursor-not-allowed opacity-50"
            : bed.isRunning
            ? "bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 shadow-red-900/30"
            : "bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-cyan-900/30"
        }`}
      >
        {bed.isRunning ? "⏹ Stop Drip" : bagEmpty ? "Bag Empty" : "▶ Start Drip"}
      </button>
    </motion.div>
  );
}

function Stat({ label, value, unit, highlight }: { label: string; value: string | number; unit?: string; highlight?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-0.5 bg-slate-800/50 rounded-lg py-1.5 px-1">
      <span className="text-[9px] uppercase tracking-widest text-slate-500">{label}</span>
      <span className={`text-sm font-bold font-mono ${highlight ? "text-red-400" : "text-white"}`}>{value}</span>
      {unit && <span className="text-[9px] text-slate-500">{unit}</span>}
    </div>
  );
}

function IVDripChamber({ drops, capacity, sending, lastStatus }: {
  drops: number; capacity: number; sending: boolean; lastStatus: PacketStatus;
}) {
  const fill = Math.max(5, 100 - (drops / capacity) * 100);
  const ringColor = sending
    ? "border-cyan-400"
    : lastStatus === "success" ? "border-emerald-400"
    : lastStatus === "failed"  ? "border-red-500"
    : "border-slate-600";

  return (
    <div className="flex flex-col items-center gap-1 select-none py-1">
      {/* IV Bag */}
      <div className={`relative w-14 h-16 rounded-xl border-2 ${ringColor} bg-slate-800/60 overflow-hidden transition-colors duration-300`}>
        <motion.div
          className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-cyan-500/80 to-blue-400/40"
          animate={{ height: `${fill}%` }}
          transition={{ type: "spring", stiffness: 60 }}
        />
        <div className="absolute top-1 left-1 w-2.5 h-5 bg-white/10 rounded-full" />
        <AnimatePresence>
          {sending && (
            <motion.div
              key="pulse"
              className="absolute inset-0 bg-cyan-400/15"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.2, 0.6, 0.2] }}
              exit={{ opacity: 0 }}
              transition={{ repeat: Infinity, duration: 0.55 }}
            />
          )}
        </AnimatePresence>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-[9px] font-mono font-bold text-white/80 bg-slate-900/50 px-1 rounded">
            {drops}/{capacity}
          </span>
        </div>
      </div>

      {/* Tube */}
      <div className="w-px h-3 bg-slate-500" />

      {/* Drop chamber */}
      <div className="relative w-9 h-7 rounded-b-full rounded-t-sm border-2 border-slate-600 bg-slate-800/60 flex items-center justify-center overflow-hidden">
        <AnimatePresence>
          {sending && (
            <motion.div
              key={`drop-${drops}`}
              className="absolute top-0 w-2 h-2.5 rounded-full bg-cyan-400 shadow-md shadow-cyan-400"
              initial={{ y: -10, opacity: 1 }}
              animate={{ y: 14, opacity: 0.8 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: "easeIn" }}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Needle */}
      <div className="w-px h-2.5 bg-slate-500" />
      <div className="w-4 h-0.5 rounded bg-slate-600" />
    </div>
  );
}
