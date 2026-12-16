"use client";

import { Canvas, useFrame, useThree, type RootState } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { LOGO_LIFT, classicalTorus, genesisCloud, latticeCrystal, logoShape, mulberry32 } from "./shapes";
import { sceneState } from "./state";

const vertex = /* glsl */ `
  #define LOGO_LIFT ${LOGO_LIFT.toFixed(3)}
  attribute vec3 aColor;
  attribute vec3 aP0;
  attribute vec3 aP1;
  attribute vec3 aP2;
  attribute vec3 aP3;
  attribute float aSeed;
  attribute float aAccent;

  uniform float uShape;
  uniform float uTime;
  uniform float uTurb;
  uniform float uDim;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uMotion;
  uniform vec3 uPointer;
  uniform vec3 uPulse; // xy origin in world space, z = seconds since click

  varying float vAlpha;
  varying float vMix;
  varying float vHot;
  varying vec3 vCol;
  varying float vLogo;

  void main() {
    float s = clamp(uShape, 0.0, 3.0);
    vec3 a; vec3 b; float t;
    if (s < 1.0)      { a = aP0; b = aP1; t = s; }
    else if (s < 2.0) { a = aP1; b = aP2; t = s - 1.0; }
    else              { a = aP2; b = aP3; t = s - 2.0; }

    // Staggered, per-particle morph so structures dissolve and re-form rather than slide.
    float st = smoothstep(0.0, 1.0, clamp((t - aSeed * 0.4) / 0.6, 0.0, 1.0));
    vec3 p = mix(a, b, st);

    // Logo stage: the split ring turns slowly around its centre and breathes a little.
    float logoT = smoothstep(2.6, 3.0, s);
    vec2 lc = p.xy - vec2(0.0, LOGO_LIFT);
    float ang = atan(lc.y, lc.x);
    float spinA = -uTime * 0.22 * uMotion * logoT;
    float cs = cos(spinA), sn = sin(spinA);
    lc = vec2(lc.x * cs - lc.y * sn, lc.x * sn + lc.y * cs);
    lc *= 1.0 + logoT * uMotion * 0.03 * sin(uTime * 1.4);
    p.xy = mix(p.xy, lc + vec2(0.0, LOGO_LIFT), logoT);

    // Particles arc outward mid-transition.
    float lift = sin(st * 3.14159265);
    p += normalize(p + vec3(0.0001)) * lift * (0.35 + aSeed * 0.5);

    // Disorder: the classical structure losing coherence.
    vec3 n = vec3(
      sin(uTime * 0.71 + aSeed * 41.0 + p.y * 1.3),
      sin(uTime * 0.93 + aSeed * 17.0 + p.z * 1.1),
      sin(uTime * 0.57 + aSeed * 29.0 + p.x * 1.7));
    p += n * uTurb * (0.25 + aSeed * 0.6);

    // Idle breathing (disabled for reduced motion).
    p += uMotion * 0.035 * vec3(sin(uTime * 0.5 + aSeed * 6.283), cos(uTime * 0.41 + aSeed * 6.283), sin(uTime * 0.33 + aSeed * 12.566));

    vec4 world = modelMatrix * vec4(p, 1.0);

    // Cursor field: particles part around the pointer and light up.
    vec2 d = world.xy - uPointer.xy;
    float dist = length(d);
    float near = 1.0 - smoothstep(0.0, 1.6, dist);
    world.xy += normalize(d + vec2(0.0001)) * near * 0.4 * uMotion;

    // Click shockwave: a ring that travels outward for ~1.6 s.
    vec2 dp = world.xy - uPulse.xy;
    float pd = length(dp);
    float age = uPulse.z;
    float ring = exp(-pow((pd - age * 6.0) * 2.2, 2.0)) * (1.0 - smoothstep(0.0, 1.6, age)) * uMotion;
    world.xy += normalize(dp + vec2(0.0001)) * ring * 0.55;
    world.z += ring * 0.4;

    vec4 mv = viewMatrix * world;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (0.55 + aSeed * 0.9) * (1.0 + near * 0.6 * uMotion + ring * 0.8) / -mv.z;

    float depth = 1.0 - smoothstep(5.0, 14.0, -mv.z);
    float twinkle = 0.78 + 0.22 * sin(uTime * (1.2 + aSeed * 2.5) + aSeed * 60.0) * uMotion;
    vAlpha = (0.2 + 0.62 * depth) * uDim * twinkle;

    // Position along the three-colour palette: by particle, drifting slowly through space.
    vMix = fract(aSeed * 1.7 + (p.x + p.y * 0.6) * 0.07 + uTime * 0.02 * uMotion);

    float latticeAccent = smoothstep(1.55, 2.0, s) * (1.0 - smoothstep(2.25, 2.7, s)) * step(0.86, aSeed);
    float logoAccent = logoT * aAccent * 0.45;
    // A flash of light that runs around the ring.
    float sweep = logoT * (1.0 - aAccent) * pow(0.5 + 0.5 * sin(ang + uTime * 1.6 * uMotion), 14.0);
    vHot = clamp(max(latticeAccent, logoAccent) + sweep * 1.2 + near * 0.7 * uMotion + ring * 1.5, 0.0, 1.0);
    vCol = aColor;
    vLogo = logoT;
    gl_PointSize *= 1.0 + logoT * (0.3 + sweep * 0.9 + aAccent * 0.25);
    vAlpha *= 1.0 + logoT * (0.45 + aAccent * 0.3); // edges a touch brighter, like the bevel of the mark
  }
`;

