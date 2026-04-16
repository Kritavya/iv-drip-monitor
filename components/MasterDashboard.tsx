"use client";
import { motion, AnimatePresence } from "framer-motion";
import { MasterRecord, LogEntry } from "@/hooks/useEspNowSimulator";

interface MasterDashboardProps {
  records: Record<number, MasterRecord>;
  log: LogEntry[];
}

export default function MasterDashboard({ records, log }: MasterDashboardProps) {
  const hasRecords = Object.keys(records).length > 0;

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

      {/* Bed Records Grid */}
      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map((id) => {
          const rec = records[id];
          return (
            <motion.div
              key={id}
              layout
              className={`rounded-xl border p-3 flex flex-col gap-1.5 transition-colors duration-500 ${
                rec
                  ? "border-indigo-500/40 bg-indigo-950/40"
                  : "border-slate-700/30 bg-slate-900/30"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-widest text-slate-500">Bed {id}</span>
                <span className={`w-2 h-2 rounded-full ${rec ? "bg-emerald-400 animate-pulse" : "bg-slate-600"}`} />
              </div>
              {rec ? (
                <>
                  <div className="text-2xl font-bold font-mono text-white">{rec.drops}</div>
                  <div className="text-[10px] text-slate-400">Drops received</div>
                  <div className="flex items-end gap-1 mt-1">
                    <span className="text-sm font-mono text-cyan-400 font-semibold">{rec.flowRate}</span>
                    <span className="text-[9px] text-slate-500 mb-0.5">d/min</span>
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono">RSSI {rec.rssi} dBm</div>
                </>
              ) : (
                <div className="text-xs text-slate-600 italic mt-1">No signal</div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Activity Log */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold">Network Activity Log</span>
          <span className="text-[10px] text-slate-600">({log.length} entries)</span>
        </div>
        <div className="flex-1 overflow-y-auto rounded-xl border border-slate-700/40 bg-slate-950/60 p-3 space-y-1 max-h-48 scrollbar-thin">
          <AnimatePresence initial={false}>
            {log.length === 0 ? (
              <p className="text-xs text-slate-600 italic text-center py-4">
                Awaiting packets…
              </p>
            ) : (
              log.map((entry) => (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-start gap-2 text-[11px] font-mono"
                >
                  <span className="text-slate-600 shrink-0">{entry.timestamp}</span>
                  <span
                    className={
                      entry.type === "success"
                        ? "text-emerald-400"
                        : entry.type === "failure"
                        ? "text-red-400"
                        : "text-slate-400"
                    }
                  >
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
