import { normalizeTitle } from "@/utils/data/patterns";

// What nanami, the media server at home, reports about itself every minute:
// its checks, what it's downloading, and the diagram's layout. The layout
// travels with the report, so what runs at home is never described in this
// public code, only shown once I'm signed in

export type Status = "ok" | "warn" | "down";

export interface Check {
  status: Status;
  detail: string;
  since?: string;
}

export interface Fact {
  label: string;
  value: string;
}

export interface Part {
  id: string;
  name: string;
  role: string;
  check?: string;
  href?: string;
  at?: [number, number];
}

export interface Stage {
  title: string;
  parts: Part[];
}

export interface Link {
  from: string;
  to: string;
  label?: string;
  labelAt?: "start" | "end";
  labelBelow?: boolean;
  bend?: number;
  bendIn?: "from" | "to";
  fromDy?: number;
  toDy?: number;
  dashed?: boolean;
  twoWay?: boolean;
}

export interface Topology {
  columns: string[];
  subheadings: { column: number; row: number; text: string }[];
  stages: Stage[];
  links: Link[];
}

export type Kind = "movie" | "show" | "book";

export type DownloadState =
  "downloading" | "queued" | "paused" | "processing" | "failed" | "waiting";

export interface Download {
  title: string;
  kind: Kind;
  state: DownloadState;
  progress?: number;
  detail: string;
}

export interface Finished {
  title: string;
  kind: Kind;
  at: string;
}

export interface Downloads {
  items: Download[];
  finished: Finished[];
}

export interface Report {
  sentAt: string;
  checks: Record<string, Check>;
  facts: Fact[];
  topology?: Topology;
  downloads?: Downloads;
}

export interface StoredReport extends Report {
  receivedAt: number;
}

export const STALE_AFTER_MS = 3 * 60 * 1000;

export const isStale = (report: StoredReport | null, now = Date.now()) =>
  !report || now - report.receivedAt > STALE_AFTER_MS;

export const STATE_LABEL: Record<DownloadState, string> = {
  downloading: "Downloading",
  processing: "Unpacking",
  queued: "Queued",
  paused: "Paused",
  failed: "Failed",
  waiting: "Waiting",
};

const IN_PROGRESS: DownloadState[] = [
  "downloading",
  "processing",
  "queued",
  "paused",
  "failed",
];

export const isInProgress = ({ state }: Download) => state !== "waiting";

export function summarize(items: Download[]) {
  const parts = IN_PROGRESS.flatMap((state) => {
    const count = items.filter((item) => item.state === state).length;
    return count ? [`${count} ${STATE_LABEL[state].toLowerCase()}`] : [];
  });
  return parts.length ? parts.join(", ") : "Nothing downloading";
}

export interface QueueStatus {
  state: "waiting" | "downloading" | "arrived";
  text: string;
  // Not out yet, as far as nanami can tell: Radarr and Sonarr say so for
  // movies and shows; for a book it's a guess, from nothing being found for
  // one dated this year or later
  notOut: boolean;
}

const KIND: Record<string, Kind> = {
  Book: "book",
  Movie: "movie",
  Show: "show",
};

