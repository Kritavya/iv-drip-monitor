"use client";
import { motion, AnimatePresence } from "framer-motion";
import { BedNode, PacketStatus } from "@/hooks/useEspNowSimulator";
import { svgToMeters } from "@/lib/constants";

interface BedCardProps {
  bed: BedNode;
  active: boolean;
  onStart: (id: number) => void;
  onStop:  (id: number) => void;
  onSetDripsPerMin: (id: number, rate: number) => void;
}

const statusColors: Record<PacketStatus, string> = {
  idle:    "text-gray-400",
  sending: "text-amber-600",
  success: "text-green-600",
  failed:  "text-red-600",
};
const statusLabels: Record<PacketStatus, string> = {
  idle:    "Idle",
  sending: "TX…",
  success: "OK",
  failed:  "Lost",
};

function meterBadge(m: number) {
  if (m <= 40)  return { text: "text-green-700",  bg: "bg-green-50",  border: "border-green-200" };
  if (m <= 110) return { text: "text-amber-700",  bg: "bg-amber-50",  border: "border-amber-200" };
  if (m <= 160) return { text: "text-orange-700", bg: "bg-orange-50", border: "border-orange-200" };
  return           { text: "text-red-700",   bg: "bg-red-50",   border: "border-red-200"   };
}

