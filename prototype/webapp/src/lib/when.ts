// When a message was sent, as the chat writes it: the time beside the name and
// the day once above the first message of that day, in the reader's time zone.

const date = (unix: number) => new Date(unix * 1000);

/** The reader's calendar day, "2026-12-21". */
export function dayKey(unix: number): string {
  const d = date(unix);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

/** "23:51" (or "11:51 PM", as the reader's browser writes it). */
export const clock = (unix: number) => date(unix).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

/** "Today", "Yesterday", "Monday 14 December", with the year when it is not this year's. */
export function dayLabel(unix: number, now: number): string {
  const today = new Date(now);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (dayKey(unix) === dayKey(now / 1000)) return "Today";
  if (dayKey(unix) === dayKey(yesterday.getTime() / 1000)) return "Yesterday";
  const year = date(unix).getFullYear() === today.getFullYear() ? undefined : "numeric";
  return date(unix).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year });
}

/** The whole date and time, shown on hover. */
export const fullDate = (unix: number) =>
  date(unix).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
