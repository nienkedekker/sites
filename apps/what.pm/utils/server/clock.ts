import { cacheLife } from "next/cache";
import { localDate, secondsLeftToday } from "@/utils/formatters/date";

const FIVE_MINUTES = 5 * 60;
const HOUR = 60 * 60;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

// Every page that reads a clock expires with it, and the year in the
// navigation puts one on all of them. A page can pick up a clock just before it
// expires and then keep it as long again, so it lasts half the time that's left
// before it would be wrong: long at first, hourly near the turn
export const clockLife = (secondsLeft: number, longest: number) => ({
  stale: FIVE_MINUTES,
  revalidate: Math.max(HOUR, Math.min(longest, Math.floor(secondsLeft / 2))),
  expire: Math.max(DAY, Math.min(30 * DAY, Math.floor(secondsLeft))),
});

// Right to the day, not to the hour
export async function renderTime() {
  "use cache";
  const now = new Date();
  cacheLife(clockLife(secondsLeftToday(now), DAY));
  return now.getTime();
}

export async function thisYear() {
  "use cache";
  const now = new Date();
  const { year } = localDate(now);
  // Amsterdam is an hour ahead of UTC when the year turns
  const newYear = Date.UTC(year + 1, 0, 1) - HOUR * 1000;
  cacheLife(clockLife((newYear - now.getTime()) / 1000, WEEK));
  return year;
}
