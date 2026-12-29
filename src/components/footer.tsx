import Link from "next/link";
import { Camera, MapPin } from "lucide-react";

export function Footer() {
  return (
    <footer className="hidden border-t border-[var(--line)] bg-[rgba(255,249,239,.38)] md:block">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-full border border-[var(--ink)]/25 font-display text-lg font-semibold">V</span>
            <div>
              <p className="font-display text-xl font-semibold leading-none">Vintage</p>
              <p className="mt-1 text-[9px] uppercase tracking-[0.24em] text-[var(--terracotta)]">Travel Journal</p>
            </div>
          </div>
          <p className="mt-5 max-w-sm font-hand text-xl leading-6">Collect moments, not things.</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-7 gap-y-4 text-sm">
          <Link href="/journeys" className="hover:text-[var(--terracotta)]">Journeys</Link>
          <Link href="/memories" className="hover:text-[var(--terracotta)]">Memories</Link>
          <Link href="/itineraries" className="hover:text-[var(--terracotta)]">Itineraries</Link>
          <a href="#" aria-label="Photo gallery" className="grid h-9 w-9 place-items-center rounded-full border border-[var(--line)] hover:text-[var(--terracotta)]"><Camera size={15} /></a>
        </div>

        <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[rgba(69,55,44,.58)] md:col-span-2">
          <MapPin size={12} /> Written somewhere between here and elsewhere · 2026
        </p>
      </div>
    </footer>
  );
}
