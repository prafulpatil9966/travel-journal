import { ItineraryDocuments } from "@/components/itinerary-documents";

export default function ItinerariesPage() {
  return (
    <main className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8 sm:py-16">
      <header className="mb-9 border-b border-[var(--line)] pb-6">
        <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--terracotta)]">Provider paperwork</p>
        <h1 className="mt-2 font-display text-5xl font-semibold sm:text-7xl">Itineraries</h1>
      </header>
      <ItineraryDocuments />
    </main>
  );
}
