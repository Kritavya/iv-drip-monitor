import { useState, useCallback, useRef, useEffect } from "react";
import { CAPACITY, INITIAL_POSITIONS, svgToMeters } from "@/lib/constants";

export type PacketStatus = "idle" | "sending" | "success" | "failed";

export interface BedNode {
  id: number;
  name: string;
  drops: number;           // drops dispensed so far
  capacity: number;        // total drops in one IV bag
  dripsPerMin: number;     // target drip rate setting
  flowRate: number;        // rolling computed rate
  lastPacketStatus: PacketStatus;
  totalDropsSent: number;
  totalPacketsLost: number;
  isRunning: boolean;
  alarmFired: boolean;
  position: { x: number; y: number };
}

export interface MasterRecord {
  bedId: number;
  drops: number;
  flowRate: number;
  rssi: number;
  timestamp: number;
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
  status: "flying" | "success" | "failed";
}

const makeBeds = (): BedNode[] => [
  { id: 1, name: "Bed 1 – ICU-A", drops: 0, capacity: CAPACITY, dripsPerMin: 20, flowRate: 0, lastPacketStatus: "idle", totalDropsSent: 0, totalPacketsLost: 0, isRunning: false, alarmFired: false, position: { ...INITIAL_POSITIONS[1] } },
  { id: 2, name: "Bed 2 – ICU-B", drops: 0, capacity: CAPACITY, dripsPerMin: 20, flowRate: 0, lastPacketStatus: "idle", totalDropsSent: 0, totalPacketsLost: 0, isRunning: false, alarmFired: false, position: { ...INITIAL_POSITIONS[2] } },
  { id: 3, name: "Bed 3 – ICU-C", drops: 0, capacity: CAPACITY, dripsPerMin: 20, flowRate: 0, lastPacketStatus: "idle", totalDropsSent: 0, totalPacketsLost: 0, isRunning: false, alarmFired: false, position: { ...INITIAL_POSITIONS[3] } },
];

function getPacketLossProbability(meters: number): number {
  if (meters <= 50) return meters * 0.001;
  if (meters <= 120) return 0.05 + ((meters - 50) / 70) * 0.35;
  return 0.4 + ((meters - 120) / 80) * 0.55;
}

function simulatedRSSI(meters: number): number {
  return Math.round(-30 - 10 * 2.5 * Math.log10(Math.max(1, meters)));
}

