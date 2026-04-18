import { MASTER_SVG, DIRECT_RANGE_M, HOP_RANGE_M, posDist } from "./constants";

export interface RoutePoint {
  x: number;
  y: number;
  /** Defined when this waypoint is a relay bed; undefined means master node. */
  relayId?: number;
}

const MASTER_ID = -1;

/**
 * Dijkstra-based ESP-NOW mesh routing.
 *
 * Edge weight = actual hop distance in metres (proxy for signal quality / RSSI).
 * This finds the path with the LOWEST TOTAL HOP DISTANCE, which means it prefers
 * shorter individual links (stronger signal) over fewer hops — matching real
 * mesh firmware behaviour (e.g. painlessMesh signal-quality routing).
 *
 * Constraints:
 *  - Bed → Bed hops: max HOP_RANGE_M (110 m)
 *  - Bed → Master hops: max DIRECT_RANGE_M (75 m)
 *
 * Returns ordered list of waypoints FROM source TO master, or null if no path.
 */
export function computeRoute(
  sourcePos: { x: number; y: number },
  sourceId: number,
  otherBeds: Array<{ id: number; position: { x: number; y: number } }>
): RoutePoint[] | null {
  // Build node list: source + all other beds + master
  const nodes: Array<{ id: number; pos: { x: number; y: number } }> = [
    { id: sourceId, pos: sourcePos },
    ...otherBeds.map(b => ({ id: b.id, pos: b.position })),
    { id: MASTER_ID, pos: MASTER_SVG },
  ];
  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  // Dijkstra initialisation
  const dist = new Map<number, number>(nodes.map(n => [n.id, n.id === sourceId ? 0 : Infinity]));
  const prev = new Map<number, number>();
  const pq   = new Set<number>(nodes.map(n => n.id));

  while (pq.size > 0) {
    // Pop node with minimum distance
    let u = -999; let uDist = Infinity;
    for (const id of pq) {
      const d = dist.get(id) ?? Infinity;
      if (d < uDist) { u = id; uDist = d; }
    }
    if (u === -999 || uDist === Infinity) break; // no reachable nodes remain
    pq.delete(u);
    if (u === MASTER_ID) break; // shortest path to master found

    const uNode = nodeMap.get(u)!;

    for (const id of pq) {
      const vNode = nodeMap.get(id)!;
      // Bed-to-master uses DIRECT_RANGE_M; all other hops use HOP_RANGE_M
      const range   = id === MASTER_ID ? DIRECT_RANGE_M : HOP_RANGE_M;
      const hopDist = posDist(uNode.pos, vNode.pos);
      if (hopDist > range) continue;

      const alt = uDist + hopDist;
      if (alt < (dist.get(id) ?? Infinity)) {
        dist.set(id, alt);
        prev.set(id, u);
      }
    }
  }

  if ((dist.get(MASTER_ID) ?? Infinity) === Infinity) return null; // unreachable

  // Reconstruct path from master back to source
  const path: RoutePoint[] = [];
  let curr = MASTER_ID;
  while (curr !== sourceId) {
    const p = prev.get(curr);
    if (p === undefined) return null;
    path.unshift(
      curr === MASTER_ID
        ? { ...MASTER_SVG }
        : { ...nodeMap.get(curr)!.pos, relayId: curr }
    );
    curr = p;
  }
  return path;
}

/** Human-readable hop label derived from a route. */
export function hopLabel(route: RoutePoint[] | null): string {
  if (!route) return "No Route";
  const relays = route.filter(r => r.relayId !== undefined).length;
  return relays === 0 ? "Direct" : `${relays}-Hop`;
}

/** Colour for a full route (for SVG lines, badges, etc.). */
export function hopColor(route: RoutePoint[] | null): string {
  if (!route) return "#dc2626";
  const relays = route.filter(r => r.relayId !== undefined).length;
  return hopColorByCount(relays);
}

/** Colour directly from relay count. */
export function hopColorByCount(relays: number): string {
  if (relays === 0) return "#16a34a"; // green  – direct
  if (relays === 1) return "#2563eb"; // blue   – 1-hop
  if (relays === 2) return "#7c3aed"; // purple – 2-hop
  return "#d97706";                   // amber  – 3+ hop
}