const fragment = /* glsl */ `
  precision mediump float;
  uniform vec3 uC1;
  uniform vec3 uC2;
  uniform vec3 uC3;
  varying float vAlpha;
  varying float vMix;
  varying float vHot;
  varying vec3 vCol;
  varying float vLogo;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c);
    if (r > 0.5) discard;
    // Soft halo plus a bright core: reads as light under additive blending.
    float halo = 1.0 - smoothstep(0.0, 0.5, r);
    float core = 1.0 - smoothstep(0.0, 0.16, r);
    float m = vMix * 3.0;
    vec3 col = m < 1.0 ? mix(uC1, uC2, m) : (m < 2.0 ? mix(uC2, uC3, m - 1.0) : mix(uC3, uC1, m - 2.0));
    // In the logo every particle takes the brand colour of its place in the mark.
    col = mix(col, vCol, vLogo);
    col = mix(col, vec3(1.0), core * (0.35 + 0.5 * vHot));
    float a = (halo * halo * 0.85 + core * 0.6) * vAlpha * (1.0 + vHot * 0.8);
    gl_FragColor = vec4(col * a, a);
  }
`;

/** Three-colour palette per chapter mood (see sceneState.mood). */
const MOODS: [string, string, string][] = [
  ["#9286ff", "#5ee6e0", "#c8cbd2"], // genesis: violet, qubit cyan, silver
  ["#ff9a5c", "#ff6b8a", "#ffd27a"], // classical: ember, rose, gold
  ["#ff6bd0", "#9286ff", "#ff9a5c"], // the break: magenta, violet, ember
  ["#5ee6e0", "#9286ff", "#7cffc4"], // lattice: cyan, violet, mint
  ["#ff6bd0", "#9286ff", "#5ee6e0"], // lab
  ["#9286ff", "#5ee6e0", "#ff6bd0"], // beyond: the full spectrum
].map((m) => m as [string, string, string]);
const MOOD_COLORS = MOODS.map((m) => m.map((h) => new THREE.Color(h)));

type Smooth = { mood: number; shape: number; turb: number; dim: number; offsetX: number; distance: number; spin: number; px: number; py: number };

/** Per-frame update. Lives outside the component: it mutates GPU-facing objects, not React state. */
function tick(state: RootState, delta: number, pts: THREE.Points, m: Smooth) {
  const s = sceneState;
  const { viewport, gl } = state;
  const k = s.reducedMotion ? 1 : 1 - Math.exp(-delta * 4.5);
  m.shape += (s.shape - m.shape) * k;
  m.mood += (s.mood - m.mood) * k;
  m.turb += ((s.reducedMotion ? 0 : s.turbulence) - m.turb) * k;
  m.dim += (s.dim - m.dim) * k;
  m.offsetX += (s.offsetX * Math.min(1, viewport.aspect) - m.offsetX) * k;
  m.distance += (s.distance - m.distance) * k;
  m.spin += (s.spin - m.spin) * k;
  const kp = 1 - Math.exp(-delta * 3);
  m.px += (s.pointerX - m.px) * kp;
  m.py += (s.pointerY - m.py) * kp;

  const u = (pts.material as THREE.ShaderMaterial).uniforms;
  u.uShape.value = m.shape;
  u.uTurb.value = m.turb;
  u.uDim.value = m.dim;
  u.uTime.value = state.clock.elapsedTime;
  u.uPixelRatio.value = gl.getPixelRatio();
  u.uMotion.value = s.reducedMotion ? 0 : 1;
  u.uSize.value = viewport.width < 6 ? 44 : 54;

  // Palette: blend the two moods either side of the current one.
  const mi = Math.min(MOODS.length - 2, Math.max(0, Math.floor(m.mood)));
  const mf = THREE.MathUtils.clamp(m.mood - mi, 0, 1);
  (["uC1", "uC2", "uC3"] as const).forEach((key, j) => u[key].value.copy(MOOD_COLORS[mi][j]).lerp(MOOD_COLORS[mi + 1][j], mf));

  // Click pulse
  if (s.pulseAt === Infinity) s.pulseAt = state.clock.elapsedTime;
  const age = state.clock.elapsedTime - s.pulseAt;

  const idle = s.reducedMotion ? 0 : state.clock.elapsedTime * 0.045;
  const facing = THREE.MathUtils.smoothstep(m.shape, 2.4, 3); // the logo faces the viewer
  pts.rotation.y = (idle + m.spin + m.px * 0.25) * (1 - facing);
  pts.rotation.x = (-m.py * 0.18 + (m.shape > 2 ? 0 : 0.1)) * (1 - facing);
  pts.position.x = m.offsetX;
  // On narrow screens the logo shrinks so its ring (radius 1.0) stays inside the frame.
  const fit = Math.min(1, (viewport.width * 0.42) / 1.0);
  pts.scale.setScalar(1 + (fit - 1) * facing);

  state.camera.position.z = m.distance;
  state.camera.position.x = m.px * 0.3;
  state.camera.position.y = m.py * 0.2;
  state.camera.lookAt(m.offsetX * 0.4, 0, 0);

  // pointer in world space at z = 0
  const vw = (viewport.width / 2) * (m.distance / 9.5);
  const vh = (viewport.height / 2) * (m.distance / 9.5);
  u.uPointer.value.set(s.pointerX * vw, s.pointerY * vh, 0);
  u.uPulse.value.set(s.pulseX * vw, s.pulseY * vh, age);

  if (!s.firstFrame) {
    s.firstFrame = true;
    window.dispatchEvent(new Event("osrom:scene-ready"));
  }
}

