// ── Shared layout & physics constants ─────────────────────────
export const MASTER_SVG = { x: 430, y: 280 } as const;

/** Beds within this range can connect directly to master (no relay). */
export const DIRECT_RANGE_M = 75;

/** Maximum transmission range per ESP-NOW hop (bed → bed or bed → master). */
export const HOP_RANGE_M = 110;

/** Total drops per IV bag in simulation. */
export const CAPACITY = 200;

/** SVG px → metres conversion factor (560 px ≈ 200 m). */
const SCALE = 200 / 560;

/** Euclidean distance between two SVG positions, returned in metres. */
export function posDist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.min(200, +(Math.sqrt(dx * dx + dy * dy) * SCALE).toFixed(1));
}

/** Distance from a bed SVG position to the master node, in metres. */
export function svgToMeters(pos: { x: number; y: number }): number {
  return posDist(pos, MASTER_SVG);
}

/**
 * 10-bed rectangular arrangement centred on MASTER_SVG:
 *   3 on top edge, 2 on right, 3 on bottom, 2 on left
 */
export const INITIAL_BED_POSITIONS: Record<number, { x: number; y: number }> = {
  1:  { x: 200, y:  80 },   // top-left
  2:  { x: 430, y:  80 },   // top-centre
  3:  { x: 660, y:  80 },   // top-right
  4:  { x: 780, y: 190 },   // right-upper
  5:  { x: 780, y: 370 },   // right-lower
  6:  { x: 660, y: 480 },   // bottom-right
  7:  { x: 430, y: 480 },   // bottom-centre
  8:  { x: 200, y: 480 },   // bottom-left
  9:  { x:  80, y: 370 },   // left-lower
  10: { x:  80, y: 190 },   // left-upper
};
