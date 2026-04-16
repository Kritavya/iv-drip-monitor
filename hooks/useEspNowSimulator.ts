import { useState, useCallback, useRef } from "react";

export type PacketStatus = "idle" | "sending" | "success" | "failed";

export interface BedNode {
  id: number;
  name: string;
  drops: number;
  flowRate: number; // drops per minute (rolling average)
  lastPacketStatus: PacketStatus;
  totalDropsSent: number;
  totalPacketsLost: number;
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

const initialBeds: BedNode[] = [
  { id: 1, name: "Bed 1 – ICU-A", drops: 0, flowRate: 0, lastPacketStatus: "idle", totalDropsSent: 0, totalPacketsLost: 0 },
  { id: 2, name: "Bed 2 – ICU-B", drops: 0, flowRate: 0, lastPacketStatus: "idle", totalDropsSent: 0, totalPacketsLost: 0 },
  { id: 3, name: "Bed 3 – ICU-C", drops: 0, flowRate: 0, lastPacketStatus: "idle", totalDropsSent: 0, totalPacketsLost: 0 },
];

/** Returns packet-loss probability (0–1) based on distance slider value (0–200). */
function getPacketLossProbability(distance: number): number {
  if (distance <= 50) return distance * 0.001;        // 0% – 5%
  if (distance <= 120) return 0.05 + ((distance - 50) / 70) * 0.35; // 5% – 40%
  return 0.4 + ((distance - 120) / 80) * 0.55;       // 40% – 95%
}

function simulatedRSSI(distance: number): number {
  const txPower = -30;
  const n = 2.5;
  const d = Math.max(1, distance);
  return Math.round(txPower - 10 * n * Math.log10(d));
}

export function useEspNowSimulator() {
  const [beds, setBeds] = useState<BedNode[]>(initialBeds);
  const [masterRecords, setMasterRecords] = useState<Record<number, MasterRecord>>({});
  const [log, setLog] = useState<LogEntry[]>([]);
  const [distance, setDistance] = useState(30);
  const [pings, setPings] = useState<PingAnimation[]>([]);

  const logIdRef = useRef(0);
  const pingIdRef = useRef(0);
  // Use a ref to always have the latest drop timestamps per bed (avoids stale closure)
  const dropTimesRef = useRef<Record<number, number[]>>({ 1: [], 2: [], 3: [] });

  const addLog = useCallback((message: string, type: LogEntry["type"]) => {
    const time = new Date().toTimeString().slice(0, 8);
    setLog((prev) => [
      { id: logIdRef.current++, timestamp: time, message, type },
      ...prev.slice(0, 49),
    ]);
  }, []);

  const simulateDrop = useCallback(
    (bedId: number) => {
      const lossProb = getPacketLossProbability(distance);
      const packetLost = Math.random() < lossProb;
      const rssi = simulatedRSSI(distance);
      const pingId = pingIdRef.current++;
      const nowMs = Date.now();

      // Track drop time for rolling flow rate calculation
      const times = dropTimesRef.current[bedId] ?? [];
      times.push(nowMs);
      // Keep only last 6 timestamps (last 5 intervals)
      if (times.length > 6) times.splice(0, times.length - 6);
      dropTimesRef.current[bedId] = times;

      // Compute rolling flow rate from intervals
      let flowRate = 0;
      if (times.length >= 2) {
        const intervals: number[] = [];
        for (let i = 1; i < times.length; i++) intervals.push(times[i] - times[i - 1]);
        const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
        flowRate = Math.round(60000 / avgInterval); // drops per minute
      }

      // Mark bed as sending & record the drop locally immediately
      setBeds((prev) =>
        prev.map((b) =>
          b.id === bedId
            ? { ...b, lastPacketStatus: "sending", drops: b.drops + 1, flowRate }
            : b
        )
      );

      // Add flying ping animation
      setPings((prev) => [...prev, { id: pingId, bedId, status: "flying" }]);

      // Resolve after animation travel time
      setTimeout(() => {
        const success = !packetLost;

        // Update bed final packet status + packet accounting
        setBeds((prev) =>
          prev.map((b) => {
            if (b.id !== bedId) return b;
            return {
              ...b,
              lastPacketStatus: success ? "success" : "failed",
              totalDropsSent: b.totalDropsSent + 1,
              totalPacketsLost: b.totalPacketsLost + (success ? 0 : 1),
            };
          })
        );

        if (success) {
          // Update master record using functional updater — no stale closure
          setMasterRecords((prev) => ({
            ...prev,
            [bedId]: {
              bedId,
              drops: (prev[bedId]?.drops ?? 0) + 1,
              flowRate,
              rssi,
              timestamp: Date.now(),
            },
          }));
          // Use functional updater for log so we read latest totalDropsSent
          setBeds((prev) => {
            const bed = prev.find((b) => b.id === bedId)!;
            addLog(
              `[BED ${bedId}] ✓ Packet OK — RSSI ${rssi} dBm | Drop #${bed.totalDropsSent}`,
              "success"
            );
            return prev; // no change, just side-effect read
          });
        } else {
          addLog(
            `[BED ${bedId}] ✗ LOST — ${distance}m | ~${Math.round(lossProb * 100)}% loss`,
            "failure"
          );
        }

        // Transition ping to resolve state (success glow / shatter)
        setPings((prev) =>
          prev.map((p) =>
            p.id === pingId ? { ...p, status: success ? "success" : "failed" } : p
          )
        );

        // Remove ping after resolve animation finishes
        setTimeout(() => {
          setPings((prev) => prev.filter((p) => p.id !== pingId));
        }, 800);
      }, 900);
    },
    [distance, addLog]
  );

  const resetAll = useCallback(() => {
    setBeds(initialBeds);
    setMasterRecords({});
    setLog([]);
    setPings([]);
    dropTimesRef.current = { 1: [], 2: [], 3: [] };
  }, []);

  return { beds, masterRecords, log, distance, setDistance, pings, simulateDrop, resetAll };
}
