// ── Shared SVG layout constants used by both hook and canvas ──
export const MASTER_SVG = { x: 480, y: 130 } as const;
export const SVG_W = 600;
export const SVG_H = 260;

/** Drops per simulated IV bag (full capacity). */
export const CAPACITY = 200;

/** Initial bed positions in SVG coordinates. */
export const INITIAL_POSITIONS: Record<number, { x: number; y: number }> = {
  1: { x: 80, y: 50 },
  2: { x: 80, y: 130 },
  3: { x: 80, y: 210 },
};

/**
 * Converts a bed's SVG position to a simulated distance in metres.
 * Maps 0–600 SVG units → 0–200 m linearly.
 */
export function svgToMeters(pos: { x: number; y: number }): number {
  const dx = MASTER_SVG.x - pos.x;
  const dy = MASTER_SVG.y - pos.y;
  const svgDist = Math.sqrt(dx * dx + dy * dy);
  return Math.min(200, Math.round((svgDist / 560) * 200));
}
