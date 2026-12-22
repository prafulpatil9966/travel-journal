"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const links = [
  { href: "/journeys", label: "Journeys" },
  { href: "/memories", label: "Memories" },
  { href: "/journal", label: "Journal" },
  { href: "/map", label: "Map" },
];

export function Navigation() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    try {
      const supabase = createClient();

      supabase.auth.getUser().then(({ data }) => setSignedIn(Boolean(data.user)));

      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        setSignedIn(Boolean(session?.user));
      });

      return () => data.subscription.unsubscribe();
    } catch {
      // Missing local Supabase credentials leave the navigation signed out.
    }
  }, []);

  return (
    <header className="relative z-50 border-b border-[var(--line)] bg-[rgba(243,235,221,.88)] backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-[1200px] items-center justify-between px-5 sm:px-8">
        <Link href="/" className="group flex items-center gap-3" aria-label="Vintage Travel Journal home">
          <span className="grid h-10 w-10 place-items-center rounded-full border border-[var(--ink)]/25 font-display text-xl font-semibold transition-transform group-hover:-rotate-6">V</span>
          <div className="leading-none">
            <span className="font-display text-[22px] font-semibold">Vintage</span>
            <span className="block text-[10px] uppercase tracking-[0.24em] text-[var(--terracotta)]">Travel Journal</span>
          </div>
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary navigation">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link key={link.href} href={link.href} className="relative py-2 text-sm font-medium transition-colors hover:text-[var(--terracotta)]">
                {link.label}
                {active && <span className="absolute inset-x-0 -bottom-[1px] mx-auto h-px w-5 bg-[var(--terracotta)]" />}
              </Link>
            );
          })}
          {signedIn ? (
            <form action="/auth/signout" method="post">
              <button type="submit" className="text-sm font-medium transition-colors hover:text-[var(--terracotta)]">Sign out</button>
            </form>
          ) : (
            <Link href="/login" className="text-sm font-medium transition-colors hover:text-[var(--terracotta)]">Sign in</Link>
          )}
        </nav>

        <button
          type="button"
          className="grid h-10 w-10 place-items-center border border-[var(--line)] md:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {open && (
        <nav className="border-t border-[var(--line)] px-5 py-4 md:hidden" aria-label="Mobile navigation">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block border-b border-[var(--line)] py-3 font-display text-xl last:border-0"
            >
              {link.label}
            </Link>
          ))}
          {signedIn ? (
            <form action="/auth/signout" method="post">
              <button type="submit" className="block w-full py-3 text-left font-display text-xl">Sign out</button>
            </form>
          ) : (
            <Link href="/login" onClick={() => setOpen(false)} className="block border-t border-[var(--line)] py-3 font-display text-xl">Sign in</Link>
          )}
        </nav>
      )}
    </header>
  );
}
