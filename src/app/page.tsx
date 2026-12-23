import { DynamicHomepage } from "@/components/dynamic-homepage";

/*
import { ArrowUpRight, CalendarDays, Camera, MapPin, Navigation as Compass } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { Polaroid } from "@/components/scrapbook/polaroid";
import { PassportStamp } from "@/components/scrapbook/passport-stamp";
import { TravelTicket } from "@/components/scrapbook/travel-ticket";

const stats = [
  { value: "18", label: "Journeys", icon: Compass },
  { value: "42", label: "Places", icon: MapPin },
  { value: "286", label: "Memories", icon: Camera },
  { value: "7", label: "Countries", icon: CalendarDays },
];

const adventures = [
  { month: "SEP", day: "14", title: "Portugal by rail", place: "Lisbon · Porto · Coimbra", color: "#78816A" },
  { month: "NOV", day: "02", title: "A week in Marrakech", place: "Marrakech, Morocco", color: "#B76E4D" },
];

*/

export default function Home() {
  return <DynamicHomepage />;
}

/*
export default function LegacyHome() {
  return (
    <main className="overflow-hidden">
      <section className="relative mx-auto min-h-[690px] max-w-[1200px] px-5 py-12 sm:px-8 sm:py-16 lg:grid lg:grid-cols-[1.08fr_.92fr] lg:items-center lg:py-20">
        <Reveal className="relative z-10 max-w-[630px]">
          <p className="mb-5 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--terracotta)]">
            <span className="h-px w-10 bg-[var(--terracotta)]" /> Volume one · 2026
          </p>
          <h1 className="font-display text-[62px] leading-[0.88] font-semibold sm:text-[86px] lg:text-[104px]">
            Places worth<br />remembering.
          </h1>
          <p className="mt-7 max-w-[480px] text-base leading-7 text-[rgba(69,55,44,.72)] sm:text-lg">
            A living scrapbook of distant streets, quiet mornings, train-window views, and the small moments that make a journey yours.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-5">
            <Link href="/journeys" className="flex h-12 items-center gap-3 bg-[var(--ink)] px-6 text-sm font-semibold text-[var(--card)] transition-transform hover:-translate-y-0.5">
              Open the scrapbook <ArrowUpRight size={16} />
            </Link>
            <Link href="/journal" className="font-hand text-xl underline decoration-[var(--terracotta)] decoration-1 underline-offset-4">
              Write a new entry
            </Link>
          </div>
        </Reveal>

        <div className="relative mt-16 h-[430px] lg:mt-0 lg:h-[540px]">
          <Reveal delay={0.12} className="absolute left-[8%] top-0 z-10 w-[58%] max-w-[330px] sm:left-[12%]">
            <Polaroid src="https://images.unsplash.com/photo-1530789253388-582c481c54b0?auto=format&fit=crop&w=900&q=85" alt="A vintage train window overlooking a mountain landscape" caption="somewhere on the way" rotation="-5deg" />
          </Reveal>
          <Reveal delay={0.24} className="absolute bottom-0 right-0 z-20 w-[62%] max-w-[350px]">
            <Polaroid src="https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=900&q=85" alt="Lake and mountains at golden hour" caption="Lake Como · June 18" rotation="4deg" />
          </Reveal>
          <div className="absolute left-[2%] top-[52%] z-30 hidden sm:block"><PassportStamp label="ITALIA" sublabel="ARRIVED 2026" /></div>
          <div className="absolute right-[2%] top-[3%] z-30 hidden rotate-[10deg] rounded-sm border border-[rgba(69,55,44,.18)] bg-[#d7c4a0] px-4 py-3 text-[9px] uppercase tracking-[0.18em] sm:block">
            36° 57′ N<br />14° 40′ E
          </div>
        </div>
      </section>

      <section className="border-y border-[var(--line)] bg-[rgba(255,249,239,.48)]">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-5 py-12 sm:px-8 lg:grid-cols-[.72fr_1.28fr] lg:items-center">
          <Reveal>
            <p className="font-hand text-2xl text-[var(--terracotta)]">Featured journey</p>
            <h2 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">The long way<br />to Bellagio</h2>
            <p className="mt-4 flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[rgba(69,55,44,.62)]"><MapPin size={13} /> Lake Como, Italy · June 2026</p>
          </Reveal>
          <Reveal delay={0.1}>
            <TravelTicket route="MIL → BLL" date="18 JUN 2026" seat="8A" />
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
        <Reveal className="mb-9 flex items-end justify-between border-b border-[var(--line)] pb-5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">Pinned moments</p>
            <h2 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">Recent memories</h2>
          </div>
          <Link href="/memories" className="hidden text-sm underline decoration-[var(--terracotta)] underline-offset-4 sm:block">View all memories</Link>
        </Reveal>

        <div className="grid gap-7 md:grid-cols-3">
          {[
            ["https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=900&q=85", "Paris in the rain", "Le Marais · April 9"],
            ["https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=85", "Salt air", "Palma · August 22"],
            ["https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=900&q=85", "Kyoto after dusk", "Gion · October 4"],
          ].map(([src, title, caption], index) => (
            <Reveal key={title} delay={index * 0.08}>
              <Link href="/memories" className="group block">
                <div className="paper-card relative p-3 pb-14 transition-transform duration-500 group-hover:-translate-y-1">
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <Image src={src} alt={title} fill sizes="(max-width: 768px) 90vw, 33vw" className="object-cover grayscale-[.08] transition-transform duration-700 group-hover:scale-[1.03]" />
                  </div>
                  <p className="absolute bottom-3 left-5 font-hand text-2xl">{title}</p>
                  <p className="absolute bottom-4 right-4 text-[9px] uppercase tracking-[0.15em] text-[var(--terracotta)]">{caption}</p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="border-y border-[var(--line)] bg-[var(--ink)] text-[var(--card)]">
        <div className="mx-auto grid max-w-[1200px] grid-cols-2 gap-px px-5 sm:px-8 md:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Reveal key={stat.label} className="border-r border-white/10 px-4 py-9 text-center last:border-0 sm:py-11">
                <Icon size={17} className="mx-auto mb-3 text-[#d2aa91]" />
                <p className="font-display text-4xl font-semibold sm:text-5xl">{stat.value}</p>
                <p className="mt-2 text-[9px] uppercase tracking-[0.22em] text-white/60">{stat.label}</p>
              </Reveal>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
        <Reveal className="mb-9 flex items-end justify-between border-b border-[var(--line)] pb-5">
          <div>
            <p className="font-hand text-2xl text-[var(--terracotta)]">Next in the margins</p>
            <h2 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">Upcoming adventures</h2>
          </div>
          <Link href="/map" className="hidden text-sm underline decoration-[var(--terracotta)] underline-offset-4 sm:block">View the map</Link>
        </Reveal>

        <div className="grid gap-5 md:grid-cols-2">
          {adventures.map((adventure, index) => (
            <Reveal key={adventure.title} delay={index * 0.08}>
              <article className="paper-card flex items-stretch">
                <div className="w-24 shrink-0 border-r border-dashed border-[rgba(69,55,44,.18)] py-7 text-center" style={{ backgroundColor: `${adventure.color}18` }}>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em]" style={{ color: adventure.color }}>{adventure.month}</p>
                  <p className="mt-1 font-display text-4xl font-semibold">{adventure.day}</p>
                </div>
                <div className="flex-1 px-5 py-6 sm:px-7">
                  <p className="text-[9px] uppercase tracking-[0.18em] text-[rgba(69,55,44,.55)]">Anticipated journey</p>
                  <h3 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">{adventure.title}</h3>
                  <p className="mt-3 flex items-center gap-2 text-sm text-[rgba(69,55,44,.68)]"><MapPin size={14} /> {adventure.place}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>
    </main>
  );
}
*/
