import { MARK, brandColorAt, sampleMark } from "@/components/brand/emblem";

/** Small deterministic PRNG so every visitor sees the same structures. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r: () => number) {
  return Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
}

/**
 * Stage 0 — Genesis: a loose cloud in which lattice order is only beginning to appear.
 * Points are drawn from a cubic grid inside a sphere, then blurred with Gaussian noise.
 */
export function genesisCloud(n: number, rand: () => number) {
  const out = new Float32Array(n * 3);
  const s = 0.55;
  for (let i = 0; i < n; i++) {
    let x, y, z;
    do {
      x = Math.round((rand() * 2 - 1) * 7) * s;
      y = Math.round((rand() * 2 - 1) * 7) * s;
      z = Math.round((rand() * 2 - 1) * 7) * s;
    } while (x * x + y * y + z * z > 13);
    const blur = rand() < 0.7 ? 0.015 + 0.04 * rand() : 0.1 + 0.25 * rand();
    out[i * 3] = x + gauss(rand) * blur;
    out[i * 3 + 1] = y + gauss(rand) * blur;
    out[i * 3 + 2] = z + gauss(rand) * blur;
  }
  return out;
}

/**
 * Stage 1 — Classical: an elliptic curve over the complex numbers is topologically a torus.
 * Particles sit on meridian rings, giving the wireframe reading of the classical structure.
 */
export function classicalTorus(n: number, rand: () => number) {
  const out = new Float32Array(n * 3);
  const R = 2.15;
  const r = 0.78;
  const rings = 96;
  for (let i = 0; i < n; i++) {
    const onRing = rand() < 0.8;
    const u = onRing ? (Math.floor(rand() * rings) / rings) * Math.PI * 2 : rand() * Math.PI * 2;
    const v = rand() * Math.PI * 2;
    const x = (R + r * Math.cos(v)) * Math.cos(u);
    const y = (R + r * Math.cos(v)) * Math.sin(u);
    const z = r * Math.sin(v);
    // tilt so the ring reads in perspective
    const t = 1.05;
    out[i * 3] = x;
    out[i * 3 + 1] = y * Math.cos(t) - z * Math.sin(t);
    out[i * 3 + 2] = y * Math.sin(t) + z * Math.cos(t);
  }
  return out;
}

/**
 * Stage 2 — Post-quantum: a full-rank 3-D lattice with a skewed ("bad") basis.
 * Particles sit on lattice points and along nearest-neighbour edges, so the structure reads
 * as interconnected nodes without separate line geometry.
 */
export function latticeCrystal(n: number, rand: () => number) {
  const b1 = [0.62, 0.0, 0.0];
  const b2 = [0.2, 0.58, 0.0];
  const b3 = [0.12, 0.16, 0.56];
  const k = 6;
  const nodes: number[][] = [];
  for (let a = -k; a <= k; a++)
    for (let b = -k; b <= k; b++)
      for (let c = -k; c <= k; c++) {
        const p = [0, 1, 2].map((d) => a * b1[d] + b * b2[d] + c * b3[d]);
        if (p[0] * p[0] + p[1] * p[1] + p[2] * p[2] <= 3.5 * 3.5) nodes.push(p);
      }
  const basis = [b1, b2, b3];
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const node = nodes[Math.floor(rand() * nodes.length)];
    let p = node;
    if (rand() < 0.62) {
      const dir = basis[Math.floor(rand() * 3)];
      const t = rand();
      p = [node[0] + dir[0] * t, node[1] + dir[1] * t, node[2] + dir[2] * t];
    }
    out[i * 3] = p[0];
    out[i * 3 + 1] = p[1];
    out[i * 3 + 2] = p[2];
  }
  return out;
}

/** World-space height of the logo centre, above the closing headline. The shader rotates the ring around it. */
export const LOGO_LIFT = 1.45;

/** Stage 3 — Identity: the lattice converges into the OSROM split ring (see emblem.ts).
 *  colors: RGB per particle from the brand gradient. accent: 1 on the edges of the halves. */
export function logoShape(n: number, rand: () => number) {
  const out = new Float32Array(n * 3);
  const accent = new Float32Array(n);
  const colors = new Float32Array(n * 3);
  const scale = 1.0 / MARK.R; // outer radius in world units
  for (let i = 0; i < n; i++) {
    const q = sampleMark(rand);
    const c = brandColorAt(q.x, q.y);
    out[i * 3] = (q.x - MARK.c) * scale;
    out[i * 3 + 1] = -(q.y - MARK.c) * scale + LOGO_LIFT;
    out[i * 3 + 2] = gauss(rand) * 0.05;
    accent[i] = q.edge ? 1 : 0;
    colors.set(c, i * 3);
  }
  return { positions: out, accent, colors };
}
