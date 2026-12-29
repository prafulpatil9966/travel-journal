"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CalendarDays, Camera, MapPin, Navigation as Compass, UserRound } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { Polaroid } from "@/components/scrapbook/polaroid";
import { PassportStamp } from "@/components/scrapbook/passport-stamp";
import { TravelTicket } from "@/components/scrapbook/travel-ticket";
import { createClient } from "@/lib/supabase/client";
import { formatDateRange, formatDisplayDate } from "@/lib/format-date";
import { getSignedMediaUrl } from "@/lib/storage-url";

type Journey = { id: string; title: string; destination: string | null; country: string | null; start_date: string | null; end_date: string | null; cover_url: string | null };
type Memory = { id: string; journey_id: string | null; storage_path: string; original_path: string | null; thumbnail_path: string | null; media_type: "photo" | "video"; caption: string | null; captured_at: string | null; taken_at: string | null; created_at: string; url: string };
type Place = { country: string | null };

function dateParts(date: string | null) {
  if (!date) return { month: "NEW", day: "—" };
  const value = new Date(`${date}T12:00:00`);
  return { month: value.toLocaleDateString("en-US", { month: "short" }).toUpperCase(), day: value.toLocaleDateString("en-US", { day: "2-digit" }) };
}

function daysUntil(date: string | null, from: Date) {
  if (!date) return null;
  const start = new Date(`${date}T12:00:00`);
  const base = new Date(from);
  base.setHours(12, 0, 0, 0);
  const days = Math.round((start.getTime() - base.getTime()) / 86400000);
  return days > 0 ? days : null;
}

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function DynamicHomepage() {
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [covers, setCovers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [name, setName] = useState("");
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    let active = true;
    const clock = window.setTimeout(() => setNow(new Date()), 0);

    void (async () => {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!active) return;

      if (!auth.user) {
        setSignedIn(false);
        setLoading(false);
        return;
      }

      setSignedIn(true);
      const metadata = auth.user.user_metadata as Record<string, unknown> | undefined;
      const metaName = [metadata?.full_name, metadata?.name].find((value): value is string => typeof value === "string" && value.trim().length > 0);
      setName((metaName || auth.user.email?.split("@")[0] || "").split(" ")[0]);

      const [journeyResult, mediaResult, placeResult] = await Promise.all([
        supabase.from("journeys").select("id,title,destination,country,start_date,end_date,cover_url").eq("user_id", auth.user.id).order("start_date", { ascending: false }),
        supabase.from("media").select("id,journey_id,storage_path,original_path,thumbnail_path,media_type,caption,captured_at,taken_at,created_at").eq("user_id", auth.user.id).order("created_at", { ascending: false }).limit(6),
        supabase.from("locations").select("country").eq("user_id", auth.user.id),
      ]);

      if (!active) return;
      const journeyRows = (journeyResult.data ?? []) as Journey[];
      const mediaRows = (mediaResult.data ?? []) as Omit<Memory, "url">[];
      const placeRows = (placeResult.data ?? []) as Place[];

      const signedMedia = await Promise.all(mediaRows.map(async (memory) => {
        const path = memory.thumbnail_path || memory.original_path || memory.storage_path;
        const { data } = await supabase.storage.from("travel-media").createSignedUrl(path, 900);
        return { ...memory, url: data?.signedUrl || "" };
      }));

      if (!active) return;
      setJourneys(journeyRows);
      setMemories(signedMedia.filter((memory) => memory.url));
      setPlaces(placeRows);
      setLoading(false);
    })();

    return () => { active = false; window.clearTimeout(clock); };
  }, []);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = journeys.filter((journey) => journey.start_date && new Date(`${journey.start_date}T12:00:00`) >= today).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || "")).slice(0, 2);
  const featured = journeys[0];
  const recent = memories.slice(0, 6);
  const hero = memories.slice(0, 2);
  const journeyTitles = useMemo(() => new Map(journeys.map((journey) => [journey.id, journey.title])), [journeys]);

  const coverTargets = [featured, ...upcoming].filter((journey): journey is Journey => Boolean(journey?.cover_url));
  const coverKey = Array.from(new Set(coverTargets.map((journey) => `${journey.id}|${journey.cover_url}`))).join(",");

  useEffect(() => {
    if (!coverKey) return;
    let active = true;
    void (async () => {
      const supabase = createClient();
      const entries = await Promise.all(coverKey.split(",").map(async (pair) => {
        const [id, ...rest] = pair.split("|");
        return [id, await getSignedMediaUrl(supabase, rest.join("|"))] as const;
      }));
      if (active) setCovers(Object.fromEntries(entries.filter(([, url]) => url)));
    })();
    return () => { active = false; };
  }, [coverKey]);

  const countries = new Set<string>();
  journeys.forEach((journey) => journey.country && countries.add(journey.country));
  places.forEach((place) => place.country && countries.add(place.country));

  const stats = [
    { value: String(journeys.length), label: "Journeys", icon: Compass },
    { value: String(places.length), label: "Places", icon: MapPin },
    { value: String(memories.length), label: "Memories", icon: Camera },
    { value: String(countries.size), label: "Countries", icon: CalendarDays },
  ];

  const countdown = featured && now ? daysUntil(featured.start_date, now) : null;

  return (
    <main className="overflow-hidden">
      <section className={`relative mx-auto max-w-[1200px] px-5 sm:px-8 lg:grid lg:grid-cols-[1.08fr_.92fr] lg:items-center ${signedIn ? "py-8 sm:py-12 lg:min-h-[600px] lg:py-20" : "min-h-[560px] py-12 sm:py-16 lg:min-h-[690px] lg:py-20"}`}>
        <Reveal className="relative z-10 max-w-[630px]">
          {signedIn && (
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--terracotta)]">{now ? now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "\u00a0"}</p>
                <p className="mt-1 font-hand text-2xl">{now ? greeting(now.getHours()) : "Welcome"}{name ? `, ${name}` : ""}</p>
              </div>
              <Link href="/settings" className="touch-target grid shrink-0 place-items-center rounded-full border border-[var(--ink)]/25 bg-[rgba(255,249,239,.7)] transition-transform active:scale-95" aria-label="Profile and settings"><UserRound size={20} /></Link>
            </div>
          )}
          {!signedIn && <p className="mb-5 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--terracotta)]"><span className="h-px w-10 bg-[var(--terracotta)]" /> Your travel volume</p>}
          <h1 className="font-display text-[52px] leading-[0.92] font-semibold sm:text-[86px] lg:text-[104px]">{signedIn ? <>Your journey,<br />your story.</> : <>Places worth<br />remembering.</>}</h1>
          <p className="mt-6 max-w-[480px] text-base leading-7 text-[rgba(69,55,44,.72)] sm:text-lg">A living scrapbook of distant streets, quiet mornings, train-window views, and the small moments that make a journey yours.</p>
          <div className="mt-8 flex flex-wrap items-center gap-5"><Link href={signedIn ? "/journeys" : "/login"} className="btn-primary h-12">Open the scrapbook <ArrowUpRight size={16} /></Link><Link href={signedIn ? "/memories" : "/register"} className="touch-target inline-flex items-center font-hand text-xl underline decoration-[var(--terracotta)] underline-offset-4">{signedIn ? "Add a memory" : "Create a journal"}</Link></div>
        </Reveal>

        <div className="relative mt-16 hidden h-[430px] md:block lg:mt-0 lg:h-[540px]">
          {loading ? <div className="polaroid absolute left-[14%] top-16 h-72 w-[60%] animate-pulse bg-[rgba(255,249,239,.7)]" /> : hero.length ? <>{hero[0] && <Reveal delay={0.12} className="absolute left-[8%] top-0 z-10 w-[58%] max-w-[330px] sm:left-[12%]"><Polaroid src={hero[0].url} alt={hero[0].caption || "Travel memory"} caption={hero[0].caption || "a moment from the road"} rotation="-5deg" /></Reveal>}{hero[1] && <Reveal delay={0.24} className="absolute bottom-0 right-0 z-20 w-[62%] max-w-[350px]"><Polaroid src={hero[1].url} alt={hero[1].caption || "Travel memory"} caption={hero[1].caption || "another memory"} rotation="4deg" /></Reveal>}</> : <Reveal className="absolute inset-8 grid place-items-center rounded-2xl border border-dashed border-[rgba(69,55,44,.22)] bg-[rgba(255,249,239,.35)] text-center"><div><Camera className="mx-auto mb-3 text-[var(--terracotta)]" /><p className="font-hand text-2xl">Your memories will appear here</p></div></Reveal>}
          {featured?.country && <div className="absolute left-[2%] top-[52%] z-30 hidden sm:block"><PassportStamp label={featured.country.toUpperCase()} sublabel="JOURNEY" /></div>}
        </div>
      </section>

      <section className="border-y border-[var(--line)] bg-[rgba(255,249,239,.48)]">
        <div className="mx-auto max-w-[1200px] px-5 py-10 sm:px-8 lg:py-14">
          <Reveal>
            <p className="font-hand text-2xl text-[var(--terracotta)]">Featured journey</p>
            {featured ? (
              <Link href={`/journeys/${featured.id}`} className="paper-card group mt-3 block overflow-hidden transition-transform active:scale-[.99] lg:grid lg:grid-cols-[1.1fr_.9fr]" aria-label={`Open ${featured.title}`}>
                <div className="relative aspect-[16/10] bg-[rgba(69,55,44,.1)] lg:aspect-auto lg:min-h-[320px]">
                  {covers[featured.id] ? <Image src={covers[featured.id]} alt="" fill sizes="(max-width: 1024px) 100vw, 640px" className="object-cover sepia-[.1]" priority /> : <div className="absolute inset-0 grid place-items-center text-[var(--terracotta)]"><Compass size={34} /></div>}
                  {countdown && <span className="absolute left-4 top-4 rounded-full bg-[var(--card)]/95 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--terracotta)]">{countdown} {countdown === 1 ? "day" : "days"} to go</span>}
                  {featured.country && <div className="absolute bottom-3 right-3 hidden scale-[.8] bg-[var(--card)]/80 sm:block"><PassportStamp label={featured.country.toUpperCase()} sublabel="JOURNEY" /></div>}
                </div>
                <div className="flex flex-col justify-between gap-6 p-5 sm:p-7">
                  <div>
                    <h2 className="font-display text-4xl font-semibold leading-none sm:text-5xl">{featured.title}</h2>
                    <p className="mt-4 flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[rgba(69,55,44,.62)]"><MapPin size={13} /> {featured.destination || "Destination to be added"}{featured.country ? `, ${featured.country}` : ""}</p>
                    <p className="mt-2 flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[rgba(69,55,44,.62)]"><CalendarDays size={13} /> {formatDateRange(featured.start_date, featured.end_date)}</p>
                  </div>
                  <TravelTicket route={`${featured.destination?.slice(0, 3).toUpperCase() || "NEW"} → ${featured.country?.slice(0, 3).toUpperCase() || "JOURNEY"}`} date={featured.start_date ? formatDisplayDate(featured.start_date).toUpperCase() : "DATE"} seat={featured.end_date ? "ROUND" : "OPEN"} />
                </div>
              </Link>
            ) : (
              <div className="paper-card mt-3 px-6 py-10 text-center"><h2 className="font-display text-4xl font-semibold">A new route awaits</h2><Link href={signedIn ? "/journeys" : "/login"} className="font-hand mt-3 inline-block text-2xl text-[var(--terracotta)] underline underline-offset-4">Create your first journey</Link></div>
            )}
          </Reveal>
        </div>
      </section>

      <section className="py-12 lg:py-20">
        <Reveal className="mx-auto mb-7 flex max-w-[1200px] items-end justify-between border-b border-[var(--line)] px-5 pb-5 sm:px-8"><div><p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">Pinned moments</p><h2 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">Recent memories</h2></div><Link href="/memories" className="touch-target inline-flex items-center text-sm underline decoration-[var(--terracotta)] underline-offset-4">View all</Link></Reveal>
        {recent.length ? (
          <ul className="snap-row no-scrollbar mx-auto max-w-[1200px] px-5 pb-6 sm:px-8 [scroll-padding-inline:20px]">
            {recent.map((memory, index) => (
              <li key={memory.id} className="w-[68vw] max-w-[280px] sm:w-[260px]">
                <Reveal delay={index * 0.05}>
                  <Link href={memory.journey_id ? `/journeys/${memory.journey_id}` : "/memories"} className="block transition-transform active:scale-[.98]">
                    <figure className="polaroid p-3 pb-4" style={{ transform: `rotate(${index % 2 ? 1.2 : -1.2}deg)` }}>
                      <div className="relative aspect-[4/5] overflow-hidden bg-[rgba(69,55,44,.08)]">
                        {memory.media_type === "photo" ? <Image src={memory.url} alt={memory.caption || "Travel memory"} fill sizes="280px" className="object-cover sepia-[.12]" /> : <video src={memory.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />}
                      </div>
                      <figcaption className="pt-3 text-center"><span className="block truncate font-hand text-[22px] leading-none">{memory.caption || "A moment kept"}</span>{memory.journey_id && journeyTitles.get(memory.journey_id) && <span className="mt-1 block truncate text-[10px] uppercase tracking-[0.16em] text-[rgba(69,55,44,.6)]">{journeyTitles.get(memory.journey_id)}</span>}</figcaption>
                    </figure>
                  </Link>
                </Reveal>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mx-auto max-w-[1200px] px-5 sm:px-8"><div className="paper-card grid min-h-48 place-items-center text-center"><p className="font-hand text-2xl text-[var(--terracotta)]">Your first memory will be pinned here.</p></div></div>
        )}
      </section>

      <section className="border-y border-[var(--line)] bg-[var(--ink)] text-[var(--card)]"><div className="mx-auto grid max-w-[1200px] grid-cols-2 px-5 sm:px-8 md:grid-cols-4">{stats.map((stat) => { const Icon = stat.icon; return <Reveal key={stat.label} className="border-white/10 px-4 py-8 text-center odd:border-r md:border-r md:last:border-0 sm:py-11"><Icon size={17} className="mx-auto mb-3 text-[#d2aa91]" /><p className="font-display text-4xl font-semibold sm:text-5xl">{stat.value}</p><p className="mt-2 text-[9px] uppercase tracking-[0.22em] text-white/60">{stat.label}</p></Reveal>; })}</div></section>

      <section className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8 lg:py-20"><Reveal className="mb-7 flex items-end justify-between border-b border-[var(--line)] pb-5"><div><p className="font-hand text-2xl text-[var(--terracotta)]">Next in the margins</p><h2 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">Upcoming adventures</h2></div><Link href="/journeys" className="touch-target inline-flex items-center text-sm underline decoration-[var(--terracotta)] underline-offset-4">View journeys</Link></Reveal>{upcoming.length ? <div className="grid gap-5 md:grid-cols-2">{upcoming.map((journey, index) => { const parts = dateParts(journey.start_date); return <Reveal key={journey.id} delay={index * 0.08}><Link href={`/journeys/${journey.id}`} className="paper-card flex items-stretch overflow-hidden transition-transform active:scale-[.99]"><div className="w-24 shrink-0 border-r border-dashed border-[rgba(69,55,44,.18)] py-7 text-center"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--terracotta)]">{parts.month}</p><p className="mt-1 font-display text-4xl font-semibold">{parts.day}</p></div><div className="min-w-0 flex-1 px-5 py-6 sm:px-7"><p className="text-[9px] uppercase tracking-[0.18em] text-[rgba(69,55,44,.55)]">Anticipated journey · {formatDateRange(journey.start_date, journey.end_date)}</p><h3 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">{journey.title}</h3><p className="mt-3 flex items-center gap-2 text-sm text-[rgba(69,55,44,.68)]"><MapPin size={14} /> {journey.destination || "Destination to be added"}{journey.country ? `, ${journey.country}` : ""}</p></div>{covers[journey.id] && <div className="relative hidden w-28 shrink-0 sm:block"><Image src={covers[journey.id]} alt="" fill sizes="112px" className="object-cover" /></div>}</Link></Reveal>; })}</div> : <div className="paper-card grid min-h-36 place-items-center text-center"><p className="font-hand text-2xl text-[var(--terracotta)]">No upcoming journeys yet.</p></div>}</section>
    </main>
  );
}
