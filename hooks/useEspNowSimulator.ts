import { useState, useCallback, useRef, useEffect } from "react";
import { CAPACITY, INITIAL_BED_POSITIONS, MASTER_SVG, posDist } from "@/lib/constants";
import { computeRoute, RoutePoint } from "@/lib/routing";

export type PacketStatus = "idle" | "sending" | "success" | "failed";

export interface BedNode {
  id: number;
  name: string;
  drops: number;
  capacity: number;
  dripsPerMin: number;
  flowRate: number;
  lastPacketStatus: PacketStatus;
  totalDropsSent: number;
  totalPacketsLost: number;
  isRunning: boolean;
  alarmFired: boolean;
  emptiedAt: number | null;
  position: { x: number; y: number };
}

export interface MasterRecord {
  bedId: number;
  drops: number;
  flowRate: number;
  rssi: number;
  timestamp: number;
  hops: number;
}

export interface LogEntry {
  id: number;
  timestamp: string;
  message: string;
  type: "success" | "failure" | "info";
}

export interface PingAnimation {
  id: number;
  bedId: number;
  sourcePos: { x: number; y: number };
  /** Full intended path (relay waypoints + master). */
  fullPath: RoutePoint[];
  /** Index in fullPath where packet fails; null = success. */
  failedAtHop: number | null;
  status: "flying" | "success" | "failed";
  hops: number;
}

// ── Alarm delay ────────────────────────────────────────────────
const ALARM_DELAY_MS = 12_000;

// ── Helpers ─────────────────────────────────────────────────────
function lossProb(meters: number): number {
  if (meters <= 50)  return meters * 0.001;
  if (meters <= 120) return 0.05 + ((meters - 50)  / 70) * 0.35;
  return 0.4 + ((meters - 120) / 80) * 0.55;
}
function rssiFor(meters: number) {
  return Math.round(-30 - 10 * 2.5 * Math.log10(Math.max(1, meters)));
}

// ── Initial beds factory ───────────────────────────────────────
function makeBed(id: number): BedNode {
  return {
    id,
    name: `Bed ${id}`,
    drops: 0, capacity: CAPACITY,
    dripsPerMin: 20, flowRate: 0,
    lastPacketStatus: "idle",
    totalDropsSent: 0, totalPacketsLost: 0,
    isRunning: false, alarmFired: false, emptiedAt: null,
    position: { ...(INITIAL_BED_POSITIONS[id] ?? { x: MASTER_SVG.x, y: MASTER_SVG.y }) },
  };
}
const makeBeds = () => Array.from({ length: 10 }, (_, i) => makeBed(i + 1));

