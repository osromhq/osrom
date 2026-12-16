"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { SceneLayer } from "./SceneLayer";
import { HeroLattice } from "./HeroLattice";
import { Loader } from "./Loader";
import { SoundToggle } from "./SoundToggle";
import { sceneState } from "./scene/state";
import { ExposureDiagram } from "./ExposureDiagram";
import { AlgorithmExplorer } from "./AlgorithmExplorer";
import { ArchitectureMap } from "./ArchitectureMap";
import { LiveSignDemo } from "./LiveSignDemo";
import { NetworkStatus } from "@/components/network/NetworkStatus";

function Words({ text, className, hero }: { text: string; className?: string; hero?: boolean }) {
  const words = text.split(" ");
  return (
    <span className={className} aria-label={text} data-reveal data-hero={hero ? "" : undefined}>
      {words.map((w, i) => (
        <span key={i} aria-hidden className="inline-block -mb-[0.16em] overflow-hidden pb-[0.24em] align-bottom">
          <span data-word className="inline-block will-change-transform">
            {w}
            {" "}
          </span>
        </span>
      ))}
    </span>
  );
}

/** Each chapter carries the colour of its scene mood. */
const TONE: Record<string, string> = {
  "01": "var(--color-violet)",
  "02": "var(--color-ember)",
  "03": "var(--color-magenta)",
  "04": "var(--color-cyan)",
  "05": "var(--color-magenta)",
  "06": "var(--color-cyan)",
  "07": "var(--color-violet)",
};

function Chapter({ n, title, center }: { n: string; title: string; center?: boolean }) {
  const tone = TONE[n] ?? "var(--color-silver)";
  return (
    <p className={`mb-8 flex items-center gap-4 text-label text-silver [text-shadow:0_0_10px_var(--color-obsidian),0_0_3px_var(--color-obsidian)] ${center ? "justify-center" : ""}`}>
      <span className="data" style={{ color: tone }}>{n}</span>
      <span aria-hidden className="h-px w-10" style={{ background: tone }} />
      {title}
    </p>
  );
}

const PrimaryLink = ({ href, children, onClick }: { href: string; children: React.ReactNode; onClick?: (e: React.MouseEvent) => void }) => (
  <Link
    href={href}
    onClick={onClick}
    className="btn-spectrum group inline-flex h-12 items-center gap-3 px-6 text-[0.9rem] tracking-[0.04em] text-obsidian"
  >
    {children}
    <svg aria-hidden width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="currentColor" strokeWidth="1.5" className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"><path d="M1.5 9.5l8-8M3 1.5h6.5V8" /></svg>
  </Link>
);

const GhostLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="btn-ghost-spectrum inline-flex h-12 items-center px-6 text-[0.9rem] tracking-[0.04em] text-white">
    {children}
  </Link>
);

