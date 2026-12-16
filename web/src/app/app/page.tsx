import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader, StatusTag } from "@/components/layout/Page";
import { APP_MODULES } from "@/lib/site";

export const metadata: Metadata = { title: "Application" };

const DETAIL: Record<string, { needs: string; secrets: string }> = {
  "/app/radar": { needs: "An address. No wallet needed.", secrets: "None. Read-only RPC calls." },
  "/app/cipher": { needs: "Nothing.", secrets: "Generated in your browser, discarded when you leave." },
  "/app/verify": { needs: "Nothing.", secrets: "Generated in your browser, exportable by you." },
  "/app/identity": { needs: "A browser wallet and a network with OSROMIdentity deployed.", secrets: "PQ secret key stays in the browser; only the public key is sent." },
  "/app/vault": { needs: "A wallet on a test network with an OSROMVault deployed.", secrets: "One-time keys generated in the browser. You must store them." },
};

export default function AppOverview() {
  return (
    <>
      <PageHeader
        title="The OSROM application"
        lede="Five modules. Three work entirely in your browser with no wallet. Two write to the chain and are experimental: read what each one does and does not protect before you use it."
      />
      <div className="wrap pb-28">
        <ul className="border-b border-rule">
          {APP_MODULES.map((m) => (
            <li key={m.href} className="border-t border-rule">
              <Link href={m.href} className="group grid gap-4 px-3 py-8 transition-colors hover:bg-carbon md:-mx-3 md:grid-cols-[1.1fr_1.4fr_8rem_auto] md:items-baseline md:px-3">
                <span>
                  <span className="heading block text-[2rem] transition-colors group-hover:text-violet">{m.label}</span>
                  <span className="mt-1 block text-silver">{m.summary}</span>
                </span>
                <dl className="grid gap-2 text-[0.9rem]">
                  <div>
                    <dt className="inline text-steel">Needs </dt>
                    <dd className="inline">{DETAIL[m.href].needs}</dd>
                  </div>
                  <div>
                    <dt className="inline text-steel">Secrets </dt>
                    <dd className="inline">{DETAIL[m.href].secrets}</dd>
                  </div>
                </dl>
                <span>{m.status && <StatusTag status={m.status} />}</span>
                <span aria-hidden className="hidden text-[1.5rem] text-steel transition-[color,transform] group-hover:translate-x-1 group-hover:text-violet md:block">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
