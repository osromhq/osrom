"use client";

import { useEffect, useRef, useState } from "react";
import { sceneState } from "./scene/state";

type Engine = { ac: AudioContext; master: GainNode; filter: BiquadFilterNode; raf: number; chime: (f: number) => void };

/**
 * Ambient score synthesised with WebAudio (no audio files). Off by default; it only starts
 * after an explicit click. A pad in the range phone speakers can play, a filter that opens as
 * the structure moves toward the lattice, and a soft chime each time a chapter comes in.
 */
export function SoundToggle() {
  const [on, setOn] = useState(false);
  // Out of the way while the footer is on screen.
  const [overFooter, setOverFooter] = useState(false);
  useEffect(() => {
    const footer = document.querySelector("[data-site-footer]");
    if (!footer) return;
    const io = new IntersectionObserver(([e]) => setOverFooter(e.isIntersecting));
    io.observe(footer);
    return () => io.disconnect();
  }, []);
  const eng = useRef<Engine | null>(null);

  useEffect(() => () => {
    if (eng.current) {
      cancelAnimationFrame(eng.current.raf);
      eng.current.ac.close();
    }
  }, []);

  // Chime when a chapter enters the viewport, pitched by chapter.
  useEffect(() => {
    if (!on) return;
    const notes = [659.25, 587.33, 523.25, 783.99, 698.46, 880, 987.77]; // E5 D5 C5 G5 F5 A5 B5
    const seen = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting || seen.has(e.target)) continue;
        seen.add(e.target);
        const i = Array.from(document.querySelectorAll("section[id^='ch-']")).indexOf(e.target);
        eng.current?.chime(notes[Math.max(0, i) % notes.length]);
      }
    }, { threshold: 0.35 });
    document.querySelectorAll("section[id^='ch-']").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [on]);

  const build = (): Engine => {
    const ac = new AudioContext();
    const master = ac.createGain();
    master.gain.value = 0;
    const comp = ac.createDynamicsCompressor();
    master.connect(comp).connect(ac.destination);

    // Simple feedback delay as a space.
    const delay = ac.createDelay(1);
    delay.delayTime.value = 0.38;
    const fb = ac.createGain();
    fb.gain.value = 0.35;
    const wet = ac.createGain();
    wet.gain.value = 0.3;
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(master);

    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    filter.Q.value = 0.8;
    filter.connect(master);
    filter.connect(delay);

    // A-minor-ish pad: A3 E4 A4 C5, two detuned oscillators each, plus a low A2 for weight.
    const pad: [number, OscillatorType, number][] = [
      [110, "sine", 0.35],
      [220, "triangle", 0.22],
      [329.63, "triangle", 0.16],
      [440, "sine", 0.12],
      [523.25, "sine", 0.07],
    ];
    for (const [f, type, g] of pad) {
      for (const detune of [-6, 6]) {
        const o = ac.createOscillator();
        o.type = type;
        o.frequency.value = f;
        o.detune.value = detune;
        const og = ac.createGain();
        og.gain.value = g;
        o.connect(og).connect(filter);
        o.start();
      }
    }
    // Slow swell on the pad.
    const lfo = ac.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoAmt = ac.createGain();
    lfoAmt.gain.value = 260;
    lfo.connect(lfoAmt).connect(filter.frequency);
    lfo.start();

    const chime = (f: number) => {
      const t = ac.currentTime;
      for (const [mult, g] of [[1, 0.22], [2, 0.08], [3.01, 0.04]] as const) {
        const o = ac.createOscillator();
        o.type = "sine";
        o.frequency.value = f * mult;
        const env = ac.createGain();
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(g, t + 0.01);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
        o.connect(env);
        env.connect(master);
        env.connect(delay);
        o.start(t);
        o.stop(t + 2.5);
      }
    };

    const e: Engine = { ac, master, filter, raf: 0, chime };
    const loop = () => {
      filter.frequency.setTargetAtTime(700 + sceneState.shape * 700, ac.currentTime, 0.5);
      e.raf = requestAnimationFrame(loop);
    };
    e.raf = requestAnimationFrame(loop);
    return e;
  };

  const toggle = async () => {
    if (!eng.current) eng.current = build();
    const { ac, master, chime } = eng.current;
    if (!on) {
      await ac.resume();
      master.gain.setTargetAtTime(0.5, ac.currentTime, 0.6);
      chime(659.25);
    } else {
      master.gain.setTargetAtTime(0, ac.currentTime, 0.25);
      setTimeout(() => ac.suspend(), 900);
    }
    setOn(!on);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      tabIndex={overFooter ? -1 : 0}
      className={`fixed bottom-6 right-[var(--gutter)] z-40 flex transition-[opacity,color,border-color] duration-300 ${overFooter ? "pointer-events-none opacity-0" : "opacity-100"} items-center gap-2.5 rounded-full border px-4 py-2 text-label tracking-[0.14em] backdrop-blur ${
        on ? "border-violet/60 text-white" : "animate-pulse border-white/25 text-silver hover:text-white"
      }`}
    >
      <span aria-hidden className="flex h-3 items-end gap-[2px]">
        {[0.5, 1, 0.7, 0.35].map((h, i) => (
          <span key={i} className={`w-[2px] bg-current ${on ? "animate-pulse" : ""}`} style={{ height: on ? `${h * 100}%` : "2px", animationDelay: `${i * 120}ms` }} />
        ))}
      </span>
      {on ? (
        "Sound on"
      ) : (
        <>
          <span className="[@media(hover:hover)]:hidden">Tap for sound</span>
          <span className="hidden [@media(hover:hover)]:inline">Click for sound</span>
        </>
      )}
    </button>
  );
}
