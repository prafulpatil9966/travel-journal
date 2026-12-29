"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function JournalEntryEditor({ entryId }: { entryId: string }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [entryDate, setEntryDate] = useState("");
  const [saved, setSaved] = useState("Saved");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void (async () => {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data, error: loadError } = await supabase.from("journal_entries").select("title,body,entry_date").eq("id", entryId).eq("user_id", auth.user.id).single();
      if (loadError) { setError(loadError.message); return; }
      setTitle(data?.title || "");
      setBody(data?.body || "");
      setEntryDate(data?.entry_date || "");
      setLoaded(true);
    })();
  }, [entryId]);

  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(async () => {
      setSaved("Saving…");
      const supabase = createClient();
      const { error: saveError } = await supabase.from("journal_entries").update({ title: title.trim(), body: body || null, entry_date: entryDate || null, updated_at: new Date().toISOString() }).eq("id", entryId);
      setSaved(saveError ? "Save failed" : "Saved");
      if (saveError) setError(saveError.message);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [loaded, title, body, entryDate, entryId]);

  async function save() {
    setSaved("Saving…");
    const supabase = createClient();
    const { error: saveError } = await supabase.from("journal_entries").update({ title: title.trim(), body: body || null, entry_date: entryDate || null, updated_at: new Date().toISOString() }).eq("id", entryId);
    setSaved(saveError ? "Save failed" : "Saved");
    if (saveError) setError(saveError.message);
  }

  return (
    <main className="mx-auto max-w-[900px] px-5 py-8 sm:px-8 sm:py-14">
      <Link href="/journal" className="touch-target mb-4 inline-flex items-center gap-2 text-sm font-semibold"><ArrowLeft size={15} /> Back to journal</Link>
      <section className="paper-card p-5 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <label className="block text-sm font-medium">Page title<input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4 font-display text-2xl font-semibold outline-none" /></label>
          <label className="block text-sm font-medium">Date<input type="date" value={entryDate} onChange={(event) => setEntryDate(event.target.value)} className="mt-2 h-12 w-full border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-4" /></label>
        </div>
        <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={12} aria-label="Journal page" placeholder="Write this page…" className="notebook-lines mt-5 min-h-[50dvh] w-full resize-y rounded-xl border border-[rgba(69,55,44,.18)] bg-[var(--card)] px-5 py-3 font-hand text-2xl outline-none" />
        <div className="mt-5 flex items-center justify-end gap-4"><span role="status" className="text-xs uppercase tracking-[0.14em] text-[rgba(69,55,44,.6)]">{saved}</span><button type="button" onClick={() => void save()} className="btn-primary"><Check size={15} /> Save</button></div>
        {error && <p role="alert" className="mt-3 text-sm text-[var(--terracotta)]">{error}</p>}
      </section>
    </main>
  );
}
