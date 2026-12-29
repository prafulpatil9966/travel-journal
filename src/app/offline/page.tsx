"use client";

import { WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <main className="mx-auto grid min-h-[70dvh] max-w-[560px] place-items-center px-5 py-16 text-center">
      <div>
        <WifiOff size={34} className="mx-auto text-[var(--terracotta)]" />
        <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">No connection</p>
        <h1 className="mt-2 font-display text-5xl font-semibold">You&apos;re offline</h1>
        <p className="mt-4 leading-7 text-[rgba(69,55,44,.72)]">Your journeys, memories and documents are stored securely online, so they can&apos;t be shown until you reconnect. Anything you haven&apos;t saved yet has not been synced.</p>
        <button type="button" onClick={() => window.location.reload()} className="btn-primary mt-8">Try again</button>
      </div>
    </main>
  );
}
