// The app's settings as values, from what the BUSY Bar answers with (pure). watcher.ts reads them again every few
// seconds; a session uses the length and pace it started with.
import type { PaceName } from "./pace.ts";
import { MINUTES, PACES } from "./pace.ts";

export interface Config {
  /** How long a session lasts, in minutes: 1, 2 or 3. */
  readonly minutes: number;
  readonly pace: PaceName;
  /** The soft sounds on each breath, Ready's count and the happy ending. */
  readonly sounds: boolean;
  /** "Show tips": true for Always (at every launch), false for Once (the first launch only). */
  readonly tipsAlways: boolean;
}

/** Until the settings are read, and whenever they cannot be: tips Once, so they never show by mistake. */
export const DEFAULTS: Config = { minutes: 2, pace: "gentle", sounds: true, tipsAlways: false };

/** The settings from the values the BUSY Bar answers with: anything unexpected gives the default. */
export function parseConfig(values: Record<string, unknown>): Config {
  const minutes = Number(values.minutes);
  const pace = String(values.pace);
  return {
    minutes: MINUTES.includes(minutes) ? minutes : DEFAULTS.minutes,
    pace: Object.prototype.hasOwnProperty.call(PACES, pace) ? (pace as PaceName) : DEFAULTS.pace,
    sounds: values.sounds !== false,
    tipsAlways: values.tips === "always",
  };
}
