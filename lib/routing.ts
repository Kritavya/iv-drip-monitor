import { MASTER_SVG, DIRECT_RANGE_M, HOP_RANGE_M, posDist } from "./constants";

export interface RoutePoint {
  x: number;
  y: number;
  /** If this waypoint is a relay bed, stores its ID; undefined = master node. */
  relayId?: number;
}

/**
 * Greedy ESP-NOW multi-hop routing.
 *
 * Algorithm:
 *  1. If source is within DIRECT_RANGE_M of master → single direct hop.
 *  2. Otherwise find the bed that is (a) reachable from current position
 *     within HOP_RANGE_M and (b) closest to master (reduces path quickly).
 *  3. Jump through up to 4 relays; if master is reachable at any step → done.
 *  4. Returns null when no path exists.
 *
 * Returned array is the list of waypoints **after the source**, ending with
 * the master node (relayId === undefined) or the furthest reachable relay.
 */
export function computeRoute(
  sourcePos: { x: number; y: number },
  sourceId: number,
  otherBeds: Array<{ id: number; position: { x: number; y: number } }>
): RoutePoint[] | null {
  // Direct to master?
  if (posDist(sourcePos, MASTER_SVG) <= DIRECT_RANGE_M) {
    return [{ ...MASTER_SVG }];
  }

  const path: RoutePoint[] = [];
  let cur = sourcePos;
  const visited = new Set<number>([sourceId]);

  for (let hop = 0; hop < 4; hop++) {
    // Can we reach master from current position?
    if (posDist(cur, MASTER_SVG) <= DIRECT_RANGE_M) {
      path.push({ ...MASTER_SVG });
      return path;
    }

    // Pick the best relay: reachable + closest to master + not yet visited
    let best: (typeof otherBeds)[0] | null = null;
    let bestDist = Infinity;

    for (const bed of otherBeds) {
      if (visited.has(bed.id)) continue;
      if (posDist(cur, bed.position) > HOP_RANGE_M) continue;
      const d = posDist(bed.position, MASTER_SVG);
      if (d < bestDist) {
        best = bed;
        bestDist = d;
      }
    }

    if (!best) return null; // dead end — no route

    path.push({ ...best.position, relayId: best.id });
    cur = best.position;
    visited.add(best.id);
  }

  // After 4 relays still not at master → try one final direct step
  if (posDist(cur, MASTER_SVG) <= DIRECT_RANGE_M) {
    path.push({ ...MASTER_SVG });
    return path;
  }

  return null; // no route within max hops
}

/** Derive the hop count label from a route (null = no route). */
export function hopLabel(route: RoutePoint[] | null): string {
  if (!route) return "No Route";
  const relays = route.filter((r) => r.relayId !== undefined).length;
  return relays === 0 ? "Direct" : `${relays}-Hop`;
}

/** Colour coding by hop count for consistent use across components. */
export function hopColor(route: RoutePoint[] | null): string {
  if (!route) return "#dc2626";
  const relays = route.filter((r) => r.relayId !== undefined).length;
  return hopColorByCount(relays);
}

/** Colour directly from relay count. */
export function hopColorByCount(relays: number): string {
  if (relays === 0) return "#16a34a";
  if (relays === 1) return "#2563eb";
  if (relays === 2) return "#7c3aed";
  return "#d97706";
}
