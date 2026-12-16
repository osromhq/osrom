import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { REPO_URL, X_URL } from "@/lib/site";
import { XIcon } from "@/components/brand/XIcon";

export function SiteFooter() {
  return (
    <footer data-site-footer className="relative z-10 border-t border-rule bg-obsidian">
      <div className="wrap grid gap-10 py-14 text-[0.9rem] md:grid-cols-2 lg:grid-cols-4 lg:gap-16">
        <div className="space-y-4">
          <LogoMark size={30} className="text-white" />
          <p className="max-w-[38ch] text-steel">
            Research software for post-quantum cryptography on EVM networks. Unaudited. Nothing here makes an existing
            account quantum-resistant on its own.
          </p>
          <a
            href={X_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 text-steel transition-colors hover:text-white"
          >
            <XIcon size={16} />
            <span>@osromhq</span>
          </a>
        </div>
        <nav aria-label="Documentation" className="space-y-2">
          <h2 className="mb-3 text-label text-steel">Documentation</h2>
          <Link className="block hover:text-white" href="/docs">Docs</Link>
          <Link className="block hover:text-white" href="/technology">Architecture</Link>
          <Link className="block hover:text-white" href="/research">Research</Link>
          {REPO_URL && (
            <a className="block hover:text-white" href={REPO_URL} rel="noopener noreferrer" target="_blank">
              Source repository
            </a>
          )}
        </nav>
        <nav aria-label="Network" className="space-y-2">
          <h2 className="mb-3 text-label text-steel">Network</h2>
          <Link className="block hover:text-white" href="/network">Status</Link>
          <a className="block hover:text-white" href="https://docs.robinhood.com/chain" rel="noopener noreferrer" target="_blank">
            Robinhood Chain docs
          </a>
        </nav>
        <nav aria-label="Security" className="space-y-2">
          <h2 className="mb-3 text-label text-steel">Security</h2>
          <Link className="block hover:text-white" href="/security">Security model</Link>
          <Link className="block hover:text-white" href="/security#disclosure">Report a vulnerability</Link>
        </nav>
      </div>
      <div className="wrap flex flex-wrap justify-between gap-4 border-t border-rule pt-6 pb-16 text-label text-steel">
        <span>OSROM — Beyond the Classical Era.</span>
        <span>$OSROM is a proposed ticker. No token has been issued.</span>
      </div>
    </footer>
  );
}
