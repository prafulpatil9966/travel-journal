"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin, Pencil, Trash2, X } from "lucide-react";
import { JourneyTimeline } from "@/components/journey-timeline";
import { createClient } from "@/lib/supabase/client";
import { formatDateRange } from "@/lib/format-date";

type Journey = { id: string; title: string; description: string | null; destination: string | null; country: string | null; start_date: string | null; end_date: string | null; cover_url: string | null };
type Media = { id: string; storage_path: string; original_path: string | null; thumbnail_path: string | null; media_type: "photo" | "video"; caption: string | null };

export function JourneyDetail({ journeyId }: { journeyId: string }) {
  const router = useRouter();
  const [journey, setJourney] = useState<Journey | null>(null);
  const [media, setMedia] = useState<Media[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"overview" | "timeline">("timeline");
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", destination: "", country: "", startDate: "", endDate: "", description: "" });
  const [coverUrl, setCoverUrl] = useState("");

  useEffect(() => {
    void (async () => {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const [{ data: journeyRow, error: journeyError }, { data: mediaRows }] = await Promise.all([
        supabase.from("journeys").select("*").eq("id", journeyId).eq("user_id", auth.user.id).maybeSingle(),
        supabase.from("media").select("id,storage_path,original_path,thumbnail_path,media_type,caption").eq("journey_id", journeyId).eq("user_id", auth.user.id),
      ]);
      if (journeyError) { setError(journeyError.message); return; }
      const nextJourney = journeyRow as Journey | null;
      setJourney(nextJourney);
      if (nextJourney) {
        setForm({
          title: nextJourney.title,
          destination: nextJourney.destination || "",
          country: nextJourney.country || "",
          startDate: nextJourney.start_date || "",
          endDate: nextJourney.end_date || "",
          description: nextJourney.description || "",
        });

        if (nextJourney.cover_url) {
          let path = nextJourney.cover_url;
          if (/^https?:\/\//i.test(path)) {
            const marker = "/storage/v1/object/sign/travel-media/";
            const publicMarker = "/storage/v1/object/public/travel-media/";
            if (path.includes(marker)) path = path.slice(path.indexOf(marker) + marker.length).split("?")[0];
            else if (path.includes(publicMarker)) path = path.slice(path.indexOf(publicMarker) + publicMarker.length).split("?")[0];
            else if (path.includes("/travel-media/")) path = path.slice(path.indexOf("/travel-media/") + "/travel-media/".length).split("?")[0];
          }

          const { data: cover } = await supabase.storage
            .from("travel-media")
            .createSignedUrl(decodeURIComponent(path), 900);
          setCoverUrl(cover?.signedUrl || "");
        } else {
          setCoverUrl("");
        }
      }
      const rows = (mediaRows ?? []) as Media[];
      setMedia(rows);
      const entries = await Promise.all(rows.map(async (item) => {
        const path = item.thumbnail_path || item.original_path || item.storage_path;
        const { data } = await supabase.storage.from("travel-media").createSignedUrl(path, 900);
        return [item.id, data?.signedUrl || ""] as const;
      }));
      setUrls(Object.fromEntries(entries));
    })();
  }, [journeyId]);

  async function updateJourney(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      if (!form.title.trim()) throw new Error("Give this journey a title.");
      if (form.startDate && form.endDate && form.endDate < form.startDate) throw new Error("The end date cannot be before the start date.");

      const supabase = createClient();
      const { error: updateError } = await supabase.from("journeys").update({
        title: form.title.trim(),
        destination: form.destination.trim() || null,
        country: form.country.trim() || null,
        start_date: form.startDate || null,
        end_date: form.endDate || null,
        description: form.description.trim() || null,
        updated_at: new Date().toISOString(),
      }).eq("id", journeyId);

      if (updateError) throw updateError;
      setJourney((current) => current ? {
        ...current,
        title: form.title.trim(),
        destination: form.destination.trim() || null,
        country: form.country.trim() || null,
        start_date: form.startDate || null,
        end_date: form.endDate || null,
        description: form.description.trim() || null,
      } : current);
      setEditOpen(false);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update the journey.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteJourney() {
    if (!window.confirm(`Delete “${journey?.title}” and all of its memories and entries?`)) return;

    try {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in before deleting a journey.");

      await supabase.storage.from("travel-media").remove([`${auth.user.id}/${journeyId}`]);
      await supabase.from("locations").delete().eq("journey_id", journeyId).eq("user_id", auth.user.id);
      await supabase.from("journal_entries").delete().eq("journey_id", journeyId).eq("user_id", auth.user.id);
      await supabase.from("media").delete().eq("journey_id", journeyId).eq("user_id", auth.user.id);

      const { error: deleteError } = await supabase.from("journeys").delete().eq("id", journeyId).eq("user_id", auth.user.id);
      if (deleteError) throw deleteError;

      router.push("/journeys");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete the journey.");
    }
  }

  if (!journey) return <main className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8"><p className="font-hand text-2xl text-[var(--terracotta)]">Loading this journey…</p>{error && <p className="mt-3 text-sm text-[var(--terracotta)]">{error}</p>}</main>;

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8 sm:py-16">
      <div className="mb-7 flex items-center justify-between gap-4">
        <Link href="/journeys" className="inline-flex items-center gap-2 text-sm font-semibold"><ArrowLeft size={15} /> Back to journeys</Link>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setEditOpen(true)} className="flex h-10 items-center gap-2 border border-[var(--line)] bg-[var(--card)] px-3 text-sm font-semibold hover:text-[var(--terracotta)]"><Pencil size={14} /> Edit</button>
          <button type="button" onClick={() => void deleteJourney()} className="flex h-10 items-center gap-2 border border-[rgba(183,110,77,.28)] bg-[var(--card)] px-3 text-sm font-semibold text-[var(--terracotta)]"><Trash2 size={14} /> Delete</button>
        </div>
      </div>
      <section className="paper-card relative overflow-hidden">
        <div className="relative aspect-[16/7] min-h-72 overflow-hidden bg-[rgba(69,55,44,.08)]">
          {coverUrl ? (
            <Image src={coverUrl} alt={`${journey.title} journey cover`} fill unoptimized sizes="100vw" className="object-cover" />
          ) : (
            <div className="grid h-full place-items-center font-hand text-3xl text-[rgba(69,55,44,.55)]">A cover waiting to happen</div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[rgba(69,55,44,.78)] to-transparent px-6 pb-6 pt-20 text-[var(--card)] sm:px-9">
            <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em]"><MapPin size={12} /> {journey.destination || "Destination unknown"}{journey.country ? ` · ${journey.country}` : ""}</p>
            <h1 className="mt-2 font-display text-5xl font-semibold sm:text-7xl">{journey.title}</h1>
          </div>
        </div>
        <div className="px-6 py-7 sm:px-9">
          <p className="text-xs uppercase tracking-[0.12em] text-[rgba(69,55,44,.58)]"><CalendarDays size={14} className="mr-2 inline" /> {formatDateRange(journey.start_date, journey.end_date)}</p>
          {journey.description && <p className="mt-4 max-w-2xl leading-7 text-[rgba(69,55,44,.72)]">{journey.description}</p>}
        </div>
      </section>
      <nav className="mt-8 flex gap-8 border-b border-[var(--line)]" aria-label="Journey views"><button type="button" onClick={() => setActiveTab("timeline")} className={`pb-4 text-sm font-semibold ${activeTab === "timeline" ? "border-b-2 border-[var(--terracotta)] text-[var(--terracotta)]" : "text-[rgba(69,55,44,.62)]"}`}>Route timeline</button><button type="button" onClick={() => setActiveTab("overview")} className={`pb-4 text-sm font-semibold ${activeTab === "overview" ? "border-b-2 border-[var(--terracotta)] text-[var(--terracotta)]" : "text-[rgba(69,55,44,.62)]"}`}>Photos & videos</button></nav>
      {activeTab === "timeline" && <div className="mt-8"><JourneyTimeline journeyId={journeyId} journeyTitle={journey.title} /></div>}
      {activeTab === "overview" && <section className="mt-12"><div className="mb-6 border-b border-[var(--line)] pb-5"><p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">Pinned moments</p><h2 className="mt-2 font-display text-4xl font-semibold">Photographs & films</h2></div>{media.length === 0 ? <div className="paper-card p-8 font-hand text-2xl text-[rgba(69,55,44,.68)]">No memories pinned to this journey yet.</div> : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{media.map((item) => <figure key={item.id} className="paper-card p-3 pb-12"><div className="relative aspect-[4/3] overflow-hidden">{item.media_type === "photo" && urls[item.id] ? <Image src={urls[item.id]} alt={item.caption || journey.title} fill unoptimized sizes="33vw" className="object-cover" /> : item.media_type === "video" && urls[item.id] ? <video src={urls[item.id]} controls className="h-full w-full object-cover" /> : null}</div>{item.caption && <figcaption className="mt-3 font-hand text-xl">{item.caption}</figcaption>}</figure>)}</div>}</section>}

      {editOpen && <div className="fixed inset-0 z-[80] grid place-items-center bg-[rgba(69,55,44,.42)] px-4 backdrop-blur-sm"><section className="paper-card max-h-[90vh] w-full max-w-xl overflow-y-auto p-6 sm:p-8" role="dialog" aria-modal="true"><div className="flex items-start justify-between"><div><p className="font-hand text-xl text-[var(--terracotta)]">Revise the route</p><h2 className="mt-1 font-display text-4xl font-semibold">Edit journey</h2></div><button type="button" onClick={() => setEditOpen(false)} aria-label="Close"><X size={18} /></button></div><form onSubmit={updateJourney} className="mt-6 space-y-5"><label className="block text-sm font-medium">Journey title<input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Destination<input value={form.destination} onChange={(event) => setForm({ ...form, destination: event.target.value })} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label><label className="block text-sm font-medium">Country<input value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label></div><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Start date<input type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label><label className="block text-sm font-medium">End date<input type="date" value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label></div><label className="block text-sm font-medium">Description<textarea rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-2 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4 py-3" /></label>{error && <p className="text-sm text-[var(--terracotta)]">{error}</p>}<button type="submit" disabled={saving} className="h-12 w-full bg-[var(--ink)] text-sm font-semibold text-[var(--card)] disabled:opacity-60">{saving ? "Saving…" : "Save changes"}</button></form></section></div>}
    </main>
  );
}
