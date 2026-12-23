export function formatDisplayDate(date: string | null | undefined) {
  if (!date) return "Date to be added";

  const value = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(`${date}T12:00:00`)
    : new Date(date);

  if (Number.isNaN(value.getTime())) return "Date to be added";

  const day = value.getDate().toString().padStart(2, "0");
  const month = value.toLocaleDateString("en-US", { month: "long" });
  const year = value.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatDateRange(startDate: string | null | undefined, endDate: string | null | undefined) {
  if (!startDate && !endDate) return "Dates to be added";
  if (!endDate) return formatDisplayDate(startDate);
  if (!startDate) return formatDisplayDate(endDate);
  return `${formatDisplayDate(startDate)} - ${formatDisplayDate(endDate)}`;
}
