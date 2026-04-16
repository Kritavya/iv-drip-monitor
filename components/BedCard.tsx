"use client";
import { motion, AnimatePresence } from "framer-motion";
import { BedNode, PacketStatus } from "@/hooks/useEspNowSimulator";

interface BedCardProps {
  bed: BedNode;
  onSimulateDrop: (bedId: number) => void;
  active: boolean;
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
  failed:  "Packet Lost",
};

export default function BedCard({ bed, onSimulateDrop, active }: BedCardProps) {
  const pktLoss = bed.totalDropsSent > 0
    ? Math.round((bed.totalPacketsLost / bed.totalDropsSent) * 100)
    : 0;

  return (
    <motion.div
      layout
      className={`relative flex flex-col gap-4 rounded-2xl border backdrop-blur-md p-5 shadow-xl shadow-black/40 transition-colors duration-300 ${
        active
          ? "border-cyan-500/60 bg-slate-900/90 shadow-cyan-900/20"
          : "border-slate-700/60 bg-slate-900/80"
      }`}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-cyan-300 tracking-wide">{bed.name}</h3>
          <p className="text-xs text-slate-500 mt-0.5">Node ID: 0x0{bed.id}</p>
        </div>
        {/* Status badge */}
        <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full border ${
          bed.lastPacketStatus === "success"
            ? "border-emerald-500/40 bg-emerald-500/10"
            : bed.lastPacketStatus === "failed"
            ? "border-red-500/40 bg-red-500/10"
            : bed.lastPacketStatus === "sending"
            ? "border-yellow-500/40 bg-yellow-500/10"
            : "border-slate-600/40 bg-slate-800/50"
        } ${statusColors[bed.lastPacketStatus]}`}>
          {statusLabels[bed.lastPacketStatus]}
        </span>
      </div>

      {/* IV Drip Chamber — active (in-flight) drives the drop animation */}
      <IVDripChamber drops={bed.drops} sending={active} lastStatus={bed.lastPacketStatus} />

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Drops" value={bed.drops} unit="" />
        <Stat label="Flow" value={bed.flowRate > 0 ? bed.flowRate.toFixed(0) : "—"} unit="d/min" />
        <Stat label="Pkt Loss" value={`${pktLoss}%`} unit="" highlight={pktLoss > 20} />
      </div>

      {/* Simulate Drop Button */}
      <button
        onClick={() => onSimulateDrop(bed.id)}
        disabled={active}
        className="relative overflow-hidden group w-full py-2.5 rounded-xl font-semibold text-sm tracking-wider
          bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500
          disabled:from-slate-700 disabled:to-slate-700 disabled:cursor-not-allowed
          transition-all duration-200 shadow-md shadow-cyan-900/30 text-white"
      >
        <span className="relative z-10">⬤ Simulate Drop</span>
        <span className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
      </button>
    </motion.div>
  );
}

function Stat({ label, value, unit, highlight }: {
  label: string; value: string | number; unit: string; highlight?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 bg-slate-800/50 rounded-lg py-2 px-1">
      <span className="text-[10px] uppercase tracking-widest text-slate-500">{label}</span>
      <span className={`text-lg font-bold font-mono ${highlight ? "text-red-400" : "text-white"}`}>
        {value}
      </span>
      {unit && <span className="text-[9px] text-slate-500">{unit}</span>}
    </div>
  );
}

// ── Animated IV Drip Chamber ────────────────────────────────
function IVDripChamber({ drops, sending, lastStatus }: { drops: number; sending: boolean; lastStatus: PacketStatus }) {
  const fill = Math.max(20, 100 - drops * 2);
  const ringColor = sending
    ? "border-cyan-400"
    : lastStatus === "success"
    ? "border-emerald-400"
    : lastStatus === "failed"
    ? "border-red-500"
    : "border-slate-600";

  return (
    <div className="flex flex-col items-center gap-1 select-none py-2">
      {/* IV Bag */}
      <div className={`relative w-16 h-20 rounded-xl border-2 ${ringColor} bg-slate-800/60 overflow-hidden transition-colors duration-300`}>
        {/* Liquid fill */}
        <motion.div
          className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-cyan-500/70 to-blue-400/40"
          animate={{ height: `${fill}%` }}
          transition={{ type: "spring", stiffness: 80 }}
        />
        {/* Glare */}
        <div className="absolute top-1 left-1 w-3 h-6 bg-white/10 rounded-full" />
        {/* Sending pulse */}
        <AnimatePresence>
          {sending && (
            <motion.div
              key="pulse"
              className="absolute inset-0 bg-cyan-400/20"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.2, 0.6, 0.2] }}
              exit={{ opacity: 0 }}
              transition={{ repeat: Infinity, duration: 0.6 }}
            />
          )}
        </AnimatePresence>
        {/* Drop counter overlay */}
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-[10px] font-mono font-bold text-white/80 bg-slate-900/40 px-1 rounded">
            {drops}
          </span>
        </div>
      </div>

      {/* Tube */}
      <div className="w-px h-4 bg-slate-500" />

      {/* Drop chamber */}
      <div className="relative w-10 h-8 rounded-b-full rounded-t-sm border-2 border-slate-600 bg-slate-800/60 flex items-center justify-center overflow-hidden">
        <AnimatePresence>
          {sending && (
            <motion.div
              key={`drop-${drops}`}
              className="absolute top-0 w-2 h-2.5 rounded-full bg-cyan-400 shadow-cyan-400 shadow-md"
              initial={{ y: -12, opacity: 1, scale: 1 }}
              animate={{ y: 16, opacity: 1, scale: [1, 0.8, 1.2] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: "easeIn" }}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Needle line */}
      <div className="w-px h-3 bg-slate-500" />
      <div className="w-4 h-1 rounded bg-slate-600" />
    </div>
  );
}
