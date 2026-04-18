"use client";
import { useRef, useCallback, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BedNode, PingAnimation } from "@/hooks/useEspNowSimulator";
import { MASTER_SVG, posDist } from "@/lib/constants";
import { computeRoute, hopColor } from "@/lib/routing";

interface NetworkCanvasProps {
  beds: BedNode[];
  pings: PingAnimation[];
  onBedPositionChange: (bedId: number, pos: { x: number; y: number }) => void;
  onAddBed: (pos: { x: number; y: number }) => void;
  onRemoveBed: (bedId: number) => void;
}

const R = 22; // bed node radius
const PADDING = 90;

/** Compute dynamic SVG viewBox from all node positions. */
function computeViewBox(beds: BedNode[]) {
  const xs = [MASTER_SVG.x, ...beds.map(b => b.position.x)];
  const ys = [MASTER_SVG.y, ...beds.map(b => b.position.y)];
  const minX = Math.min(...xs) - PADDING;
  const minY = Math.min(...ys) - PADDING;
  const maxX = Math.max(...xs) + PADDING;
  const maxY = Math.max(...ys) + PADDING;
  return { minX, minY, w: maxX - minX, h: maxY - minY };
}

export default function NetworkCanvas({
  beds, pings, onBedPositionChange, onAddBed, onRemoveBed,
}: NetworkCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef<{ bedId: number } | null>(null);
  const [hoveredBed, setHoveredBed] = useState<number | null>(null);
  const [showRanges, setShowRanges] = useState(false);

  // Palette drag state
  const paletteDragging = useRef(false);
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);

  const screenToSvg = useCallback((cx: number, cy: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const vb = computeViewBox(beds);
    return {
      x: vb.minX + ((cx - rect.left) / rect.width) * vb.w,
      y: vb.minY + ((cy - rect.top) / rect.height) * vb.h,
    };
  }, [beds]);

  // Bed drag
  const handleBedPointerDown = useCallback((e: React.PointerEvent, bedId: number) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = { bedId };
  }, []);
  const handleBedPointerMove = useCallback((e: React.PointerEvent, bedId: number) => {
    if (!draggingRef.current || draggingRef.current.bedId !== bedId) return;
    onBedPositionChange(bedId, screenToSvg(e.clientX, e.clientY));
  }, [screenToSvg, onBedPositionChange]);
  const handleBedPointerUp = useCallback(() => { draggingRef.current = null; }, []);

  // Palette drag — add new bed by dragging from the "+" chip onto canvas
  const handlePalettePointerDown = useCallback((e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    paletteDragging.current = true;
    setGhostPos({ x: e.clientX, y: e.clientY });
  }, []);
  const handlePalettePointerMove = useCallback((e: React.PointerEvent) => {
    if (!paletteDragging.current) return;
    setGhostPos({ x: e.clientX, y: e.clientY });
  }, []);
  const handlePalettePointerUp = useCallback((e: React.PointerEvent) => {
    if (!paletteDragging.current) return;
    paletteDragging.current = false;
    setGhostPos(null);
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (e.clientX >= rect.left && e.clientX <= rect.right &&
        e.clientY >= rect.top  && e.clientY <= rect.bottom) {
      onAddBed(screenToSvg(e.clientX, e.clientY));
    }
  }, [screenToSvg, onAddBed]);

  // Dynamic viewBox
  const vb = useMemo(() => computeViewBox(beds), [beds]);
  const aspectRatio = vb.w / vb.h;
  // SVG height adapts to content, capped between 380px and 680px
  const svgHeightPx = Math.min(680, Math.max(380, vb.h * 0.72));

  // Pre-compute static routes for drawing topology lines
  const staticRoutes = useMemo(() => beds.map(bed => ({
    bed,
    route: computeRoute(bed.position, bed.id, beds.filter(b => b.id !== bed.id)),
  })), [beds]);

  return (
    <div className="w-full rounded-2xl border-2 border-gray-200 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
            ESP-NOW Mesh Topology
          </span>
          <span className="text-[10px] text-gray-400">— drag beds to reposition · drag 🧩 chip onto canvas to add</span>
        </div>
        <div className="flex items-center gap-2">
          {/* Range rings toggle */}
          <button
            onClick={() => setShowRanges(r => !r)}
            className={`text-[10px] px-2.5 py-1 rounded border font-medium transition-all ${
              showRanges ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-500 border-gray-300"
            }`}
          >
            📡 Ranges
          </button>
          {/* Legend */}
          <div className="flex items-center gap-2 text-[9px] text-gray-500">
            {[["Direct","#16a34a"],["1-Hop","#2563eb"],["2-Hop","#7c3aed"],["3-Hop","#d97706"],["No Route","#dc2626"]].map(([l,c]) => (
              <span key={l} className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-0.5 rounded" style={{ background: c }} />
                {l}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Drag-from-palette chip */}
      <div className="px-5 py-2 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
        <span className="text-[10px] text-gray-400">Drag to add bed:</span>
        <span
          onPointerDown={handlePalettePointerDown}
          onPointerMove={handlePalettePointerMove}
          onPointerUp={handlePalettePointerUp}
          className="cursor-grab select-none px-3 py-1 rounded-lg border-2 border-dashed border-blue-400 text-blue-700 text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 transition-colors"
          style={{ touchAction: "none" }}
        >
          🧩 New Bed
        </span>
        <span className="text-[10px] text-gray-400 ml-2">Hover node → click <strong className="text-red-500">×</strong> to remove</span>
      </div>

      {/* Ghost drag indicator (fixed to screen) */}
      {ghostPos && (
        <div className="fixed pointer-events-none z-50 -translate-x-1/2 -translate-y-1/2 px-3 py-1 rounded-lg border-2 border-blue-500 bg-blue-600 text-white text-[11px] font-bold opacity-80"
          style={{ left: ghostPos.x, top: ghostPos.y }}>
          🏥 Drop here
        </div>
      )}

      {/* SVG Canvas */}
      <svg
        ref={svgRef}
        viewBox={`${vb.minX} ${vb.minY} ${vb.w} ${vb.h}`}
        style={{ width: "100%", height: `${svgHeightPx}px`, background: "#fafafa", touchAction: "none" }}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id="drop-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1" stdDeviation="2" floodColor="#00000015"/>
          </filter>
          <filter id="ping-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="b"/>
            <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
          <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill="#94a3b8"/>
          </marker>
        </defs>

        {/* ── Range rings (toggleable) ────────────────────── */}
        {showRanges && (
          <g opacity={0.12}>
            {/* Direct range ring around master */}
            <circle cx={MASTER_SVG.x} cy={MASTER_SVG.y} r={75 * (560/200)}
              fill="none" stroke="#16a34a" strokeWidth="1.5" strokeDasharray="4 3"/>
            {/* Hop range rings around each relay bed */}
            {beds.map(bed => (
              <circle key={`rng-${bed.id}`} cx={bed.position.x} cy={bed.position.y} r={110 * (560/200)}
                fill="none" stroke="#2563eb" strokeWidth="1" strokeDasharray="3 4"/>
            ))}
          </g>
        )}

        {/* ── Static topology path lines ──────────────────── */}
        {staticRoutes.map(({ bed, route }) => {
          if (!route) return null;
          const color = hopColor(route);
          const points = [bed.position, ...route];
          return (
            <g key={`topo-${bed.id}`}>
              {points.slice(0, -1).map((from, idx) => {
                const to = points[idx + 1];
                return (
                  <line key={idx}
                    x1={from.x} y1={from.y} x2={to.x} y2={to.y}
                    stroke={color} strokeWidth="1.5" strokeDasharray="5 4"
                    opacity={0.35}
                    markerEnd={idx === points.length - 2 ? "url(#arrow)" : undefined}
                  />
                );
              })}
              {/* Midpoint distance label on the first segment */}
              {(() => {
                const to = points[1];
                const mx = (bed.position.x + to.x) / 2;
                const my = (bed.position.y + to.y) / 2;
                const d = Math.round(posDist(bed.position, to));
                return (
                  <g>
                    <rect x={mx-14} y={my-8} width={28} height={14} rx={4} fill="white" opacity={0.85}/>
                    <text x={mx} y={my+1} textAnchor="middle" dominantBaseline="middle"
                      fill={color} fontSize={7.5} fontFamily="monospace" fontWeight="700">
                      {d}m
                    </text>
                  </g>
                );
              })()}
            </g>
          );
        })}

        {/* ── Draggable bed nodes ─────────────────────────── */}
        {beds.map(bed => {
          const route = staticRoutes.find(r => r.bed.id === bed.id)?.route ?? null;
          const color = hopColor(route);
          const isHov = hoveredBed === bed.id;
          return (
            <g key={`bed-${bed.id}`}
              style={{ cursor: "grab" }}
              onPointerDown={e => handleBedPointerDown(e, bed.id)}
              onPointerMove={e => handleBedPointerMove(e, bed.id)}
              onPointerUp={handleBedPointerUp}
              onPointerEnter={() => setHoveredBed(bed.id)}
              onPointerLeave={() => setHoveredBed(null)}
              filter="url(#drop-shadow)"
            >
              {/* Running pulse ring */}
              {bed.isRunning && (
                <circle cx={bed.position.x} cy={bed.position.y} r={R+6} fill="none" stroke="#16a34a" strokeWidth="1.5">
                  <animate attributeName="r"       values={`${R+4};${R+14};${R+4}`} dur="1.4s" repeatCount="indefinite"/>
                  <animate attributeName="opacity" values="0.5;0;0.5" dur="1.4s" repeatCount="indefinite"/>
                </circle>
              )}
              {/* Alarm ring */}
              {bed.alarmFired && (
                <circle cx={bed.position.x} cy={bed.position.y} r={R+5} fill="none" stroke="#dc2626" strokeWidth="2.5">
                  <animate attributeName="opacity" values="1;0.3;1" dur="0.8s" repeatCount="indefinite"/>
                </circle>
              )}
              <circle cx={bed.position.x} cy={bed.position.y} r={R}
                fill="white" stroke={bed.alarmFired ? "#dc2626" : color} strokeWidth="2.5"/>
              <text x={bed.position.x} y={bed.position.y+1}
                textAnchor="middle" dominantBaseline="middle"
                fill={bed.alarmFired ? "#dc2626" : "#1a2332"}
                fontSize={10} fontFamily="monospace" fontWeight="bold"
                style={{ pointerEvents: "none", userSelect: "none" }}>
                B{bed.id}
              </text>
              {/* Bed name below */}
              <text x={bed.position.x} y={bed.position.y + R + 11}
                textAnchor="middle" fill="#9ca3af" fontSize={7} fontFamily="sans-serif"
                style={{ pointerEvents: "none", userSelect: "none" }}>
                {bed.name}
              </text>

              {/* Hover ×  remove button */}
              {isHov && (
                <g onClick={e => { e.stopPropagation(); onRemoveBed(bed.id); }}
                  style={{ cursor: "pointer" }}>
                  <circle cx={bed.position.x+R-2} cy={bed.position.y-R+2} r={9} fill="#dc2626"/>
                  <text x={bed.position.x+R-2} y={bed.position.y-R+3}
                    textAnchor="middle" dominantBaseline="middle"
                    fill="white" fontSize={10} fontWeight="bold"
                    style={{ pointerEvents: "none", userSelect: "none" }}>×</text>
                </g>
              )}
            </g>
          );
        })}

        {/* ── Master node ─────────────────────────────────── */}
        <g filter="url(#drop-shadow)">
          <circle cx={MASTER_SVG.x} cy={MASTER_SVG.y} r={34}
            fill="white" stroke="#2563eb" strokeWidth="2.5"/>
          <circle cx={MASTER_SVG.x} cy={MASTER_SVG.y} r={26}
            fill="none" stroke="#93c5fd" strokeWidth="1" opacity={0.5}/>
          <text x={MASTER_SVG.x} y={MASTER_SVG.y-5}
            textAnchor="middle" dominantBaseline="middle"
            fill="#1d4ed8" fontSize={9} fontFamily="monospace" fontWeight="bold">MASTER</text>
          <text x={MASTER_SVG.x} y={MASTER_SVG.y+8}
            textAnchor="middle" dominantBaseline="middle"
            fill="#2563eb" fontSize={8} fontFamily="sans-serif">Node</text>
        </g>

        {/* ── Animated packet pings ───────────────────────── */}
        <AnimatePresence>
          {pings.map(ping => {
            const animPath = ping.failedAtHop !== null
              ? ping.fullPath.slice(0, ping.failedAtHop + 1)
              : ping.fullPath;
            const allPoints = [ping.sourcePos, ...animPath];
            const failPt = ping.status === "failed" ? animPath[animPath.length - 1] : null;
            const duration = allPoints.length * 0.68;

            if (ping.status === "flying" || ping.status === "failed" || ping.status === "success") {
              return (
                <g key={ping.id}>
                  {/* Relay hop labels along the path */}
                  {ping.fullPath.filter(p => p.relayId !== undefined).map((p, i) => (
                    <text key={i} x={p.x} y={p.y - R - 8}
                      textAnchor="middle" fill="#7c3aed" fontSize={7.5} fontFamily="monospace" fontWeight="bold"
                      style={{ pointerEvents: "none" }}>
                      Relay
                    </text>
                  ))}

                  {/* Flying dot (keyframe through all waypoints) */}
                  {ping.status === "flying" && (
                    <motion.circle
                      key={`fly-${ping.id}`}
                      r={7} fill={ping.hops === 0 ? "#16a34a" : ping.hops === 1 ? "#2563eb" : "#7c3aed"}
                      filter="url(#ping-glow)"
                      initial={{ cx: allPoints[0].x, cy: allPoints[0].y, opacity: 1 }}
                      animate={{
                        cx: allPoints.map(p => p.x),
                        cy: allPoints.map(p => p.y),
                      }}
                      exit={{ opacity: 0 }}
                      transition={{ duration, ease: "linear" }}
                    />
                  )}

                  {/* Success ring at master */}
                  {ping.status === "success" && (
                    <motion.circle
                      key={`ok-${ping.id}`}
                      cx={MASTER_SVG.x} cy={MASTER_SVG.y}
                      fill="none" stroke="#16a34a" strokeWidth="2.5"
                      initial={{ r: 16, opacity: 0.9 }}
                      animate={{ r: 48, opacity: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.6 }}
                    />
                  )}

                  {/* Shatter at fail point */}
                  {ping.status === "failed" && failPt && (
                    <g key={`fail-${ping.id}`}>
                      {[0,60,120,180,240,300].map((angle, i) => {
                        const rad = (angle * Math.PI) / 180;
                        return (
                          <motion.circle key={i} r={4} fill="#dc2626"
                            initial={{ cx: failPt.x, cy: failPt.y, opacity: 1, r: 4 }}
                            animate={{ cx: failPt.x + Math.cos(rad)*24, cy: failPt.y + Math.sin(rad)*24, opacity: 0, r: 1 }}
                            transition={{ duration: 0.5 }}
                          />
                        );
                      })}
                      <motion.text x={failPt.x} y={failPt.y+1}
                        textAnchor="middle" dominantBaseline="middle"
                        fill="#dc2626" fontSize={14} fontWeight="bold"
                        initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.55 }}>
                        ✕
                      </motion.text>
                    </g>
                  )}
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