function formatTime(drops: number, dripsPerMin: number, capacity: number): string {
  if (!dripsPerMin) return "—";
  const remaining = Math.max(0, capacity - drops);
  if (remaining === 0) return "—";
  const totalSec = Math.round((remaining / dripsPerMin) * 60);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export default function BedCard({ bed, active, onStart, onStop, onSetDripsPerMin }: BedCardProps) {
  const meters   = svgToMeters(bed.position);
  const mc       = meterBadge(meters);
  const pktLoss  = bed.totalDropsSent > 0 ? Math.round((bed.totalPacketsLost / bed.totalDropsSent) * 100) : 0;
  const fillPct  = Math.min(100, Math.round((bed.drops / bed.capacity) * 100));
  const timeLeft = formatTime(bed.drops, bed.dripsPerMin, bed.capacity);

  // Monitoring state: drip has stopped but alarm hasn't fired yet
  const isMonitoring = bed.emptiedAt !== null && !bed.alarmFired;

  return (
    <motion.div
      layout
      className={`relative flex flex-col gap-3 rounded-2xl border-2 bg-white p-4 shadow-sm transition-colors duration-300 ${
        bed.alarmFired  ? "border-red-500 shadow-red-100"
        : active        ? "border-green-400 shadow-green-50"
        : isMonitoring  ? "border-amber-400 shadow-amber-50"
        : bed.isRunning ? "border-green-300"
        : "border-gray-200"
      }`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      {/* 🚨 Alarm Banner */}
      <AnimatePresence>
        {bed.alarmFired && (
          <motion.div
            key="alarm"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-50 border border-red-300"
          >
            <motion.span animate={{ scale: [1, 1.25, 1] }} transition={{ repeat: Infinity, duration: 0.9 }}>
              🚨
            </motion.span>
            <div>
              <p className="text-xs font-bold text-red-700">No Flow Detected</p>
              <p className="text-[10px] text-red-500">IV may be empty — please check patient</p>
            </div>
          </motion.div>
        )}
        {isMonitoring && (
          <motion.div
            key="monitoring"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-300"
          >
            <motion.span animate={{ opacity: [1, 0.3, 1] }} transition={{ repeat: Infinity, duration: 1.1 }}>⏳</motion.span>
            <p className="text-[10px] text-amber-700 font-medium">Monitoring flow… alert in ~12s if no drop detected</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-gray-800 tracking-tight">{bed.name}</h3>
          <div className="flex items-center gap-2 mt-0.5">
            <p className="text-[10px] text-gray-400 font-mono">Node 0x0{bed.id}</p>
            <span className={`text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded border ${mc.text} ${mc.bg} ${mc.border}`}>
              📡 {meters} m
            </span>
          </div>
        </div>
        <span className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md border ${
          bed.lastPacketStatus === "success" ? "border-green-200 bg-green-50"
          : bed.lastPacketStatus === "failed"  ? "border-red-200 bg-red-50"
          : bed.lastPacketStatus === "sending" ? "border-amber-200 bg-amber-50"
          : "border-gray-200 bg-gray-50"
        } ${statusColors[bed.lastPacketStatus]}`}>
          {statusLabels[bed.lastPacketStatus]}
        </span>
      </div>

      {/* Bigger IV Drip */}
      <IVDripChamber drops={bed.drops} capacity={bed.capacity} sending={active} lastStatus={bed.lastPacketStatus} />

      {/* Bag fill bar */}
      <div>
        <div className="flex justify-between text-[9px] text-gray-400 mb-1">
          <span>Bag Level (est.)</span>
          <span>{100 - fillPct}% remaining</span>
        </div>
        <div className="h-2.5 rounded-full bg-gray-100 border border-gray-200 overflow-hidden">
          <motion.div
            className={`h-full rounded-full ${
              fillPct < 50 ? "bg-green-500" : fillPct < 80 ? "bg-amber-500" : "bg-red-500"
            }`}
            animate={{ width: `${fillPct}%` }}
            transition={{ type: "spring", stiffness: 60 }}
          />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Total Drops" value={bed.drops} />
        <Stat label="Flow Rate"   value={bed.flowRate > 0 ? bed.flowRate : "—"} unit="d/min" />
        <Stat label="Pkt Loss"    value={`${pktLoss}%`} red={pktLoss > 20} />
      </div>

      {/* Time remaining */}
      <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-gray-50 border border-gray-200">
        <span className="text-[10px] text-gray-500 font-medium">⏱ Est. Time Left</span>
        <span className="text-sm font-mono font-bold text-gray-800">{timeLeft}</span>
      </div>

      {/* Rate slider */}
      <div>
        <div className="flex justify-between text-[10px] mb-1">
          <span className="text-gray-500">Drip Rate</span>
          <span className="text-green-700 font-mono font-bold">{bed.dripsPerMin} d/min</span>
        </div>
        <input
          type="range" min={1} max={60} value={bed.dripsPerMin}
          disabled={bed.isRunning}
          onChange={(e) => onSetDripsPerMin(bed.id, Number(e.target.value))}
          className="w-full cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        />
        <div className="flex justify-between text-[9px] text-gray-400 mt-0.5"><span>1</span><span>30</span><span>60 d/min</span></div>
      </div>

      {/* Start / Stop */}
      <button
        onClick={() => bed.isRunning ? onStop(bed.id) : onStart(bed.id)}
        disabled={bed.alarmFired}
        className={`w-full py-3 rounded-xl font-semibold text-sm tracking-wide transition-all duration-200 shadow-sm ${
          bed.alarmFired      ? "bg-gray-100 text-gray-400 cursor-not-allowed"
          : bed.isRunning     ? "bg-red-600 hover:bg-red-700 text-white"
          : isMonitoring      ? "bg-amber-500 hover:bg-amber-600 text-white"
          : "bg-green-600 hover:bg-green-700 text-white"
        }`}
      >
        {bed.alarmFired ? "Check Patient" : bed.isRunning ? "⏹ Stop Drip" : "▶ Start Drip"}
      </button>
    </motion.div>
  );
}

function Stat({ label, value, unit, red }: { label: string; value: string | number; unit?: string; red?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-0.5 bg-gray-50 border border-gray-200 rounded-xl py-2 px-1">
      <span className="text-[8px] uppercase tracking-wide text-gray-400">{label}</span>
      <span className={`text-base font-bold font-mono ${red ? "text-red-600" : "text-gray-800"}`}>{value}</span>
      {unit && <span className="text-[9px] text-gray-400">{unit}</span>}
    </div>
  );
}

function IVDripChamber({ drops, capacity, sending, lastStatus }: {
  drops: number; capacity: number; sending: boolean; lastStatus: PacketStatus;
}) {
  const fill = Math.max(4, 100 - (drops / capacity) * 100);
  const ringColor =
    sending         ? "border-green-400"
    : lastStatus === "success" ? "border-green-500"
    : lastStatus === "failed"  ? "border-red-500"
    : "border-gray-300";
  const liquidColor = fill > 50 ? "from-green-400/80 to-cyan-400/60" : fill > 20 ? "from-amber-400/80 to-yellow-300/60" : "from-red-400/80 to-orange-300/60";

  return (
    <div className="flex flex-col items-center gap-1 select-none py-2">
      {/* Bag */}
      <div className={`relative w-20 h-24 rounded-2xl border-2 ${ringColor} bg-gray-50 overflow-hidden transition-colors duration-300 shadow-inner`}>
        <motion.div
          className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t ${liquidColor}`}
          animate={{ height: `${fill}%` }}
          transition={{ type: "spring", stiffness: 50 }}
        />
        {/* glare */}
        <div className="absolute top-1.5 left-2 w-3 h-8 bg-white/40 rounded-full" />
        <AnimatePresence>
          {sending && (
            <motion.div
              key="pulse"
              className="absolute inset-0 bg-green-400/10"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.2, 0.7, 0.2] }}
              exit={{ opacity: 0 }}
              transition={{ repeat: Infinity, duration: 0.5 }}
            />
          )}
        </AnimatePresence>
        {/* Drop count overlay */}
        <div className="absolute bottom-1 right-1">
          <span className="text-[8px] font-mono font-bold text-white/80 bg-black/20 px-1 rounded">{drops}</span>
        </div>
      </div>
      {/* Tube */}
      <div className="w-0.5 h-5 bg-gray-300" />
      {/* Chamber */}
      <div className="relative w-12 h-10 rounded-b-full rounded-t-sm border-2 border-gray-300 bg-gray-50 flex items-center justify-center overflow-hidden">
        <AnimatePresence>
          {sending && (
            <motion.div
              key={`drop-${drops}`}
              className="absolute top-0 w-2.5 h-3 rounded-full bg-green-500 shadow shadow-green-400"
              initial={{ y: -12, opacity: 1 }}
              animate={{ y: 18, opacity: 0.7 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: "easeIn" }}
            />
          )}
        </AnimatePresence>
      </div>
      {/* Needle */}
      <div className="w-0.5 h-3 bg-gray-300" />
      <div className="w-5 h-0.5 rounded bg-gray-400" />
    </div>
  );
}
