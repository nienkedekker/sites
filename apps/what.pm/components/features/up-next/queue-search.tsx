"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { isbnOf } from "@/utils/data/isbn";
import { unmatchedId } from "@/utils/data/external-ids";
import { MatchList } from "@/components/ui/match-list";
import { SearchField } from "@/components/ui/search-field";
import { TYPE_NAMES } from "@/utils/constants/app";
import { VALID_ITEM_TYPES, type ValidItemType } from "@/types/shared";
import type { ExternalResult } from "@/types/external-api";

export type Match = ExternalResult & { itemtype: ValidItemType };

async function fetchMatches(
  itemtype: ValidItemType,
  query: string,
  signal: AbortSignal,
): Promise<Match[] | null> {
  try {
    const params = new URLSearchParams({
      type: itemtype,
      q: query,
      scope: "discover",
    });
    const res = await fetch(`/api/titles?${params}`, { signal });
    if (!res.ok) return null;
    const results: ExternalResult[] = await res.json();
    return results.map((result) => ({ ...result, itemtype }));
  } catch {
    return null;
  }
}

export function QueueSearch({
  inputRef,
  onPick,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  onPick: (match: Match) => void;
}) {
  const listId = useId();
  const [itemType, setItemType] = useState<ValidItemType>("Book");
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const [results, setResults] = useState<Match[] | null>();
  const [count, setCount] = useState(6);
  const [manual, setManual] = useState(false);
  const matches = results?.slice(0, count) ?? [];
  function reset() {
    setResults(undefined);
    setManual(false);
    setCount(6);
    setActive(0);
  }
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const changeType = (type: ValidItemType) => {
    if (type !== itemType) reset();
    setItemType(type);
    inputRef.current?.focus();
  };

  const trimmed = query.trim();
  const searchable = trimmed.length >= 2 && trimmed.length <= 200;

  useEffect(() => {
    if (!searchable) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const found = await fetchMatches(itemType, trimmed, controller.signal);
      if (controller.signal.aborted) return;
      setResults(found);
      setActive(0);
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, searchable, itemType]);

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const expanded = open && searchable && results !== undefined;
  const shown = expanded && !manual && matches.length > 0;
  function move(index: number) {
    setActive(index);
    document
      .getElementById(listId + "-" + index)
      ?.scrollIntoView({ block: "nearest" });
  }

  function pick(match: Match) {
    setQuery("");
    reset();
    setOpen(false);
    onPick(match);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!shown) {
      if (event.key === "ArrowDown" && matches.length > 0) setOpen(true);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move((active + 1) % matches.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      move(active <= 0 ? matches.length - 1 : active - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      pick(matches[active]);
    }
  }

  return (
    <div
      ref={root}
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          inputRef.current?.focus();
          setOpen(false);
        }
      }}
    >
      <div
        role="radiogroup"
        aria-label="Type"
        className="mb-3 flex flex-wrap gap-2"
      >
        {VALID_ITEM_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={itemType === type}
            onClick={() => changeType(type)}
            className="tag"
          >
            {TYPE_NAMES[type].many}
          </button>
        ))}
      </div>
      <SearchField
        ref={inputRef}
        label={`Search ${TYPE_NAMES[itemType].inText}`}
        value={query}
        onValueChange={(value) => {
          if (value.trim() !== trimmed) reset();
          setQuery(value);
          setOpen(true);
        }}
        onClear={() => {
          setQuery("");
          reset();
          inputRef.current?.focus();
        }}
        hint="↵ to add"
        onFocus={() => {
          setOpen(true);
          setManual(false);
        }}
        busy={open && searchable && results === undefined}
        onClick={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={`Search ${TYPE_NAMES[itemType].inText}`}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={listId}
        aria-activedescendant={shown ? `${listId}-${active}` : undefined}
      />
      <MatchList
        id={listId}
        label="Matches"
        matches={matches}
        hidden={!shown}
        active={active}
        onActive={setActive}
        onPick={pick}
        className="static max-h-none overflow-visible [&>li]:px-5"
      />
      {expanded && (
        <div className="popover border-t-0 px-5 py-3 text-sm text-ink-soft">
          {manual ? (
            <ManualBook
              trimmed={trimmed}
              onPick={pick}
              onCancel={() => {
                setManual(false);
                inputRef.current?.focus();
              }}
            />
          ) : (
            <>
              <p role="status">
                {results === null
                  ? "Search is unavailable. Try again shortly."
                  : results.length
                    ? `Showing ${matches.length} of ${results.length}`
                    : itemType === "Book"
                      ? "No matches. Try adding the author or searching by ISBN."
                      : "No matches. Try a shorter title."}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                {results && results.length > count && (
                  <button
                    type="button"
                    className="min-h-11 font-medium text-ink underline underline-offset-4"
                    onClick={() => setCount(count + 6)}
                  >
                    Show more
                  </button>
                )}
                {itemType === "Book" && (
                  <button
                    type="button"
                    className="min-h-11 text-ink underline underline-offset-4"
                    onClick={() => {
                      setManual(true);
                    }}
                  >
                    Add by title and author
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ManualBook({
  trimmed,
  onPick,
  onCancel,
}: {
  trimmed: string;
  onPick: (match: Match) => void;
  onCancel: () => void;
}) {
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const title = String(fields.get("title")).trim();
        const creator = String(fields.get("author")).trim();
        if (title && creator)
          onPick({
            id: unmatchedId(title, creator),
            itemtype: "Book",
            title,
            creator,
            year: null,
          });
      }}
    >
      <label>
        Title
        <input
          name="title"
          autoFocus
          defaultValue={isbnOf(trimmed) ? "" : trimmed}
          required
          pattern=".*\S.*"
          maxLength={200}
          className="mt-1 block w-full border border-rule bg-panel p-2 text-base text-ink"
        />
      </label>
      <label>
        Author
        <input
          name="author"
          required
          pattern=".*\S.*"
          maxLength={200}
          className="mt-1 block w-full border border-rule bg-panel p-2 text-base text-ink"
        />
      </label>
      <div className="flex items-center gap-5">
        <button type="submit" className="tag">
          Add book
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
