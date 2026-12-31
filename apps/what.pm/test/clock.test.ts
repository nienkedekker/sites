import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { secondsLeftToday } from "@/utils/formatters/date";

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

const cache = vi.hoisted(() => ({
  life: { stale: 0, revalidate: 0, expire: 0 },
}));
vi.mock("next/cache", () => ({
  cacheLife: (life: typeof cache.life) => {
    cache.life = life;
  },
}));

const { renderTime, thisYear } = await import("@/utils/server/clock");

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("secondsLeftToday", () => {
  it("counts to midnight in Amsterdam", () => {
    expect(secondsLeftToday(new Date("2026-03-10T22:00:00Z"))).toBe(HOUR);
    expect(secondsLeftToday(new Date("2026-03-10T23:00:00Z"))).toBe(DAY);
  });
});

describe("thisYear", () => {
  it("lasts a week for most of the year", async () => {
    vi.setSystemTime("2026-06-01T12:00:00Z");
    expect(await thisYear()).toBe(2026);
    expect(cache.life.revalidate).toBe(7 * DAY);
  });

  it("is hourly as the year turns, and turns in Amsterdam", async () => {
    vi.setSystemTime("2026-12-31T22:30:00Z");
    expect(await thisYear()).toBe(2026);
    expect(cache.life.revalidate).toBe(HOUR);
    vi.setSystemTime("2026-12-31T23:00:00Z");
    expect(await thisYear()).toBe(2027);
    expect(cache.life.revalidate).toBe(7 * DAY);
  });

  // A page made just before the clock expires keeps it for another lifetime
  it("never outlives the year by more than two hours", async () => {
    const newYear = Date.parse("2026-12-31T23:00:00Z");
    for (let hours = 0.25; hours < 40 * 24; hours += 0.25) {
      const now = newYear - hours * HOUR * 1000;
      vi.setSystemTime(now);
      await thisYear();
      const worst = now + 2 * cache.life.revalidate * 1000;
      expect(worst - newYear).toBeLessThanOrEqual(2 * HOUR * 1000);
    }
  });
});

describe("renderTime", () => {
  it("never outlives the day by more than two hours", async () => {
    const midnight = Date.parse("2026-03-10T23:00:00Z");
    for (let hours = 0.25; hours < 24; hours += 0.25) {
      const now = midnight - hours * HOUR * 1000;
      vi.setSystemTime(now);
      expect(await renderTime()).toBe(now);
      const worst = now + 2 * cache.life.revalidate * 1000;
      expect(worst - midnight).toBeLessThanOrEqual(2 * HOUR * 1000);
    }
  });

  it("keeps the one day expiry", async () => {
    vi.setSystemTime("2026-03-10T12:00:00Z");
    await renderTime();
    expect(cache.life.expire).toBe(DAY);
  });
});
