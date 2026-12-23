"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDisplayDate } from "@/lib/format-date";

type Journey = { id: string; title: string };
type Entry = { id: string; journey_id: string; title: string; body: string | null; entry_date: string | null };

export function JournalManager() {
  const router = useRouter();
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [open, setOpen] = useState(false);
  const [journeyId, setJourneyId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [entryDate, setEntryDate] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const [{ data: journeyRows }, { data: entryRows }] = await Promise.all([
      supabase.from("journeys").select("id,title").eq("user_id", auth.user.id).order("start_date", { ascending: false }),
      supabase.from("journal_entries").select("id,journey_id,title,body,entry_date").eq("user_id", auth.user.id).order("entry_date", { ascending: false }),
    ]);
    setJourneys((journeyRows ?? []) as Journey[]);
    setEntries((entryRows ?? []) as Entry[]);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function createEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!journeyId) { setError("Choose a journey."); return; }
    const supabase = createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const { data, error: saveError } = await supabase.from("journal_entries").insert({ user_id: auth.user.id, journey_id: journeyId, title: title.trim(), body: body.trim() || null, entry_date: entryDate || null }).select("id").single();
    if (saveError) { setError(saveError.message); return; }
    setOpen(false);
    await load();
    if (data?.id) router.push(`/journal/${data.id}`);
  }

  async function deleteEntry(entry: Entry) {
    if (!window.confirm(`Delete “${entry.title}”?`)) return;
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("journal_entries").delete().eq("id", entry.id);
    if (deleteError) setError(deleteError.message); else await load();
  }

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8 sm:py-16">
      <header className="mb-9 flex items-end justify-between border-b border-[var(--line)] pb-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">Notes from the road</p><h1 className="mt-2 font-display text-5xl font-semibold sm:text-7xl">Journal</h1></div><button type="button" disabled={!journeys.length} onClick={() => setOpen(true)} className="flex h-11 items-center gap-2 bg-[var(--ink)] px-4 text-sm font-semibold text-[var(--card)] disabled:opacity-50"><Plus size={16} /> New page</button></header>
      {error && <p className="mb-5 text-sm text-[var(--terracotta)]">{error}</p>}
      {!journeys.length ? <div className="paper-card grid min-h-72 place-items-center text-center"><div><p className="font-hand text-3xl text-[var(--terracotta)]">Create a journey first</p><Link href="/journeys" className="mt-5 inline-block border-b border-[var(--ink)] pb-1 text-sm font-semibold">Open journeys</Link></div></div> : entries.length === 0 ? <div className="paper-card grid min-h-72 place-items-center"><p className="font-hand text-3xl text-[var(--terracotta)]">The first page is waiting.</p></div> : <div className="grid gap-6 md:grid-cols-2">{entries.map((entry) => <article key={entry.id} className="paper-card p-7"><p className="text-[10px] uppercase tracking-[0.16em] text-[var(--terracotta)]">{formatDisplayDate(entry.entry_date)}</p><h2 className="mt-2 font-display text-4xl font-semibold">{entry.title}</h2><p className="mt-3 line-clamp-3 leading-7 text-[rgba(69,55,44,.68)]">{entry.body || "Open this page to add scrapbook keepsakes."}</p><div className="mt-6 flex justify-between border-t border-[var(--line)] pt-4"><Link href={`/journal/${entry.id}`} className="text-sm font-semibold underline decoration-[var(--terracotta)]">Edit page</Link><button type="button" onClick={() => void deleteEntry(entry)} aria-label={`Delete ${entry.title}`}><Trash2 size={15} /></button></div></article>)}</div>}
      {open && <div className="fixed inset-0 z-[80] grid place-items-center bg-[rgba(69,55,44,.42)] px-4 backdrop-blur-sm"><section className="paper-card w-full max-w-xl p-6 sm:p-8"><h2 className="font-display text-4xl font-semibold">New journal page</h2><form onSubmit={createEntry} className="mt-6 space-y-5"><label className="block text-sm font-medium">Journey<select required value={journeyId} onChange={(event) => setJourneyId(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4"><option value="">Select a journey</option>{journeys.map((journey) => <option key={journey.id} value={journey.id}>{journey.title}</option>)}</select></label><label className="block text-sm font-medium">Date<input type="date" value={entryDate} onChange={(event) => setEntryDate(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label><label className="block text-sm font-medium">Page title<input required value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label><label className="block text-sm font-medium">Opening note<textarea rows={5} value={body} onChange={(event) => setBody(event.target.value)} className="mt-2 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4 py-3" /></label><button type="submit" className="h-12 w-full bg-[var(--ink)] text-sm font-semibold text-[var(--card)]">Create and edit page</button></form></section></div>}
    </main>
  );
}
