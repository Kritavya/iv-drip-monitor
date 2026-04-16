"use client";
import { motion, AnimatePresence } from "framer-motion";
import { PingAnimation } from "@/hooks/useEspNowSimulator";

interface NetworkCanvasProps {
  pings: PingAnimation[];
}

// Fixed 3-bed layout positions inside a 600×260 viewBox
const BEDS = [
  { id: 1, x: 70, y: 50 },
  { id: 2, x: 70, y: 130 },
  { id: 3, x: 70, y: 210 },
];
const MASTER = { x: 500, y: 130 };

export default function NetworkCanvas({ pings }: NetworkCanvasProps) {
  return (
    <div className="relative w-full rounded-2xl border border-slate-700/50 bg-slate-950/60 backdrop-blur-sm overflow-hidden shadow-xl">
      <div className="px-4 pt-3 pb-1 flex items-center justify-between">
        <span className="text-xs uppercase tracking-widest text-slate-500 font-semibold">
          ESP-NOW Network Topology
        </span>
        <span className="flex items-center gap-1.5 text-[10px] text-slate-500">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          Live
        </span>
      </div>

      <svg
        viewBox="0 0 600 260"
        className="w-full h-36 md:h-52"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="master-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Dashed guide lines */}
        {BEDS.map((bed) => (
          <line
            key={bed.id}
            x1={bed.x + 20}
            y1={bed.y}
            x2={MASTER.x - 28}
            y2={MASTER.y}
            stroke="#1e293b"
            strokeWidth="1.5"
            strokeDasharray="6 5"
          />
        ))}

        {/* Bed node labels */}
        {BEDS.map((bed) => (
          <g key={bed.id}>
            <circle cx={bed.x} cy={bed.y} r={20} fill="#0f172a" stroke="#22d3ee" strokeWidth="1.8" filter="url(#glow)" />
            <text x={bed.x} y={bed.y + 1} textAnchor="middle" dominantBaseline="middle" fill="#67e8f9" fontSize={11} fontFamily="monospace" fontWeight="bold">
              B{bed.id}
            </text>
          </g>
        ))}

        {/* Master node (double ring) */}
        <circle cx={MASTER.x} cy={MASTER.y} r={30} fill="#0f172a" stroke="#6366f1" strokeWidth="2" filter="url(#master-glow)" />
        <circle cx={MASTER.x} cy={MASTER.y} r={24} fill="#0f172a" stroke="#818cf8" strokeWidth="0.8" opacity={0.5} />
        <text x={MASTER.x} y={MASTER.y - 5} textAnchor="middle" dominantBaseline="middle" fill="#a5b4fc" fontSize={9} fontFamily="monospace" fontWeight="bold">
          MASTER
        </text>
        <text x={MASTER.x} y={MASTER.y + 8} textAnchor="middle" dominantBaseline="middle" fill="#6366f1" fontSize={8} fontFamily="monospace">
          Node
        </text>

        {/* Animated packet pings */}
        <AnimatePresence>
          {pings.map((ping) => {
            const bed = BEDS.find((b) => b.id === ping.bedId)!;
            const dx = MASTER.x - bed.x;
            const dy = MASTER.y - bed.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            const nx = dx / len;
            const ny = dy / len;
            const startX = bed.x + nx * 22;
            const startY = bed.y + ny * 22;
            const endX = MASTER.x - nx * 32;
            const endY = MASTER.y - ny * 32;

            if (ping.status === "flying") {
              return (
                <motion.circle
                  key={`fly-${ping.id}`}
                  r={6}
                  fill="#22d3ee"
                  filter="url(#glow)"
                  initial={{ cx: startX, cy: startY, opacity: 1, r: 6 }}
                  animate={{ cx: endX, cy: endY, opacity: 1, r: 6 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.82, ease: "easeInOut" }}
                />
              );
            }

            if (ping.status === "success") {
              return (
                <motion.circle
                  key={`ok-${ping.id}`}
                  cx={MASTER.x}
                  cy={MASTER.y}
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="2.5"
                  initial={{ r: 12, opacity: 0.9 }}
                  animate={{ r: 38, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.65 }}
                />
              );
            }

            if (ping.status === "failed") {
              // 6-fragment red shatter at midpoint before reaching master
              const shatterX = startX + (endX - startX) * 0.85;
              const shatterY = startY + (endY - startY) * 0.85;
              return (
                <g key={`fail-${ping.id}`}>
                  {[0, 60, 120, 180, 240, 300].map((angle, i) => {
                    const rad = (angle * Math.PI) / 180;
                    return (
                      <motion.circle
                        key={i}
                        r={3}
                        fill="#ef4444"
                        initial={{ cx: shatterX, cy: shatterY, opacity: 1, r: 3 }}
                        animate={{
                          cx: shatterX + Math.cos(rad) * 22,
                          cy: shatterY + Math.sin(rad) * 22,
                          opacity: 0,
                          r: 1.2,
                        }}
                        transition={{ duration: 0.55, ease: "easeOut" }}
                      />
                    );
                  })}
                  {/* Red X at fail point */}
                  <motion.text
                    x={shatterX}
                    y={shatterY + 1}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#ef4444"
                    fontSize={14}
                    fontWeight="bold"
                    initial={{ opacity: 1, scale: 1 }}
                    animate={{ opacity: 0, scale: 2 }}
                    transition={{ duration: 0.55 }}
                  >
                    ✕
                  </motion.text>
                </g>
              );
            }

            return null;
          })}
        </AnimatePresence>
      </svg>
    </div>
  );
}