function Particles({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const rand = mulberry32(4663);
    const g = new THREE.BufferGeometry();
    const p0 = genesisCloud(count, rand);
    const logo = logoShape(count, rand);
    g.setAttribute("position", new THREE.BufferAttribute(p0, 3));
    g.setAttribute("aP0", new THREE.BufferAttribute(p0, 3));
    g.setAttribute("aP1", new THREE.BufferAttribute(classicalTorus(count, rand), 3));
    g.setAttribute("aP2", new THREE.BufferAttribute(latticeCrystal(count, rand), 3));
    g.setAttribute("aP3", new THREE.BufferAttribute(logo.positions, 3));
    g.setAttribute("aAccent", new THREE.BufferAttribute(logo.accent, 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(logo.colors, 3));
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) seeds[i] = rand();
    g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 8);
    return g;
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        premultipliedAlpha: true,
        uniforms: {
          uShape: { value: 0 },
          uTime: { value: 0 },
          uTurb: { value: 0 },
          uDim: { value: 1 },
          uSize: { value: 34 },
          uPixelRatio: { value: 1 },
          uMotion: { value: 1 },
          uPointer: { value: new THREE.Vector3(99, 99, 0) },
          uPulse: { value: new THREE.Vector3(0, 0, 99) },
          uC1: { value: MOOD_COLORS[0][0].clone() },
          uC2: { value: MOOD_COLORS[0][1].clone() },
          uC3: { value: MOOD_COLORS[0][2].clone() },
        },
      }),
    [],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  const smooth = useRef<Smooth>({ mood: 0, shape: 0, turb: 0, dim: 1, offsetX: 0, distance: 9.5, spin: 0, px: 0, py: 0 });

  useFrame((state, delta) => {
    if (ref.current) tick(state, delta, ref.current, smooth.current);
  });

  return <points ref={ref} geometry={geometry} material={material} frustumCulled={false} />;
}

/** Lowers the device pixel ratio when frames take too long. */
function AdaptiveQuality() {
  const { setDpr, gl } = useThree();
  const acc = useRef({ t: 0, n: 0 });
  useFrame((_, delta) => {
    const a = acc.current;
    a.t += delta;
    a.n++;
    if (a.n >= 90) {
      const avg = a.t / a.n;
      const dpr = gl.getPixelRatio();
      if (avg > 1 / 40 && dpr > 1) setDpr(Math.max(1, dpr - 0.25));
      else if (avg < 1 / 58 && dpr < Math.min(1.75, window.devicePixelRatio)) setDpr(Math.min(1.75, dpr + 0.25));
      a.t = 0;
      a.n = 0;
    }
  });
  return null;
}

export default function LatticeScene() {
  const count = useMemo(() => {
    if (typeof window === "undefined") return 4000;
    const small = window.matchMedia("(max-width: 768px)").matches;
    const cores = navigator.hardwareConcurrency || 4;
    if (small || cores <= 4) return 3200;
    return 7000;
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      sceneState.pointerX = (e.clientX / window.innerWidth) * 2 - 1;
      sceneState.pointerY = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    // Clicking empty space sends a ripple through the field. Controls keep their normal behaviour.
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.("a,button,input,textarea,select,label,[role=dialog]")) return;
      sceneState.pulseX = (e.clientX / window.innerWidth) * 2 - 1;
      sceneState.pulseY = -((e.clientY / window.innerHeight) * 2 - 1);
      sceneState.pulseAt = Infinity; // stamped by the render loop on its next frame
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
    };
  }, []);

  return (
    <Canvas
      dpr={[1, 1.75]}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: 42, near: 0.1, far: 60, position: [0, 0, 9.5] }}
      aria-hidden
    >
      <Particles count={count} />
      <AdaptiveQuality />
    </Canvas>
  );
}
