"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, MapPin, Pencil, Plus, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDateRange } from "@/lib/format-date";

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
      if (!journey.cover_url) return [journey.id, ""] as const;

      let path = journey.cover_url;
      if (/^https?:\/\//i.test(path)) {
        const marker = "/storage/v1/object/sign/travel-media/";
        const publicMarker = "/storage/v1/object/public/travel-media/";
        if (path.includes(marker)) path = path.slice(path.indexOf(marker) + marker.length).split("?")[0];
        else if (path.includes(publicMarker)) path = path.slice(path.indexOf(publicMarker) + publicMarker.length).split("?")[0];
        else if (path.includes("/travel-media/")) path = path.slice(path.indexOf("/travel-media/") + "/travel-media/".length).split("?")[0];
      }

      const { data: signed } = await supabase.storage.from("travel-media").createSignedUrl(decodeURIComponent(path), 900);
      return [journey.id, signed?.signedUrl || ""] as const;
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
      <header className="mb-9 flex items-end justify-between border-b border-[var(--line)] pb-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">Route by route</p><h1 className="mt-2 font-display text-5xl font-semibold sm:text-7xl">Journeys</h1></div><button type="button" onClick={openCreate} className="flex h-11 items-center gap-2 bg-[var(--ink)] px-4 text-sm font-semibold text-[var(--card)]"><Plus size={16} /> New journey</button></header>
      {error && <p className="mb-5 text-sm text-[var(--terracotta)]">{error}</p>}
      {!journeys.length ? <div className="paper-card grid min-h-72 place-items-center text-center"><div><p className="font-hand text-3xl text-[var(--terracotta)]">A new route awaits</p><button type="button" onClick={openCreate} className="mt-5 border-b border-[var(--ink)] pb-1 text-sm font-semibold">Create your first journey</button></div></div> : <div className="grid gap-7 md:grid-cols-2">{journeys.map((journey) => <article key={journey.id} className="paper-card relative overflow-hidden"><Link href={`/journeys/${journey.id}`} className="block"><div className="relative aspect-[16/10] overflow-hidden bg-[rgba(69,55,44,.08)]">{coverUrls[journey.id] ? <Image src={coverUrls[journey.id]} alt={journey.title} fill unoptimized sizes="(max-width: 768px) 90vw, 50vw" className="object-cover" /> : <><div className="grid h-full place-items-center font-hand text-2xl text-[rgba(69,55,44,.55)]">No cover photograph</div><span className="absolute left-4 top-4 border border-[rgba(69,55,44,.14)] bg-[rgba(255,249,239,.92)] px-3 py-1 text-[9px] uppercase tracking-[0.14em]" style={{ color: journeyStatus(journey).color }}>{journeyStatus(journey).label}</span></>}</div><div className="p-6"><p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[var(--terracotta)]"><MapPin size={12} /> {journey.destination || "Destination to be added"}{journey.country ? `, ${journey.country}` : ""}</p><h2 className="mt-2 font-display text-4xl font-semibold">{journey.title}</h2>{journey.description && <p className="mt-3 line-clamp-2 text-sm leading-6 text-[rgba(69,55,44,.68)]">{journey.description}</p>}<div className="mt-5 border-t border-[var(--line)] pt-4"><p className="flex items-center gap-2 pr-20 text-xs uppercase tracking-[0.12em] text-[rgba(69,55,44,.58)]"><CalendarDays size={13} /> {formatDateRange(journey.start_date, journey.end_date)}</p></div></div></Link><div className="absolute bottom-3 right-5 z-10 flex items-center gap-2"><button type="button" onClick={() => startEdit(journey)} aria-label={`Edit ${journey.title}`} className="grid h-9 w-9 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] hover:text-[var(--terracotta)]"><Pencil size={14} /></button><button type="button" onClick={() => void deleteJourney(journey)} aria-label={`Delete ${journey.title}`} className="grid h-9 w-9 place-items-center rounded-full border border-[rgba(183,110,77,.28)] bg-[var(--card)] text-[var(--terracotta)]"><Trash2 size={14} /></button></div></article>)}</div>}
      {open && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-[rgba(69,55,44,.42)] px-4 backdrop-blur-sm">
          <section className="paper-card max-h-[90vh] w-full max-w-xl overflow-y-auto p-6 sm:p-8">
            <div className="flex items-start justify-between">
              <h2 className="font-display text-4xl font-semibold">{editing ? "Edit journey" : "New journey"}</h2>
              <button type="button" onClick={() => { setOpen(false); setEditing(null); setCoverFile(null); setCoverPreview(""); }} aria-label="Close"><X size={18} /></button>
            </div>
            <form onSubmit={editing ? saveJourney : createJourney} className="mt-6 space-y-5">
              <label className="block text-sm font-medium">Journey title<input required value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label>
              <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Destination<input value={destination} onChange={(event) => setDestination(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label><label className="block text-sm font-medium">Country<input value={country} onChange={(event) => setCountry(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label></div>
              <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Start date<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label><label className="block text-sm font-medium">End date<input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label></div>
              <div>
                <p className="mb-2 text-sm font-medium">Journey cover photograph</p>
                {coverPreview && <div className="relative mb-3 aspect-[16/7] overflow-hidden border border-[rgba(69,55,44,.12)] bg-[rgba(69,55,44,.08)]"><Image src={coverPreview} alt="Journey cover preview" fill unoptimized className="object-cover" /></div>}
                <label className="flex h-12 cursor-pointer items-center justify-center border border-dashed border-[rgba(69,55,44,.28)] bg-[rgba(255,255,255,.24)] text-sm"><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { const file = event.target.files?.[0] || null; setCoverFile(file); setCoverPreview(file ? URL.createObjectURL(file) : editing ? coverUrls[editing.id] || "" : ""); }} />{coverFile ? coverFile.name : editing ? "Choose a different cover image" : "Choose a cover image"}</label>
              </div>
              <label className="block text-sm font-medium">Description<textarea rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-2 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4 py-3" /></label>
              {error && <p className="text-sm text-[var(--terracotta)]">{error}</p>}
              <button type="submit" disabled={saving} className="h-12 w-full bg-[var(--ink)] text-sm font-semibold text-[var(--card)] disabled:opacity-60">{saving ? "Saving…" : editing ? "Save changes" : "Create journey"}</button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
