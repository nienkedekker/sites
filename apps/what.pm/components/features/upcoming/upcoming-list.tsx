"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { externalProps } from "@nienke/ui/external";
import { formatPlural } from "@nienke/ui/format";
import { sourceOf } from "@/components/features/lists/item-source";
import { Cover } from "@/components/ui/cover";
import { ItemRow } from "@/components/ui/item-row";
import { ReadMore } from "@/components/ui/read-more";
import { QuietActions } from "@/components/features/recs/quiet-actions";
import { GenreMenu } from "@/components/features/upcoming/genre-menu";
import type { EarlierMonths } from "@/utils/data/earlier";
import {
  byMonth,
  genresOf,
  isEarlier,
  isOut,
  matchesGenres,
  titleKey,
  type Run,
  type UpcomingBook,
} from "@/utils/data/upcoming";
import { ArrowUp, Check } from "@phosphor-icons/react/ssr";

async function postBook(
  path: "/api/up-next" | "/api/read" | "/api/not-interested",
  formData: FormData,
  method: "POST" | "DELETE" = "POST",
) {
  const res = await fetch(path, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(Object.fromEntries(formData)),
  });
  const body: { error?: string | null } = await res.json().catch(() => ({}));
  return {
    error: res.ok
      ? null
      : (body.error ?? "Something went wrong. Please try again."),
  };
}

// The books from months before this one, which the page leaves out until
// they're asked for
async function fetchEarlier(): Promise<UpcomingBook[]> {
  const res = await fetch("/api/discover/earlier");
  if (!res.ok) throw new Error(`Earlier books answered ${res.status}`);
  const body: { books: UpcomingBook[] } = await res.json();
  return body.books;
}

const day = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });

const monthShort = (month: string, previous: string) => {
  const name = new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    month: "short",
  });
  return month.slice(0, 4) === previous.slice(0, 4)
    ? name
    : `${name} '${month.slice(2, 4)}`;
};

const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });

type Status = "up-next" | "read" | "hidden" | null;

function Description({ runs }: { runs: Run[] }) {
  return (
    <div className="mt-3">
      <ReadMore
        clamp="line-clamp-3"
        className="text-sm whitespace-pre-line text-ink"
        toggle="text"
      >
        {runs.map((run, i) =>
          run.italic || run.bold ? (
            <span
              key={i}
              className={`${run.italic ? "italic" : ""} ${run.bold ? "font-semibold" : ""}`}
            >
              {run.text}
            </span>
          ) : (
            run.text
          ),
        )}
      </ReadMore>
    </div>
  );
}

interface GenreFilter {
  genre: string | null;
  onGenre: (genre: string | null) => void;
}

function BookRow({
  book,
  status,
  out,
  genre: current,
  onGenre,
}: {
  book: UpcomingBook;
  status: Status;
  out: boolean;
} & GenreFilter) {
  const [marked, setMarked] = useState<Status | undefined>(undefined);
  const shown = marked === undefined ? status : marked;
  const goodreads = sourceOf({
    itemtype: "Book",
    external_id: null,
    title: book.title,
    author: book.authors[0] ?? null,
  });
  const author = book.authors.join(", ");
  return (
    <ItemRow
      as="article"
      className={`border-t border-line py-5 transition-opacity first:border-t-0 ${shown ? "opacity-45 hover:opacity-100 focus-within:opacity-100" : ""}`}
      cover={
        <Cover
          src={book.cover?.url}
          title={book.title}
          type="Book"
          sizes="96px"
          className="aspect-2/3 w-20 self-start sm:w-24"
        />
      }
      title={book.title}
      href={goodreads?.href}
      meta={
        <>
          {author && `by ${author} · `}
          {out ? (
            `out ${day(book.releaseDate)}`
          ) : (
            <span className="font-medium text-ink">
              out on {day(book.releaseDate)}
            </span>
          )}
          {book.genres.length > 0 && (
            <span className="ml-2 inline-flex flex-wrap gap-1.5 align-middle">
              {book.genres.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  aria-pressed={genre === current}
                  onClick={() => onGenre(genre === current ? null : genre)}
                  className="tag whitespace-nowrap"
                >
                  {genre}
                </button>
              ))}
            </span>
          )}
        </>
      }
      actions={
        <>
          {goodreads && (
            <a
              href={goodreads.href}
              className="link hover:text-ink"
              {...externalProps(goodreads.href)}
            >
              Goodreads
            </a>
          )}
          {shown === "up-next" ? (
            <Link
              href="/discover#to-read"
              className="inline-flex items-center gap-1 bg-ink px-1.5 py-0.5 text-paper"
            >
              <Check aria-hidden="true" />
              On To read
            </Link>
          ) : shown === "read" ? (
            <span>Read</span>
          ) : shown === "hidden" ? (
            <>
              <span>Not interested</span>
              <QuietActions
                subject={book.title}
                fields={{
                  title: book.title,
                  author: book.authors[0] ?? "",
                  year: book.releaseDate.slice(0, 4),
                }}
                actions={[
                  {
                    label: "Undo",
                    ariaLabel: `Stop hiding ${book.title}`,
                    action: async (formData) => {
                      const result = await postBook(
                        "/api/not-interested",
                        formData,
                        "DELETE",
                      );
                      if (!result.error) setMarked(null);
                      return result;
                    },
                  },
                ]}
              />
            </>
          ) : (
            <QuietActions
              subject={book.title}
              fields={{
                title: book.title,
                author: book.authors[0] ?? "",
                year: book.releaseDate.slice(0, 4),
              }}
              actions={[
                {
                  label: "+ To read",
                  ariaLabel: `Put ${book.title} on To read`,
                  action: async (formData) => {
                    const result = await postBook("/api/up-next", formData);
                    if (!result.error) setMarked("up-next");
                    return result;
                  },
                },
                {
                  label: "Already read",
                  ariaLabel: `Mark ${book.title} as already read`,
                  action: async (formData) => {
                    const result = await postBook("/api/read", formData);
                    if (!result.error) setMarked("read");
                    return result;
                  },
                },
                {
                  label: "Not interested",
                  ariaLabel: `Hide ${book.title}: not interested`,
                  action: async (formData) => {
                    const result = await postBook(
                      "/api/not-interested",
                      formData,
                    );
                    if (!result.error) setMarked("hidden");
                    return result;
                  },
                },
              ]}
            />
          )}
        </>
      }
    >
      {book.description && <Description runs={book.description} />}
    </ItemRow>
  );
}

