/**
 * Mutable state shared between the scroll timeline (GSAP) and the render loop (R3F).
 * Kept outside React so scrolling never triggers re-renders.
 */
export const sceneState = {
  /** 0 genesis → 1 classical torus → 2 lattice → 3 logo */
  shape: 0,
  /** Disorder applied during the classical → post-quantum break */
  turbulence: 0,
  /** Overall opacity multiplier; lowered behind dense text */
  dim: 1,
  /** Horizontal offset of the structure, in world units */
  offsetX: 0,
  /** Camera distance */
  distance: 9.5,
  /** Additional rotation applied by scroll, radians */
  spin: 0,
  /** Colour mood, continuous: 0 genesis, 1 classical, 2 break, 3 lattice, 4 lab, 5 beyond */
  mood: 0,
  /** Seconds since the last click pulse, and where it started (normalised device coords) */
  pulseAt: -10,
  pulseX: 0,
  pulseY: 0,
  pointerX: 0,
  pointerY: 0,
  reducedMotion: false,
  firstFrame: false,
};

export type SceneState = typeof sceneState;

// Development only: lets automated checks read the scene state from the browser.
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
  (window as unknown as { __osromScene?: SceneState }).__osromScene = sceneState;
}
