"use client";
import { motion, AnimatePresence } from "framer-motion";
import { BedNode, PacketStatus } from "@/hooks/useEspNowSimulator";
import { computeRoute, hopLabel, hopColor } from "@/lib/routing";

interface BedCardProps {
  bed: BedNode;
  active: boolean;
  allBeds: BedNode[];
  onStart:  (id: number) => void;
  onStop:   (id: number) => void;
  onSetDripsPerMin: (id: number, rate: number) => void;
  onRemove: (id: number) => void;
}

const pktColors: Record<PacketStatus, string> = {
  idle:    "text-gray-400",
  sending: "text-amber-600",
  success: "text-green-600",
  failed:  "text-red-600",
};
const pktLabel: Record<PacketStatus, string> = {
  idle: "Idle", sending: "TX…", success: "OK", failed: "Lost",
};

function fmtTime(drops: number, cap: number, dpm: number) {
  if (!dpm) return "—";
  const rem = Math.max(0, cap - drops);
  if (!rem) return "—";
  const s = Math.round((rem / dpm) * 60);
  return `${Math.floor(s/60).toString().padStart(2,"0")}:${(s%60).toString().padStart(2,"0")}`;
}

export default function BedCard({
  bed, active, allBeds, onStart, onStop, onSetDripsPerMin, onRemove,
}: BedCardProps) {
  const others = allBeds.filter(b => b.id !== bed.id);
  const route  = computeRoute(bed.position, bed.id, others);
  const label  = hopLabel(route);
  const color  = hopColor(route);
  const pktLoss = bed.totalDropsSent > 0
    ? Math.round((bed.totalPacketsLost / bed.totalDropsSent) * 100) : 0;
  const fillPct = Math.min(100, Math.round((bed.drops / bed.capacity) * 100));
  const isMonitoring = bed.emptiedAt !== null && !bed.alarmFired;

  return (
    <motion.div layout
      className={`relative flex flex-col gap-3 rounded-xl border-2 bg-white p-5 shadow-sm transition-colors duration-300 ${
        bed.alarmFired  ? "border-red-500 shadow-red-100"
        : active        ? "border-green-400"
        : isMonitoring  ? "border-amber-400"
        : bed.isRunning ? "border-green-300"
        : "border-gray-200"
      }`}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.25 }}
    >
      {/* Remove button */}
      <button
        onClick={() => onRemove(bed.id)}
        className="absolute top-2 right-2 w-5 h-5 rounded-full bg-gray-100 hover:bg-red-100 hover:text-red-600 text-gray-400 text-xs flex items-center justify-center transition-colors"
        title="Remove bed"
      >×</button>

      {/* Header row */}
      <div className="flex items-start justify-between pr-5">
        <div>
          <h3 className="text-xs font-bold text-gray-800">{bed.name}</h3>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="font-mono text-[9px] text-gray-400">0x{bed.id.toString(16).padStart(2,"0").toUpperCase()}</span>
            {/* Hop badge */}
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded border"
              style={{ color, borderColor: color, background: color + "18" }}>
              {label}
            </span>
            {/* Pkt status */}
            <span className={`text-[9px] font-mono font-semibold ${pktColors[bed.lastPacketStatus]}`}>
              {pktLabel[bed.lastPacketStatus]}
            </span>
          </div>
        </div>
      </div>

      {/* Alarm / Monitor banner */}
      <AnimatePresence>
        {bed.alarmFired && (
          <motion.div key="alarm" initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }}
            className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-red-50 border border-red-300">
            <motion.span animate={{ scale: [1,1.3,1] }} transition={{ repeat: Infinity, duration: 0.9 }}>🚨</motion.span>
            <div>
              <p className="text-[10px] font-bold text-red-700">No Flow — Check Patient</p>
            </div>
          </motion.div>
        )}
        {isMonitoring && !bed.alarmFired && (
          <motion.div key="mon" initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }}
            className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-amber-50 border border-amber-300">
            <motion.span animate={{ opacity: [1,0.3,1] }} transition={{ repeat: Infinity, duration: 1.1 }}>⏳</motion.span>
            <p className="text-[10px] text-amber-700">Monitoring — alert in ~12s</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* IV Bag visual */}
      <div className="flex items-center gap-4">
        <IVBag filling={fillPct} active={active} lastStatus={bed.lastPacketStatus} drops={bed.drops} />
        <div className="flex-1 flex flex-col gap-2">
          {/* Fill bar */}
          <div>
            <div className="flex justify-between text-[9px] text-gray-400 mb-0.5">
              <span>Bag level</span><span>{100-fillPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-gray-100 border border-gray-200 overflow-hidden">
              <motion.div
                className={`h-full rounded-full ${fillPct<50?"bg-green-500":fillPct<80?"bg-amber-500":"bg-red-500"}`}
                animate={{ width: `${fillPct}%` }}
                transition={{ type:"spring", stiffness:60 }}
              />
            </div>
          </div>
          {/* Stats mini grid */}
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <MiniStat label="Drops" value={bed.drops} />
            <MiniStat label="d/min" value={bed.flowRate > 0 ? bed.flowRate : "—"} />
            <MiniStat label="Loss"  value={`${pktLoss}%`} red={pktLoss > 20} />
          </div>
          {/* Time + rate */}
          <div className="flex items-center justify-between text-[9px]">
            <span className="text-gray-400">⏱ {fmtTime(bed.drops, bed.capacity, bed.dripsPerMin)}</span>
            <span className="text-green-700 font-mono font-bold">{bed.dripsPerMin} d/min</span>
          </div>
        </div>
      </div>

      {/* Rate slider */}
      <input type="range" min={1} max={60} value={bed.dripsPerMin}
        disabled={bed.isRunning}
        onChange={e => onSetDripsPerMin(bed.id, Number(e.target.value))}
        className="w-full cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed" />

      {/* Start/Stop */}
      <button
        onClick={() => bed.isRunning ? onStop(bed.id) : onStart(bed.id)}
        disabled={bed.alarmFired || !route}
        className={`w-full py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all text-white ${
          !route         ? "bg-gray-300 cursor-not-allowed"
          : bed.alarmFired ? "bg-gray-300 cursor-not-allowed"
          : bed.isRunning  ? "bg-red-600 hover:bg-red-700"
          : "bg-green-600 hover:bg-green-700"
        }`}
      >
        {!route ? "No Route" : bed.alarmFired ? "Check Patient" : bed.isRunning ? "⏹ Stop" : "▶ Start Drip"}
      </button>
    </motion.div>
  );
}