// A book's subtitle is dropped, since the sources disagree on it
const same = (a: string, b: string, prefix: boolean) => {
  const [x, y] = [a, b].map((title) => normalizeTitle(title.split(/[:(]/)[0]));
  return x !== "" && (prefix ? y.startsWith(x) : x === y);
};

// What nanami says about something I'm waiting on: being downloaded, not
// found yet, or arrived this past week. A show's title comes with its episodes
export function queueStatus(
  downloads: Downloads | undefined,
  itemtype: string,
  title: string,
  year: number | null,
  thisYear: number,
): QueueStatus | null {
  const kind = KIND[itemtype];
  if (!downloads || !kind) return null;
  const mine = (entry: { title: string; kind: Kind }) =>
    entry.kind === kind && same(title, entry.title, kind === "show");

  const active = downloads.items.filter(
    (item) => mine(item) && isInProgress(item),
  );
  if (active.length) {
    const item = active[0];
    const progress =
      item.state === "downloading" && item.progress !== undefined
        ? `, ${Math.round(item.progress)}%`
        : "";
    return {
      state: "downloading",
      text: `${STATE_LABEL[item.state]}${progress}`,
      notOut: false,
    };
  }
  const waiting = downloads.items.find(
    (item) => mine(item) && item.state === "waiting",
  );
  if (waiting) {
    return {
      state: "waiting",
      text: waiting.detail,
      notOut:
        kind === "book"
          ? (year ?? 0) >= thisYear
          : /^Not out/i.test(waiting.detail),
    };
  }
  const arrived = downloads.finished.find(mine);
  if (arrived) {
    const day = new Date(arrived.at).toLocaleDateString("en-GB", {
      timeZone: "Europe/Amsterdam",
      day: "numeric",
      month: "short",
    });
    return { state: "arrived", text: `Arrived ${day}`, notOut: false };
  }
  return null;
}

export const COLUMNS = 6;
export const ROWS = 6;

const STATUSES = new Set<unknown>(["ok", "warn", "down"]);
const KINDS = new Set<unknown>(["movie", "show", "book"]);
const DOWNLOAD_STATES = new Set<unknown>([
  "downloading",
  "queued",
  "paused",
  "processing",
  "failed",
  "waiting",
]);
const ID = /^[a-z0-9-]{1,32}$/;

const text = (value: unknown, max: number) =>
  typeof value === "string" && value.length <= max ? value : null;

const isDate = (value: unknown) =>
  typeof value === "string" &&
  value.length <= 40 &&
  !Number.isNaN(Date.parse(value));

const isInt = (value: unknown, below: number) =>
  Number.isInteger(value) &&
  (value as number) >= 0 &&
  (value as number) < below;

const isNumber = (value: unknown, min: number, max: number) =>
  typeof value === "number" && value >= min && value <= max;

const optional = (value: unknown, valid: (value: unknown) => boolean) =>
  value === undefined || valid(value);

const isId = (value: unknown) => typeof value === "string" && ID.test(value);

class Refused extends Error {}

function need(ok: boolean): asserts ok {
  if (!ok) throw new Refused();
}

function parsePart(value: unknown): Part {
  const { id, name, role, check, href, at } = (value ?? {}) as Record<
    string,
    unknown
  >;
  need(isId(id) && text(name, 40) !== null && text(role, 40) !== null);
  need(optional(check, isId));
  need(
    optional(
      href,
      (h) => text(h, 200) !== null && (h as string).startsWith("https://"),
    ),
  );
  need(
    optional(
      at,
      (a) =>
        Array.isArray(a) &&
        a.length === 2 &&
        isInt(a[0], COLUMNS) &&
        isInt(a[1], ROWS),
    ),
  );
  return {
    id: id as string,
    name: name as string,
    role: role as string,
    ...(check === undefined ? {} : { check: check as string }),
    ...(href === undefined ? {} : { href: href as string }),
    ...(at === undefined
      ? {}
      : { at: [(at as number[])[0], (at as number[])[1]] }),
  };
}

function parseLink(value: unknown): Link {
  const link = (value ?? {}) as Record<string, unknown>;
  need(isId(link.from) && isId(link.to));
  need(optional(link.label, (l) => text(l, 20) !== null));
  need(optional(link.labelAt, (l) => l === "start" || l === "end"));
  need(optional(link.bendIn, (b) => b === "from" || b === "to"));
  need(optional(link.bend, (b) => isNumber(b, 0, 1)));
  need(optional(link.fromDy, (d) => isNumber(d, -30, 30)));
  need(optional(link.toDy, (d) => isNumber(d, -30, 30)));
  for (const flag of ["labelBelow", "dashed", "twoWay"]) {
    need(optional(link[flag], (f) => typeof f === "boolean"));
  }
  const keys = [
    "from",
    "to",
    "label",
    "labelAt",
    "labelBelow",
    "bend",
    "bendIn",
    "fromDy",
    "toDy",
    "dashed",
    "twoWay",
  ] as const;
  return Object.fromEntries(
    keys
      .filter((key) => link[key] !== undefined)
      .map((key) => [key, link[key]]),
  ) as unknown as Link;
}

function parseTopology(value: unknown): Topology {
  const { columns, subheadings, stages, links } = (value ?? {}) as Record<
    string,
    unknown
  >;
  need(Array.isArray(columns) && columns.length === COLUMNS);
  need(columns.every((c) => text(c, 40) !== null));
  need(Array.isArray(subheadings) && subheadings.length <= 8);
  need(Array.isArray(stages) && stages.length <= 10);
  need(Array.isArray(links) && links.length <= 80);
  return {
    columns: columns as string[],
    subheadings: subheadings.map((s) => {
      const { column, row, text: label } = (s ?? {}) as Record<string, unknown>;
      need(
        isInt(column, COLUMNS) && isInt(row, ROWS) && text(label, 40) !== null,
      );
      return {
        column: column as number,
        row: row as number,
        text: label as string,
      };
    }),
    stages: stages.map((stage) => {
      const { title, parts } = (stage ?? {}) as Record<string, unknown>;
      need(
        text(title, 40) !== null && Array.isArray(parts) && parts.length <= 20,
      );
      return { title: title as string, parts: parts.map(parsePart) };
    }),
    links: links.map(parseLink),
  };
}

function parseDownloads(value: unknown): Downloads {
  const { items, finished } = (value ?? {}) as Record<string, unknown>;
  need(Array.isArray(items) && items.length <= 100);
  need(Array.isArray(finished) && finished.length <= 30);
  return {
    items: items.map((item) => {
      const { title, kind, state, progress, detail } = (item ?? {}) as Record<
        string,
        unknown
      >;
      need(text(title, 120) !== null && text(detail, 120) !== null);
      need(KINDS.has(kind) && DOWNLOAD_STATES.has(state));
      need(optional(progress, (p) => isNumber(p, 0, 100)));
      return {
        title: title as string,
        kind: kind as Kind,
        state: state as DownloadState,
        ...(progress === undefined ? {} : { progress: progress as number }),
        detail: detail as string,
      };
    }),
    finished: finished.map((item) => {
      const { title, kind, at } = (item ?? {}) as Record<string, unknown>;
      need(text(title, 120) !== null && KINDS.has(kind) && isDate(at));
      return { title: title as string, kind: kind as Kind, at: at as string };
    }),
  };
}

export function parseReport(body: unknown): Report | null {
  try {
    need(!!body && typeof body === "object");
    const { sentAt, checks, facts, topology, downloads } = body as Record<
      string,
      unknown
    >;
    need(
      isDate(sentAt) &&
        !!checks &&
        typeof checks === "object" &&
        Array.isArray(facts),
    );

    const entries = Object.entries(checks as object);
    need(entries.length <= 60 && (facts as unknown[]).length <= 20);

    const parsedChecks: Record<string, Check> = {};
    for (const [id, check] of entries) {
      const { status, detail, since } = (check ?? {}) as Record<
        string,
        unknown
      >;
      const parsedDetail = text(detail, 200);
      need(ID.test(id) && STATUSES.has(status) && parsedDetail !== null);
      need(optional(since, isDate));
      parsedChecks[id] = {
        status: status as Status,
        detail: parsedDetail as string,
        ...(since === undefined ? {} : { since: since as string }),
      };
    }

    const parsedFacts: Fact[] = (facts as unknown[]).map((fact) => {
      const { label, value } = (fact ?? {}) as Record<string, unknown>;
      need(text(label, 40) !== null && text(value, 80) !== null);
      return { label: label as string, value: value as string };
    });

    return {
      sentAt: sentAt as string,
      checks: parsedChecks,
      facts: parsedFacts,
      ...(topology === undefined ? {} : { topology: parseTopology(topology) }),
      ...(downloads === undefined
        ? {}
        : { downloads: parseDownloads(downloads) }),
    };
  } catch (error) {
    if (error instanceof Refused) return null;
    throw error;
  }
}
