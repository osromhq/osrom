"use client";

/**
 * The split-ring mark as a real 3D object: two extruded, bevelled halves in a glossy,
 * iridescent material coloured with the brand gradient. On load the halves slide together
 * along the cut; afterwards the object sways slowly and leans towards the pointer.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MARK, brandColorAt, halfOutline } from "./emblem";
import { LogoMark } from "./Logo";

const CUT = (-MARK.cut * Math.PI) / 180;

function halfGeometry(side: 1 | -1) {
  // Mark units → world units: outer radius 1, y up.
  const pts = halfOutline(side, 72).map(([x, y]) => new THREE.Vector2((x - MARK.c) / MARK.R, -(y - MARK.c) / MARK.R));
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 8,
    curveSegments: 1,
  });
  g.translate(0, 0, -0.12);
  const pos = g.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const [r, gr, b] = brandColorAt(MARK.c + pos.getX(i) * MARK.R, MARK.c - pos.getY(i) * MARK.R);
    c.setRGB(r, gr, b, THREE.SRGBColorSpace).offsetHSL(0, 0.25, -0.06); // deeper than the flat mark: reflections lighten it
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

function Mark({ motion }: { motion: boolean }) {
  const group = useRef<THREE.Group>(null);
  const top = useRef<THREE.Mesh>(null);
  const bottom = useRef<THREE.Mesh>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const start = useRef<number | null>(null);
  const gl = useThree((s) => s.gl);
  const geos = useMemo(() => [halfGeometry(1), halfGeometry(-1)] as const, []);
  // Studio reflections from three's RoomEnvironment, prefiltered once.
  const envMap = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const t = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    return t;
  }, [gl]);
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        envMap,
        vertexColors: true,
        metalness: 0.35,
        roughness: 0.24,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
        sheen: 0.4,
        sheenColor: new THREE.Color("#b9a8ff"),
        iridescence: 0.4,
        iridescenceIOR: 1.35,
        iridescenceThicknessRange: [180, 560],
        envMapIntensity: 0.6,
      }),
    [envMap],
  );
  useEffect(
    () => () => {
      geos.forEach((g) => g.dispose());
      material.dispose();
      envMap.dispose();
    },
    [geos, material, envMap],
  );
  useEffect(() => {
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (start.current === null) start.current = t;
    const g = group.current;
    if (!g || !top.current || !bottom.current) return;
    // Assembly: the halves start apart along the cut and slide home.
    const k = motion ? Math.min(1, (t - start.current) / 1.8) : 1;
    const ease = 1 - Math.pow(1 - k, 4);
    const apart = (1 - ease) * 0.9;
    const ux = Math.cos(CUT) * apart, uy = -Math.sin(CUT) * apart;
    top.current.position.set(ux, uy, 0);
    bottom.current.position.set(-ux, -uy, 0);
    const sway = motion ? t : 0;
    const ry = 0.38 + Math.sin(sway * 0.45) * 0.28 + pointer.current.x * 0.25 + (1 - ease) * -1.2;
    const rx = -0.22 + Math.sin(sway * 0.33) * 0.07 + pointer.current.y * 0.15;
    g.rotation.y += (ry - g.rotation.y) * 0.08;
    g.rotation.x += (rx - g.rotation.x) * 0.08;
    g.rotation.z = 0.06;
    g.position.y = motion ? Math.sin(t * 0.8) * 0.05 : 0;
  });

  return (
    <group ref={group} rotation={[-0.22, -0.7, 0.06]}>
      <mesh ref={top} geometry={geos[0]} material={material} />
      <mesh ref={bottom} geometry={geos[1]} material={material} />
    </group>
  );
}

export default function Logo3D({ className }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ webgl: boolean; motion: boolean } | null>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    let webgl = false;
    try {
      const c = document.createElement("canvas");
      webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- capability check runs once on the client
    setState({ webgl, motion: !window.matchMedia("(prefers-reduced-motion: reduce)").matches });
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (host.current) io.observe(host.current);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={host} className={className}>
      {state && !state.webgl && <LogoMark size={512} title="" className="h-full w-full p-[12%]" />}
      {state?.webgl && (
        <Canvas
          dpr={[1, 2]}
          gl={{ alpha: true, antialias: true }}
          camera={{ position: [0, 0, 5.4], fov: 30 }}
          frameloop={visible && state.motion ? "always" : "demand"}
          style={{ pointerEvents: "none" }}
        >
          <ambientLight intensity={0.15} />
          <directionalLight position={[3, 4, 5]} intensity={1.1} />
          <pointLight position={[-3, 2, 2]} intensity={14} color="#ff6bd0" />
          <pointLight position={[3, -2.5, 2]} intensity={14} color="#5ee6e0" />
          <Mark motion={state.motion} />
        </Canvas>
      )}
    </div>
  );
}
