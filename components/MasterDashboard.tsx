"use client";
import { motion, AnimatePresence } from "framer-motion";
import { BedNode, MasterRecord, LogEntry } from "@/hooks/useEspNowSimulator";
import { hopColorByCount } from "@/lib/routing";

interface MasterDashboardProps {
  records: Record<number, MasterRecord>;
  log: LogEntry[];
  beds: BedNode[];
}

function formatTime(drops: number, capacity: number, dripsPerMin: number): string {
  if (!dripsPerMin) return "—";
  const rem = Math.max(0, capacity - drops);
  if (rem === 0) return "done";
  const s = Math.round((rem / dripsPerMin) * 60);
  return `${Math.floor(s/60).toString().padStart(2,"0")}:${(s%60).toString().padStart(2,"0")}`;
}

export default function MasterDashboard({ records, log, beds }: MasterDashboardProps) {
  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex items-center gap-2">
        <div className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
        <h2 className="text-sm font-bold uppercase tracking-widest text-blue-700">Master Node — Received Data</h2>
      </div>

      {/* Per-bed cards — scrollable 3-col grid */}
      <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto scrollbar-thin pr-0.5">
        {beds.map((bed) => {
          const rec      = records[bed.id];
          const timeLeft = formatTime(bed.drops, bed.capacity, bed.dripsPerMin);
          const fillPct  = Math.min(100, Math.round((bed.drops / bed.capacity) * 100));
          const isMonitoring = bed.emptiedAt !== null && !bed.alarmFired;

          return (
            <motion.div
              key={bed.id}
              layout
              className={`rounded-xl border-2 p-3 flex flex-col gap-2 bg-white transition-colors duration-300 ${
                bed.alarmFired  ? "border-red-400 shadow-sm shadow-red-100"
                : isMonitoring  ? "border-amber-300"
                : rec           ? "border-green-300"
                : "border-gray-200"
              }`}
            >
              {/* Bed label + status dot */}
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Bed {bed.id}</span>
                <div className="flex items-center gap-1.5">
                  {bed.alarmFired && (
                    <motion.span animate={{ opacity:[1,0.3,1] }} transition={{ repeat:Infinity, duration:0.7 }} className="text-[11px]">🚨</motion.span>
                  )}
                  {isMonitoring && (
                    <motion.span animate={{ opacity:[1,0.3,1] }} transition={{ repeat:Infinity, duration:1.1 }} className="text-[11px]">⏳</motion.span>
                  )}
                  <span className={`w-2 h-2 rounded-full ${
                    bed.alarmFired ? "bg-red-500" : isMonitoring ? "bg-amber-400" : rec ? "bg-green-500 animate-pulse" : "bg-gray-300"
                  }`} />
                </div>
              </div>

              {rec ? (
                <>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold font-mono text-gray-900">{rec.drops}</span>
                    <span className="text-[9px] text-gray-400">drops rx</span>
                  </div>

                  {/* Mini fill bar */}
                  <div className="h-1.5 rounded-full bg-gray-100 border border-gray-200 overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${fillPct < 50 ? "bg-green-500" : fillPct < 80 ? "bg-amber-500" : "bg-red-500"}`}
                      animate={{ width: `${fillPct}%` }}
                      transition={{ type: "spring", stiffness: 60 }}
                    />
                  </div>

                  {/* Flow rate */}
                  <div className="flex items-baseline gap-1">
                    <span className="text-sm font-mono font-semibold text-green-700">
                      {rec.flowRate > 0 ? rec.flowRate : bed.dripsPerMin}
                    </span>
                    <span className="text-[9px] text-gray-400">d/min</span>
                  </div>

                  {/* Time + RSSI */}
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-gray-400">⏱ Left</span>
                    <span className={`text-[10px] font-mono font-bold ${bed.alarmFired ? "text-red-600" : "text-gray-700"}`}>
                      {timeLeft}
                    </span>
                  </div>
                  {/* Hops badge */}
                  {rec.hops !== undefined && (
                    <span className="text-[9px] font-bold px-1.5 rounded"
                      style={{ color: hopColorByCount(rec.hops), background: hopColorByCount(rec.hops) + "18" }}>
                      {rec.hops === 0 ? "Direct" : `${rec.hops}-hop`}
                    </span>
                  )}
                </>
              ) : (
                <p className="text-xs text-gray-400 italic mt-1">No signal</p>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Activity Log */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Network Activity Log</span>
          <span className="text-[10px] text-gray-400">({log.length})</span>
        </div>
        <div className="flex-1 overflow-y-auto rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-1 max-h-52 scrollbar-thin">
          <AnimatePresence initial={false}>
            {log.length === 0 ? (
              <p className="text-xs text-gray-400 italic text-center py-4">Awaiting packets…</p>
            ) : (
              log.map((entry) => (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.15 }}
                  className="flex items-start gap-2 text-[10px] font-mono"
                >
                  <span className="text-gray-400 shrink-0">{entry.timestamp}</span>
                  <span className={
                    entry.type === "success" ? "text-green-700"
                    : entry.type === "failure" ? "text-red-600"
                    : "text-amber-700 font-semibold"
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
