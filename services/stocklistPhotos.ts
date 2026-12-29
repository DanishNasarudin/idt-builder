import { StockPhoto } from "@/lib/photo-matching";
import { createHash } from "crypto";
import fs from "fs/promises";
import path from "path";

/**
 * Keeps a copy of Stocklist's photo list, so photo changes show here after a
 * refresh. Runs on the server only: the key, item numbers and Stocklist names
 * must never reach the browser. See docs/DEVELOPMENT.md > Product photos.
 *
 * Photos are decoration. Whatever Stocklist answers, or if it doesn't, the
 * builder keeps working with the last good list.
 */
export type StocklistPhotos = {
  /** Changes when the list does. */
  version: string;
  /** false: photos are switched off in Stocklist. */
  enabled: boolean;
  base: string;
  photos: StockPhoto[];
  /** Hand-made in Stocklist: price-list name, item number ("" for no photo). */
  links: [string, string][];
};

/** What Joon sees in WordPress, under Tools > PC Builder Links. */
export type StocklistReport = {
  total: number;
  withPhoto: number;
  /** Products that need a photo: price-list category and names. */
  missing: [string, string[]][];
  /** Hand-made links whose product is no longer on the price list. */
  unusedLinks: string[];
  /** Price-list name and the item number it may belong to. */
  suggestions: [string, string][];
};

const FILE = "stocklist-photos.json";
const CHECK_EVERY = 60_000;
/** Without any list yet, wait this long at most; the check then finishes by itself. */
const VISITOR_WAIT = 1_000;
const REQUEST_TIMEOUT = 15_000;
const MAX_BYTES = 5_000_000;
/** A list this much smaller is probably a mistake in Stocklist. */
const SMALLEST_SHARE = 0.8;
const ACCEPT_SMALLER_AFTER = 24 * 60 * 60_000;

type State = {
  loaded: Promise<void> | null;
  list: StocklistPhotos | null;
  checkedAt: number;
  /** Waiting to be sent to Stocklist; made only when it is. */
  report: (() => StocklistReport) | null;
  smallerSince: number | null;
  problem: string;
  running: Promise<void> | null;
};

const newState = (): State => ({
  loaded: null,
  list: null,
  checkedAt: 0,
  report: null,
  smallerSince: null,
  problem: "",
  running: null,
});

// Shared by every route, and kept while developing.
const shared = globalThis as typeof globalThis & {
  stocklistPhotos?: State;
};
const state = (shared.stocklistPhotos ??= newState());

const filePath = () => path.join(process.cwd(), "pricelist", FILE);

/** Throws unless the whole list is as expected. */
export function parseStocklistPhotos(
  text: string,
  version: string
): StocklistPhotos {
  const feed = JSON.parse(text);
  if (feed?.schema !== 1 || typeof feed.enabled !== "boolean") {
    throw new Error("unexpected answer");
  }
  if (!feed.enabled) {
    return { version, enabled: false, base: "", photos: [], links: [] };
  }
  if (typeof feed.base !== "string" || !/^https:\/\/\S+\/$/.test(feed.base)) {
    throw new Error("photo address is missing");
  }
  if (!Array.isArray(feed.items) || feed.items.length === 0) {
    throw new Error("list is empty");
  }
  const photos = feed.items.map((item: unknown): StockPhoto => {
    if (
      !Array.isArray(item) ||
      item.length !== 5 ||
      !item.every((value) => typeof value === "string") ||
      !/^[0-9a-f]{20}$/.test(item[4])
    ) {
      throw new Error("list has a broken line");
    }
    const [itemNumber, name, category, brand, key] = item;
    return {
      itemNumber: itemNumber.replace(/^'/, ""),
      name,
      category,
      brand,
      key,
    };
  });
  const links = feed.links ?? [];
  if (
    !Array.isArray(links) ||
    !links.every(
      (link) =>
        Array.isArray(link) &&
        link.length === 2 &&
        link.every((value) => typeof value === "string")
    )
  ) {
    throw new Error("hand-made links are broken");
  }
  return { version, enabled: true, base: feed.base, photos, links };
}

async function loadSaved(): Promise<void> {
  try {
    const saved = JSON.parse(await fs.readFile(filePath(), "utf-8"));
    state.list = parseStocklistPhotos(saved.body, String(saved.version));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error(`Ignoring pricelist/${FILE}:`, String(error));
    }
  }
}

