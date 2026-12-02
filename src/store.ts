// What the app remembers between launches: the picture last chosen, the days that earned a star (for the week's
// stars on the back display), the totals, and whether the tips were seen. It is written when a session starts with
// a new picture and when one ends; while a session runs, only its breath count is written, once a breath (each write
// rewrites the BUSY Bar's flash, and a breath takes at least 5 s). An app closed from outside gets no word of it, so
// the next launch counts a session that was cut off as if Back had stopped it.
import { PICTURES } from "./pictures.ts";

const KEY = "huff";
const HINT_KEY = "hint";
/** The session running now ("taken/planned/day"): still there at launch only when the app was closed during one. */
const OPEN_KEY = "open";

export interface Saved {
  /** The picture last chosen, as its place in PICTURES (saved by name). */
  readonly picture: number;
  /** The days that earned a star, as days since 1970 in local time, oldest first: this week's and last week's. */
  readonly stars: readonly number[];
  /** Sessions with at least one breath, and their breaths. */
  readonly sessions: number;
  readonly breaths: number;
}

export const FRESH: Saved = { picture: 0, stars: [], sessions: 0, breaths: 0 };

export function today(): number {
  const now = new Date();
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
}

/** The Monday of the week a day is in (day 0, 1 January 1970, was a Thursday). */
export function weekStart(day: number): number {
  return day - ((day + 3) % 7);
}

/** This week's stars, Monday to Sunday: true for each day that earned one. */
export function weekStars(saved: Saved, day: number): boolean[] {
  const monday = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => saved.stars.includes(monday + i));
}

function count(value: unknown, most: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(most, Math.max(0, Math.round(n))) : 0;
}

/** Saved data read back: anything that is not what the app wrote gives the first launch's values. */
export function parseSaved(text: string | null): Saved {
  if (text === null) return FRESH;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return FRESH;
  }
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return FRESH;
  const row = raw as Record<string, unknown>;
  const picture = PICTURES.findIndex((p) => p.name === row.picture);
  const stars = Array.isArray(row.stars) ? row.stars.map((d) => count(d, 1e7)).filter((d) => d > 0) : [];
  return {
    picture: picture >= 0 ? picture : FRESH.picture,
    stars: [...new Set(stars)].sort((a, b) => a - b).slice(-14),
    sessions: count(row.sessions, 1e7),
    breaths: count(row.breaths, 1e9),
  };
}

export function formatSaved(saved: Saved): string {
  return JSON.stringify({
    picture: PICTURES[saved.picture].name,
    stars: saved.stars,
    sessions: saved.sessions,
    breaths: saved.breaths,
  });
}

export function load(): Saved {
  try {
    return parseSaved(localStorage.getItem(KEY));
  } catch {
    return FRESH;
  }
}

/** Writes the saved data; false when the BUSY Bar refused it. */
export function save(saved: Saved): boolean {
  try {
    localStorage.setItem(KEY, formatSaved(saved));
    return true;
  } catch {
    return false;
  }
}

/** Whether a session earns a star: run to its end, or stopped with half its breaths or more taken. */
export function earnsStar(taken: number, planned: number, whole: boolean): boolean {
  return taken > 0 && (whole || (planned > 0 && taken * 2 >= planned));
}

/**
 * The saved data with one more session of `taken` breaths on `day`: in the totals when it has a breath, and a star
 * for the day when it earns one. Only this week's and last week's stars are kept.
 */
export function recordSession(saved: Saved, day: number, taken: number, planned: number, whole: boolean): Saved {
  if (taken <= 0) return saved;
  const stars = earnsStar(taken, planned, whole) && !saved.stars.includes(day) ? [...saved.stars, day] : saved.stars;
  const keepFrom = weekStart(day) - 7;
  return {
    picture: saved.picture,
    stars: stars.filter((d) => d >= keepFrom).sort((a, b) => a - b),
    sessions: saved.sessions + 1,
    breaths: saved.breaths + taken,
  };
}

/** A session the app was closed during: its breaths so far, how many it had, and its day. */
export interface Open {
  readonly taken: number;
  readonly planned: number;
  readonly day: number;
}

/** The note read back; a part that is missing or not a number counts as 0. */
export function parseOpen(text: string | null): Open {
  const [taken, planned, day] = (text ?? "").split("/");
  return { taken: count(taken, 1e5), planned: count(planned, 1e5), day: count(day, 1e7) };
}

/** Notes the session running now; false when the BUSY Bar refused it. */
export function saveOpen(open: Open): boolean {
  try {
    localStorage.setItem(OPEN_KEY, `${open.taken}/${open.planned}/${open.day}`);
    return true;
  } catch {
    return false;
  }
}

/** Forgets the running session's note: it has ended and is in the saved data. */
export function clearOpen(): void {
  try {
    localStorage.removeItem(OPEN_KEY);
  } catch {
    // Nothing to forget, or the BUSY Bar refused: at worst the next launch counts those breaths twice.
  }
}

/** The session the app was closed during, as noted; no breaths when there was none. */
export function readOpen(): Open {
  try {
    return parseOpen(localStorage.getItem(OPEN_KEY));
  } catch {
    return parseOpen(null);
  }
}

export function hintSeen(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) !== null;
  } catch {
    return true;
  }
}

/** Remembers that the tips were seen; false when the BUSY Bar refused it. */
export function markHintSeen(): boolean {
  try {
    localStorage.setItem(HINT_KEY, "1");
    return true;
  } catch {
    return false;
  }
}
