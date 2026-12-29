"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, MapPin, Pencil, Plus, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDateRange } from "@/lib/format-date";
import { getSignedMediaUrl } from "@/lib/storage-url";

type Journey = { id: string; title: string; description: string | null; destination: string | null; country: string | null; start_date: string | null; end_date: string | null; cover_url: string | null };

export function JourneyManager() {
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [destination, setDestination] = useState("");
  const [country, setCountry] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Journey | null>(null);
  const [saving, setSaving] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState("");
  const [coverUrls, setCoverUrls] = useState<Record<string, string>>({});

  async function load() {
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const { data } = await supabase.from("journeys").select("*").eq("user_id", auth.user.id).order("start_date", { ascending: false });
    const rows = (data ?? []) as Journey[];

    const resolvedCovers = await Promise.all(rows.map(async (journey) => {
      const signedUrl = await getSignedMediaUrl(supabase, journey.cover_url);
      return [journey.id, signedUrl] as const;
    }));

    setCoverUrls(Object.fromEntries(resolvedCovers));
    setJourneys(rows);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function createJourney(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError("Sign in before creating a journey."); return; }
    if (startDate && endDate && endDate < startDate) { setError("The end date cannot be before the start date."); return; }
    const journeyId = crypto.randomUUID();
    let coverUrl: string | null = null;

    if (coverFile) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(coverFile.type)) { setError("Choose a JPEG, PNG, or WebP cover image."); return; }
      if (coverFile.size > 25 * 1024 * 1024) { setError("Cover images must be 25 MB or smaller."); return; }
      const extension = coverFile.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${auth.user.id}/journey-covers/${journeyId}/cover.${extension}`;
      const { error: uploadError } = await supabase.storage.from("travel-media").upload(path, coverFile, { contentType: coverFile.type, upsert: false });
      if (uploadError) { setError(uploadError.message); return; }
      coverUrl = path;
    }

    const { error: saveError } = await supabase.from("journeys").insert({ id: journeyId, user_id: auth.user.id, title: title.trim(), destination: destination.trim() || null, country: country.trim() || null, start_date: startDate || null, end_date: endDate || null, description: description.trim() || null, cover_url: coverUrl });
    if (saveError) { setError(saveError.message); return; }
    setOpen(false); setTitle(""); setDestination(""); setCountry(""); setStartDate(""); setEndDate(""); setDescription(""); setCoverFile(null); setCoverPreview(""); await load();
  }

  function openCreate() {
    setEditing(null);
    setTitle("");
    setDestination("");
    setCountry("");
    setStartDate("");
    setEndDate("");
    setDescription("");
    setCoverFile(null);
    setCoverPreview("");
    setError("");
    setOpen(true);
  }

  async function startEdit(journey: Journey) {
    setEditing(journey);
    setTitle(journey.title);
    setDestination(journey.destination || "");
    setCountry(journey.country || "");
    setStartDate(journey.start_date || "");
    setEndDate(journey.end_date || "");
    setDescription(journey.description || "");
    setCoverFile(null);
    setCoverPreview(coverUrls[journey.id] || "");
    setError("");
    setOpen(true);
  }

  async function saveJourney(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError("");

    try {
      if (!title.trim()) throw new Error("Give this journey a title.");
      if (startDate && endDate && endDate < startDate) throw new Error("The end date cannot be before the start date.");

      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in before updating a journey.");

      let coverUrl = editing.cover_url;
      if (coverFile) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(coverFile.type)) throw new Error("Choose a JPEG, PNG, or WebP cover image.");
        if (coverFile.size > 25 * 1024 * 1024) throw new Error("Cover images must be 25 MB or smaller.");

        const extension = coverFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${auth.user.id}/journey-covers/${editing.id}/cover.${extension}`;
        const { error: uploadError } = await supabase.storage.from("travel-media").upload(path, coverFile, { contentType: coverFile.type, upsert: true });
        if (uploadError) throw uploadError;
        coverUrl = path;
      }

      const { error: updateError } = await supabase.from("journeys").update({
        title: title.trim(),
        destination: destination.trim() || null,
        country: country.trim() || null,
        start_date: startDate || null,
        end_date: endDate || null,
        description: description.trim() || null,
        cover_url: coverUrl,
        updated_at: new Date().toISOString(),
      }).eq("id", editing.id);

      if (updateError) throw updateError;
      setOpen(false);
      setEditing(null);
      setCoverFile(null);
      setCoverPreview("");
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not update the journey.");
    } finally {
      setSaving(false);
    }
  }

  function journeyStatus(journey: Journey) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = journey.end_date ? new Date(`${journey.end_date}T12:00:00`) : journey.start_date ? new Date(`${journey.start_date}T12:00:00`) : null;
    const start = journey.start_date ? new Date(`${journey.start_date}T12:00:00`) : null;

    if (end && end < today) return { label: "Completed", color: "#78816A" };
    if (start && start <= today && (!end || end >= today)) return { label: "In progress", color: "#B76E4D" };
    if (start && start > today) return { label: "Upcoming", color: "#9B7C4A" };
    return { label: "Draft", color: "rgba(69,55,44,.55)" };
  }

  async function deleteJourney(journey: Journey) {
    if (!window.confirm(`Delete “${journey.title}”?`)) return;
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("journeys").delete().eq("id", journey.id);
    if (deleteError) setError(deleteError.message); else await load();
  }

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8 sm:py-16">
      <header className="mb-8 flex items-end justify-between gap-4 border-b border-[var(--line)] pb-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">Route by route</p><h1 className="mt-2 font-display text-5xl font-semibold sm:text-7xl">Journeys</h1></div><button type="button" onClick={openCreate} className="btn-primary shrink-0"><Plus size={16} /> <span>New<span className="hidden sm:inline"> journey</span></span></button></header>
      {error && <p role="alert" className="mb-5 text-sm text-[var(--terracotta)]">{error}</p>}
      {!journeys.length ? <div className="paper-card grid min-h-72 place-items-center text-center"><div><p className="font-hand text-3xl text-[var(--terracotta)]">A new route awaits</p><button type="button" onClick={openCreate} className="touch-target mt-3 border-b border-[var(--ink)] text-sm font-semibold">Create your first journey</button></div></div> : <div className="grid gap-6 md:grid-cols-2 lg:gap-7">{journeys.map((journey) => { const status = journeyStatus(journey); return <article key={journey.id} className="paper-card relative overflow-hidden"><Link href={`/journeys/${journey.id}`} className="block"><div className="relative aspect-[16/10] overflow-hidden bg-[rgba(69,55,44,.08)]">{coverUrls[journey.id] ? <Image src={coverUrls[journey.id]} alt={journey.title} fill unoptimized sizes="(max-width: 768px) 90vw, 50vw" className="object-cover" /> : <div className="grid h-full place-items-center font-hand text-2xl text-[rgba(69,55,44,.55)]">No cover photograph</div>}<span className="absolute left-4 top-4 rounded-full border border-[rgba(69,55,44,.14)] bg-[rgba(255,249,239,.94)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: status.color }}>{status.label}</span></div><div className="p-5 sm:p-6"><p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[var(--terracotta)]"><MapPin size={12} /> {journey.destination || "Destination to be added"}{journey.country ? `, ${journey.country}` : ""}</p><h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">{journey.title}</h2>{journey.description && <p className="mt-3 line-clamp-2 text-sm leading-6 text-[rgba(69,55,44,.68)]">{journey.description}</p>}<div className="mt-5 border-t border-[var(--line)] pt-4"><p className="flex items-center gap-2 pr-24 text-xs uppercase tracking-[0.12em] text-[rgba(69,55,44,.58)]"><CalendarDays size={13} /> {formatDateRange(journey.start_date, journey.end_date)}</p></div></div></Link><div className="absolute bottom-3 right-4 z-10 flex items-center gap-2"><button type="button" onClick={() => startEdit(journey)} aria-label={`Edit ${journey.title}`} className="touch-target grid place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] hover:text-[var(--terracotta)]"><Pencil size={15} /></button><button type="button" onClick={() => void deleteJourney(journey)} aria-label={`Delete ${journey.title}`} className="touch-target grid place-items-center rounded-full border border-[rgba(183,110,77,.28)] bg-[var(--card)] text-[var(--terracotta)]"><Trash2 size={15} /></button></div></article>; })}</div>}
      {open && (
        <div className="fixed inset-0 z-[80] grid items-end bg-[rgba(69,55,44,.42)] backdrop-blur-sm sm:place-items-center sm:px-4">
          <section role="dialog" aria-modal="true" aria-label={editing ? "Edit journey" : "New journey"} className="paper-card max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-b-none rounded-t-[28px] p-6 pb-[calc(24px+env(safe-area-inset-bottom))] sm:rounded-[18px] sm:p-8">
            <div className="flex items-start justify-between">
              <h2 className="font-display text-4xl font-semibold">{editing ? "Edit journey" : "New journey"}</h2>
              <button type="button" className="touch-target -mr-2 -mt-2 grid place-items-center" onClick={() => { setOpen(false); setEditing(null); setCoverFile(null); setCoverPreview(""); }} aria-label="Close"><X size={18} /></button>
            </div>
            <form onSubmit={editing ? saveJourney : createJourney} className="mt-6 space-y-5">
              <label className="block text-sm font-medium">Journey title<input required value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label>
              <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Destination<input value={destination} onChange={(event) => setDestination(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label><label className="block text-sm font-medium">Country<input value={country} onChange={(event) => setCountry(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label></div>
              <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Start date<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label><label className="block text-sm font-medium">End date<input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label></div>
              <div>
                <p className="mb-2 text-sm font-medium">Journey cover photograph</p>
                {coverPreview && <div className="relative mb-3 aspect-[16/7] overflow-hidden rounded-xl border border-[rgba(69,55,44,.12)] bg-[rgba(69,55,44,.08)]"><Image src={coverPreview} alt="Journey cover preview" fill unoptimized className="object-cover" /></div>}
                <label className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-dashed border-[rgba(69,55,44,.28)] bg-[rgba(255,255,255,.24)] text-sm"><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { const file = event.target.files?.[0] || null; setCoverFile(file); setCoverPreview(file ? URL.createObjectURL(file) : editing ? coverUrls[editing.id] || "" : ""); }} />{coverFile ? coverFile.name : editing ? "Choose a different cover image" : "Choose a cover image"}</label>
              </div>
              <label className="block text-sm font-medium">Description<textarea rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-2 w-full rounded-xl border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4 py-3" /></label>
              {error && <p role="alert" className="text-sm text-[var(--terracotta)]">{error}</p>}
              <button type="submit" disabled={saving} className="btn-primary h-12 w-full disabled:opacity-60">{saving ? "Saving…" : editing ? "Save changes" : "Create journey"}</button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
