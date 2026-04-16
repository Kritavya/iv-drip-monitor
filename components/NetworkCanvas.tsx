"use client";
import { useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BedNode, PingAnimation } from "@/hooks/useEspNowSimulator";
import { MASTER_SVG, SVG_W, SVG_H, svgToMeters } from "@/lib/constants";

interface NetworkCanvasProps {
  beds: BedNode[];
  pings: PingAnimation[];
  onBedPositionChange: (bedId: number, pos: { x: number; y: number }) => void;
}

const RADIUS = 20;

function meterColor(m: number) {
  if (m <= 40)  return "#22c55e";  // green
  if (m <= 110) return "#eab308";  // yellow
  if (m <= 160) return "#f97316";  // orange
  return "#ef4444";                // red
}

function formatMeters(m: number) {
  return `${m} m`;
}

export default function NetworkCanvas({ beds, pings, onBedPositionChange }: NetworkCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef<{ bedId: number } | null>(null);

  // Convert screen coords → SVG viewBox coords
  const screenToSvg = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: Math.max(RADIUS, Math.min(SVG_W - RADIUS, ((clientX - rect.left) / rect.width) * SVG_W)),
      y: Math.max(RADIUS, Math.min(SVG_H - RADIUS, ((clientY - rect.top) / rect.height) * SVG_H)),
    };
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent, bedId: number) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = { bedId };
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent, bedId: number) => {
    if (!draggingRef.current || draggingRef.current.bedId !== bedId) return;
    const pos = screenToSvg(e.clientX, e.clientY);
    onBedPositionChange(bedId, pos);
  }, [screenToSvg, onBedPositionChange]);

  const handlePointerUp = useCallback(() => {
    draggingRef.current = null;
  }, []);

  return (
    <div className="relative w-full rounded-2xl border border-slate-700/50 bg-slate-950/60 backdrop-blur-sm overflow-hidden shadow-xl">
      {/* Header */}
      <div className="px-4 pt-3 pb-1 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs uppercase tracking-widest text-slate-500 font-semibold">
            ESP-NOW Network Topology
          </span>
          <span className="text-[9px] text-slate-600 italic">— drag beds to adjust distance</span>
        </div>
        <span className="flex items-center gap-1.5 text-[10px] text-slate-500">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          Live
        </span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        className="w-full h-40 md:h-56"
        xmlns="http://www.w3.org/2000/svg"
        style={{ touchAction: "none" }}
      >
        <defs>
          <filter id="glow">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <filter id="master-glow">
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* Guide lines + distance labels */}
        {beds.map((bed) => {
          const meters = svgToMeters(bed.position);
          const color = meterColor(meters);
          // Mid-point for label
          const mx = (bed.position.x + MASTER_SVG.x) / 2;
          const my = (bed.position.y + MASTER_SVG.y) / 2;
          return (
            <g key={`line-${bed.id}`}>
              <line
                x1={bed.position.x + RADIUS}
                y1={bed.position.y}
                x2={MASTER_SVG.x - 32}
                y2={MASTER_SVG.y}
                stroke={color}
                strokeWidth="1"
                strokeDasharray="5 4"
                opacity={0.35}
              />
              {/* Distance label */}
              <rect
                x={mx - 16} y={my - 8}
                width={32} height={14}
                rx={4}
                fill="#0f172a"
                opacity={0.8}
              />
              <text
                x={mx} y={my + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={color}
                fontSize={8}
                fontFamily="monospace"
                fontWeight="bold"
              >
                {formatMeters(meters)}
              </text>
            </g>
          );
        })}

        {/* Draggable Bed nodes */}
        {beds.map((bed) => {
          const meters = svgToMeters(bed.position);
          const color = meterColor(meters);
          const isRunning = bed.isRunning;
          return (
            <g
              key={`bed-${bed.id}`}
              style={{ cursor: "grab" }}
              onPointerDown={(e) => handlePointerDown(e, bed.id)}
              onPointerMove={(e) => handlePointerMove(e, bed.id)}
              onPointerUp={handlePointerUp}
            >
              {/* Running pulse ring */}
              {isRunning && (
                <circle
                  cx={bed.position.x}
                  cy={bed.position.y}
                  r={RADIUS + 6}
                  fill="none"
                  stroke={color}
                  strokeWidth="1"
                  opacity={0.4}
                >
                  <animate
                    attributeName="r"
                    values={`${RADIUS + 4};${RADIUS + 12};${RADIUS + 4}`}
                    dur="1.5s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.5;0;0.5"
                    dur="1.5s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}
              {/* Alarm ring */}
              {bed.alarmFired && (
                <circle
                  cx={bed.position.x}
                  cy={bed.position.y}
                  r={RADIUS + 4}
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="2"
                  opacity={0.7}
                />
              )}
              <circle
                cx={bed.position.x}
                cy={bed.position.y}
                r={RADIUS}
                fill="#0f172a"
                stroke={bed.alarmFired ? "#ef4444" : color}
                strokeWidth="2"
                filter="url(#glow)"
              />
              <text
                x={bed.position.x}
                y={bed.position.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={bed.alarmFired ? "#ef4444" : "#67e8f9"}
                fontSize={10}
                fontFamily="monospace"
                fontWeight="bold"
                style={{ pointerEvents: "none", userSelect: "none" }}
              >
                {bed.alarmFired ? "!" : `B${bed.id}`}
              </text>
            </g>
          );
        })}

        {/* Master node (fixed) */}
        <circle cx={MASTER_SVG.x} cy={MASTER_SVG.y} r={32} fill="#0f172a" stroke="#6366f1" strokeWidth="2" filter="url(#master-glow)" />
        <circle cx={MASTER_SVG.x} cy={MASTER_SVG.y} r={26} fill="#0f172a" stroke="#818cf8" strokeWidth="0.8" opacity={0.4} />
        <text x={MASTER_SVG.x} y={MASTER_SVG.y - 6} textAnchor="middle" dominantBaseline="middle" fill="#a5b4fc" fontSize={9} fontFamily="monospace" fontWeight="bold">
          MASTER
        </text>
        <text x={MASTER_SVG.x} y={MASTER_SVG.y + 7} textAnchor="middle" dominantBaseline="middle" fill="#6366f1" fontSize={8} fontFamily="monospace">
          Node
        </text>

        {/* Animated packet pings */}
        <AnimatePresence>
          {pings.map((ping) => {
            const bed = beds.find((b) => b.id === ping.bedId);
            if (!bed) return null;
            const pos = bed.position;
            const dx = MASTER_SVG.x - pos.x;
            const dy = MASTER_SVG.y - pos.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            const nx = dx / len; const ny = dy / len;
            const startX = pos.x + nx * (RADIUS + 2);
            const startY = pos.y + ny * (RADIUS + 2);
            const endX = MASTER_SVG.x - nx * 34;
            const endY = MASTER_SVG.y - ny * 34;
            const shatterX = startX + (endX - startX) * 0.8;
            const shatterY = startY + (endY - startY) * 0.8;

            if (ping.status === "flying") {
              return (
                <motion.circle
                  key={`fly-${ping.id}`}
                  r={6}
                  fill="#22d3ee"
                  filter="url(#glow)"
                  initial={{ cx: startX, cy: startY, opacity: 1 }}
                  animate={{ cx: endX, cy: endY, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.82, ease: "easeInOut" }}
                />
              );
            }
            if (ping.status === "success") {
              return (
                <motion.circle
                  key={`ok-${ping.id}`}
                  cx={MASTER_SVG.x} cy={MASTER_SVG.y}
                  fill="none" stroke="#22c55e" strokeWidth="2.5"
                  initial={{ r: 14, opacity: 0.9 }}
                  animate={{ r: 42, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.65 }}
                />
              );
            }
            if (ping.status === "failed") {
              return (
                <g key={`fail-${ping.id}`}>
                  {[0, 60, 120, 180, 240, 300].map((angle, i) => {
                    const rad = (angle * Math.PI) / 180;
                    return (
                      <motion.circle
                        key={i} r={3} fill="#ef4444"
                        initial={{ cx: shatterX, cy: shatterY, opacity: 1, r: 3 }}
                        animate={{ cx: shatterX + Math.cos(rad) * 24, cy: shatterY + Math.sin(rad) * 24, opacity: 0, r: 1 }}
                        transition={{ duration: 0.5, ease: "easeOut" }}
                      />
                    );
                  })}
                  <motion.text
                    x={shatterX} y={shatterY + 1}
                    textAnchor="middle" dominantBaseline="middle"
                    fill="#ef4444" fontSize={14} fontWeight="bold"
                    initial={{ opacity: 1 }}
                    animate={{ opacity: 0 }}
                    transition={{ duration: 0.6 }}
                  >✕</motion.text>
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
