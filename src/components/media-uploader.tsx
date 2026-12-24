"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { AlertCircle, Check, Pencil, Upload, X } from "lucide-react";
import imageCompression from "browser-image-compression";
import { createClient } from "@/lib/supabase/client";

type Journey = { id: string; title: string };
type Media = { id: string; journey_id: string | null; storage_path: string; original_path: string | null; thumbnail_path: string | null; media_type: "photo" | "video"; caption: string | null };

export function MediaUploader() {
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [journeyId, setJourneyId] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [media, setMedia] = useState<Media[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<"idle" | "uploading" | "complete" | "error">("idle");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Media | null>(null);
  const [editCaption, setEditCaption] = useState("");
  const [editJourneyId, setEditJourneyId] = useState("");

  async function load() {
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const [{ data: journeyRows }, { data: mediaRows }] = await Promise.all([
      supabase.from("journeys").select("id,title").eq("user_id", auth.user.id).order("start_date", { ascending: false }),
      supabase.from("media").select("id,journey_id,storage_path,original_path,thumbnail_path,media_type,caption").eq("user_id", auth.user.id).order("created_at", { ascending: false }),
    ]);
    setJourneys((journeyRows ?? []) as Journey[]);
    const rows = (mediaRows ?? []) as Media[];
    setMedia(rows);
    const entries = await Promise.all(rows.map(async (item) => {
      const path = item.thumbnail_path || item.original_path || item.storage_path;
      const { data } = await supabase.storage.from("travel-media").createSignedUrl(path, 900);
      return [item.id, data?.signedUrl || ""] as const;
    }));
    setUrls(Object.fromEntries(entries));
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function uploadFiles() {
    if (!journeyId) { setError("Select a journey."); return; }
    if (!files.length) { setError("Choose at least one file."); return; }
    setStatus("uploading"); setError("");

    try {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in before uploading.");

      for (let index = 0; index < files.length; index += 1) {
        const file = files[index];
        const photoTypes = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
        const videoTypes = ["video/mp4", "video/quicktime", "video/webm", "video/x-m4v"];
        const mediaType = photoTypes.includes(file.type) ? "photo" : videoTypes.includes(file.type) ? "video" : null;
        if (!mediaType) throw new Error(`${file.name}: unsupported file type.`);
        if (mediaType === "photo" && file.size > 25 * 1024 * 1024) throw new Error(`${file.name}: photos must be 25 MB or smaller.`);
        if (mediaType === "video" && file.size > 5 * 1024 * 1024 * 1024) throw new Error(`${file.name}: videos must be 5 GB or smaller.`);

        const mediaId = crypto.randomUUID();
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
        const basePath = `${auth.user.id}/${journeyId}/${mediaId}`;
        const originalPath = `${basePath}/${safeName}`;
        let thumbnailPath: string | null = null;

        if (mediaType === "photo") {
          const compressed = await imageCompression(file, { maxSizeMB: 2, maxWidthOrHeight: 2400, useWebWorker: true, initialQuality: 0.82, preserveExif: true });
          const thumbnail = await imageCompression(file, { maxWidthOrHeight: 420, maxSizeMB: 0.15, useWebWorker: true, initialQuality: 0.78, preserveExif: false });
          const { error: originalError } = await supabase.storage.from("travel-media").upload(originalPath, file, { contentType: file.type, upsert: false });
          if (originalError) throw originalError;
          thumbnailPath = `${basePath}/thumbnail-${safeName}`;
          const { error: compressedError } = await supabase.storage.from("travel-media").upload(`${basePath}/compressed-${safeName}`, compressed, { contentType: compressed.type, upsert: false });
          if (compressedError) throw compressedError;
          const { error: thumbnailError } = await supabase.storage.from("travel-media").upload(thumbnailPath, thumbnail, { contentType: thumbnail.type, upsert: false });
          if (thumbnailError) throw thumbnailError;
        } else {
          const { error: uploadError } = await supabase.storage.from("travel-media").upload(originalPath, file, { contentType: file.type, upsert: false });
          if (uploadError) throw uploadError;
        }

        const { error: insertError } = await supabase.from("media").insert({ id: mediaId, user_id: auth.user.id, journey_id: journeyId, storage_path: originalPath, original_path: originalPath, thumbnail_path: thumbnailPath, media_type: mediaType, file_name: file.name, mime_type: file.type, size_bytes: file.size, caption: caption || null });
        if (insertError) throw insertError;
        setProgress(Math.round(((index + 1) / files.length) * 100));
      }

      setStatus("complete"); setFiles([]); setCaption(""); await load();
    } catch (uploadError) {
      setStatus("error"); setError(uploadError instanceof Error ? uploadError.message : "Upload failed.");
    }
  }

  async function deleteMedia(item: Media) {
    if (!window.confirm("Delete this memory?")) return;
    const supabase = createClient();
    const paths = Array.from(new Set([item.original_path, item.thumbnail_path, item.storage_path].filter((path): path is string => Boolean(path))));
    await supabase.storage.from("travel-media").remove(paths);
    await supabase.from("media").delete().eq("id", item.id);
    await load();
  }

  async function saveMemory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const supabase = createClient();
    const { error: saveError } = await supabase.from("media").update({
      caption: editCaption.trim() || null,
      journey_id: editJourneyId || null,
    }).eq("id", editing.id);
    if (saveError) setError(saveError.message);
    else {
      setEditing(null);
      await load();
    }
  }

  return (
    <>
    <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
      <section className="paper-card h-fit p-6"><p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">New keepsake</p><h2 className="mt-2 font-display text-3xl font-semibold">Add memories</h2><label className="mt-6 block text-sm font-medium">Journey<select required value={journeyId} onChange={(event) => setJourneyId(event.target.value)} className="mt-2 h-11 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-3"><option value="">Select a journey</option>{journeys.map((journey) => <option key={journey.id} value={journey.id}>{journey.title}</option>)}</select></label><label className="mt-5 grid min-h-44 cursor-pointer place-items-center border border-dashed border-[rgba(69,55,44,.28)] text-center"><input className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/quicktime,video/webm,video/x-m4v" onChange={(event) => setFiles(Array.from(event.target.files || []))} /><span><Upload size={22} className="mx-auto mb-3 text-[var(--terracotta)]" /><span className="block text-sm">{files.length ? `${files.length} file(s) selected` : "Choose photos or videos"}</span></span></label><label className="mt-5 block text-sm font-medium">Caption<input value={caption} onChange={(event) => setCaption(event.target.value)} className="mt-2 h-11 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-3" /></label>{status !== "idle" && <div className="mt-4 text-sm">{status === "uploading" && <p>{progress}% uploaded</p>}{status === "complete" && <p className="flex items-center gap-2 text-[var(--sage)]"><Check size={15} /> Upload complete</p>}{status === "error" && <p className="flex items-center gap-2 text-[var(--terracotta)]"><AlertCircle size={15} /> {error}</p>}</div>}<button type="button" onClick={() => void uploadFiles()} disabled={status === "uploading" || !files.length} className="mt-5 h-12 w-full bg-[var(--ink)] text-sm font-semibold text-[var(--card)] disabled:opacity-50">{status === "error" ? "Retry upload" : "Upload to scrapbook"}</button></section>
      <section><h2 className="mb-5 border-b border-[var(--line)] pb-4 font-display text-4xl font-semibold">My memories</h2>{media.length === 0 ? <div className="paper-card grid min-h-64 place-items-center"><p className="font-hand text-2xl text-[var(--terracotta)]">Your first keepsake belongs here.</p></div> : <div className="grid gap-5 sm:grid-cols-2">{media.map((item) => <article key={item.id} className="paper-card p-3 pb-4"><div className="relative aspect-[4/3] overflow-hidden">{item.media_type === "photo" && urls[item.id] ? <Image src={urls[item.id]} alt={item.caption || "Travel photo"} fill unoptimized sizes="50vw" className="object-cover" /> : item.media_type === "video" && urls[item.id] ? <video src={urls[item.id]} controls className="h-full w-full object-cover" /> : null}</div>{item.caption && <p className="mt-3 font-hand text-xl">{item.caption}</p>}<div className="mt-3 flex gap-2"><button type="button" onClick={() => { setEditing(item); setEditCaption(item.caption || ""); setEditJourneyId(item.journey_id || ""); }} className="flex h-9 items-center gap-2 border border-[var(--line)] px-3 text-xs font-semibold"><Pencil size={13} /> Edit</button><button type="button" onClick={() => void deleteMedia(item)} className="flex h-9 items-center gap-2 border border-[rgba(183,110,77,.25)] px-3 text-xs font-semibold text-[var(--terracotta)]">Delete</button></div></article>)}</div>}</section>
    </div>
      {editing && <div className="fixed inset-0 z-[90] grid place-items-center bg-[rgba(69,55,44,.42)] px-4 backdrop-blur-sm"><section className="paper-card w-full max-w-lg p-6 sm:p-8"><div className="flex items-start justify-between"><h2 className="font-display text-3xl font-semibold">Edit memory</h2><button type="button" onClick={() => setEditing(null)} aria-label="Close"><X size={18} /></button></div><form onSubmit={saveMemory} className="mt-6 space-y-5"><label className="block text-sm font-medium">Journey<select value={editJourneyId} onChange={(event) => setEditJourneyId(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4"><option value="">No journey</option>{journeys.map((journey) => <option key={journey.id} value={journey.id}>{journey.title}</option>)}</select></label><label className="block text-sm font-medium">Caption<input value={editCaption} onChange={(event) => setEditCaption(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label>{error && <p className="text-sm text-[var(--terracotta)]">{error}</p>}<button type="submit" className="h-12 w-full bg-[var(--ink)] text-sm font-semibold text-[var(--card)]">Save changes</button></form></section></div>}
    </>
  );
}