export function useEspNowSimulator() {
  const [beds, setBeds] = useState<BedNode[]>(makeBeds);
  const [masterRecords, setMasterRecords] = useState<Record<number, MasterRecord>>({});
  const [log, setLog] = useState<LogEntry[]>([]);
  const [pings, setPings] = useState<PingAnimation[]>([]);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2 | 5 | 10>(1);

  const logIdRef = useRef(0);
  const pingIdRef = useRef(0);
  const lastDropTimesRef = useRef<Record<number, number>>({ 1: 0, 2: 0, 3: 0 });
  const dropWindowRef = useRef<Record<number, number[]>>({ 1: [], 2: [], 3: [] });

  // Always-fresh refs so the tick closure never goes stale
  const bedsRef = useRef(beds);
  const speedRef = useRef(speedMultiplier);
  useEffect(() => { bedsRef.current = beds; }, [beds]);
  useEffect(() => { speedRef.current = speedMultiplier; }, [speedMultiplier]);

  // ── Helpers ────────────────────────────────────────────────
  const addLog = useCallback((message: string, type: LogEntry["type"]) => {
    const time = new Date().toTimeString().slice(0, 8);
    setLog((prev) => [{ id: logIdRef.current++, timestamp: time, message, type }, ...prev.slice(0, 49)]);
  }, []);

  const addLogRef = useRef(addLog);
  useEffect(() => { addLogRef.current = addLog; }, [addLog]);

  // ── Fire one drop packet for a bed ─────────────────────────
  const fireDrop = useCallback((bedId: number) => {
    const nowMs = Date.now();

    // Rolling flow rate
    const wins = dropWindowRef.current[bedId] ?? [];
    wins.push(nowMs);
    if (wins.length > 6) wins.splice(0, wins.length - 6);
    dropWindowRef.current[bedId] = wins;
    let flowRate = 0;
    if (wins.length >= 2) {
      const intervals = wins.slice(1).map((t, i) => t - wins[i]);
      const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      flowRate = Math.round(60000 / avg);
    }

    // Compute distance & packet-loss from current position via bedsRef (always fresh)
    const currentBed = bedsRef.current.find((b) => b.id === bedId);
    const meters = currentBed ? svgToMeters(currentBed.position) : 100;

    const lossProb = getPacketLossProbability(meters);
    const packetLost = Math.random() < lossProb;
    const rssi = simulatedRSSI(meters);
    const pingId = pingIdRef.current++;

    // Mark sending + increment drops
    setBeds((prev) =>
      prev.map((b) => {
        if (b.id !== bedId) return b;
        const newDrops = b.drops + 1;
        const bagEmpty = newDrops >= b.capacity;

        if (bagEmpty && !b.alarmFired) {
          // Fire alarm as microtask after state commit
          setTimeout(() => {
            addLogRef.current(`🚨 [BED ${bedId}] IV BAG EMPTY — Please check the patient!`, "info");
          }, 0);
        }

        return {
          ...b,
          drops: newDrops,
          flowRate,
          lastPacketStatus: "sending",
          isRunning: bagEmpty ? false : b.isRunning,
          alarmFired: bagEmpty ? true : b.alarmFired,
          totalDropsSent: b.totalDropsSent + 1,
        };
      })
    );

    // Add flying ping
    setPings((prev) => [...prev, { id: pingId, bedId, status: "flying" }]);

    // Resolve after animation
    setTimeout(() => {
      const success = !packetLost;

      setBeds((prev) =>
        prev.map((b) =>
          b.id === bedId
            ? { ...b, lastPacketStatus: success ? "success" : "failed", totalPacketsLost: b.totalPacketsLost + (success ? 0 : 1) }
            : b
        )
      );

      if (success) {
        setMasterRecords((prev) => ({
          ...prev,
          [bedId]: { bedId, drops: (prev[bedId]?.drops ?? 0) + 1, flowRate, rssi, timestamp: Date.now() },
        }));
        // Read drop count from fresh bedsRef for the log
        const latestBed = bedsRef.current.find((b) => b.id === bedId);
        addLogRef.current(`[BED ${bedId}] ✓ OK — RSSI ${rssi} dBm | ${meters}m | Drop #${latestBed?.totalDropsSent ?? "?"}`, "success");
      } else {
        addLogRef.current(`[BED ${bedId}] ✗ LOST — ${meters}m | ~${Math.round(lossProb * 100)}% loss`, "failure");
      }

      setPings((prev) => prev.map((p) => (p.id === pingId ? { ...p, status: success ? "success" : "failed" } : p)));
      setTimeout(() => setPings((prev) => prev.filter((p) => p.id !== pingId)), 800);
    }, 900);
  }, []);

  const fireDropRef = useRef(fireDrop);
  useEffect(() => { fireDropRef.current = fireDrop; }, [fireDrop]);

  // ── Master auto-drip tick (runs once) ─────────────────────
  useEffect(() => {
    const tick = setInterval(() => {
      const now = Date.now();
      const currentBeds = bedsRef.current;
      const speed = speedRef.current;

      currentBeds.forEach((bed) => {
        if (!bed.isRunning || bed.alarmFired || bed.drops >= bed.capacity) return;
        const intervalMs = (60_000 / bed.dripsPerMin) / speed;
        const last = lastDropTimesRef.current[bed.id] ?? 0;
        if (now - last >= intervalMs) {
          lastDropTimesRef.current[bed.id] = now;
          fireDropRef.current(bed.id);
        }
      });
    }, 50);

    return () => clearInterval(tick);
  }, []); // intentionally empty – uses refs

  // ── Public actions ─────────────────────────────────────────
  const startDrip = useCallback((bedId: number) => {
    setBeds((prev) =>
      prev.map((b) => (b.id === bedId && !b.alarmFired ? { ...b, isRunning: true } : b))
    );
    lastDropTimesRef.current[bedId] = Date.now();
    addLog(`[BED ${bedId}] ▶ Drip started`, "info");
  }, [addLog]);

  const stopDrip = useCallback((bedId: number) => {
    setBeds((prev) => prev.map((b) => (b.id === bedId ? { ...b, isRunning: false, lastPacketStatus: "idle" } : b)));
    addLog(`[BED ${bedId}] ⏹ Drip stopped`, "info");
  }, [addLog]);

  const setDripsPerMin = useCallback((bedId: number, rate: number) => {
    setBeds((prev) => prev.map((b) => (b.id === bedId ? { ...b, dripsPerMin: Math.max(1, Math.min(60, rate)) } : b)));
  }, []);

  const setBedPosition = useCallback((bedId: number, pos: { x: number; y: number }) => {
    setBeds((prev) => prev.map((b) => (b.id === bedId ? { ...b, position: pos } : b)));
  }, []);

  const resetAll = useCallback(() => {
    setBeds(makeBeds());
    setMasterRecords({});
    setLog([]);
    setPings([]);
    lastDropTimesRef.current = { 1: 0, 2: 0, 3: 0 };
    dropWindowRef.current = { 1: [], 2: [], 3: [] };
  }, []);

  return {
    beds, masterRecords, log, pings, speedMultiplier, setSpeedMultiplier,
    startDrip, stopDrip, setDripsPerMin, setBedPosition, resetAll,
  };
}
