export const TIME_ZONE = "Europe/Amsterdam";

const calendar = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

export function localDate(date: Date) {
  const parts = Object.fromEntries(
    calendar
      .formatToParts(date)
      .map(({ type, value }) => [type, Number(value)]),
  );
  return { year: parts.year, month: parts.month, day: parts.day };
}

const wallClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function secondsLeftToday(date: Date) {
  const [hours, minutes, seconds] = wallClock
    .format(date)
    .split(":")
    .map(Number);
  return 24 * 60 * 60 - (hours * 60 * 60 + minutes * 60 + seconds);
}

export function getCurrentYear(): number {
  return localDate(new Date()).year;
}
