import type { ReactNode } from "react";
import { STATUS_LABEL, type Status } from "@/lib/site";

export function StatusTag({ status }: { status: Status }) {
  const color = status === "available" ? "text-violet border-violet/40" : status === "experimental" ? "text-warn border-warn/40" : "text-steel border-rule";
  return (
    <span className={`inline-flex items-center gap-1.5 border px-2 py-0.5 text-label leading-5 ${color}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function PageHeader({
  title,
  lede,
  status,
  children,
}: {
  title: string;
  lede?: ReactNode;
  status?: Status;
  children?: ReactNode;
}) {
  return (
    <header className="wrap pb-14 pt-36 md:pt-44">
      {status && (
        <div className="mb-6">
          <StatusTag status={status} />
        </div>
      )}
      <h1 className="display max-w-[16ch] text-h2">{title}</h1>
      {lede && <div className="mt-7 max-w-[60ch] text-lede leading-relaxed text-silver">{lede}</div>}
      {children}
    </header>
  );
}

export function Notice({ tone = "info", title, children }: { tone?: "info" | "warn" | "fail"; title: string; children: ReactNode }) {
  const bar = tone === "warn" ? "bg-warn" : tone === "fail" ? "bg-fail" : "bg-steel";
  return (
    <aside role={tone === "fail" ? "alert" : "note"} className="relative bg-carbon py-4 pl-6 pr-5 text-[0.95rem]">
      <span aria-hidden className={`absolute inset-y-0 left-0 w-[2px] ${bar}`} />
      <p className="font-normal text-white">{title}</p>
      <div className="mt-1 text-steel">{children}</div>
    </aside>
  );
}

export function Section({ title, children, aside, id }: { title: string; children: ReactNode; aside?: ReactNode; id?: string }) {
  return (
    <section id={id} className="wrap grid gap-8 border-t border-rule py-14 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-16">
      <div>
        <h2 className="heading text-h3">{title}</h2>
        {aside && <div className="mt-4 text-[0.95rem] text-steel">{aside}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function Button({
  children,
  variant = "primary",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" }) {
  const cls =
    variant === "primary"
      ? "btn-spectrum text-obsidian disabled:bg-graphite disabled:text-steel"
      : "btn-ghost-spectrum text-white disabled:text-steel";
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex h-11 items-center justify-center gap-2 px-5 text-[0.9rem] tracking-[0.02em] transition-colors disabled:cursor-not-allowed ${cls} ${rest.className ?? ""}`}
    >
      {children}
    </button>
  );
}

export function Readout({ label, value, mono = true }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="border-t border-rule pt-2.5">
      <dt className="text-label text-steel">{label}</dt>
      <dd className={`mt-1 text-white ${mono ? "data text-[0.875rem]" : ""}`}>{value}</dd>
    </div>
  );
}