interface Props {
  books: UpcomingBook[];
  // The months before this one that have books, and whether the books in
  // them came with the page or wait for "Earlier"
  earlier: EarlierMonths;
  withEarlier: boolean;
  upNext: string[];
  read: string[];
  hidden: string[];
  today: string;
}

const BAND_TOP = 100;

const anchor = (month: string) => `month-${month}`;

function withParams(change: (params: URLSearchParams) => void) {
  const params = new URLSearchParams(location.search);
  change(params);
  return params.size ? `?${params}` : location.pathname;
}

function MonthSection({
  month,
  books,
  statusOf,
  today,
  ...filter
}: {
  month: string;
  books: UpcomingBook[];
  statusOf: (book: UpcomingBook) => Status;
  today: string;
} & GenreFilter) {
  const out = books.filter((book) => isOut(book, today)).length;
  const when =
    out === books.length
      ? "out now"
      : out === 0
        ? "coming soon"
        : "out now + coming";
  return (
    <section
      id={anchor(month)}
      data-month={month}
      aria-labelledby={`${anchor(month)}-heading`}
      className="scroll-mt-28"
    >
      <header className="flex items-end justify-between gap-4 border-b border-rule pb-3">
        <h2
          id={`${anchor(month)}-heading`}
          className="display display-section text-ink"
        >
          {monthName(month)}
        </h2>
        <p className="font-mono text-xs text-ink-faint">
          {formatPlural(books.length, "book")} · {when}
        </p>
      </header>
      <div className="max-w-3xl">
        {books.map((book) => (
          <BookRow
            key={book.id}
            book={book}
            status={statusOf(book)}
            out={isOut(book, today)}
            {...filter}
          />
        ))}
      </div>
    </section>
  );
}

