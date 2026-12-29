import { Share, SquarePlus } from "lucide-react";

export function InstallHint() {
  return (
    <>
      <p className="install-hint mb-2 mt-8 px-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[rgba(69,55,44,.58)]">Install</p>
      <section className="install-hint paper-card p-6">
        <h2 className="font-display text-2xl font-semibold">Add to your iPhone Home Screen</h2>
        <p className="mt-2 text-sm leading-6 text-[rgba(69,55,44,.7)]">Open this site in Safari, then install it for a full-screen, app-like experience.</p>
        <ol className="mt-4 space-y-3 text-sm">
          <li className="flex items-center gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--line)] text-[var(--terracotta)]"><Share size={15} /></span> Tap the Share button in Safari&apos;s toolbar.</li>
          <li className="flex items-center gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--line)] text-[var(--terracotta)]"><SquarePlus size={15} /></span> Choose &ldquo;Add to Home Screen&rdquo;, then tap Add.</li>
        </ol>
      </section>
    </>
  );
}
