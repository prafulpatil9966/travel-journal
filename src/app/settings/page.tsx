import { HardDrive, LogOut, ShieldCheck } from "lucide-react";
import { InstallHint } from "@/components/install-hint";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const quotaBytes = 5 * 1024 * 1024 * 1024;
  const { data: media } = await supabase.from("media").select("size_bytes").eq("user_id", user?.id ?? "");
  const usedBytes = (media ?? []).reduce((total, item) => total + (item.size_bytes ?? 0), 0);
  const usedPercent = Math.min(100, Math.round((usedBytes / quotaBytes) * 100));
  const formatBytes = (bytes: number) => bytes === 0 ? "0 MB" : `${(bytes / 1024 ** 3).toFixed(2)} GB`;

  return (
    <main className="mx-auto max-w-[720px] px-5 py-8 sm:px-8 sm:py-16">
      <header className="mb-7 px-1"><p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">Account preferences</p><h1 className="mt-2 font-display text-5xl font-semibold sm:text-7xl">Settings</h1></header>

      <p className="mb-2 px-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[rgba(69,55,44,.58)]">Storage</p>
      <section className="paper-card p-6 sm:p-8">
        <div className="flex items-start justify-between gap-6"><div><p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]"><HardDrive size={14} /> Storage</p><h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Travel-media archive</h2></div><ShieldCheck size={28} className="shrink-0 text-[var(--sage)]" /></div>
        <div className="mt-7"><div className="mb-3 flex justify-between text-sm"><span>{formatBytes(usedBytes)} used</span><span>{formatBytes(quotaBytes)} quota</span></div><div className="h-3 overflow-hidden rounded-full bg-[rgba(69,55,44,.10)]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={usedPercent} aria-label="Storage used"><div className={`h-full rounded-full ${usedPercent >= 80 ? "bg-[var(--terracotta)]" : "bg-[var(--sage)]"}`} style={{ width: `${usedPercent}%` }} /></div><p className="mt-3 text-sm text-[rgba(69,55,44,.68)]">{usedPercent}% of your configured 5 GB storage limit.</p></div>
        {usedPercent >= 80 && <p role="alert" className="mt-6 border-l-2 border-[var(--terracotta)] pl-4 text-sm text-[var(--terracotta)]">Storage is nearly full. Remove unused memories before uploading more media.</p>}
      </section>

      <InstallHint />

      <p className="mb-2 mt-8 px-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[rgba(69,55,44,.58)]">Account</p>
      <section className="paper-card overflow-hidden">
        <form action="/auth/signout" method="post"><button type="submit" className="flex min-h-[52px] w-full items-center gap-4 px-5 text-left text-base text-[var(--terracotta)] active:bg-[rgba(69,55,44,.06)]"><LogOut size={20} /> Sign out</button></form>
      </section>
    </main>
  );
}
