import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import type { UpcomingBook } from "@/utils/data/upcoming";

const nav = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.search),
  useRouter: () => ({ push() {}, refresh() {} }),
}));
vi.mock("next/image", () => ({
  default: (p: { src: string; alt: string }) =>
    createElement("img", { src: p.src, alt: p.alt }),
}));

const { UpcomingList } =
  await import("@/components/features/upcoming/upcoming-list");

const book = (
  id: number,
  title: string,
  releaseDate: string,
): UpcomingBook => ({
  id,
  slug: null,
  title,
  authors: ["An Author"],
  releaseDate,
  readers: 10,
  genres: [],
  cover: null,
  description: [{ text: `About ${title}` }],
});

const october = book(1, "An October Book", "2026-10-30");
const november = book(2, "A November Book", "2026-11-15");
const december = book(3, "A December Book", "2026-12-20");
const january = book(4, "A January Book", "2027-01-10");

const earlier = {
  shown: ["2026-10", "2026-11"],
  withHidden: ["2026-10", "2026-11"],
};
const render = (props: Partial<Parameters<typeof UpcomingList>[0]>) =>
  renderToString(
    createElement(UpcomingList, {
      books: [december, january],
      earlier,
      withEarlier: false,
      upNext: [],
      read: [],
      hidden: [],
      today: "2026-12-17",
      ...props,
    }),
  );

beforeEach(() => {
  nav.search = "";
});

describe("UpcomingList and the months before this one", () => {
  it("offers Earlier without the books of those months", () => {
    const html = render({});

    expect(html).toContain("Earlier");
    expect(html).toContain("A December Book");
    expect(html).toContain("A January Book");
    expect(html).not.toContain("An October Book");
    expect(html).not.toContain("A November Book");
  });

  it("has no Earlier when nothing is before this month", () => {
    const html = render({ earlier: { shown: [], withHidden: [] } });
    expect(html).not.toContain(">Earlier<");
  });

  it("shows them folded away when the page came with them", () => {
    const html = render({
      books: [october, november, december, january],
      withEarlier: true,
    });

    expect(html).toContain(">Earlier<");
    expect(html).not.toContain("An October Book");
    expect(html).not.toContain("A November Book");
  });

  it("opens them when the address points at an earlier month", () => {
    nav.search = "month=2026-11";
    const html = render({
      books: [october, november, december, january],
      withEarlier: true,
    });

    expect(html).toContain("Hide earlier");
    expect(html).toContain("An October Book");
    expect(html).toContain("A November Book");
  });

  it("stays folded if the address names an earlier month the page didn't send", () => {
    nav.search = "month=2026-11";
    const html = render({});

    expect(html).toContain(">Earlier<");
    expect(html).not.toContain("Hide earlier");
    expect(html).not.toContain("A November Book");
  });
});
