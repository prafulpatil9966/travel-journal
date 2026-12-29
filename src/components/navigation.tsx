"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Compass, FileText, Home, Image as ImageIcon, LogIn, LogOut, Map, MoreHorizontal, Settings, UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const links = [
  { href: "/journeys", label: "Journeys" },
  { href: "/journal", label: "Journal" },
  { href: "/memories", label: "Memories" },
  { href: "/itineraries", label: "Itineraries" },
];

const tabs = [
  { href: "/", label: "Home", icon: Home },
  { href: "/journeys", label: "Journeys", icon: Compass },
  { href: "/journal", label: "Journal", icon: BookOpen },
  { href: "/memories", label: "Memories", icon: ImageIcon },
];

const moreLinks = [
  { href: "/itineraries", label: "Itineraries", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/map", label: "Map", icon: Map },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function Navigation() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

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

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  const moreActive = moreLinks.some((link) => isActive(pathname, link.href));

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-[var(--line)] bg-[rgba(243,235,221,.9)] pt-safe backdrop-blur-md md:relative">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-5 sm:px-8 md:h-20">
          <Link href="/" className="group flex items-center gap-3" aria-label="Vintage Travel Journal home">
            <span className="grid h-9 w-9 place-items-center rounded-full border border-[var(--ink)]/25 font-display text-xl font-semibold transition-transform group-hover:-rotate-6 md:h-10 md:w-10">V</span>
            <div className="leading-none">
              <span className="font-display text-[20px] font-semibold md:text-[22px]">Vintage</span>
              <span className="block text-[10px] uppercase tracking-[0.24em] text-[var(--terracotta)]">Travel Journal</span>
            </div>
          </Link>

          <nav className="hidden items-center gap-8 md:flex" aria-label="Primary navigation">
            {links.map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className="relative py-2 text-sm font-medium transition-colors hover:text-[var(--terracotta)]">
                  {link.label}
                  {active && <span className="absolute inset-x-0 -bottom-[1px] mx-auto h-px w-5 bg-[var(--terracotta)]" />}
                </Link>
              );
            })}
            {signedIn ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((value) => !value)}
                  className="grid h-11 w-11 place-items-center rounded-full border border-[var(--ink)]/25 bg-[rgba(255,249,239,.65)] text-[var(--ink)] transition-transform hover:-translate-y-0.5 hover:text-[var(--terracotta)]"
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                >
                  <UserRound size={18} />
                  <span className="sr-only">Open profile menu</span>
                </button>
                {profileOpen && (
                  <div className="paper-card absolute right-0 top-[calc(100%+10px)] w-48 p-2" role="menu">
                    <Link href="/settings" onClick={() => setProfileOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-[rgba(69,55,44,.06)]" role="menuitem">Storage settings</Link>
                    <form action="/auth/signout" method="post">
                      <button type="submit" className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[rgba(69,55,44,.06)] hover:text-[var(--terracotta)]" role="menuitem">Sign out</button>
                    </form>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/login" className="text-sm font-medium transition-colors hover:text-[var(--terracotta)]">Sign in</Link>
            )}
          </nav>
        </div>
      </header>

      <nav className="bottom-nav md:hidden" aria-label="Primary navigation">
        <ul className="mx-auto grid h-[68px] max-w-[520px] grid-cols-5">
          {tabs.map((tab) => {
            const active = isActive(pathname, tab.href);
            const Icon = tab.icon;
            return (
              <li key={tab.href}>
                <Link href={tab.href} aria-current={active ? "page" : undefined} onClick={() => setMoreOpen(false)} className={`relative flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${active ? "text-[var(--terracotta)]" : "text-[rgba(69,55,44,.66)]"}`}>
                  {active && <motion.span layoutId="tab-indicator" className="absolute top-0 h-[3px] w-8 rounded-b-full bg-[var(--terracotta)]" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
                  <Icon size={21} strokeWidth={active ? 2.2 : 1.8} />
                  {tab.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => setMoreOpen((value) => !value)} aria-haspopup="dialog" aria-expanded={moreOpen} className={`relative flex h-full w-full flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${moreActive || moreOpen ? "text-[var(--terracotta)]" : "text-[rgba(69,55,44,.66)]"}`}>
              {moreActive && <motion.span layoutId="tab-indicator" className="absolute top-0 h-[3px] w-8 rounded-b-full bg-[var(--terracotta)]" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
              <MoreHorizontal size={21} strokeWidth={moreActive ? 2.2 : 1.8} />
              More
            </button>
          </li>
        </ul>
      </nav>

      <AnimatePresence>
        {moreOpen && (
          <div className="fixed inset-0 z-[70] md:hidden">
            <motion.button
              type="button"
              aria-label="Close menu"
              onClick={() => setMoreOpen(false)}
              className="absolute inset-0 bg-[rgba(69,55,44,.38)]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="More"
              className="absolute inset-x-0 bottom-0 rounded-t-[28px] bg-[var(--card)] px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-18px_40px_rgba(69,55,44,.2)]"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[rgba(69,55,44,.22)]" />
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-display text-3xl font-semibold">More</h2>
                <button type="button" onClick={() => setMoreOpen(false)} className="touch-target grid place-items-center rounded-full" aria-label="Close menu"><X size={20} /></button>
              </div>
              <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[rgba(255,255,255,.4)]">
                {moreLinks.map((link) => {
                  const Icon = link.icon;
                  return (
                    <li key={link.href}>
                      <Link href={link.href} onClick={() => setMoreOpen(false)} className="flex min-h-[52px] items-center gap-4 px-4 text-base active:bg-[rgba(69,55,44,.06)]">
                        <Icon size={20} className="text-[var(--terracotta)]" /> {link.label}
                      </Link>
                    </li>
                  );
                })}
                <li>
                  {signedIn ? (
                    <form action="/auth/signout" method="post">
                      <button type="submit" className="flex min-h-[52px] w-full items-center gap-4 px-4 text-left text-base active:bg-[rgba(69,55,44,.06)]"><LogOut size={20} className="text-[var(--terracotta)]" /> Logout</button>
                    </form>
                  ) : (
                    <Link href="/login" onClick={() => setMoreOpen(false)} className="flex min-h-[52px] items-center gap-4 px-4 text-base"><LogIn size={20} className="text-[var(--terracotta)]" /> Sign in</Link>
                  )}
                </li>
              </ul>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