export function HomeExperience() {
  const root = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    sceneState.reducedMotion = reduced;
    const wideStart = window.matchMedia("(min-width: 1024px)").matches;
    Object.assign(sceneState, { mood: 0, shape: 0, turbulence: 0, dim: 0, offsetX: wideStart ? 1.7 : 0, distance: 9.5, spin: 0 });

    let lenis: Lenis | null = null;
    const raf = (t: number) => lenis?.raf(t * 1000);
    if (!reduced) {
      lenis = new Lenis({ duration: 1.15, smoothWheel: true });
      lenisRef.current = lenis;
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
    }

    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      const S = sceneState;
      const seg = (trigger: string, start: string, end: string, vars: gsap.TweenVars) =>
        gsap.timeline({ scrollTrigger: { trigger, start, end, scrub: true } }).to(S, { ease: "none", ...vars, immediateRender: false });

      // Scroll choreography. The render loop eases toward these targets.
      mm.add({ wide: "(min-width: 1024px)", narrow: "(max-width: 1023px)" }, (c) => {
        const wide = c.conditions?.wide;
        const side = wide ? 2.5 : 0;
        seg("#ch-classical", "top bottom", "top top", { shape: 1, mood: 1, offsetX: side, distance: 9, dim: wide ? 1 : 0.55 });
        seg("#ch-classical", "center center", "bottom top", { turbulence: 1, mood: 2, spin: 0.8 });
        seg("#ch-transition", "top bottom", "top 20%", { shape: 2, mood: 3, turbulence: 0, spin: 1.6, offsetX: wide ? 2.3 : 0, dim: wide ? 0.8 : 0.45 });
        seg("#ch-architecture", "top bottom", "top 30%", { dim: 0.22, offsetX: 0, distance: 11, spin: 2.4 });
        seg("#ch-lab", "top bottom", "top 30%", { dim: 0.45, mood: 4, offsetX: wide ? -2.2 : 0, distance: 9.5, spin: 3.2 });
        seg("#ch-network", "top bottom", "top 30%", { dim: 0.2, mood: 3, offsetX: 0, spin: 3.8 });
        seg("#ch-beyond", "top bottom", "top top", { shape: 3, mood: 5, dim: 1, offsetX: 0, distance: 8.6, spin: 4.4 });
      });


      gsap.to("[data-progress]", { scaleX: 1, ease: "none", scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: true } });

      if (!reduced) {
        // Headline reveals: one per chapter, on entry.
        gsap.utils.toArray<HTMLElement>("[data-reveal]:not([data-hero])").forEach((el) => {
          gsap.from(el.querySelectorAll("[data-word]"), {
            yPercent: 130,
            duration: 1.1,
            ease: "expo.out",
            stagger: 0.045,
            scrollTrigger: { trigger: el, start: "top 85%", once: true },
          });
        });
      }
    }, root);

    // Hero entrance after the loader: the one orchestrated moment.
    const heroIn = () => {
      if (reduced) return;
      gsap.fromTo("[data-hero] [data-word]", { yPercent: 130 }, { yPercent: 0, duration: 1.4, ease: "expo.out", stagger: 0.07 });
      gsap.fromTo("[data-hero-fade]", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1.2, ease: "expo.out", delay: 0.45, stagger: 0.08 });
    };
    window.addEventListener("osrom:intro-done", heroIn, { once: true });

    return () => {
      window.removeEventListener("osrom:intro-done", heroIn);
      ctx.revert();
      mm.revert();
      gsap.ticker.remove(raf);
      lenis?.destroy();
      lenisRef.current = null;
    };
  }, []);

  const explore = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById("ch-classical");
    if (!el) return;
    if (lenisRef.current) lenisRef.current.scrollTo(el, { duration: 1.8 });
    else el.scrollIntoView();
    el.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  };

  return (
    <div ref={root} className="relative">
      <SceneLayer />
      <div aria-hidden data-progress className="progress-spectrum fixed inset-x-0 top-0 z-50 h-0.5" />
      <Loader />
      <SoundToggle />

      {/* 01 Genesis */}
      <section id="ch-genesis" aria-labelledby="h-genesis" className="relative z-10 flex min-h-[100svh] flex-col justify-end">
        <HeroLattice />
        <div className="hero-wrap wrap w-full pb-24 pt-32 md:pb-28">
          <div data-hero-fade>
            <Chapter n="01" title="Genesis" />
          </div>
          <h1 id="h-genesis" className="display text-h1">
            <Words text="Beyond the Classical Era." className="block max-w-[13ch]" hero />
          </h1>
          <div className="hero-gap mt-10 grid gap-10 md:grid-cols-[1fr_auto] md:items-end">
            <div data-hero-fade>
              <p className="max-w-[40ch] text-lede text-silver">Cryptographic infrastructure engineered for the post-quantum world.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <PrimaryLink href="#ch-classical" onClick={explore}>
                  Explore OSROM
                </PrimaryLink>
                <GhostLink href="/lab">Enter Quantum Lab</GhostLink>
              </div>
            </div>
            <dl data-hero-fade className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1.5 text-[0.8125rem] [&>dt]:text-silver [&>dd]:text-white">
              <dt className="text-steel">Standards</dt>
              <dd className="data text-silver">FIPS 203, 204, 205</dd>
              <dt className="text-steel">Target network</dt>
              <dd className="data text-silver">Robinhood Chain, 4663</dd>
              <dt className="text-steel">Build</dt>
              <dd className="data text-silver">Research preview, unaudited</dd>
            </dl>
          </div>
        </div>
        <div data-hero-fade className="absolute bottom-6 left-1/2 hidden md:flex -translate-x-1/2 flex-col items-center gap-2 text-label tracking-[0.18em] text-steel" aria-hidden>
          Scroll
          <span className="relative h-10 w-px overflow-hidden bg-rule">
            <span className="absolute inset-x-0 top-0 h-1/2 animate-[scrollcue_2.2s_ease-in-out_infinite] bg-silver motion-reduce:animate-none" />
          </span>
        </div>
      </section>

      {/* 02 The Classical Limit — pinned with CSS sticky while the torus forms and then destabilises */}
      <section id="ch-classical" aria-labelledby="h-classical" className="relative z-10 lg:h-[210vh]">
        <div className="wrap grid min-h-[100svh] items-center gap-12 py-28 lg:sticky lg:top-0 lg:grid-cols-2 lg:py-0">
          <div className="max-w-[34rem]">
            <Chapter n="02" title="The classical limit" />
            <h2 id="h-classical" tabIndex={-1} className="display text-h2 outline-none">
              <Words text="The foundations of trust are changing." />
            </h2>
            <div className="prose-osrom mt-8 text-silver">
              <p>
                Blockchain accounts are secured by elliptic-curve signatures. Their safety rests on one assumption: that recovering a private
                key from its public key, the elliptic-curve discrete logarithm problem, is infeasible.
              </p>
              <p>
                Shor&apos;s algorithm solves that problem in polynomial time on a large, fault-tolerant quantum computer. No such machine exists
                today, and estimates of when one might range widely. When one does, every public key that is already visible becomes a
                target, and data protected by classical key exchange can be decrypted after the fact.
              </p>
            </div>
          </div>
          <div className="panel p-5 md:p-7 lg:ml-auto lg:w-[min(100%,34rem)]">
            <ExposureDiagram />
          </div>
        </div>
      </section>

      {/* 03 The Quantum Transition */}
      <section id="ch-transition" aria-labelledby="h-transition" className="relative z-10 py-32">
        <div className="wrap">
          <div className="max-w-[40rem]">
            <Chapter n="03" title="The quantum transition" />
            <h2 id="h-transition" className="display text-h2">
              <Words text="A new architecture of trust." />
            </h2>
            <p className="mt-8 max-w-[52ch] text-lede text-silver">
              In August 2024 NIST published three post-quantum standards. Two rest on the hardness of problems in structured lattices; one
              rests on hash functions alone.
            </p>
          </div>
          <div className="mt-16 panel p-6 md:p-10 lg:w-[62%]">
            <AlgorithmExplorer />
          </div>
        </div>
      </section>

      {/* 04 OSROM Architecture */}
      <section id="ch-architecture" aria-labelledby="h-architecture" className="relative z-10 py-32">
        <div className="wrap">
          <Chapter n="04" title="OSROM architecture" />
          <h2 id="h-architecture" className="display max-w-[18ch] text-h2">
            <Words text="Seven components, one boundary." />
          </h2>
          <p className="mt-8 max-w-[56ch] text-lede text-silver">
            Everything secret stays in your browser. Only public keys, commitments and signatures cross into the chain. Each component is
            labelled with what is built today.
          </p>
          <div className="mt-16">
            <ArchitectureMap />
          </div>
        </div>
      </section>

      {/* 05 Quantum Laboratory */}
      <section id="ch-lab" aria-labelledby="h-lab" className="relative z-10 py-32">
        <div className="wrap grid gap-16 lg:grid-cols-2">
          <div className="lg:order-2">
            <Chapter n="05" title="Quantum laboratory" />
            <h2 id="h-lab" className="display text-h2">
              <Words text="Cryptography you can experience." />
            </h2>
            <p className="mt-8 max-w-[46ch] text-lede text-silver">
              Not an animation of a signature. A real ML-DSA-44 key pair, generated in your browser a moment ago, signing and verifying as you
              type.
            </p>
            <div className="mt-10">
              <PrimaryLink href="/lab">Enter Quantum Lab</PrimaryLink>
            </div>
          </div>
          <div className="panel p-6 md:p-10 lg:order-1">
            <LiveSignDemo />
          </div>
        </div>
      </section>

      {/* 06 Network Infrastructure */}
      <section id="ch-network" aria-labelledby="h-network" className="relative z-10 pb-16 pt-32">
        <div className="wrap">
          <Chapter n="06" title="Network infrastructure" />
          <h2 id="h-network" className="display max-w-[18ch] text-h2">
            <Words text="Read directly from Robinhood Chain." />
          </h2>
          <p className="mt-8 max-w-[56ch] text-lede text-silver">
            These values come from the public RPC endpoints, requested by your browser right now. If an endpoint cannot be reached, this
            panel says so instead of showing a number.
          </p>
          <div className="mt-14 panel p-6 md:p-10">
            <NetworkStatus />
          </div>
        </div>
      </section>

      {/* 07 Beyond */}
      <section id="ch-beyond" aria-labelledby="h-beyond" className="relative z-10 h-[150vh]">
        <div className="sticky top-0 flex h-[100svh] flex-col items-center justify-end pb-[12vh] text-center">
          <div className="wrap">
            <Chapter n="07" title="Beyond" center />
            <h2 id="h-beyond" className="display mx-auto max-w-[14ch] text-h2">
              <Words text="The future of trust begins here." />
            </h2>
            <div className="mt-10 flex justify-center">
              <PrimaryLink href="/app">Launch OSROM</PrimaryLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
