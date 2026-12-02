// Reads the app's settings when the app starts and again every few seconds on every screen, so a change made in the
// BUSY Bar's web page or its Setup screen shows within five seconds, without a restart.
import { loadValues } from "@shared/settings";
import type { Config } from "./config.ts";
import { DEFAULTS, parseConfig } from "./config.ts";
import { createTimer } from "./timer.ts";

/** How often the settings are read. */
const READ_EVERY_MS = 4500;

export interface Settings {
  /** The settings as last read; the defaults until then. */
  readonly current: Config;
  /** True once the BUSY Bar has answered at least once. */
  readonly answered: boolean;
  /** Reads the settings now and every few seconds after. */
  watch(): void;
  unwatch(): void;
}

/** `read` runs after each answer from the BUSY Bar: `first` on the first one, `changed` when a value is new. */
export function createSettings(
  report: (err: unknown) => void,
  read: (first: boolean, changed: boolean) => void,
): Settings {
  const timer = createTimer();
  let current = DEFAULTS;
  let watching = false;
  let answered = false;

  const ask = (): void => {
    void loadValues()
      .then((values) => {
        if (values === null || !watching) return;
        const loaded = parseConfig(values);
        const changed = JSON.stringify(loaded) !== JSON.stringify(current);
        const first = !answered;
        answered = true;
        current = loaded;
        read(first, changed);
      })
      .catch(report)
      .finally(() => {
        // The next read waits for this one's answer, so a slow answer never overlaps the next request.
        if (watching) timer.set(READ_EVERY_MS, ask);
      });
  };

  return {
    get current() {
      return current;
    },
    get answered() {
      return answered;
    },
    watch() {
      if (watching) return;
      watching = true;
      ask();
    },
    unwatch() {
      watching = false;
      timer.clear();
    },
  };
}
