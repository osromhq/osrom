"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/brand/Logo";
import { REPO_URL, SITE_ROUTES, STATUS_LABEL, X_URL } from "@/lib/site";
import { GitHubIcon } from "@/components/brand/GitHubIcon";
import { XIcon } from "@/components/brand/XIcon";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const button = buttonRef.current;
    dialogRef.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "Tab" && dialogRef.current) {
        const f = dialogRef.current.querySelectorAll<HTMLElement>("a,button");
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
      (prev ?? button)?.focus();
    };
  }, [open]);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-white focus:px-3 focus:py-2 focus:text-obsidian"
      >
        Skip to content
      </a>
      <header className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color,backdrop-filter] duration-300 ${
          scrolled ? "border-rule/70 bg-obsidian/80 backdrop-blur-md" : "border-transparent bg-transparent"
        }`}>
        <div className="wrap flex h-[4.5rem] items-center justify-between">
          <Link href="/" className="pointer-events-auto" aria-label="OSROM home">
            <Wordmark />
          </Link>
          <nav aria-label="Primary" className="pointer-events-auto flex items-center text-[0.8125rem] sm:gap-1 tracking-[0.14em] text-silver">
            <Link href="/research" className="px-1 py-2 hover:text-white sm:px-2">
              Research
            </Link>
            <a
              href={X_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="OSROM on X (@osromhq)"
              className="px-1.5 py-2 text-steel transition-colors hover:text-white sm:px-2.5"
            >
              <XIcon size={15} />
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="OSROM source code on GitHub"
              className="px-1.5 py-2 text-steel transition-colors hover:text-white sm:px-2.5"
            >
              <GitHubIcon size={16} />
            </a>
            <span aria-hidden className="hidden text-steel sm:inline">/</span>
            <button
              ref={buttonRef}
              type="button"
              aria-expanded={open}
              aria-controls="site-menu"
              onClick={() => setOpen((o) => !o)}
              className="-mr-1 px-1 py-2 tracking-[0.14em] hover:text-white sm:mr-0 sm:px-2"
            >
              {open ? "Close" : "Menu"}
            </button>
          </nav>
        </div>
      </header>

      <div
        id="site-menu"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Site menu"
        hidden={!open}
        className="fixed inset-0 z-40 overflow-y-auto bg-obsidian/97 backdrop-blur-sm"
      >
        <div className="wrap grid gap-12 pb-16 pt-32 md:grid-cols-3">
          {SITE_ROUTES.map((g) => (
            <section key={g.group}>
              <h2 className="mb-5 text-label text-steel">{g.group}</h2>
              <ul className="space-y-4">
                {g.routes.map((r) => (
                  <li key={r.href}>
                    <Link href={r.href} className="group block" aria-current={pathname === r.href ? "page" : undefined}>
                      <span className="flex items-baseline gap-3">
                        <span className="heading text-[1.75rem] group-hover:text-violet group-aria-[current=page]:text-violet">
                          {r.label}
                        </span>
                        {r.status && r.status !== "available" && (
                          <span className="text-label text-warn">{STATUS_LABEL[r.status]}</span>
                        )}
                      </span>
                      <span className="mt-1 block max-w-[34ch] text-[0.9rem] text-steel">{r.summary}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
