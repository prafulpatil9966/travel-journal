import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function PlaceholderPage({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-80px)] max-w-[1200px] items-center px-5 py-16 sm:px-8">
      <section className="paper-card relative w-full max-w-3xl px-7 py-12 sm:px-12 sm:py-16">
        <span className="absolute right-8 top-7 font-hand text-xl text-[var(--terracotta)] -rotate-6">coming soon</span>
        <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">{eyebrow}</p>
        <h1 className="mt-3 max-w-xl font-display text-6xl font-semibold leading-[.92] sm:text-8xl">{title}</h1>
        <p className="mt-6 max-w-lg text-base leading-7 text-[rgba(69,55,44,.72)]">{description}</p>
        <Link href="/" className="mt-8 inline-flex items-center gap-2 border-b border-[var(--ink)] pb-1 text-sm font-semibold">
          <ArrowLeft size={15} /> Return home
        </Link>
      </section>
    </main>
  );
}
