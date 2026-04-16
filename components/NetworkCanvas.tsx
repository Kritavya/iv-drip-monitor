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

const RADIUS = 22;

function meterStroke(m: number) {
  if (m <= 40)  return "#16a34a"; // green
  if (m <= 110) return "#d97706"; // amber
  if (m <= 160) return "#ea580c"; // orange
  return "#dc2626";               // red
}

export default function NetworkCanvas({ beds, pings, onBedPositionChange }: NetworkCanvasProps) {
  const svgRef      = useRef<SVGSVGElement>(null);
  const draggingRef = useRef<{ bedId: number } | null>(null);

  const screenToSvg = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: Math.max(RADIUS, Math.min(SVG_W - RADIUS, ((clientX - rect.left) / rect.width)  * SVG_W)),
      y: Math.max(RADIUS, Math.min(SVG_H - RADIUS, ((clientY - rect.top)  / rect.height) * SVG_H)),
    };
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent, bedId: number) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = { bedId };
  }, []);
  const handlePointerMove = useCallback((e: React.PointerEvent, bedId: number) => {
    if (!draggingRef.current || draggingRef.current.bedId !== bedId) return;
    onBedPositionChange(bedId, screenToSvg(e.clientX, e.clientY));
  }, [screenToSvg, onBedPositionChange]);
  const handlePointerUp = useCallback(() => { draggingRef.current = null; }, []);

  return (
    <div className="w-full rounded-2xl border-2 border-gray-200 bg-white shadow-sm overflow-hidden">
      {/* Header bar */}
      <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">ESP-NOW Network Topology</span>
        </div>
        <span className="text-[10px] text-gray-400 italic">Drag bed nodes to adjust distance</span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        className="w-full h-52 md:h-80"
        xmlns="http://www.w3.org/2000/svg"
        style={{ touchAction: "none", background: "#fafafa" }}
      >
        <defs>
          <filter id="drop-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1" stdDeviation="2" floodColor="#00000018" />
          </filter>
        </defs>

        {/* Guide lines + distance labels */}
        {beds.map((bed) => {
          const m     = svgToMeters(bed.position);
          const color = meterStroke(m);
          const mx    = (bed.position.x + MASTER_SVG.x) / 2;
          const my    = (bed.position.y + MASTER_SVG.y) / 2;
          return (
            <g key={`line-${bed.id}`}>
              <line
                x1={bed.position.x + RADIUS} y1={bed.position.y}
                x2={MASTER_SVG.x - 36}       y2={MASTER_SVG.y}
                stroke={color} strokeWidth="1.5" strokeDasharray="6 4" opacity={0.5}
              />
              {/* Distance label */}
              <rect x={mx - 18} y={my - 9} width={36} height={16} rx={5} fill="white" stroke={color} strokeWidth="0.8" opacity={0.9} />
              <text x={mx} y={my + 1} textAnchor="middle" dominantBaseline="middle" fill={color} fontSize={8.5} fontFamily="monospace" fontWeight="700">
                {m} m
              </text>
            </g>
          );
        })}

        {/* Draggable Bed nodes */}
        {beds.map((bed) => {
          const m     = svgToMeters(bed.position);
          const color = meterStroke(m);
          return (
            <g
              key={`bed-${bed.id}`}
              style={{ cursor: "grab" }}
              onPointerDown={(e) => handlePointerDown(e, bed.id)}
              onPointerMove={(e) => handlePointerMove(e, bed.id)}
              onPointerUp={handlePointerUp}
              filter="url(#drop-shadow)"
            >
              {/* Running pulse */}
              {bed.isRunning && (
                <circle cx={bed.position.x} cy={bed.position.y} r={RADIUS + 6} fill="none" stroke="#16a34a" strokeWidth="1.5">
                  <animate attributeName="r"       values={`${RADIUS+4};${RADIUS+14};${RADIUS+4}`} dur="1.4s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.6;0;0.6" dur="1.4s" repeatCount="indefinite" />
                </circle>
              )}
              {/* Alarm ring */}
              {bed.alarmFired && (
                <circle cx={bed.position.x} cy={bed.position.y} r={RADIUS + 5} fill="none" stroke="#dc2626" strokeWidth="2.5">
                  <animate attributeName="opacity" values="1;0.3;1" dur="0.8s" repeatCount="indefinite" />
                </circle>
              )}
              <circle cx={bed.position.x} cy={bed.position.y} r={RADIUS} fill="white" stroke={bed.alarmFired ? "#dc2626" : color} strokeWidth="2.5" />
              <text x={bed.position.x} y={bed.position.y + 1} textAnchor="middle" dominantBaseline="middle"
                fill={bed.alarmFired ? "#dc2626" : "#1a2332"} fontSize={11} fontFamily="monospace" fontWeight="bold"
                style={{ pointerEvents: "none", userSelect: "none" }}>
                {bed.alarmFired ? "!" : `B${bed.id}`}
              </text>
              {/* Bed label below */}
              <text x={bed.position.x} y={bed.position.y + RADIUS + 11} textAnchor="middle"
                fill="#9ca3af" fontSize={7.5} fontFamily="sans-serif"
                style={{ pointerEvents: "none", userSelect: "none" }}>
                Bed {bed.id}
              </text>
            </g>
          );
        })}

        {/* Master node */}
        <g filter="url(#drop-shadow)">
          <circle cx={MASTER_SVG.x} cy={MASTER_SVG.y} r={34} fill="white" stroke="#2563eb" strokeWidth="2.5" />
          <circle cx={MASTER_SVG.x} cy={MASTER_SVG.y} r={28} fill="none"  stroke="#93c5fd" strokeWidth="1"   opacity={0.6} />
          <text x={MASTER_SVG.x} y={MASTER_SVG.y - 5} textAnchor="middle" dominantBaseline="middle" fill="#1d4ed8" fontSize={9} fontFamily="monospace" fontWeight="bold">
            MASTER
          </text>
          <text x={MASTER_SVG.x} y={MASTER_SVG.y + 8} textAnchor="middle" dominantBaseline="middle" fill="#2563eb" fontSize={8} fontFamily="sans-serif">
            Node
          </text>
        </g>

        {/* Animated pings */}
        <AnimatePresence>
          {pings.map((ping) => {
            const bed = beds.find((b) => b.id === ping.bedId);
            if (!bed) return null;
            const pos = bed.position;
            const dx  = MASTER_SVG.x - pos.x; const dy = MASTER_SVG.y - pos.y;
            const len = Math.sqrt(dx*dx + dy*dy);
            const nx  = dx/len; const ny = dy/len;
            const startX = pos.x + nx*(RADIUS+2); const startY = pos.y + ny*(RADIUS+2);
            const endX   = MASTER_SVG.x - nx*36;   const endY   = MASTER_SVG.y - ny*36;
            const sx     = startX + (endX-startX)*0.78; const sy = startY + (endY-startY)*0.78;

            if (ping.status === "flying") return (
              <motion.circle key={`f-${ping.id}`} r={7} fill="#16a34a"
                initial={{ cx: startX, cy: startY, opacity: 1 }}
                animate={{ cx: endX,   cy: endY,   opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8, ease: "easeInOut" }}
              />
            );
            if (ping.status === "success") return (
              <motion.circle key={`ok-${ping.id}`} cx={MASTER_SVG.x} cy={MASTER_SVG.y}
                fill="none" stroke="#16a34a" strokeWidth="2.5"
                initial={{ r: 16, opacity: 0.9 }} animate={{ r: 46, opacity: 0 }}
                exit={{ opacity: 0 }} transition={{ duration: 0.6 }}
              />
            );
            if (ping.status === "failed") return (
              <g key={`fail-${ping.id}`}>
                {[0,60,120,180,240,300].map((angle, i) => {
                  const rad = (angle*Math.PI)/180;
                  return (
                    <motion.circle key={i} r={3.5} fill="#dc2626"
                      initial={{ cx: sx, cy: sy, opacity: 1, r: 3.5 }}
                      animate={{ cx: sx+Math.cos(rad)*22, cy: sy+Math.sin(rad)*22, opacity: 0, r: 1 }}
                      transition={{ duration: 0.5 }}
                    />
                  );
                })}
                <motion.text x={sx} y={sy+1} textAnchor="middle" dominantBaseline="middle"
                  fill="#dc2626" fontSize={13} fontWeight="bold"
                  initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.55 }}>
                  ✕
                </motion.text>
              </g>
            );
            return null;
          })}
        </AnimatePresence>
      </svg>
    </div>
  );
}
