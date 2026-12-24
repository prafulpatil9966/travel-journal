"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Download, ExternalLink, FileText, LoaderCircle, Pencil, Trash2, Upload, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Journey = { id: string; title: string };
type DocumentRow = {
  id: string;
  journey_id: string | null;
  file_name: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  title: string | null;
  notes: string | null;
  created_at: string;
};

type UploadState = {
  fileName: string;
  progress: number;
  status: "uploading" | "error" | "complete";
  message?: string;
};

const allowedTypes = new Set([
  "application/pdf",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatDate(date: string) {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "Date unavailable";
  return value.toLocaleDateString("en-US", { day: "2-digit", month: "long", year: "numeric" });
}

export function ItineraryDocuments() {
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [selectedJourney, setSelectedJourney] = useState("");
  const [uploadJourney, setUploadJourney] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [upload, setUpload] = useState<UploadState | null>(null);
  const [preview, setPreview] = useState<{ title: string; url: string } | null>(null);
  const [editing, setEditing] = useState<DocumentRow | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editJourney, setEditJourney] = useState("");
  const [error, setError] = useState("");
  const activeRequest = useRef<XMLHttpRequest | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;

    const [{ data: journeyRows }, { data: documentRows }] = await Promise.all([
      supabase.from("journeys").select("id,title").eq("user_id", auth.user.id).order("start_date", { ascending: false }),
      supabase.from("itinerary_documents").select("*").eq("user_id", auth.user.id).order("created_at", { ascending: false }),
    ]);

    setJourneys((journeyRows ?? []) as Journey[]);
    setDocuments((documentRows ?? []) as DocumentRow[]);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function validateFile(candidate: File) {
    if (!allowedTypes.has(candidate.type) && !candidate.name.toLowerCase().endsWith(".ppt") && !candidate.name.toLowerCase().endsWith(".pptx") && !candidate.name.toLowerCase().endsWith(".pdf")) {
      throw new Error("Choose a PDF, PPT, or PPTX document.");
    }
    if (candidate.size > 50 * 1024 * 1024) throw new Error("Documents must be 50 MB or smaller.");
  }

  async function uploadDocument() {
    setError("");
    if (!file) { setError("Choose a PDF or presentation file."); return; }

    try {
      validateFile(file);
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in before uploading.");

      const documentId = crypto.randomUUID();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-{2,}/g, "-");
      const journeyFolder = uploadJourney || "standalone";
      const path = `${auth.user.id}/${journeyFolder}/itinerary-documents/${documentId}/${safeName}`;

      setUpload({ fileName: file.name, progress: 0, status: "uploading" });

      const { data: signed, error: signedError } = await supabase.storage
        .from("travel-media")
        .createSignedUploadUrl(path);
      if (signedError || !signed) throw signedError || new Error("Could not prepare the upload.");

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        activeRequest.current = xhr;
        xhr.open("PUT", signed.signedUrl);
        xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) setUpload({ fileName: file.name, progress: Math.round((event.loaded / event.total) * 100), status: "uploading" });
        };
        xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status}).`));
        xhr.onerror = () => reject(new Error("Network error while uploading."));
        xhr.onabort = () => reject(new Error("Upload cancelled."));
        xhr.send(file);
      });

      const { error: insertError } = await supabase.from("itinerary_documents").insert({
        id: documentId,
        user_id: auth.user.id,
        journey_id: uploadJourney || null,
        file_name: file.name,
        storage_path: path,
        mime_type: file.type || "application/octet-stream",
        size_bytes: file.size,
        title: title.trim() || file.name,
        notes: notes.trim() || null,
      });
      if (insertError) throw insertError;

      setUpload({ fileName: file.name, progress: 100, status: "complete" });
      setFile(null);
      setTitle("");
      setNotes("");
      await load();
    } catch (uploadError) {
      setUpload({ fileName: file?.name || "Document", progress: 0, status: "error", message: uploadError instanceof Error ? uploadError.message : "Upload failed." });
      setError(uploadError instanceof Error ? uploadError.message : "Upload failed.");
    }
  }

  function cancelUpload() {
    activeRequest.current?.abort();
  }

  async function openDocument(document: DocumentRow) {
    const supabase = createClient();
    const { data, error: signedError } = await supabase.storage.from("travel-media").createSignedUrl(document.storage_path, 900);
    if (signedError || !data) { setError("Could not open this document."); return; }

    if (document.mime_type === "application/pdf" || document.file_name.toLowerCase().endsWith(".pdf")) {
      setPreview({ title: document.title || document.file_name, url: data.signedUrl });
    } else {
      const link = window.document.createElement("a");
      link.href = data.signedUrl;
      link.download = document.file_name;
      link.click();
    }
  }

  async function deleteDocument(document: DocumentRow) {
    if (!window.confirm(`Delete “${document.title || document.file_name}”?`)) return;
    const supabase = createClient();
    await supabase.storage.from("travel-media").remove([document.storage_path]);
    const { error: deleteError } = await supabase.from("itinerary_documents").delete().eq("id", document.id);
    if (deleteError) setError(deleteError.message); else await load();
  }

  async function saveDetails(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const supabase = createClient();
    const { error: saveError } = await supabase.from("itinerary_documents").update({
      title: editTitle.trim() || editing.file_name,
      notes: editNotes.trim() || null,
      journey_id: editJourney || null,
      updated_at: new Date().toISOString(),
    }).eq("id", editing.id);
    if (saveError) setError(saveError.message); else { setEditing(null); await load(); }
  }

  const filtered = selectedJourney
    ? documents.filter((document) => document.journey_id === selectedJourney)
    : documents;

  return (
    <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
      <section className="paper-card h-fit p-6">
        <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">Provider document</p>
        <h2 className="mt-2 font-display text-3xl font-semibold">Store an itinerary</h2>

        <label className="mt-6 block text-sm font-medium">Journey (optional)<select value={uploadJourney} onChange={(event) => setUploadJourney(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-3"><option value="">Keep standalone</option>{journeys.map((journey) => <option key={journey.id} value={journey.id}>{journey.title}</option>)}</select></label>

        <label className="mt-5 grid min-h-36 cursor-pointer place-items-center border border-dashed border-[rgba(69,55,44,.28)] bg-[rgba(255,255,255,.24)] text-center"><input type="file" accept="application/pdf,.pdf,.ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] || null)} /><span><Upload size={22} className="mx-auto mb-3 text-[var(--terracotta)]" /><span className="block text-sm">{file?.name || "Choose PDF, PPT or PPTX"}</span><span className="mt-1 block text-[10px] uppercase tracking-[0.14em] text-[rgba(69,55,44,.55)]">Maximum 50 MB</span></span></label>

        <label className="mt-5 block text-sm font-medium">Document title<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Provider itinerary" className="mt-2 h-11 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-3" /></label>
        <label className="mt-4 block text-sm font-medium">Notes<textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Booking reference, provider, or travel notes" className="mt-2 w-full resize-y border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-3 py-2" /></label>

        {upload && <div className="mt-5 border-t border-[var(--line)] pt-4"><div className="flex items-center justify-between gap-3 text-sm"><span className="truncate">{upload.fileName}</span>{upload.status === "complete" ? <span className="text-[var(--sage)]">Saved</span> : upload.status === "error" ? <AlertCircle size={15} className="text-[var(--terracotta)]" /> : <LoaderCircle size={15} className="animate-spin" />}</div>{upload.status === "uploading" && <><div className="mt-3 h-1.5 overflow-hidden bg-[rgba(69,55,44,.10)]"><div className="h-full bg-[var(--terracotta)]" style={{ width: `${upload.progress}%` }} /></div><div className="mt-2 flex justify-between text-[10px] uppercase tracking-[0.12em]"><span>{upload.progress}% uploaded</span><button type="button" onClick={cancelUpload} className="flex items-center gap-1"><X size={12} /> Cancel</button></div></>}{upload.status === "error" && <div className="mt-3 flex items-center justify-between gap-3 text-sm text-[var(--terracotta)]"><span>{upload.message}</span><button type="button" onClick={() => void uploadDocument()} className="underline underline-offset-4">Retry</button></div>}</div>}

        {error && <p className="mt-4 text-sm text-[var(--terracotta)]">{error}</p>}
        <button type="button" disabled={upload?.status === "uploading"} onClick={() => void uploadDocument()} className="mt-5 h-12 w-full bg-[var(--ink)] text-sm font-semibold text-[var(--card)] disabled:opacity-50">Upload itinerary</button>
      </section>

      <section>
        <div className="mb-6 flex flex-col gap-4 border-b border-[var(--line)] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">Stored documents</p><h2 className="mt-2 font-display text-4xl font-semibold">My itineraries</h2></div>
          <label className="text-sm font-medium">Filter by journey<select value={selectedJourney} onChange={(event) => setSelectedJourney(event.target.value)} className="ml-3 h-10 border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-3"><option value="">All journeys</option>{journeys.map((journey) => <option key={journey.id} value={journey.id}>{journey.title}</option>)}</select></label>
        </div>

        {filtered.length === 0 ? <div className="paper-card grid min-h-64 place-items-center text-center"><div><FileText size={24} className="mx-auto mb-3 text-[var(--terracotta)]" /><p className="font-hand text-2xl text-[rgba(69,55,44,.68)]">No itinerary documents yet.</p></div></div> : <div className="grid gap-5 sm:grid-cols-2">{filtered.map((document) => {
          const journey = journeys.find((item) => item.id === document.journey_id);
          const isPdf = document.mime_type === "application/pdf" || document.file_name.toLowerCase().endsWith(".pdf");
          return <article key={document.id} className="paper-card p-5"><div className="flex items-start justify-between gap-4"><div className="grid h-12 w-12 shrink-0 place-items-center border border-[rgba(183,110,77,.25)] text-[var(--terracotta)]"><FileText size={22} /></div><div className="flex-1"><p className="text-[9px] uppercase tracking-[0.16em] text-[var(--terracotta)]">{journey?.title || "Standalone itinerary"}</p><h3 className="mt-1 font-display text-2xl font-semibold">{document.title || document.file_name}</h3></div></div>{document.notes && <p className="mt-4 line-clamp-3 text-sm leading-6 text-[rgba(69,55,44,.68)]">{document.notes}</p>}<p className="mt-4 text-[10px] uppercase tracking-[0.12em] text-[rgba(69,55,44,.55)]">{document.file_name} · {formatBytes(document.size_bytes)} · {formatDate(document.created_at)}</p><div className="mt-5 flex flex-wrap gap-2"><button type="button" onClick={() => void openDocument(document)} className="flex h-9 items-center gap-2 border border-[var(--line)] px-3 text-xs font-semibold">{isPdf ? <ExternalLink size={13} /> : <Download size={13} />}{isPdf ? "Preview" : "Download"}</button><button type="button" onClick={() => { setEditing(document); setEditTitle(document.title || ""); setEditNotes(document.notes || ""); setEditJourney(document.journey_id || ""); }} className="grid h-9 w-9 place-items-center border border-[var(--line)]" aria-label="Edit document"><Pencil size={13} /></button><button type="button" onClick={() => void deleteDocument(document)} className="grid h-9 w-9 place-items-center border border-[rgba(183,110,77,.25)] text-[var(--terracotta)]" aria-label="Delete document"><Trash2 size={13} /></button></div></article>; })}</div>}
      </section>

      {preview && <div className="fixed inset-0 z-[90] grid place-items-center bg-[rgba(69,55,44,.72)] p-4 backdrop-blur-sm"><section className="flex h-[88vh] w-full max-w-5xl flex-col bg-[var(--card)]"><div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--line)] px-4"><h2 className="font-display text-2xl font-semibold">{preview.title}</h2><button type="button" onClick={() => setPreview(null)} aria-label="Close preview"><X size={18} /></button></div><iframe src={preview.url} title={preview.title} className="min-h-0 flex-1 border-0" /></section></div>}

      {editing && <div className="fixed inset-0 z-[90] grid place-items-center bg-[rgba(69,55,44,.42)] px-4 backdrop-blur-sm"><section className="paper-card w-full max-w-lg p-6 sm:p-8"><div className="flex items-start justify-between"><h2 className="font-display text-3xl font-semibold">Document details</h2><button type="button" onClick={() => setEditing(null)} aria-label="Close"><X size={18} /></button></div><form onSubmit={saveDetails} className="mt-6 space-y-5"><label className="block text-sm font-medium">Title<input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label><label className="block text-sm font-medium">Attach to journey (optional)<select value={editJourney} onChange={(event) => setEditJourney(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4"><option value="">Keep standalone</option>{journeys.map((journey) => <option key={journey.id} value={journey.id}>{journey.title}</option>)}</select></label><label className="block text-sm font-medium">Notes<textarea rows={4} value={editNotes} onChange={(event) => setEditNotes(event.target.value)} className="mt-2 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4 py-3" /></label><button type="submit" className="h-12 w-full bg-[var(--ink)] text-sm font-semibold text-[var(--card)]">Save details</button></form></section></div>}
    </div>
  );
}