function MiniStat({ label, value, red }: { label: string; value: string|number; red?: boolean }) {
  return (
    <div className="flex flex-col items-center bg-gray-50 border border-gray-200 rounded-xl py-1.5">
      <span className="text-[9px] text-gray-400 uppercase">{label}</span>
      <span className={`text-sm font-bold font-mono ${red ? "text-red-600" : "text-gray-800"}`}>{value}</span>
    </div>
  );
}

function IVBag({ filling, active, lastStatus, drops }: {
  filling: number; active: boolean; lastStatus: PacketStatus; drops: number;
}) {
  const fill = Math.max(4, 100 - filling);
  const ring = active ? "border-green-400"
    : lastStatus === "success" ? "border-green-500"
    : lastStatus === "failed"  ? "border-red-500"
    : "border-gray-300";
  const liq = fill > 50 ? "from-green-400/80 to-cyan-300/60"
    : fill > 20 ? "from-amber-400/80 to-yellow-300/60"
    : "from-red-400/80 to-orange-300/60";
  return (
    <div className="flex flex-col items-center gap-0.5 shrink-0">
      <div className={`relative w-14 h-18 rounded-xl border-2 ${ring} bg-gray-50 overflow-hidden transition-colors`}
        style={{ height: '72px', width: '56px' }}>
        <motion.div className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t ${liq}`}
          animate={{ height: `${fill}%` }} transition={{ type:"spring", stiffness:50 }}/>
        <div className="absolute top-1.5 left-2 w-2.5 h-6 bg-white/40 rounded-full"/>
        <AnimatePresence>
          {active && (
            <motion.div key="pulse" className="absolute inset-0 bg-green-300/15"
              initial={{ opacity: 0 }} animate={{ opacity: [0.2,0.7,0.2] }}
              exit={{ opacity: 0 }} transition={{ repeat: Infinity, duration: 0.5 }}/>
          )}
        </AnimatePresence>
        <div className="absolute bottom-1 right-1">
          <span className="text-[8px] font-mono text-white/80 bg-black/20 px-0.5 rounded">{drops}</span>
        </div>
      </div>
      <div className="w-px h-3 bg-gray-300"/>
      <div className="relative w-9 h-6 rounded-b-full rounded-t-sm border border-gray-300 bg-gray-50 overflow-hidden flex items-center justify-center">
        <AnimatePresence>
          {active && (
            <motion.div key={`d-${drops}`} className="absolute top-0 w-2.5 h-3 rounded-full bg-green-500"
              initial={{ y:-10, opacity:1 }} animate={{ y:16, opacity:0.7 }} exit={{ opacity:0 }}
              transition={{ duration: 0.4, ease:"easeIn" }}/>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
