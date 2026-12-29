"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Camera, Check, ChevronLeft, ChevronRight, Pencil, Play, Plus, Trash2, Upload, X } from "lucide-react";
import imageCompression from "browser-image-compression";
import { createClient } from "@/lib/supabase/client";
import { getSignedMediaUrl } from "@/lib/storage-url";

type Journey = { id: string; title: string };
type Media = { id: string; journey_id: string | null; storage_path: string; original_path: string | null; thumbnail_path: string | null; media_type: "photo" | "video"; caption: string | null };

const ratios = ["aspect-[3/4]", "aspect-square", "aspect-[4/5]", "aspect-[4/3]", "aspect-[2/3]"];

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
  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [viewerSigned, setViewerSigned] = useState<{ id: string; url: string } | null>(null);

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

  const viewerItem = viewerIndex === null ? null : media[viewerIndex] ?? null;
  const viewerId = viewerItem?.id ?? null;
  const viewerType = viewerItem?.media_type ?? null;
  const viewerOriginal = viewerItem ? viewerItem.original_path || viewerItem.storage_path : null;

  useEffect(() => {
    if (!viewerId || !viewerOriginal) return;
    let active = true;
    void (async () => {
      const supabase = createClient();
      let url = "";
      if (viewerType === "photo") {
        const slash = viewerOriginal.lastIndexOf("/");
        url = await getSignedMediaUrl(supabase, `${viewerOriginal.slice(0, slash + 1)}compressed-${viewerOriginal.slice(slash + 1)}`);
      }
      if (active) setViewerSigned({ id: viewerId, url });
    })();
    return () => { active = false; };
  }, [viewerId, viewerType, viewerOriginal]);

  const viewerUrl = viewerItem ? (viewerSigned?.id === viewerItem.id && viewerSigned.url) || urls[viewerItem.id] || "" : "";

  useEffect(() => {
    if (viewerIndex === null || editing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setViewerIndex(null);
      if (event.key === "ArrowRight") setViewerIndex((index) => (index === null ? null : Math.min(index + 1, media.length - 1)));
      if (event.key === "ArrowLeft") setViewerIndex((index) => (index === null ? null : Math.max(index - 1, 0)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewerIndex, editing, media.length]);

  async function uploadFiles() {
    if (!journeyId) { setError("Select a journey."); setStatus("error"); return; }
    if (!files.length) { setError("Choose at least one file."); setStatus("error"); return; }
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
    setViewerIndex(null);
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

  const journeyTitle = (id: string | null) => journeys.find((journey) => journey.id === id)?.title;
  const sheetClass = "paper-card max-h-[92dvh] w-full overflow-y-auto rounded-b-none rounded-t-[28px] p-6 pb-[calc(24px+env(safe-area-inset-bottom))] sm:rounded-[18px] sm:p-8";
  const sheetWrap = "fixed inset-0 grid items-end bg-[rgba(69,55,44,.42)] backdrop-blur-sm sm:place-items-center sm:px-4";

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-4">
        <p className="text-sm text-[rgba(69,55,44,.68)]">{media.length ? `${media.length} ${media.length === 1 ? "memory" : "memories"} pinned` : "Nothing pinned yet"}</p>
        <button type="button" onClick={() => { setUploadOpen(true); if (status === "complete") setStatus("idle"); }} className="btn-primary"><Plus size={16} /> Add memories</button>
      </div>

      {media.length === 0 ? <div className="paper-card grid min-h-64 place-items-center px-6 text-center"><div><Camera className="mx-auto mb-3 text-[var(--terracotta)]" /><p className="font-hand text-2xl text-[var(--terracotta)]">Your first keepsake belongs here.</p></div></div> : (
        <ul className="masonry">
          {media.map((item, index) => (
            <li key={item.id}>
              <motion.button type="button" whileTap={{ scale: 0.97 }} onClick={() => setViewerIndex(index)} className="polaroid group block w-full p-2 pb-3 text-left" aria-label={`Open ${item.caption || (item.media_type === "photo" ? "photo" : "video")}`}>
                <div className={`relative w-full overflow-hidden bg-[rgba(69,55,44,.08)] ${ratios[index % ratios.length]}`}>
                  {urls[item.id] ? item.media_type === "photo" ? <Image src={urls[item.id]} alt={item.caption || "Travel photo"} fill unoptimized loading="lazy" sizes="(max-width: 768px) 50vw, 25vw" className="object-cover sepia-[.1] transition-transform duration-500 group-hover:scale-105" /> : <video src={urls[item.id]} muted playsInline preload="metadata" className="h-full w-full object-cover" /> : null}
                  {item.media_type === "video" && <span className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-[rgba(69,55,44,.72)] text-white"><Play size={13} fill="currentColor" /></span>}
                </div>
                {(item.caption || journeyTitle(item.journey_id)) && <div className="px-1 pt-2">{item.caption && <p className="truncate font-hand text-xl leading-6">{item.caption}</p>}{journeyTitle(item.journey_id) && <p className="truncate text-[10px] uppercase tracking-[0.14em] text-[rgba(69,55,44,.58)]">{journeyTitle(item.journey_id)}</p>}</div>}
              </motion.button>
            </li>
          ))}
        </ul>
      )}

      <AnimatePresence>
        {uploadOpen && (
          <motion.div className={`${sheetWrap} z-[85]`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.section role="dialog" aria-modal="true" aria-label="Add memories" className={`${sheetClass} sm:max-w-lg`} initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} transition={{ type: "spring", stiffness: 380, damping: 38 }}>
              <div className="flex items-start justify-between"><div><p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">New keepsake</p><h2 className="mt-2 font-display text-3xl font-semibold">Add memories</h2></div><button type="button" className="touch-target -mr-2 -mt-2 grid place-items-center" onClick={() => setUploadOpen(false)} aria-label="Close"><X size={18} /></button></div>
              <label className="mt-6 block text-sm font-medium">Journey<select required value={journeyId} onChange={(event) => setJourneyId(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-3"><option value="">Select a journey</option>{journeys.map((journey) => <option key={journey.id} value={journey.id}>{journey.title}</option>)}</select></label>
              <label className="mt-5 grid min-h-36 cursor-pointer place-items-center rounded-2xl border border-dashed border-[rgba(69,55,44,.28)] text-center"><input className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/quicktime,video/webm,video/x-m4v" onChange={(event) => setFiles(Array.from(event.target.files || []))} /><span><Upload size={22} className="mx-auto mb-3 text-[var(--terracotta)]" /><span className="block text-sm">{files.length ? `${files.length} file(s) selected` : "Choose photos or videos from your library"}</span></span></label>
              <label className="touch-target mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--line)] text-sm font-medium"><input className="sr-only" type="file" accept="image/*,video/*" capture="environment" onChange={(event) => { const taken = Array.from(event.target.files || []); if (taken.length) setFiles((current) => [...current, ...taken]); event.target.value = ""; }} /><Camera size={16} className="text-[var(--terracotta)]" /> Take a photo or video</label>
              <label className="mt-5 block text-sm font-medium">Caption<input value={caption} onChange={(event) => setCaption(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-3" /></label>
              {status !== "idle" && <div role="status" className="mt-4 text-sm">{status === "uploading" && <p>{progress}% uploaded</p>}{status === "complete" && <p className="flex items-center gap-2 text-[var(--sage)]"><Check size={15} /> Upload complete</p>}{status === "error" && <p className="flex items-center gap-2 text-[var(--terracotta)]"><AlertCircle size={15} /> {error}</p>}</div>}
              <button type="button" onClick={() => void uploadFiles()} disabled={status === "uploading" || !files.length} className="btn-primary mt-5 h-12 w-full disabled:opacity-50">{status === "error" ? "Retry upload" : "Upload to scrapbook"}</button>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {viewerItem && (
          <motion.div className="fixed inset-0 z-[88] flex flex-col bg-[rgba(24,18,14,.96)] text-[var(--card)] pt-safe" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label="Memory viewer">
            <div className="flex items-center justify-between px-3 py-2">
              <p className="px-2 text-xs uppercase tracking-[0.16em] text-white/60">{(viewerIndex ?? 0) + 1} / {media.length}</p>
              <button type="button" className="touch-target grid place-items-center rounded-full" onClick={() => setViewerIndex(null)} aria-label="Close viewer"><X size={22} /></button>
            </div>
            <div className="relative min-h-0 flex-1">
              <AnimatePresence mode="wait">
                <motion.div key={viewerItem.id} className="absolute inset-0 p-2" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  {viewerUrl ? viewerItem.media_type === "photo" ? <Image src={viewerUrl} alt={viewerItem.caption || "Travel photo"} fill unoptimized sizes="100vw" className="object-contain" /> : <video src={viewerUrl} controls playsInline autoPlay className="h-full w-full object-contain" /> : <div className="grid h-full place-items-center font-hand text-2xl text-white/60">Developing…</div>}
                </motion.div>
              </AnimatePresence>
              {viewerIndex !== null && viewerIndex > 0 && <button type="button" onClick={() => setViewerIndex(viewerIndex - 1)} aria-label="Previous memory" className="touch-target absolute left-2 top-1/2 grid -translate-y-1/2 place-items-center rounded-full bg-black/40"><ChevronLeft size={22} /></button>}
              {viewerIndex !== null && viewerIndex < media.length - 1 && <button type="button" onClick={() => setViewerIndex(viewerIndex + 1)} aria-label="Next memory" className="touch-target absolute right-2 top-1/2 grid -translate-y-1/2 place-items-center rounded-full bg-black/40"><ChevronRight size={22} /></button>}
            </div>
            <div className="flex items-end justify-between gap-4 px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3">
              <div className="min-w-0"><p className="truncate font-hand text-2xl">{viewerItem.caption || "A moment kept"}</p>{journeyTitle(viewerItem.journey_id) && <p className="truncate text-[10px] uppercase tracking-[0.16em] text-white/60">{journeyTitle(viewerItem.journey_id)}</p>}</div>
              <div className="flex shrink-0 gap-2">
                <button type="button" onClick={() => { setEditing(viewerItem); setEditCaption(viewerItem.caption || ""); setEditJourneyId(viewerItem.journey_id || ""); }} className="touch-target flex items-center gap-2 rounded-full border border-white/25 px-4 text-sm font-medium"><Pencil size={14} /> Edit</button>
                <button type="button" onClick={() => void deleteMedia(viewerItem)} className="touch-target flex items-center gap-2 rounded-full border border-[rgba(240,170,140,.5)] px-4 text-sm font-medium text-[#f0aa8c]"><Trash2 size={14} /> Delete</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {editing && <div className={`${sheetWrap} z-[90]`}><section role="dialog" aria-modal="true" aria-label="Edit memory" className={`${sheetClass} sm:max-w-lg`}><div className="flex items-start justify-between"><h2 className="font-display text-3xl font-semibold">Edit memory</h2><button type="button" className="touch-target -mr-2 -mt-2 grid place-items-center" onClick={() => setEditing(null)} aria-label="Close"><X size={18} /></button></div><form onSubmit={saveMemory} className="mt-6 space-y-5"><label className="block text-sm font-medium">Journey<select value={editJourneyId} onChange={(event) => setEditJourneyId(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4"><option value="">No journey</option>{journeys.map((journey) => <option key={journey.id} value={journey.id}>{journey.title}</option>)}</select></label><label className="block text-sm font-medium">Caption<input value={editCaption} onChange={(event) => setEditCaption(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label>{error && <p role="alert" className="text-sm text-[var(--terracotta)]">{error}</p>}<button type="submit" className="btn-primary h-12 w-full">Save changes</button></form></section></div>}
    </>
  );
}
