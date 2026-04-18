"use client";
import { useRef, useCallback, useState, useMemo, useEffect } from "react";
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

const R = 26; // bed node radius (larger)
const PADDING = 100;

function computeViewBox(beds: BedNode[]) {
  const xs = [MASTER_SVG.x, ...beds.map(b => b.position.x)];
  const ys = [MASTER_SVG.y, ...beds.map(b => b.position.y)];
  return {
    minX: Math.min(...xs) - PADDING,
    minY: Math.min(...ys) - PADDING,
    w:    Math.max(...xs) - Math.min(...xs) + PADDING * 2,
    h:    Math.max(...ys) - Math.min(...ys) + PADDING * 2,
  };
}

export default function NetworkCanvas({
  beds, pings, onBedPositionChange, onAddBed, onRemoveBed,
}: NetworkCanvasProps) {
  const svgRef       = useRef<SVGSVGElement>(null);
  const draggingRef  = useRef<{ bedId: number } | null>(null);
  const panStartRef  = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);
  const isPanningRef = useRef(false);

  const [hoveredBed,  setHoveredBed]  = useState<number | null>(null);
  const [showRanges,  setShowRanges]  = useState(false);
  const [zoom,        setZoom]        = useState(1);
  const [pan,         setPan]         = useState({ x: 0, y: 0 });

  // Palette drag
  const paletteDragging = useRef(false);
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);

  // ── Scroll-to-zoom (non-passive wheel) ─
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const handler = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.13 : 0.9;
      setZoom(prev => Math.max(0.15, Math.min(6, prev * factor)));
    };
    svg.addEventListener("wheel", handler, { passive: false });
    return () => svg.removeEventListener("wheel", handler);
  }, []);

  // ── Coordinate conversion (accounts for zoom + pan) ──
  const screenToSvg = useCallback((cx: number, cy: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const vb = computeViewBox(beds);
    const effW = vb.w / zoom;
    const effH = vb.h / zoom;
    const effMinX = vb.minX - pan.x / zoom;
    const effMinY = vb.minY - pan.y / zoom;
    return {
      x: effMinX + ((cx - rect.left) / rect.width)  * effW,
      y: effMinY + ((cy - rect.top)  / rect.height) * effH,
    };
  }, [beds, zoom, pan]);

  // ── Bed drag ─────────────────────────────────────────
  const handleBedPointerDown = useCallback((e: React.PointerEvent, bedId: number) => {
    e.stopPropagation();
    (e.currentTarget as SVGElement).setPointerCapture(e.pointerId);
    draggingRef.current = { bedId };
  }, []);
  const handleBedPointerMove = useCallback((e: React.PointerEvent, bedId: number) => {
    if (!draggingRef.current || draggingRef.current.bedId !== bedId) return;
    onBedPositionChange(bedId, screenToSvg(e.clientX, e.clientY));
  }, [screenToSvg, onBedPositionChange]);
  const handleBedPointerUp = useCallback(() => { draggingRef.current = null; }, []);

  // ── SVG background pan ───────────────────────────────
  const handleSvgPointerDown = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingRef.current || paletteDragging.current) return;
    (e.currentTarget as SVGElement).setPointerCapture(e.pointerId);
    isPanningRef.current = true;
    panStartRef.current  = { px: e.clientX, py: e.clientY, ox: pan.x, oy: pan.y };
  }, [pan]);
  const handleSvgPointerMove = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    if (!isPanningRef.current || !panStartRef.current || draggingRef.current) return;
    const dx = e.clientX - panStartRef.current.px;
    const dy = e.clientY - panStartRef.current.py;
    setPan({ x: panStartRef.current.ox + dx, y: panStartRef.current.oy + dy });
  }, []);
  const handleSvgPointerUp = useCallback(() => { isPanningRef.current = false; }, []);

  // ── Palette drag (add bed) ───────────────────────────
  const handlePalettePointerDown = useCallback((e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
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

  // ── Derived values ────────────────────────────────────
  const rawVB     = useMemo(() => computeViewBox(beds), [beds]);
  const svgHeight = Math.min(750, Math.max(460, rawVB.h * 0.78));

  // Apply zoom + pan to viewBox
  const effW    = rawVB.w / zoom;
  const effH    = rawVB.h / zoom;
  const effMinX = rawVB.minX - pan.x / zoom;
  const effMinY = rawVB.minY - pan.y / zoom;
  const viewBox = `${effMinX} ${effMinY} ${effW} ${effH}`;

  // Pre-compute static routes
  const staticRoutes = useMemo(() => beds.map(bed => ({
    bed,
    route: computeRoute(bed.position, bed.id, beds.filter(b => b.id !== bed.id)),
  })), [beds]);

  return (
    <div className="w-full rounded-2xl border-2 border-gray-200 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
          <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">ESP-NOW Mesh Topology</span>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {/* Zoom info */}
          <span className="text-[10px] text-gray-400">
            🖱 Scroll to zoom · Drag canvas to pan · {Math.round(zoom * 100)}%
          </span>
          {zoom !== 1 && (
            <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}
              className="text-[10px] px-2 py-0.5 rounded border border-gray-300 text-gray-500 hover:border-gray-500">
              Reset view
            </button>
          )}
          {/* Range rings */}
          <button onClick={() => setShowRanges(r => !r)}
            className={`text-[10px] px-2.5 py-1 rounded border font-medium transition-all ${
              showRanges ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-500 border-gray-300 hover:border-gray-500"
            }`}>
            📡 Ranges
          </button>
          {/* Legend */}
          <div className="flex items-center gap-2 text-[9px] text-gray-500">
            {[["Direct","#16a34a"],["1-Hop","#2563eb"],["2-Hop","#7c3aed"],["3+Hop","#d97706"],["No Route","#dc2626"]].map(([l,c]) => (
              <span key={l} className="flex items-center gap-1">
                <span className="inline-block w-3 h-0.5 rounded" style={{ background: c }} />{l}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Palette drag chip */}
      <div className="px-5 py-2 border-b border-gray-100 bg-gray-50 flex items-center gap-3">
        <span className="text-[11px] text-gray-400">Add bed:</span>
        <span
          onPointerDown={handlePalettePointerDown}
          onPointerMove={handlePalettePointerMove}
          onPointerUp={handlePalettePointerUp}
          className="cursor-grab select-none px-3 py-1.5 rounded-lg border-2 border-dashed border-blue-400 text-blue-700 text-xs font-semibold bg-blue-50 hover:bg-blue-100 transition-colors"
          style={{ touchAction: "none" }}
        >🧩 Drag onto canvas</span>
        <span className="text-[10px] text-gray-400">· Hover node → <strong className="text-red-500">×</strong> to remove · Drag to reposition</span>
      </div>

      {ghostPos && (
        <div className="fixed pointer-events-none z-50 -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg border-2 border-blue-500 bg-blue-600 text-white text-xs font-bold opacity-80"
          style={{ left: ghostPos.x, top: ghostPos.y }}>🏥 Drop here</div>
      )}

      {/* SVG canvas */}
      <svg
        ref={svgRef}
        viewBox={viewBox}
        style={{ width: "100%", height: `${svgHeight}px`, background: "#fafafa", touchAction: "none", cursor: isPanningRef.current ? "grabbing" : "default" }}
        xmlns="http://www.w3.org/2000/svg"
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
      >
        <defs>
          <filter id="ds" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1" stdDeviation="2.5" floodColor="#00000018"/>
          </filter>
          <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="b"/>
            <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
          <marker id="arrow" markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
            <path d="M0,0 L7,3.5 L0,7 Z" fill="#94a3b8"/>
          </marker>
        </defs>

        {/* Range rings */}
        {showRanges && (
          <g opacity={0.13}>
            <circle cx={MASTER_SVG.x} cy={MASTER_SVG.y} r={75 * (560/200)}
              fill="none" stroke="#16a34a" strokeWidth="2" strokeDasharray="5 4"/>
            {beds.map(bed => (
              <circle key={`rng-${bed.id}`} cx={bed.position.x} cy={bed.position.y} r={110 * (560/200)}
                fill="none" stroke="#2563eb" strokeWidth="1.5" strokeDasharray="4 5"/>
            ))}
          </g>
        )}

        {/* Static topology lines */}
        {staticRoutes.map(({ bed, route }) => {
          if (!route) return null;
          const color  = hopColor(route);
          const points = [bed.position, ...route];
          return (
            <g key={`topo-${bed.id}`}>
              {points.slice(0, -1).map((from, idx) => {
                const to   = points[idx + 1];
                const isLast = idx === points.length - 2;
                return (
                  <line key={idx}
                    x1={from.x} y1={from.y} x2={to.x} y2={to.y}
                    stroke={color} strokeWidth="2" strokeDasharray="6 5"
                    opacity={0.4}
                    markerEnd={isLast ? "url(#arrow)" : undefined}
                  />
                );
              })}
              {/* Distance on first segment */}
              {(() => {
                const to = points[1];
                const mx = (bed.position.x + to.x) / 2;
                const my = (bed.position.y + to.y) / 2;
                const d  = Math.round(posDist(bed.position, to));
                return (
                  <g>
                    <rect x={mx-16} y={my-9} width={32} height={16} rx={5} fill="white" opacity={0.9}/>
                    <text x={mx} y={my+1.5} textAnchor="middle" dominantBaseline="middle"
                      fill={color} fontSize={9} fontFamily="monospace" fontWeight="800">{d}m</text>
                  </g>
                );
              })()}
            </g>
          );
        })}

        {/* Bed nodes */}
        {beds.map(bed => {
          const route = staticRoutes.find(r => r.bed.id === bed.id)?.route ?? null;
          const color = hopColor(route);
          const isHov = hoveredBed === bed.id;
          return (
            <g key={`bed-${bed.id}`}>
              {/* Drag handle (outer g — captures drag, NOT the × click) */}
              <g
                style={{ cursor: isHov ? "default" : "grab" }}
                onPointerDown={e => handleBedPointerDown(e, bed.id)}
                onPointerMove={e => handleBedPointerMove(e, bed.id)}
                onPointerUp={handleBedPointerUp}
                onPointerEnter={() => setHoveredBed(bed.id)}
                onPointerLeave={() => setHoveredBed(null)}
                filter="url(#ds)"
              >
                {bed.isRunning && (
                  <circle cx={bed.position.x} cy={bed.position.y} r={R + 8} fill="none" stroke="#16a34a" strokeWidth="2">
                    <animate attributeName="r"       values={`${R+5};${R+18};${R+5}`} dur="1.5s" repeatCount="indefinite"/>
                    <animate attributeName="opacity" values="0.5;0;0.5" dur="1.5s" repeatCount="indefinite"/>
                  </circle>
                )}
                {bed.alarmFired && (
                  <circle cx={bed.position.x} cy={bed.position.y} r={R + 7} fill="none" stroke="#dc2626" strokeWidth="3">
                    <animate attributeName="opacity" values="1;0.2;1" dur="0.75s" repeatCount="indefinite"/>
                  </circle>
                )}
                <circle cx={bed.position.x} cy={bed.position.y} r={R}
                  fill="white" stroke={bed.alarmFired ? "#dc2626" : color} strokeWidth="3"/>
                <text x={bed.position.x} y={bed.position.y + 1}
                  textAnchor="middle" dominantBaseline="middle"
                  fill={bed.alarmFired ? "#dc2626" : "#1a2332"}
                  fontSize={12} fontFamily="monospace" fontWeight="bold"
                  style={{ pointerEvents: "none", userSelect: "none" }}>
                  B{bed.id}
                </text>
                <text x={bed.position.x} y={bed.position.y + R + 14}
                  textAnchor="middle" fill="#6b7280" fontSize={9} fontFamily="sans-serif"
                  style={{ pointerEvents: "none", userSelect: "none" }}>
                  {bed.name}
                </text>
              </g>

              {/* × remove button — separate g with stopPropagation on pointerDown */}
              {isHov && (
                <g
                  style={{ cursor: "pointer" }}
                  onPointerDown={e => { e.stopPropagation(); }}
                  onClick={e => { e.stopPropagation(); onRemoveBed(bed.id); }}
                  onPointerEnter={() => setHoveredBed(bed.id)}
                >
                  <circle cx={bed.position.x + R - 3} cy={bed.position.y - R + 3} r={11} fill="#dc2626"/>
                  <text x={bed.position.x + R - 3} y={bed.position.y - R + 4}
                    textAnchor="middle" dominantBaseline="middle"
                    fill="white" fontSize={13} fontWeight="bold"
                    style={{ pointerEvents: "none", userSelect: "none" }}>×</text>
                </g>
              )}
            </g>
          );
        })}

        {/* Master node */}
        <g filter="url(#ds)">
          <circle cx={MASTER_SVG.x} cy={MASTER_SVG.y} r={38} fill="white" stroke="#2563eb" strokeWidth="3"/>
          <circle cx={MASTER_SVG.x} cy={MASTER_SVG.y} r={30} fill="none" stroke="#93c5fd" strokeWidth="1.5" opacity={0.5}/>
          <text x={MASTER_SVG.x} y={MASTER_SVG.y - 6}
            textAnchor="middle" dominantBaseline="middle"
            fill="#1d4ed8" fontSize={11} fontFamily="monospace" fontWeight="bold">MASTER</text>
          <text x={MASTER_SVG.x} y={MASTER_SVG.y + 10}
            textAnchor="middle" dominantBaseline="middle"
            fill="#2563eb" fontSize={9} fontFamily="sans-serif">Node</text>
        </g>

        {/* Animated pings */}
        <AnimatePresence>
          {pings.map(ping => {
            const animPath  = ping.failedAtHop !== null
              ? ping.fullPath.slice(0, ping.failedAtHop + 1)
              : ping.fullPath;
            const allPoints = [ping.sourcePos, ...animPath];
            const failPt    = ping.status === "failed" ? animPath[animPath.length - 1] : null;
            const dur       = allPoints.length * 0.70;

            return (
              <g key={ping.id}>
                {/* Flying dot (keyframe through waypoints) */}
                {ping.status === "flying" && (
                  <motion.circle
                    r={9} filter="url(#glow)"
                    fill={ping.hops === 0 ? "#16a34a" : ping.hops === 1 ? "#2563eb" : "#7c3aed"}
                    initial={{ cx: allPoints[0].x, cy: allPoints[0].y, opacity: 1 }}
                    animate={{ cx: allPoints.map(p => p.x), cy: allPoints.map(p => p.y) }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: dur, ease: "linear" }}
                  />
                )}
                {/* "Relay" labels on each relay waypoint while flying */}
                {ping.status === "flying" && ping.fullPath.filter(p => p.relayId !== undefined).map((p, i) => (
                  <text key={i} x={p.x} y={p.y - R - 10}
                    textAnchor="middle" fill="#7c3aed" fontSize={9} fontFamily="monospace" fontWeight="bold"
                    style={{ pointerEvents: "none" }}>relay</text>
                ))}
                {/* Success ring */}
                {ping.status === "success" && (
                  <motion.circle cx={MASTER_SVG.x} cy={MASTER_SVG.y}
                    fill="none" stroke="#16a34a" strokeWidth="3"
                    initial={{ r: 18, opacity: 0.9 }} animate={{ r: 55, opacity: 0 }}
                    exit={{ opacity: 0 }} transition={{ duration: 0.65 }}/>
                )}
                {/* Shatter at fail point */}
                {ping.status === "failed" && failPt && (
                  <g>
                    {[0,60,120,180,240,300].map((angle, i) => {
                      const rad = (angle * Math.PI) / 180;
                      return (
                        <motion.circle key={i} r={5} fill="#dc2626"
                          initial={{ cx: failPt.x, cy: failPt.y, opacity: 1, r: 5 }}
                          animate={{ cx: failPt.x + Math.cos(rad)*28, cy: failPt.y + Math.sin(rad)*28, opacity: 0, r: 1.5 }}
                          transition={{ duration: 0.55 }}/>
                      );
                    })}
                    <motion.text x={failPt.x} y={failPt.y + 1}
                      textAnchor="middle" dominantBaseline="middle"
                      fill="#dc2626" fontSize={18} fontWeight="bold"
                      initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.6 }}>✕</motion.text>
                  </g>
                )}
              </g>
            );
          })}
        </AnimatePresence>
      </svg>
    </div>
  );
}