// ── Hook ──────────────────────────────────────────────────────
export function useEspNowSimulator() {
  const [beds, setBeds] = useState<BedNode[]>(makeBeds);
  const [masterRecords, setMasterRecords] = useState<Record<number, MasterRecord>>({});
  const [log, setLog] = useState<LogEntry[]>([]);
  const [pings, setPings] = useState<PingAnimation[]>([]);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2 | 5 | 10>(1);

  const logIdRef    = useRef(0);
  const pingIdRef   = useRef(0);
  const nextBedId   = useRef(11);
  const bedsRef     = useRef(beds);
  const speedRef    = useRef(speedMultiplier);
  const lastDropRef = useRef<Record<number, number>>({});
  const dropWinRef  = useRef<Record<number, number[]>>({});

  useEffect(() => { bedsRef.current = beds; }, [beds]);
  useEffect(() => { speedRef.current = speedMultiplier; }, [speedMultiplier]);

  const addLog = useCallback((msg: string, type: LogEntry["type"]) => {
    const ts = new Date().toTimeString().slice(0, 8);
    setLog(prev => [{ id: logIdRef.current++, timestamp: ts, message: msg, type }, ...prev.slice(0, 79)]);
  }, []);
  const addLogRef = useRef(addLog);
  useEffect(() => { addLogRef.current = addLog; }, [addLog]);

  // ── Fire drop ─────────────────────────────────────────────
  const fireDrop = useCallback((bedId: number) => {
    const now = Date.now();
    const curBed = bedsRef.current.find(b => b.id === bedId);
    if (!curBed) return;

    // Rolling flow rate
    const wins = dropWinRef.current[bedId] ?? [];
    wins.push(now);
    if (wins.length > 6) wins.splice(0, wins.length - 6);
    dropWinRef.current[bedId] = wins;
    let flowRate = 0;
    if (wins.length >= 2) {
      const ints = wins.slice(1).map((t, i) => t - wins[i]);
      flowRate = Math.round(60000 / (ints.reduce((a, b) => a + b, 0) / ints.length));
    }

    // Compute route
    const otherBeds = bedsRef.current.filter(b => b.id !== bedId);
    const route = computeRoute(curBed.position, bedId, otherBeds);

    if (!route) {
      // No path — silent drop
      addLogRef.current(`[BED ${bedId}] ✗ NO ROUTE — too far from any relay`, "failure");
      setBeds(prev => prev.map(b => b.id === bedId ? { ...b, lastPacketStatus: "failed", totalDropsSent: b.totalDropsSent + 1, totalPacketsLost: b.totalPacketsLost + 1 } : b));
      return;
    }

    // Per-hop sampling — find first failing hop
    let failedAtHop: number | null = null;
    let prevPos = curBed.position;
    const hops = route.filter(r => r.relayId !== undefined).length;

    for (let i = 0; i < route.length; i++) {
      const d = posDist(prevPos, route[i]);
      if (Math.random() < lossProb(d)) { failedAtHop = i; break; }
      prevPos = route[i];
    }

    const success = failedAtHop === null;
    const animPath = failedAtHop !== null ? route.slice(0, failedAtHop + 1) : route;
    const finalDist = posDist(curBed.position, MASTER_SVG); // approximation
    const pingId = pingIdRef.current++;

    // Increment drops + bag check
    setBeds(prev => prev.map(b => {
      if (b.id !== bedId) return b;
      const newDrops = b.drops + 1;
      const depleted = newDrops >= b.capacity && b.emptiedAt === null;
      if (depleted) setTimeout(() => addLogRef.current(`[BED ${bedId}] Flow stopped — monitoring…`, "info"), 0);
      return {
        ...b, drops: newDrops, flowRate,
        lastPacketStatus: "sending",
        totalDropsSent: b.totalDropsSent + 1,
        isRunning: depleted ? false : b.isRunning,
        emptiedAt: depleted ? Date.now() : b.emptiedAt,
      };
    }));

    setPings(prev => [...prev, {
      id: pingId, bedId,
      sourcePos: { ...curBed.position },
      fullPath: route,
      failedAtHop,
      status: "flying",
      hops,
    }]);

    // Resolve after animation completes (~700 ms per hop)
    const animDur = (animPath.length + 1) * 700;
    setTimeout(() => {
      setBeds(prev => prev.map(b => b.id === bedId
        ? { ...b, lastPacketStatus: success ? "success" : "failed",
            totalPacketsLost: b.totalPacketsLost + (success ? 0 : 1) }
        : b
      ));

      if (success) {
        setMasterRecords(prev => ({
          ...prev,
          [bedId]: { bedId, drops: (prev[bedId]?.drops ?? 0) + 1, flowRate, rssi: rssiFor(finalDist), timestamp: Date.now(), hops },
        }));
        const b = bedsRef.current.find(x => x.id === bedId);
        const hopStr = hops === 0 ? "direct" : `${hops}-hop`;
        addLogRef.current(`[BED ${bedId}] ✓ OK (${hopStr}) — Drop #${b?.totalDropsSent ?? "?"}`, "success");
      } else {
        const relay = failedAtHop !== null && route[failedAtHop]?.relayId
          ? `@ relay BED ${route[failedAtHop].relayId}` : "";
        addLogRef.current(`[BED ${bedId}] ✗ LOST hop ${(failedAtHop ?? 0) + 1} ${relay}`, "failure");
      }

      setPings(prev => prev.map(p => p.id === pingId ? { ...p, status: success ? "success" : "failed" } : p));
      setTimeout(() => setPings(prev => prev.filter(p => p.id !== pingId)), 800);
    }, animDur);
  }, []);

  const fireDropRef = useRef(fireDrop);
  useEffect(() => { fireDropRef.current = fireDrop; }, [fireDrop]);

  // ── Master 50 ms tick ─────────────────────────────────────
  useEffect(() => {
    const tick = setInterval(() => {
      const now = Date.now();
      const bs = bedsRef.current;
      const sp = speedRef.current;

      bs.forEach(bed => {
        // Auto-drip
        if (bed.isRunning && !bed.alarmFired && bed.drops < bed.capacity) {
          const interval = (60_000 / bed.dripsPerMin) / sp;
          const last = lastDropRef.current[bed.id] ?? 0;
          if (now - last >= interval) {
            lastDropRef.current[bed.id] = now;
            fireDropRef.current(bed.id);
          }
        }
        // Delayed alarm
        if (bed.emptiedAt !== null && !bed.alarmFired && now - bed.emptiedAt >= ALARM_DELAY_MS) {
          setBeds(prev => prev.map(b => b.id === bed.id ? { ...b, alarmFired: true } : b));
          addLogRef.current(`🚨 [BED ${bed.id}] NO FLOW DETECTED — check patient at ${bed.name}!`, "info");
        }
      });
    }, 50);
    return () => clearInterval(tick);
  }, []);

  // ── Public actions ────────────────────────────────────────
  const startDrip = useCallback((id: number) => {
    setBeds(prev => prev.map(b => b.id === id && !b.alarmFired ? { ...b, isRunning: true } : b));
    lastDropRef.current[id] = Date.now();
    addLog(`[BED ${id}] ▶ Drip started`, "info");
  }, [addLog]);

  const stopDrip = useCallback((id: number) => {
    setBeds(prev => prev.map(b => b.id === id ? { ...b, isRunning: false, lastPacketStatus: "idle" } : b));
    addLog(`[BED ${id}] ⏹ Stopped manually`, "info");
  }, [addLog]);

  const setDripsPerMin = useCallback((id: number, rate: number) => {
    setBeds(prev => prev.map(b => b.id === id ? { ...b, dripsPerMin: Math.max(1, Math.min(60, rate)) } : b));
  }, []);

  const setBedPosition = useCallback((id: number, pos: { x: number; y: number }) => {
    setBeds(prev => prev.map(b => b.id === id ? { ...b, position: pos } : b));
  }, []);

  const addBed = useCallback((pos?: { x: number; y: number }) => {
    const id = nextBedId.current++;
    const position = pos ?? {
      x: MASTER_SVG.x + (Math.random() - 0.5) * 140,
      y: MASTER_SVG.y + (Math.random() - 0.5) * 140,
    };
    setBeds(prev => [...prev, { ...makeBed(id), position }]);
    addLog(`[BED ${id}] Added to network`, "info");
  }, [addLog]);

  const removeBed = useCallback((id: number) => {
    setBeds(prev => prev.filter(b => b.id !== id));
    setPings(prev => prev.filter(p => p.bedId !== id));
    addLog(`[BED ${id}] Removed from network`, "info");
  }, [addLog]);

  const resetAll = useCallback(() => {
    setBeds(makeBeds());
    setMasterRecords({});
    setLog([]);
    setPings([]);
    lastDropRef.current = {};
    dropWinRef.current  = {};
    nextBedId.current   = 11;
  }, []);

  return {
    beds, masterRecords, log, pings,
    speedMultiplier, setSpeedMultiplier,
    startDrip, stopDrip, setDripsPerMin, setBedPosition,
    addBed, removeBed, resetAll,
  };
}