/** Written beside the file, then renamed, so it is never half written. */
async function save(body: string, version: string): Promise<void> {
  const target = filePath();
  const temporary = `${target}.${process.pid}.tmp`;
  try {
    await fs.writeFile(temporary, JSON.stringify({ version, body }));
    await fs.rename(temporary, target);
  } catch (error) {
    console.error(`Could not save pricelist/${FILE}:`, String(error));
  }
}

async function check(url: string, key: string): Promise<void> {
  const headers: Record<string, string> = { "X-Stocklist-Photo-Key": key };
  if (state.list) headers["If-None-Match"] = `"${state.list.version}"`;
  const response = await fetch(url, {
    headers,
    cache: "no-store",
    // Never sends the key to another address.
    redirect: "error",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });
  if (response.status === 304 && state.list) {
    state.smallerSince = null;
    return;
  }
  if (response.status !== 200) {
    await response.body?.cancel();
    throw new Error(`Stocklist answered ${response.status}`);
  }
  const body = await response.text();
  if (body.length > MAX_BYTES) throw new Error("list is too large");
  // The same value Stocklist sends as ETag, which Cloudflare or the hosting
  // removes on the way (seen 25 Dec 2026).
  const version = createHash("sha256").update(body).digest("hex");
  if (state.list?.version === version) {
    state.smallerSince = null;
    return;
  }

  const list = parseStocklistPhotos(body, version);
  const before = state.list?.enabled ? state.list.photos.length : 0;
  if (list.enabled && list.photos.length < before * SMALLEST_SHARE) {
    state.smallerSince ??= Date.now();
    if (Date.now() - state.smallerSince < ACCEPT_SMALLER_AFTER) {
      throw new Error(
        `new list has ${list.photos.length} photos instead of ${before}; ` +
          "keeping the old one for up to 24 hours"
      );
    }
  }
  state.smallerSince = null;
  state.list = list;
  await save(body, version);
}

const describe = (error: unknown, key: string) =>
  (error instanceof Error ? error.message : String(error))
    .split(key)
    .join("[key]");

async function sendWaitingReport(url: string, key: string): Promise<void> {
  const makeReport = state.report;
  if (!makeReport) return;
  state.report = null;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "X-Stocklist-Photo-Key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...makeReport(),
        live: process.env.NODE_ENV === "production",
      }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error(`report refused: ${response.status}`);
  } catch (error) {
    // Tried again with the next check, unless there is a newer one.
    state.report ??= makeReport;
    throw error;
  }
}

/** Sent after the visitor has the page; if that fails, with the next check. */
export function sendPhotoReport(makeReport: () => StocklistReport): void {
  const url = process.env.STOCKLIST_PHOTO_URL;
  const key = process.env.STOCKLIST_PHOTO_KEY;
  state.report = makeReport;
  if (!url || !key) return;
  setTimeout(() => {
    sendWaitingReport(url, key).catch((error) =>
      console.error("Stocklist photos:", describe(error, key))
    );
  }, 1_000);
}

async function refresh(url: string, key: string): Promise<void> {
  let problem = "";
  try {
    if (new URL(url).protocol !== "https:") {
      throw new Error("STOCKLIST_PHOTO_URL must start with https://");
    }
    await check(url, key);
    await sendWaitingReport(url, key);
  } catch (error) {
    problem = describe(error, key);
  }
  // Once per problem, not once a minute.
  if (problem && problem !== state.problem) {
    console.error("Stocklist photos:", problem);
  }
  state.problem = problem;
}

/** The current list, or null when there is none yet or it isn't set up. */
export async function getStocklistPhotos(): Promise<StocklistPhotos | null> {
  const url = process.env.STOCKLIST_PHOTO_URL;
  const key = process.env.STOCKLIST_PHOTO_KEY;
  if (!url || !key) return null;

  await (state.loaded ??= loadSaved());
  if (!state.running && Date.now() - state.checkedAt >= CHECK_EVERY) {
    state.checkedAt = Date.now();
    state.running = refresh(url, key).finally(() => {
      state.running = null;
    });
  }
  // With a list, a check never holds anyone up; the next request gets the result.
  if (state.running && !state.list) {
    let timer: NodeJS.Timeout | undefined;
    await Promise.race([
      state.running,
      new Promise((resolve) => {
        timer = setTimeout(resolve, VISITOR_WAIT);
      }),
    ]);
    clearTimeout(timer);
  }
  return state.list;
}
