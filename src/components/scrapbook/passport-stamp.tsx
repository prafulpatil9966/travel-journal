export function PassportStamp({ label, sublabel }: { label: string; sublabel: string }) {
  return (
    <div className="pasport-ring grid h-24 w-24 rotate-[-8deg] place-items-center rounded-full text-center text-[var(--terracotta)]">
      <div>
        <p className="font-display text-sm font-bold uppercase leading-4">{label}</p>
        <p className="mt-1 text-[8px] uppercase tracking-[0.14em]">{sublabel}</p>
      </div>
    </div>
  );
}
