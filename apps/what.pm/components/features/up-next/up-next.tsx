"use client";

import {
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { sourceOf } from "@/components/features/lists/item-source";
import {
  QueueSearch,
  type Match,
} from "@/components/features/up-next/queue-search";
import { ItemTitle } from "@/components/ui/item-row";
import { Cover } from "@/components/ui/cover";
import { OFFLINE_MESSAGE, TYPE_NAMES } from "@/utils/constants/app";
import { isUnmatched } from "@/utils/data/external-ids";
import { isComingSoon } from "@/utils/data/upcoming";
import { addUpNext, removeWanted } from "@/app/actions/recommendations";
import { startUpNextAction } from "@/app/actions/items";
import type { ValidItemType } from "@/types/shared";

export interface QueueItem {
  itemtype: ValidItemType;
  external_id: string;
  title: string;
  creator: string | null;
  published_year: number | null;
  cover: string | null;
  // When it comes out, if known: tells what's still to come from what's out
  releaseDate?: string | null;
  saving?: boolean;
}

type Change =
  { add: QueueItem } | { remove: Pick<QueueItem, "itemtype" | "external_id"> };

type Result = { error: string | null };

const keyOf = (item: Pick<QueueItem, "itemtype" | "external_id">) =>
  `${item.itemtype}|${item.external_id}`;

const formOf = (fields: Record<string, string | number | null | undefined>) => {
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value !== null && value !== undefined && value !== "") {
      formData.set(name, String(value));
    }
  }
  return formData;
};

const OFFLINE: Result = { error: OFFLINE_MESSAGE };

const outOn = (item: QueueItem) =>
  item.releaseDate
    ? `out ${new Date(`${item.releaseDate}T00:00:00Z`).toLocaleDateString(
        "en-GB",
        { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" },
      )}`
    : item.published_year
      ? `out ${item.published_year}`
      : null;

function SectionHeader({
  id,
  count,
  children,
}: {
  id: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <header className="flex items-end justify-between gap-4 border-b border-rule pb-3">
      <h2 id={id} className="display display-section text-ink">
        {children}
      </h2>
      <p className="pb-1 font-mono text-xs text-ink-soft tabular-nums">
        {count}
      </p>
    </header>
  );
}

function SubHeading({ children }: { children: ReactNode }) {
  return (
    <h3 className="mt-8 border-b border-line pb-2 font-mono text-xs uppercase tracking-[0.06em] text-ink-soft first:mt-4">
      {children}
    </h3>
  );
}

// Books to read and movies and shows to watch both split the same way: what's
// out can be started now, what isn't waits and downloads once it's out
function QueueList({
  items,
  today,
  empty,
  onRemove,
}: {
  items: QueueItem[];
  today: string;
  empty: string;
  onRemove: (item: QueueItem) => void;
}) {
  if (items.length === 0) {
    return <p className="mt-4 text-sm text-ink-faint">{empty}</p>;
  }
  // Soonest first; a title with only a year, after the ones with a date
  const soon = items
    .filter((item) => isComingSoon(item, today))
    .sort(
      (a, b) =>
        (a.releaseDate ?? "9").localeCompare(b.releaseDate ?? "9") ||
        (a.published_year ?? 0) - (b.published_year ?? 0),
    );
  const available = items.filter((item) => !isComingSoon(item, today));
  const split = soon.length > 0 && available.length > 0;
  return (
    <>
      {split && <SubHeading>Available now</SubHeading>}
      {available.length > 0 && (
        <ol className={split ? "" : "mt-4"}>
          {available.map((item, i) => (
            <QueueRow
              key={keyOf(item)}
              item={item}
              number={i + 1}
              onRemove={() => onRemove(item)}
            />
          ))}
        </ol>
      )}
      {soon.length > 0 && (
        <>
          <SubHeading>Coming soon</SubHeading>
          <ol>
            {soon.map((item, i) => (
              <QueueRow
                key={keyOf(item)}
                item={item}
                number={i + 1}
                soon
                onRemove={() => onRemove(item)}
              />
            ))}
          </ol>
        </>
      )}
    </>
  );
}

