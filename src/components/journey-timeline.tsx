"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Play, Plus, Trash2, Upload, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDisplayDate } from "@/lib/format-date";

type Destination = {
  id: string;
  name: string;
  description: string | null;
  notes: string | null;
  start_date: string | null;
  end_date: string | null;
  visit_date: string | null;
  sort_order: number;
  cover_url: string | null;
};

type Media = {
  id: string;
  location_id: string | null;
  storage_path: string;
  original_path: string | null;
  thumbnail_path: string | null;
  media_type: "photo" | "video";
  caption: string | null;
  display_order: number;
  url?: string;
};

function duration(startDate: string | null, endDate: string | null) {
  if (!startDate || !endDate) return "Dates to be added";
  const start = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  return `${days} ${days === 1 ? "day" : "days"}`;
}

export function JourneyTimeline({ journeyId, journeyTitle }: { journeyId: string; journeyTitle: string }) {
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [media, setMedia] = useState<Media[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Destination | null>(null);
  const [form, setForm] = useState({ name: "", startDate: "", endDate: "", description: "", notes: "" });
  const [uploadId, setUploadId] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;

    const [{ data: destinationRows, error: destinationError }, { data: mediaRows }] = await Promise.all([
      supabase.from("locations").select("*").eq("journey_id", journeyId).eq("user_id", auth.user.id).order("sort_order", { ascending: true }).order("start_date", { ascending: true }),
      supabase.from("media").select("id,location_id,storage_path,original_path,thumbnail_path,media_type,caption,display_order").eq("journey_id", journeyId).eq("user_id", auth.user.id).order("display_order", { ascending: true }),
    ]);

    if (destinationError) { setError(destinationError.message); return; }

    const nextDestinations = (destinationRows ?? []) as Destination[];
    const nextMedia = (mediaRows ?? []) as Media[];

    const signedMedia = await Promise.all(nextMedia.map(async (item) => {
      const path = item.thumbnail_path || item.original_path || item.storage_path;
      const { data } = await supabase.storage.from("travel-media").createSignedUrl(path, 900);
      return { ...item, url: data?.signedUrl || "" };
    }));

    setDestinations(nextDestinations);
    setMedia(signedMedia);
  }, [journeyId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function openCreate() {
    setEditing(null);
    setForm({ name: "", startDate: "", endDate: "", description: "", notes: "" });
    setError("");
    setFormOpen(true);
  }

  function openEdit(destination: Destination) {
    setEditing(destination);
    setForm({
      name: destination.name,
      startDate: destination.start_date || destination.visit_date || "",
      endDate: destination.end_date || "",
      description: destination.description || "",
      notes: destination.notes || "",
    });
    setError("");
    setFormOpen(true);
  }

  async function saveDestination(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    try {
      if (!form.name.trim()) throw new Error("Add a destination name.");
      if (form.startDate && form.endDate && form.endDate < form.startDate) throw new Error("The end date cannot be before the start date.");

      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in before editing destinations.");

      const destinationId = editing?.id || crypto.randomUUID();
      const { error: saveError } = await supabase.from("locations").upsert({
        id: destinationId,
        user_id: auth.user.id,
        journey_id: journeyId,
        name: form.name.trim(),
        description: form.description.trim() || null,
        notes: form.notes.trim() || null,
        start_date: form.startDate || null,
        end_date: form.endDate || null,
        visit_date: form.startDate || null,
        sort_order: editing?.sort_order ?? destinations.length,
      }, { onConflict: "id" });

      if (saveError) throw saveError;
      setFormOpen(false);
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save the destination.");
    }
  }

  async function deleteDestination(destination: Destination) {
    if (!window.confirm(`Delete ${destination.name} and its attached memories?`)) return;
    const supabase = createClient();
    const attached = media.filter((item) => item.location_id === destination.id);

    if (attached.length) {
      await supabase.storage.from("travel-media").remove(attached.map((item) => item.original_path || item.storage_path).filter((path): path is string => Boolean(path)));
      await supabase.from("media").delete().in("id", attached.map((item) => item.id));
    }

    const { error: deleteError } = await supabase.from("locations").delete().eq("id", destination.id);
    if (deleteError) setError(deleteError.message); else await load();
  }

  async function reorderDestination(destinationId: string, direction: -1 | 1) {
    const index = destinations.findIndex((destination) => destination.id === destinationId);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= destinations.length) return;

    const reordered = [...destinations];
    [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
    setDestinations(reordered);

    const supabase = createClient();
    await Promise.all(reordered.map((destination, sortOrder) => supabase.from("locations").update({ sort_order: sortOrder }).eq("id", destination.id)));
  }

  async function uploadMedia(destinationId: string) {
    if (!files.length) return;
    setUploading(true);
    setError("");

    try {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in before uploading.");

      for (const [index, file] of files.entries()) {
        const photoTypes = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
        const videoTypes = ["video/mp4", "video/quicktime", "video/webm", "video/x-m4v"];
        const mediaType = photoTypes.includes(file.type) ? "photo" : videoTypes.includes(file.type) ? "video" : null;
        if (!mediaType) throw new Error(`${file.name}: unsupported file type.`);

        const mediaId = crypto.randomUUID();
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-{2,}/g, "-");
        const basePath = `${auth.user.id}/${journeyId}/${destinationId}/${mediaId}`;
        const originalPath = `${basePath}/${safeName}`;

        const { error: uploadError } = await supabase.storage.from("travel-media").upload(originalPath, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;

        let thumbnailPath: string | null = null;
        if (mediaType === "photo") thumbnailPath = originalPath;

        const { error: insertError } = await supabase.from("media").insert({
          id: mediaId,
          user_id: auth.user.id,
          journey_id: journeyId,
          location_id: destinationId,
          storage_path: originalPath,
          original_path: originalPath,
          thumbnail_path: thumbnailPath,
          media_type: mediaType,
          file_name: file.name,
          mime_type: file.type,
          size_bytes: file.size,
          caption: null,
          display_order: index,
        });
        if (insertError) throw insertError;
      }

      setFiles([]);
      setUploadId("");
      await load();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Could not upload memory.");
    } finally {
      setUploading(false);
    }
  }

  async function updateCaption(mediaId: string, caption: string) {
    const supabase = createClient();
    await supabase.from("media").update({ caption }).eq("id", mediaId);
  }

  async function deleteMedia(item: Media) {
    if (!window.confirm("Delete this photograph or video?")) return;
    const supabase = createClient();
    await supabase.storage.from("travel-media").remove(Array.from(new Set([item.original_path, item.thumbnail_path, item.storage_path].filter((path): path is string => Boolean(path)))));
    const { error: deleteError } = await supabase.from("media").delete().eq("id", item.id);
    if (deleteError) setError(deleteError.message); else await load();
  }

  async function setCover(destinationId: string, item: Media) {
    const supabase = createClient();
    const coverPath = item.original_path || item.storage_path;
    const { error: saveError } = await supabase.from("locations").update({ cover_url: coverPath }).eq("id", destinationId);
    if (saveError) setError(saveError.message); else await load();
  }

  const positions = [
    { left: "7%", top: "18%", width: "24%", rotate: "-4deg" },
    { left: "38%", top: "8%", width: "23%", rotate: "3deg" },
    { left: "69%", top: "19%", width: "23%", rotate: "-2deg" },
    { left: "17%", top: "58%", width: "23%", rotate: "2deg" },
    { left: "48%", top: "52%", width: "24%", rotate: "-3deg" },
  ];

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--terracotta)]">Build {journeyTitle}&apos;s route</p><p className="mt-1 text-sm text-[rgba(69,55,44,.68)]">Add stops in travel order, then attach photos or videos.</p></div>
        <button type="button" onClick={openCreate} className="flex h-11 items-center justify-center gap-2 bg-[var(--ink)] px-4 text-sm font-semibold text-[var(--card)]"><Plus size={16} /> Add destination</button>
      </div>
      {error && <p className="mb-5 border-l-2 border-[var(--terracotta)] pl-4 text-sm text-[var(--terracotta)]">{error}</p>}

      {destinations.length === 0 ? <section className="timeline-book grid min-h-[520px] place-items-center text-center"><div><p className="font-hand text-3xl text-[var(--terracotta)]">The road is waiting to be drawn.</p><button type="button" onClick={openCreate} className="mt-5 border-b border-[var(--ink)] pb-1 text-sm font-semibold">Add the first destination</button></div></section> : (
        <section className="timeline-book relative mx-auto overflow-hidden">
          <div className="timeline-spine" />
          <svg className="timeline-route" viewBox="0 0 1000 650" preserveAspectRatio="none" aria-hidden="true"><path d="M110 180 C220 130 300 260 410 210 S610 130 720 210 S830 380 910 430" fill="none" stroke="#45372C" strokeWidth="4" strokeDasharray="10 12" /><circle cx="110" cy="180" r="12" fill="#FFF9EF" stroke="#45372C" strokeWidth="5" /><circle cx="410" cy="210" r="12" fill="#FFF9EF" stroke="#45372C" strokeWidth="5" /><circle cx="720" cy="210" r="12" fill="#FFF9EF" stroke="#45372C" strokeWidth="5" /><circle cx="910" cy="430" r="12" fill="#FFF9EF" stroke="#45372C" strokeWidth="5" /></svg>

          {destinations.map((destination, destinationIndex) => {
            const position = positions[destinationIndex % positions.length];
            const destinationMedia = media.filter((item) => item.location_id === destination.id).sort((a, b) => a.display_order - b.display_order);
            const coverPath = destination.cover_url;
            const orderedMedia = [...destinationMedia].sort((a, b) => {
              const aCover = coverPath && (a.original_path || a.storage_path) === coverPath;
              const bCover = coverPath && (b.original_path || b.storage_path) === coverPath;
              return aCover === bCover ? 0 : aCover ? -1 : 1;
            });

            return (
              <article key={destination.id} className="timeline-destination" style={{ left: position.left, top: position.top, width: position.width }}>
                <div className="timeline-number">{destinationIndex + 1}</div>
                <div className="timeline-destination-label"><h3>{destination.name}</h3><p>{formatDisplayDate(destination.start_date || destination.visit_date)}{destination.end_date ? ` — ${formatDisplayDate(destination.end_date)}` : ""}</p><span>{duration(destination.start_date || destination.visit_date, destination.end_date)}</span></div>

                {orderedMedia.slice(0, 2).map((item, mediaIndex) => (
                  <figure key={item.id} className="timeline-polaroid" style={{ transform: `rotate(${mediaIndex % 2 === 0 ? "-3deg" : "3deg"})` }}>
                    <span className="timeline-pin" />
                    <div className="timeline-photo">
                      {item.media_type === "video" && item.url ? <><video src={item.url} muted preload="metadata" /><span className="timeline-play"><Play size={22} fill="currentColor" /></span></> : null}
                      {item.media_type === "photo" && item.url ? <Image src={item.url} alt={item.caption || destination.name} fill unoptimized sizes="300px" className="object-cover" /> : null}
                    </div>
                    <figcaption>{item.caption || `${destination.name} · ${formatDisplayDate(destination.start_date || destination.visit_date)}`}</figcaption>
                  </figure>
                ))}

                {destination.description && <p className="timeline-description">{destination.description}</p>}

                <div className="timeline-actions">
                  <button type="button" onClick={() => void reorderDestination(destination.id, -1)} disabled={destinationIndex === 0} aria-label="Move earlier"><ArrowUp size={13} /></button>
                  <button type="button" onClick={() => void reorderDestination(destination.id, 1)} disabled={destinationIndex === destinations.length - 1} aria-label="Move later"><ArrowDown size={13} /></button>
                  <button type="button" onClick={() => openEdit(destination)} aria-label="Edit destination"><Pencil size={13} /></button>
                  <button type="button" onClick={() => void deleteDestination(destination)} aria-label="Delete destination"><Trash2 size={13} /></button>
                </div>

                <div className="timeline-media-controls">
                  <button type="button" onClick={() => setUploadId(uploadId === destination.id ? "" : destination.id)}><ImagePlus size={14} /> Memories</button>
                  {orderedMedia.map((item) => <div key={item.id} className="timeline-media-row"><input value={item.caption || ""} onChange={(event) => setMedia((current) => current.map((row) => row.id === item.id ? { ...row, caption: event.target.value } : row))} onBlur={(event) => void updateCaption(item.id, event.target.value)} placeholder="Caption" />{item.media_type === "photo" && <button type="button" onClick={() => void setCover(destination.id, item)}>Cover</button>}<button type="button" onClick={() => void deleteMedia(item)} aria-label="Delete media"><Trash2 size={12} /></button></div>)}
                  {uploadId === destination.id && <div className="timeline-upload"><label><Upload size={14} /> Choose photos or videos<input type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/quicktime,video/webm,video/x-m4v" onChange={(event) => setFiles(Array.from(event.target.files || []))} /></label>{files.length > 0 && <span>{files.length} selected</span>}<button type="button" disabled={uploading || !files.length} onClick={() => void uploadMedia(destination.id)}>{uploading ? "Uploading…" : "Upload"}</button></div>}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {formOpen && <div className="fixed inset-0 z-[80] grid place-items-center bg-[rgba(69,55,44,.42)] px-4 backdrop-blur-sm"><section className="paper-card max-h-[90vh] w-full max-w-xl overflow-y-auto p-6 sm:p-8"><div className="flex items-start justify-between"><div><p className="font-hand text-xl text-[var(--terracotta)]">{editing ? "Revise this stop" : "Add the next stop"}</p><h2 className="mt-1 font-display text-4xl font-semibold">{editing ? "Edit destination" : "New destination"}</h2></div><button type="button" onClick={() => setFormOpen(false)} aria-label="Close"><X size={18} /></button></div><form onSubmit={saveDestination} className="mt-6 space-y-5"><label className="block text-sm font-medium">Destination name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label><div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Start date<input type="date" value={form.startDate} onChange={(event) => setForm({ ...form, startDate: event.target.value })} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label><label className="block text-sm font-medium">End date<input type="date" value={form.endDate} onChange={(event) => setForm({ ...form, endDate: event.target.value })} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label></div><label className="block text-sm font-medium">Description<textarea rows={4} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-2 w-full resize-y border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4 py-3" /></label><label className="block text-sm font-medium">Notes or memories<textarea rows={3} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} className="mt-2 w-full resize-y border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4 py-3" /></label><button type="submit" className="h-12 w-full bg-[var(--ink)] text-sm font-semibold text-[var(--card)]">{editing ? "Save destination" : "Create destination"}</button></form></section></div>}
    </div>
  );
}
