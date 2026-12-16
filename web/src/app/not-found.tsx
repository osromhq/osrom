import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";

export default function NotFound() {
  return (
    <div className="wrap flex min-h-[80svh] flex-col justify-center pt-24">
      <LogoMark size={40} className="mb-10" />
      <h1 className="display text-h2">No such page.</h1>
      <p className="mt-6 max-w-[48ch] text-lede text-silver">The address may be mistyped, or the page may have moved.</p>
      <div className="mt-10 flex gap-6">
        <Link className="text-white underline decoration-steel underline-offset-4 hover:decoration-violet" href="/">
          Go to the homepage
        </Link>
        <Link className="text-white underline decoration-steel underline-offset-4 hover:decoration-violet" href="/app">
          Open the application
        </Link>
      </div>
    </div>
  );
}
