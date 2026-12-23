"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, CalendarDays, Camera, MapPin, Navigation as Compass } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { Polaroid } from "@/components/scrapbook/polaroid";
import { PassportStamp } from "@/components/scrapbook/passport-stamp";
import { TravelTicket } from "@/components/scrapbook/travel-ticket";
import { createClient } from "@/lib/supabase/client";
import { formatDisplayDate } from "@/lib/format-date";

type Journey = { id: string; title: string; destination: string | null; country: string | null; start_date: string | null; end_date: string | null; cover_url: string | null };
type Memory = { id: string; journey_id: string | null; storage_path: string; original_path: string | null; thumbnail_path: string | null; media_type: "photo" | "video"; caption: string | null; captured_at: string | null; taken_at: string | null; created_at: string; url: string };
type Place = { country: string | null };

function dateParts(date: string | null) {
  if (!date) return { month: "NEW", day: "—" };
  const value = new Date(`${date}T12:00:00`);
  return { month: value.toLocaleDateString("en-US", { month: "short" }).toUpperCase(), day: value.toLocaleDateString("en-US", { day: "2-digit" }) };
}

export function DynamicHomepage() {
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;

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

    return () => { active = false; };
  }, []);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = journeys.filter((journey) => journey.start_date && new Date(`${journey.start_date}T12:00:00`) >= today).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || "")).slice(0, 2);
  const featured = journeys[0];
  const recent = memories.slice(0, 3);
  const hero = memories.slice(0, 2);

  const countries = new Set<string>();
  journeys.forEach((journey) => journey.country && countries.add(journey.country));
  places.forEach((place) => place.country && countries.add(place.country));

  const stats = [
    { value: String(journeys.length), label: "Journeys", icon: Compass },
    { value: String(places.length), label: "Places", icon: MapPin },
    { value: String(memories.length), label: "Memories", icon: Camera },
    { value: String(countries.size), label: "Countries", icon: CalendarDays },
  ];

  return (
    <main className="overflow-hidden">
      <section className="relative mx-auto min-h-[690px] max-w-[1200px] px-5 py-12 sm:px-8 sm:py-16 lg:grid lg:grid-cols-[1.08fr_.92fr] lg:items-center lg:py-20">
        <Reveal className="relative z-10 max-w-[630px]">
          <p className="mb-5 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--terracotta)]"><span className="h-px w-10 bg-[var(--terracotta)]" /> {featured?.start_date ? `Volume · ${new Date(`${featured.start_date}T12:00:00`).getFullYear()}` : "Your travel volume"}</p>
          <h1 className="font-display text-[62px] leading-[0.88] font-semibold sm:text-[86px] lg:text-[104px]">Places worth<br />remembering.</h1>
          <p className="mt-7 max-w-[480px] text-base leading-7 text-[rgba(69,55,44,.72)] sm:text-lg">A living scrapbook of distant streets, quiet mornings, train-window views, and the small moments that make a journey yours.</p>
          <div className="mt-9 flex flex-wrap items-center gap-5"><Link href={signedIn ? "/journeys" : "/login"} className="flex h-12 items-center gap-3 bg-[var(--ink)] px-6 text-sm font-semibold text-[var(--card)]">Open the scrapbook <ArrowUpRight size={16} /></Link><Link href={signedIn ? "/journal" : "/register"} className="font-hand text-xl underline decoration-[var(--terracotta)] underline-offset-4">{signedIn ? "Write a new entry" : "Create a journal"}</Link></div>
        </Reveal>

        <div className="relative mt-16 h-[430px] lg:mt-0 lg:h-[540px]">
          {loading ? <div className="polaroid absolute left-[14%] top-16 h-72 w-[60%] animate-pulse bg-[rgba(255,249,239,.7)]" /> : hero.length ? <>{hero[0] && <Reveal delay={0.12} className="absolute left-[8%] top-0 z-10 w-[58%] max-w-[330px] sm:left-[12%]"><Polaroid src={hero[0].url} alt={hero[0].caption || "Travel memory"} caption={hero[0].caption || "a moment from the road"} rotation="-5deg" /></Reveal>}{hero[1] && <Reveal delay={0.24} className="absolute bottom-0 right-0 z-20 w-[62%] max-w-[350px]"><Polaroid src={hero[1].url} alt={hero[1].caption || "Travel memory"} caption={hero[1].caption || "another memory"} rotation="4deg" /></Reveal>}</> : <Reveal className="absolute inset-8 grid place-items-center border border-dashed border-[rgba(69,55,44,.22)] bg-[rgba(255,249,239,.35)] text-center"><div><Camera className="mx-auto mb-3 text-[var(--terracotta)]" /><p className="font-hand text-2xl">Your memories will appear here</p></div></Reveal>}
          {featured?.country && <div className="absolute left-[2%] top-[52%] z-30 hidden sm:block"><PassportStamp label={featured.country.toUpperCase()} sublabel="JOURNEY" /></div>}
        </div>
      </section>

      <section className="border-y border-[var(--line)] bg-[rgba(255,249,239,.48)]"><div className="mx-auto grid max-w-[1200px] gap-8 px-5 py-12 sm:px-8 lg:grid-cols-[.72fr_1.28fr] lg:items-center"><Reveal><p className="font-hand text-2xl text-[var(--terracotta)]">Featured journey</p>{featured ? <><h2 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">{featured.title}</h2><p className="mt-4 flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[rgba(69,55,44,.62)]"><MapPin size={13} /> {featured.destination || "Destination to be added"}{featured.country ? `, ${featured.country}` : ""}</p></> : <h2 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">A new route awaits</h2>}</Reveal><Reveal delay={0.1}>{featured ? <TravelTicket route={`${featured.destination?.slice(0, 3).toUpperCase() || "NEW"} → ${featured.country?.slice(0, 3).toUpperCase() || "JOURNEY"}`} date={featured.start_date ? formatDisplayDate(featured.start_date).toUpperCase() : "DATE"} seat={featured.end_date ? "ROUND" : "OPEN"} /> : <div className="border-y border-dashed border-[rgba(69,55,44,.22)] px-6 py-8 text-center font-hand text-2xl text-[var(--terracotta)]">Create your first journey</div>}</Reveal></div></section>

      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24"><Reveal className="mb-9 flex items-end justify-between border-b border-[var(--line)] pb-5"><div><p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">Pinned moments</p><h2 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">Recent memories</h2></div><Link href="/memories" className="hidden text-sm underline decoration-[var(--terracotta)] underline-offset-4 sm:block">View all memories</Link></Reveal>{recent.length ? <div className="grid gap-7 md:grid-cols-3">{recent.map((memory, index) => <Reveal key={memory.id} delay={index * 0.08}><Link href={memory.journey_id ? `/journeys/${memory.journey_id}` : "/memories"} className="group block"><div className="paper-card relative p-3 pb-14"><div className="relative aspect-[4/3] overflow-hidden">{memory.media_type === "photo" ? <Image src={memory.url} alt={memory.caption || "Travel memory"} fill sizes="(max-width: 768px) 90vw, 33vw" className="object-cover" /> : <video src={memory.url} controls preload="metadata" className="h-full w-full object-cover" />}</div><p className="absolute bottom-3 left-5 font-hand text-2xl">{memory.caption || "A moment kept"}</p></div></Link></Reveal>)}</div> : <div className="paper-card grid min-h-64 place-items-center text-center"><p className="font-hand text-2xl text-[var(--terracotta)]">Your first memory will be pinned here.</p></div>}</section>

      <section className="border-y border-[var(--line)] bg-[var(--ink)] text-[var(--card)]"><div className="mx-auto grid max-w-[1200px] grid-cols-2 gap-px px-5 sm:px-8 md:grid-cols-4">{stats.map((stat) => { const Icon = stat.icon; return <Reveal key={stat.label} className="border-r border-white/10 px-4 py-9 text-center last:border-0 sm:py-11"><Icon size={17} className="mx-auto mb-3 text-[#d2aa91]" /><p className="font-display text-4xl font-semibold sm:text-5xl">{stat.value}</p><p className="mt-2 text-[9px] uppercase tracking-[0.22em] text-white/60">{stat.label}</p></Reveal>; })}</div></section>

      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24"><Reveal className="mb-9 flex items-end justify-between border-b border-[var(--line)] pb-5"><div><p className="font-hand text-2xl text-[var(--terracotta)]">Next in the margins</p><h2 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">Upcoming adventures</h2></div><Link href="/journeys" className="hidden text-sm underline decoration-[var(--terracotta)] underline-offset-4 sm:block">View journeys</Link></Reveal>{upcoming.length ? <div className="grid gap-5 md:grid-cols-2">{upcoming.map((journey, index) => { const parts = dateParts(journey.start_date); return <Reveal key={journey.id} delay={index * 0.08}><Link href={`/journeys/${journey.id}`} className="paper-card flex items-stretch"><div className="w-24 shrink-0 border-r border-dashed border-[rgba(69,55,44,.18)] py-7 text-center"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--terracotta)]">{parts.month}</p><p className="mt-1 font-display text-4xl font-semibold">{parts.day}</p></div><div className="flex-1 px-5 py-6 sm:px-7"><p className="text-[9px] uppercase tracking-[0.18em] text-[rgba(69,55,44,.55)]">Anticipated journey</p><h3 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">{journey.title}</h3><p className="mt-3 flex items-center gap-2 text-sm text-[rgba(69,55,44,.68)]"><MapPin size={14} /> {journey.destination || "Destination to be added"}{journey.country ? `, ${journey.country}` : ""}</p></div></Link></Reveal>; })}</div> : <div className="paper-card grid min-h-36 place-items-center text-center"><p className="font-hand text-2xl text-[var(--terracotta)]">No upcoming journeys yet.</p></div>}</section>
    </main>
  );
}
