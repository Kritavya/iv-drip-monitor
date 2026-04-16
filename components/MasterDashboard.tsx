"use client";
import { motion, AnimatePresence } from "framer-motion";
import { BedNode, MasterRecord, LogEntry } from "@/hooks/useEspNowSimulator";

interface MasterDashboardProps {
  records: Record<number, MasterRecord>;
  log: LogEntry[];
  beds: BedNode[];
}

function formatTimeLeft(drops: number, capacity: number, dripsPerMin: number): string {
  if (!dripsPerMin) return "—";
  const remaining = Math.max(0, capacity - drops);
  if (remaining === 0) return "EMPTY";
  const totalSec = Math.round((remaining / dripsPerMin) * 60);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export default function MasterDashboard({ records, log, beds }: MasterDashboardProps) {
  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="w-3 h-3 rounded-full bg-indigo-400 animate-pulse" />
          <div className="absolute inset-0 w-3 h-3 rounded-full bg-indigo-400 animate-ping opacity-40" />
        </div>
        <h2 className="text-sm font-semibold uppercase tracking-widest text-indigo-300">
          Master Node — Received Data
        </h2>
      </div>

      {/* Bed Record Cards */}
      <div className="grid grid-cols-3 gap-3">
        {beds.map((bed) => {
          const rec = records[bed.id];
          const timeLeft = formatTimeLeft(bed.drops, bed.capacity, bed.dripsPerMin);
          const bagEmpty = bed.drops >= bed.capacity;
          const fillPct = Math.min(100, Math.round((bed.drops / bed.capacity) * 100));

          return (
            <motion.div
              key={bed.id}
              layout
              className={`rounded-xl border p-3 flex flex-col gap-1.5 transition-colors duration-500 ${
                bed.alarmFired
                  ? "border-red-500/50 bg-red-950/30"
                  : rec
                  ? "border-indigo-500/40 bg-indigo-950/40"
                  : "border-slate-700/30 bg-slate-900/30"
              }`}
            >
              {/* Bed header */}
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-widest text-slate-500">Bed {bed.id}</span>
                <div className="flex items-center gap-1">
                  {bed.alarmFired && (
                    <motion.span
                      animate={{ opacity: [1, 0.4, 1] }}
                      transition={{ repeat: Infinity, duration: 0.7 }}
                      className="text-[10px]"
                    >🚨</motion.span>
                  )}
                  <span className={`w-2 h-2 rounded-full ${
                    bed.alarmFired ? "bg-red-500" : rec ? "bg-emerald-400 animate-pulse" : "bg-slate-600"
                  }`} />
                </div>
              </div>

              {rec ? (
                <>
                  {/* Drops */}
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold font-mono text-white">{rec.drops}</span>
                    <span className="text-[9px] text-slate-500">/ {bed.capacity}</span>
                  </div>
                  <span className="text-[9px] text-slate-400">drops received</span>

                  {/* Bag level mini bar */}
                  <div className="h-1 rounded-full bg-slate-700 overflow-hidden mt-0.5">
                    <motion.div
                      className={`h-full rounded-full ${fillPct < 50 ? "bg-cyan-500" : fillPct < 80 ? "bg-yellow-500" : "bg-red-500"}`}
                      animate={{ width: `${fillPct}%` }}
                      transition={{ type: "spring", stiffness: 60 }}
                    />
                  </div>

                  {/* Flow rate */}
                  <div className="flex items-end gap-1 mt-1">
                    <span className="text-sm font-mono text-cyan-400 font-semibold">
                      {rec.flowRate > 0 ? rec.flowRate : bed.dripsPerMin}
                    </span>
                    <span className="text-[9px] text-slate-500 mb-0.5">d/min</span>
                  </div>

                  {/* Time to empty */}
                  <div className="flex items-center justify-between mt-0.5">
                    <span className="text-[9px] text-slate-500">⏱ Time left</span>
                    <span className={`text-[10px] font-mono font-bold ${bagEmpty ? "text-red-400" : "text-white"}`}>
                      {timeLeft}
                    </span>
                  </div>

                  {/* RSSI */}
                  <div className="text-[9px] text-slate-600 font-mono">RSSI {rec.rssi} dBm</div>
                </>
              ) : (
                <div className="text-xs text-slate-600 italic mt-1">No signal yet</div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Activity Log */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold">Network Activity Log</span>
          <span className="text-[10px] text-slate-600">({log.length})</span>
        </div>
        <div className="flex-1 overflow-y-auto rounded-xl border border-slate-700/40 bg-slate-950/60 p-3 space-y-1 max-h-52 scrollbar-thin">
          <AnimatePresence initial={false}>
            {log.length === 0 ? (
              <p className="text-xs text-slate-600 italic text-center py-4">Awaiting packets…</p>
            ) : (
              log.map((entry) => (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.18 }}
                  className="flex items-start gap-2 text-[10px] font-mono"
                >
                  <span className="text-slate-600 shrink-0">{entry.timestamp}</span>
                  <span className={
                    entry.type === "success" ? "text-emerald-400"
                    : entry.type === "failure" ? "text-red-400"
                    : "text-yellow-300"
                  }>
                    {entry.message}
                  </span>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
