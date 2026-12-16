/**
 * OSROM brand geometry: the split ring.
 *
 * A ring cut along one diagonal into two halves that slide past each other. The halves only fit
 * together one way, like the two keys of a pair; the cut reads as an S, the ring as an O.
 *
 * - Mark (header, favicon, token, X avatar): the two halves, filled with the site gradient.
 * - 3D render (Logo3D.tsx, used for the X avatar and banners) and the particle logo (scene stage 3) use the same outline.
 *
 * All coordinates are in a 64 × 64 box, centre (32, 32), y pointing down.
 */

/** Site gradient: magenta → violet → cyan. */
export const BRAND_GRADIENT = ["#ff6bd0", "#9286ff", "#5ee6e0"] as const;
export const BRAND_INK = "#f4f4f5";
export const BRAND_BG = "#0a0a0b";

export const MARK = {
  c: 32,
  /** outer and inner radius */
  R: 26,
  r: 9.5,
  /** angle of the cut above horizontal, degrees */
  cut: 40,
  /** half-width of the gap between the halves */
  gap: 1.8,
  /** how far each half slides along the cut */
  slide: 3.4,
} as const;

const f = (v: number) => (Math.round(v * 100) / 100).toString();

/** Unit vectors along the cut (towards upper right) and across it (towards upper left). */
function axes() {
  const a = (-MARK.cut * Math.PI) / 180;
  return { a, u: [Math.cos(a), Math.sin(a)] as const, n: [Math.sin(a), -Math.cos(a)] as const };
}

/** Maps a point of the upper half (before offset) into place for half `side` (+1 upper, -1 lower). */
function place(side: 1 | -1, x: number, y: number): [number, number] {
  const { u, n } = axes();
  const dx = side * (MARK.gap * n[0] + MARK.slide * u[0]);
  const dy = side * (MARK.gap * n[1] + MARK.slide * u[1]);
  return [MARK.c + side * x + dx, MARK.c + side * y + dy];
}

/** SVG path of one half: outer arc, cut, inner arc, cut. */
export function halfPath(side: 1 | -1): string {
  const { a } = axes();
  const { R, r } = MARK;
  const p = (rad: number, t: number) => place(side, rad * Math.cos(t), rad * Math.sin(t));
  const A = p(R, a), B = p(R, a - Math.PI), C = p(r, a - Math.PI), D = p(r, a);
  return `M${f(A[0])} ${f(A[1])}A${R} ${R} 0 0 0 ${f(B[0])} ${f(B[1])}L${f(C[0])} ${f(C[1])}A${r} ${r} 0 0 1 ${f(D[0])} ${f(D[1])}Z`;
}

/** Outline of one half as points (for extrusion), counter-clockwise in y-up space. */
export function halfOutline(side: 1 | -1, steps = 48): [number, number][] {
  const { a } = axes();
  const { R, r } = MARK;
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = a - (Math.PI * i) / steps;
    pts.push(place(side, R * Math.cos(t), R * Math.sin(t)));
  }
  for (let i = 0; i <= steps; i++) {
    const t = a - Math.PI + (Math.PI * i) / steps;
    pts.push(place(side, r * Math.cos(t), r * Math.sin(t)));
  }
  return pts;
}

/**
 * Brand colour at a point of the mark: magenta at upper left, violet at right, cyan at lower left.
 * Returns RGB 0..1. Shared by the 3D material and the particle logo.
 */
export function brandColorAt(x: number, y: number): [number, number, number] {
  const dx = (x - MARK.c) / MARK.R, dy = (y - MARK.c) / MARK.R;
  const anchors: [number, number, [number, number, number]][] = [
    [-0.71, -0.71, [1, 0.42, 0.816]],
    [1, 0, [0.573, 0.525, 1]],
    [-0.71, 0.71, [0.369, 0.902, 0.878]],
  ];
  let w = 0;
  const c: [number, number, number] = [0, 0, 0];
  for (const [ax, ay, col] of anchors) {
    const k = Math.max(0.0001, dx * ax + dy * ay + 0.75) ** 2.2;
    w += k;
    for (let i = 0; i < 3; i++) c[i] += col[i] * k;
  }
  return [c[0] / w, c[1] / w, c[2] / w];
}

/** Random point inside a half, with extra weight on its edges (for the particle logo). */
export function sampleMark(rand: () => number): { x: number; y: number; edge: boolean } {
  const { a } = axes();
  const { R, r } = MARK;
  const side: 1 | -1 = rand() < 0.5 ? 1 : -1;
  const roll = rand();
  let rad: number, t: number;
  if (roll < 0.3) {
    rad = rand() < 0.62 ? R : r;
    t = a - Math.PI * rand();
  } else if (roll < 0.4) {
    rad = r + (R - r) * rand();
    t = rand() < 0.5 ? a : a - Math.PI;
  } else {
    rad = Math.sqrt(r * r + (R * R - r * r) * rand());
    t = a - Math.PI * rand();
  }
  const [x, y] = place(side, rad * Math.cos(t), rad * Math.sin(t));
  return { x, y, edge: roll < 0.4 };
}

/** Standalone SVG of the mark. `mono` fills with one colour instead of the gradient. */
export function markSvg({ size = 64, background = false, mono, pad = 0 }: { size?: number; background?: boolean; mono?: string; pad?: number } = {}) {
  const s = 64 + pad * 2;
  const fills = mono ? [mono, mono] : ["url(#oa)", "url(#ob)"];
  const defs = mono ? "" : MARK_DEFS;
  const bg = background ? `<rect x="${-pad}" y="${-pad}" width="${s}" height="${s}" rx="${s * 0.1875}" fill="${BRAND_BG}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-pad} ${-pad} ${s} ${s}">${defs}${bg}<path d="${halfPath(1)}" fill="${fills[0]}"/><path d="${halfPath(-1)}" fill="${fills[1]}"/></svg>`;
}

/** Gradients for the two halves (ids oa, ob), in user space so every size matches. */
export const MARK_DEFS =
  '<defs><linearGradient id="oa" gradientUnits="userSpaceOnUse" x1="8" y1="8" x2="56" y2="34"><stop offset="0" stop-color="#ff6bd0"/><stop offset="1" stop-color="#9286ff"/></linearGradient>' +
  '<linearGradient id="ob" gradientUnits="userSpaceOnUse" x1="8" y1="58" x2="56" y2="28"><stop offset="0" stop-color="#5ee6e0"/><stop offset="1" stop-color="#8576ff"/></linearGradient></defs>';