export function UpNext({
  items,
  today,
}: {
  items: QueueItem[];
  today: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [queue, change] = useOptimistic(items, (state, update: Change) =>
    "add" in update
      ? [update.add, ...state]
      : state.filter((item) => keyOf(item) !== keyOf(update.remove)),
  );
  const [, startTransition] = useTransition();
  const [notice, setNotice] = useState<{
    text: string;
    kind: "error" | "info" | "done";
  }>();
  const queued = new Set(queue.map(keyOf));
  const books = queue.filter((item) => item.itemtype === "Book");
  const watching = queue.filter((item) => item.itemtype !== "Book");

  const run = (update: Change, save: () => Promise<Result>, done: string) => {
    setNotice(undefined);
    startTransition(async () => {
      change(update);
      const { error } = await save().catch(() => OFFLINE);
      setNotice(
        error ? { text: error, kind: "error" } : { text: done, kind: "done" },
      );
    });
  };

  const addMatch = (match: Match) => {
    inputRef.current?.focus();
    const item: QueueItem = {
      itemtype: match.itemtype,
      external_id: match.id,
      title: match.title,
      creator: match.creator,
      published_year: match.year,
      cover: match.cover ?? null,
      saving: true,
    };
    if (queued.has(keyOf(item))) {
      setNotice({
        text: `${match.title} is already on your list.`,
        kind: "info",
      });
      return;
    }
    run(
      { add: item },
      () =>
        addUpNext(
          formOf({
            itemtype: match.itemtype,
            externalId: match.id,
            title: match.title,
            creator: match.creator,
            year: match.year,
          }),
        ),
      `Added ${match.title}.`,
    );
  };

  const remove = (item: QueueItem) =>
    run(
      { remove: item },
      () =>
        removeWanted(
          formOf({ itemtype: item.itemtype, externalId: item.external_id }),
        ),
      `Removed ${item.title}.`,
    );

  return (
    <>
      <div>
        <QueueSearch inputRef={inputRef} onPick={addMatch} />
        <p aria-live="polite" className="mt-2 min-h-5 font-mono text-xs">
          <span
            className={
              notice?.kind === "error"
                ? "text-danger"
                : notice?.kind === "info"
                  ? "text-ink-faint"
                  : "sr-only"
            }
          >
            {notice?.text}
          </span>
        </p>
      </div>

      <section
        id="to-read"
        aria-labelledby="to-read-heading"
        className="mt-10 scroll-mt-24"
      >
        <SectionHeader id="to-read-heading" count={books.length}>
          To read
        </SectionHeader>
        <QueueList
          items={books}
          today={today}
          empty="No books yet. Add one above, or pick one from the new books below."
          onRemove={remove}
        />
      </section>

      <section
        id="to-watch"
        aria-labelledby="to-watch-heading"
        className="mt-14 scroll-mt-24"
      >
        <SectionHeader id="to-watch-heading" count={watching.length}>
          To watch
        </SectionHeader>
        <QueueList
          items={watching}
          today={today}
          empty="No movies or shows yet. Search for one above."
          onRemove={remove}
        />
      </section>
    </>
  );
}

function Row({
  number,
  cover,
  title,
  href,
  meta,
  type,
  note,
  dim = false,
  unlinked = false,
  children,
}: {
  number: number;
  cover: ReactNode;
  title: string;
  href?: string;
  meta: (string | number | null)[];
  type: ValidItemType;
  note?: string | null;
  dim?: boolean;
  unlinked?: boolean;
  children: ReactNode;
}) {
  return (
    <li
      className={`flex items-center gap-4 border-t border-line py-4 first:border-t-0 transition-opacity sm:gap-6 ${dim ? "opacity-60" : ""}`}
    >
      <span className="w-6 shrink-0 font-mono text-sm text-ink-faint tabular-nums">
        {String(number).padStart(2, "0")}
      </span>
      {cover}
      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <ItemTitle title={title} href={href} className="text-[21px]" />
          <p className="mt-1 text-sm text-ink-soft">
            {meta.filter(Boolean).map((part) => `${part} · `)}
            <span className="font-mono text-xs uppercase tracking-[0.06em]">
              {TYPE_NAMES[type].one}
            </span>
            {unlinked && (
              <span className="font-mono text-xs text-danger">
                {" "}
                · not linked
              </span>
            )}
          </p>
          {note && <p className="mt-2 text-sm text-ink">{note}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-4 font-mono text-xs">
          {children}
        </div>
      </div>
    </li>
  );
}

function QueueRow({
  item,
  number,
  soon = false,
  onRemove,
}: {
  item: QueueItem;
  number: number;
  soon?: boolean;
  onRemove: () => void;
}) {
  const [starting, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const href = sourceOf({ ...item, author: item.creator })?.href;

  const start = () => {
    setError(null);
    startTransition(async () => {
      const { error } = await startUpNextAction(
        formOf({ itemtype: item.itemtype, externalId: item.external_id }),
      ).catch(() => OFFLINE);
      setError(error);
    });
  };

  return (
    <Row
      number={number}
      cover={<Cover src={item.cover} title={item.title} type={item.itemtype} />}
      title={item.title}
      href={item.saving ? undefined : href}
      meta={[item.creator, soon ? outOn(item) : item.published_year]}
      type={item.itemtype}
      note={soon ? "Downloads by itself once it's out." : null}
      dim={item.saving || starting}
      unlinked={isUnmatched(item.external_id)}
    >
      {error && (
        <span role="alert" className="text-danger">
          {error}
        </span>
      )}
      {item.itemtype !== "Movie" && !soon && (
        <button
          type="button"
          onClick={start}
          disabled={item.saving || starting}
          aria-label={`Start ${item.title}`}
          className="cursor-pointer text-ink underline underline-offset-4 disabled:cursor-default"
        >
          {starting ? "Starting…" : "Start"}
        </button>
      )}
      <button
        type="button"
        onClick={onRemove}
        disabled={item.saving || starting}
        aria-label={`Remove ${item.title}`}
        className="cursor-pointer text-ink-soft transition-colors hover:text-ink disabled:cursor-default"
      >
        Remove
      </button>
    </Row>
  );
}
