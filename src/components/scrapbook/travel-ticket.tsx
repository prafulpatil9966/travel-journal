export function TravelTicket({
  route,
  date,
  seat,
}: {
  route: string;
  date: string;
  seat: string;
}) {
  return (
    <div className="ticket-edge relative flex min-h-24 items-center justify-between border-y border-dashed border-[rgba(69,55,44,.22)] bg-[#dfd0b1]/35 px-6 py-4">
      <div>
        <p className="text-[9px] uppercase tracking-[0.28em] text-[var(--terracotta)]">Boarding pass</p>
        <p className="mt-1 font-display text-2xl font-semibold">{route}</p>
      </div>
      <div className="border-l border-dashed border-[rgba(69,55,44,.22)] pl-5 text-right">
        <p className="text-[9px] uppercase tracking-[0.2em]">{date}</p>
        <p className="mt-1 font-hand text-xl">Seat {seat}</p>
      </div>
    </div>
  );
}