function FilterBar({
  genreMenu,
  months,
  earlier,
  showEarlier,
  onEarlier,
  earlierState,
  shown,
  active,
  currentMonth,
  hrefFor,
  onJump,
}: {
  genreMenu: ReactNode;
  months: string[];
  earlier: string[];
  showEarlier: boolean;
  onEarlier: () => void;
  earlierState: "idle" | "loading" | "failed";
  shown: string[];
  active: string | null;
  currentMonth: string;
  hrefFor: (month: string) => string;
  onJump: (month: string) => void;
}) {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    const item = bar?.querySelector<HTMLElement>(`[data-target="${active}"]`);
    if (!bar || !item) return;
    const left = item.offsetLeft;
    const right = left + item.offsetWidth;
    if (left < bar.scrollLeft || right > bar.scrollLeft + bar.clientWidth) {
      bar.scrollLeft = left - (bar.clientWidth - item.offsetWidth) / 2;
    }
  }, [active]);

  const dot = (
    <span className="px-0.5 text-ink-faint" aria-hidden="true">
      ·
    </span>
  );

  return (
    <nav
      aria-label="Genre and month"
      className="sticky top-14 z-10 mb-8 flex items-stretch border-y border-rule bg-paper/90 font-mono text-xs backdrop-blur"
    >
      {genreMenu}
      <div ref={barRef} className="relative min-w-0 flex-1 overflow-x-auto">
        <ol className="flex h-full w-max items-center gap-x-1 px-3 py-1.5">
          {earlier.length > 0 && (
            <li className="flex items-center gap-x-1">
              <button
                type="button"
                aria-expanded={showEarlier}
                aria-busy={earlierState === "loading"}
                disabled={earlierState === "loading"}
                onClick={onEarlier}
                className="nav-link cursor-pointer whitespace-nowrap text-ink-soft hover:text-ink disabled:cursor-wait disabled:opacity-60"
              >
                {earlierState === "loading"
                  ? "Loading…"
                  : earlierState === "failed"
                    ? "Couldn't load, try again"
                    : showEarlier
                      ? "Hide earlier"
                      : "Earlier"}
              </button>
              {months.length > 0 && dot}
            </li>
          )}
          {months.map((month, i) => {
            const label = monthShort(month, months[i - 1] ?? currentMonth);
            const tone =
              month > currentMonth
                ? "text-ink-faint hover:text-ink"
                : "text-ink";
            return (
              <li key={month} className="flex items-center gap-x-1">
                {i > 0 && dot}
                {shown.includes(month) ? (
                  <a
                    href={hrefFor(month)}
                    data-target={month}
                    aria-current={active === month ? "true" : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      onJump(month);
                    }}
                    className={`nav-link whitespace-nowrap ${tone}`}
                  >
                    {label}
                  </a>
                ) : (
                  <span
                    className={`block whitespace-nowrap px-2 py-1.5 opacity-35 sm:px-3 ${tone}`}
                  >
                    {label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "instant" })}
        className="flex shrink-0 cursor-pointer items-center gap-1 border-l border-rule pl-4 text-ink-soft hover:text-ink"
      >
        <ArrowUp className="size-3" aria-hidden="true" />
        Top
      </button>
    </nav>
  );
}

export function UpcomingList({
  books: sent,
  earlier: earlierMonths,
  withEarlier,
  upNext,
  read,
  hidden,
  today,
}: Props) {
  const searchParams = useSearchParams();
  const monthParam = searchParams.get("month");
  const currentMonth = today.slice(0, 7);

  // The books of earlier months arrive when "Earlier" is first opened, unless
  // the page came with them
  const [fetched, setFetched] = useState<UpcomingBook[] | null>(null);
  const [earlierState, setEarlierState] = useState<
    "idle" | "loading" | "failed"
  >("idle");
  const haveEarlier = withEarlier || fetched !== null;
  const sentIds = new Set(sent.map((book) => book.id));
  const all = fetched
    ? [...sent, ...fetched.filter((book) => !sentIds.has(book.id))]
    : sent;

  // Books marked not interested stay out of sight unless asked for
  const [showHidden, setShowHidden] = useState(false);
  const isHidden = new Set(hidden);
  const hiddenCount = all.filter((book) =>
    isHidden.has(titleKey(book.title)),
  ).length;
  const books = showHidden
    ? all
    : all.filter((book) => !isHidden.has(titleKey(book.title)));

  // Months before this one stay folded away unless asked for, or linked to
  const [revealed, setRevealed] = useState(false);
  const showEarlier =
    haveEarlier && (revealed || (!!monthParam && monthParam < currentMonth));
  const earlier = showHidden ? earlierMonths.withHidden : earlierMonths.shown;
  const visible = showEarlier
    ? books
    : books.filter((book) => !isEarlier(book, today));

  const genres = genresOf(visible);
  const genreParam = searchParams.get("genre");
  const genre = genreParam && genres.includes(genreParam) ? genreParam : null;

  const onUpNext = new Set(upNext);
  const inLog = new Set(read);
  const statusOf = (book: UpcomingBook): Status => {
    const key = titleKey(book.title);
    return onUpNext.has(key)
      ? "up-next"
      : inLog.has(key)
        ? "read"
        : isHidden.has(key)
          ? "hidden"
          : null;
  };
  const inGenre = (picked: string | null) =>
    visible.filter((book) =>
      matchesGenres(book, new Set(picked ? [picked] : [])),
    );
  const sections = byMonth(inGenre(genre));
  const months = byMonth(visible).map(({ month }) => month);
  const shownKey = sections.map(({ month }) => month).join(" ");

  const [active, setActive] = useState<string | null>(null);
  const activeRef = useRef<string | null>(null);
  const placed = useRef<{ genre: string | null; month: string | null }>(null);

  const mark = (month: string) => {
    activeRef.current = month;
    setActive(month);
  };

  const place = (month: string, first: string | undefined) => {
    if (month === first) window.scrollTo({ top: 0, behavior: "instant" });
    else
      document
        .getElementById(anchor(month))
        ?.scrollIntoView({ behavior: "instant", block: "start" });
  };

  useEffect(() => {
    const sections = [
      ...document.querySelectorAll<HTMLElement>("[data-month]"),
    ];
    const inBand = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const month = (entry.target as HTMLElement).dataset.month ?? "";
          if (entry.isIntersecting) inBand.add(month);
          else inBand.delete(month);
        }
        const month =
          sections
            .map((section) => section.dataset.month ?? "")
            .find((month) => inBand.has(month)) ??
          sections.findLast(
            (section) => section.getBoundingClientRect().top <= BAND_TOP,
          )?.dataset.month ??
          sections[0]?.dataset.month;
        if (month && month !== activeRef.current) mark(month);
      },
      { rootMargin: `-${BAND_TOP}px 0px -60% 0px` },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [shownKey]);

  useEffect(() => {
    const last = placed.current;
    placed.current = { genre, month: monthParam };
    if (!last || (last.genre === genre && last.month === monthParam)) return;
    const genreChanged = last.genre !== genre;
    const shown = shownKey.split(" ");
    const target = genreChanged ? activeRef.current : monthParam;
    if (!genreChanged && monthParam === activeRef.current) return;
    if (target && shown.includes(target)) place(target, shown[0]);
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [genre, monthParam, shownKey]);

  const hiddenToggle = hiddenCount > 0 && (
    <p className="mt-14 font-mono text-xs text-ink-soft">
      {formatPlural(hiddenCount, "book")} hidden as not interested ·{" "}
      <button
        type="button"
        aria-pressed={showHidden}
        onClick={() => setShowHidden(!showHidden)}
        className="link cursor-pointer hover:text-ink"
      >
        {showHidden ? "Hide them again" : "Show them"}
      </button>
    </p>
  );

  if (books.length === 0) {
    return (
      <>
        <p className="text-ink-soft">Nothing new right now.</p>
        {hiddenToggle}
      </>
    );
  }

  const jump = (month: string) => {
    mark(month);
    history.pushState(
      null,
      "",
      withParams((params) => params.set("month", month)),
    );
    place(month, sections[0]?.month);
  };

  const revealEarlier = async () => {
    if (haveEarlier) {
      flushSync(() => setRevealed(true));
    } else {
      setEarlierState("loading");
      let loaded: UpcomingBook[];
      try {
        loaded = await fetchEarlier();
      } catch (error) {
        console.error("Couldn't load the earlier new releases:", error);
        setEarlierState("failed");
        return;
      }
      flushSync(() => {
        setFetched(loaded);
        setRevealed(true);
        setEarlierState("idle");
      });
    }
    const latest = earlier.at(-1);
    if (latest) jump(latest);
  };

  const hideEarlier = () => {
    setRevealed(false);
    if (monthParam && monthParam < currentMonth) {
      history.pushState(
        null,
        "",
        withParams((params) => params.delete("month")),
      );
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const pickGenre = (picked: string | null) =>
    history.pushState(
      null,
      "",
      withParams((params) => {
        if (picked) params.set("genre", picked);
        else params.delete("genre");
        params.delete("month");
      }),
    );

  const hrefFor = (month: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("month", month);
    return `?${params}`;
  };

  return (
    <div>
      <FilterBar
        genreMenu={
          <GenreMenu
            genres={genres.map((genre) => ({
              genre,
              count: inGenre(genre).length,
            }))}
            total={visible.length}
            current={genre}
            onPick={pickGenre}
          />
        }
        months={months}
        earlier={earlier}
        showEarlier={showEarlier}
        onEarlier={showEarlier ? hideEarlier : revealEarlier}
        earlierState={earlierState}
        shown={sections.map(({ month }) => month)}
        active={active}
        currentMonth={currentMonth}
        hrefFor={hrefFor}
        onJump={jump}
      />
      <div className="space-y-14">
        {sections.map(({ month, books }) => (
          <MonthSection
            key={month}
            month={month}
            books={books}
            statusOf={statusOf}
            today={today}
            genre={genre}
            onGenre={pickGenre}
          />
        ))}
      </div>
      {hiddenToggle}
    </div>
  );
}
