// Runs a session: its whole-second clock, the sound at the start of each part and on Ready's count, pause and
// resume, and the breath count the wheel shows. What it decides about time comes from session.ts; which section of
// the picture plays comes from pictures.ts. The shell draws what view() and progress() describe.
import type { Progress } from "./back.ts";
import { CUE_FOR } from "./cues.ts";
import type { Sound } from "./cues.ts";
import type { SessionView } from "./front.ts";
import type { Pace } from "./pace.ts";
import { PACES, cycle } from "./pace.ts";
import type { Look, Picture } from "./pictures.ts";
import { PICTURES, SETTLE_MS, settleLook } from "./pictures.ts";
import {
  FIRST_SECOND,
  breathingSeconds,
  breathsTaken,
  endsAt,
  firstBreathAt,
  isOver,
  placeIn,
  readyCount,
  skippedBreathAt,
} from "./session.ts";
import { createTimer } from "./timer.ts";

/** How long the breath count shows after the wheel or OK is used. */
const PEEK_MS = 1800;

/** How a session went: the breaths taken and planned, and the seconds spent breathing. */
export interface Outcome {
  readonly breaths: number;
  readonly planned: number;
  readonly seconds: number;
}

/** What the runner needs from the shell. */
export interface RunnerHooks {
  draw(): void;
  play(sound: Sound): void;
  stopSound(): void;
  /** Another breath is taken: `taken` in all this session. */
  breathed(taken: number): void;
  /** The last breath is taken. */
  finished(outcome: Outcome): void;
}

export interface Runner {
  start(picture: Picture, pace: Pace, planned: number, skew: number): void;
  pause(): void;
  /** Goes on after a pause, with "Ready" first. */
  resume(): void;
  /** Cuts "Ready"'s count short: the breaths start on the next whole second. */
  skipReady(): void;
  /** For a moment, the breath count in place of the word. */
  showCount(): void;
  /** Ends the session early; also safe when none runs. */
  stop(): Outcome;
  readonly paused: boolean;
  /** True while "Ready" shows, before the breaths start or go on. */
  readonly ready: boolean;
  readonly picture: Picture;
  readonly pace: Pace;
  view(): SessionView;
  progress(): Progress;
}

interface Run {
  readonly picture: Picture;
  readonly pace: Pace;
  readonly planned: number;
  /** The breaths finished before the latest start: a pause starts the interrupted breath again. */
  completed: number;
  /** When the breaths start, or go on, in ms on the app's clock. */
  startAt: number;
  /** The whole second the session stands at, counted from `startAt`: below 0 while "Ready" shows. */
  second: number;
  /** True after a pause: "Ready" then shows the resting picture instead of the menu's going to rest. */
  resumed: boolean;
  /** While paused: the settle the picture plays, until it rests. */
  settling: Look | null;
  /** The BUSY Bar's clock minus the app's, in ms, fixed for the session. */
  readonly skew: number;
}

function newRun(picture: Picture, pace: Pace, planned: number, skew: number): Run {
  return { picture, pace, planned, completed: 0, startAt: 0, second: FIRST_SECOND, resumed: false, settling: null, skew };
}

export function createRunner(hooks: RunnerHooks): Runner {
  const beat = createTimer();
  const settleTimer = createTimer();
  const peekTimer = createTimer();
  /** Until the first start, an empty run that is never drawn. */
  let run = newRun(PICTURES[0], PACES.gentle, 1, 0);
  let paused = false;
  let peeking = false;
  /** Goes up whenever the back display's clock is set anew. */
  let clockEpoch = 0;
  /** The breaths last told to the shell, so each is told once. */
  let told = 0;

  const taken = (): number => breathsTaken(run.pace, run.completed, run.second);

  function stopPeek(): void {
    peekTimer.clear();
    peeking = false;
  }

  function stopTimers(): void {
    beat.clear();
    settleTimer.clear();
    stopPeek();
  }

  /** The session stands at whole second `at`: shows it, sounds what begins, and waits for the next. */
  function step(at: number): void {
    run.second = at;
    if (isOver(run.pace, run.planned, run.completed, at)) {
      stopTimers();
      hooks.finished({
        breaths: run.planned,
        planned: run.planned,
        seconds: breathingSeconds(run.pace, run.completed, at),
      });
      return;
    }
    hooks.draw();
    if (taken() > told) {
      told = taken();
      hooks.breathed(told);
    }
    if (at >= 0) {
      const place = placeIn(run.pace, at);
      if (place.begins) hooks.play(CUE_FOR[place.part]);
    } else if (readyCount(at) > 0) {
      hooks.play("tick");
    }
    beat.set(Math.max(1, run.startAt + (at + 1) * 1000 - Date.now()), () => step(at + 1));
  }

  /** Starts the breaths, or starts them again after a pause, with "Ready" first. */
  function go(): void {
    settleTimer.clear();
    stopPeek();
    paused = false;
    run.settling = null;
    run.startAt = firstBreathAt(Date.now(), run.skew);
    clockEpoch += 1;
    step(FIRST_SECOND);
  }

  function look(): Look {
    if (paused) return run.settling ?? { kind: "rest" };
    if (run.second < 0) return { kind: run.resumed ? "rest" : "ready" };
    const place = placeIn(run.pace, run.second);
    return { kind: "breath", part: place.part, seconds: place.seconds };
  }

  return {
    start(picture, pace, planned, skew) {
      stopTimers();
      run = newRun(picture, pace, planned, skew);
      told = 0;
      go();
    },

    pause() {
      // The picture settles from where the breath stood to the rest, then rests.
      const now = Date.now();
      let settle: Look = { kind: "rest" };
      if (run.second >= 0) {
        const place = placeIn(run.pace, run.second);
        const fraction = Math.min(1, Math.max(0, (now - run.startAt) / 1000 - run.second));
        settle = settleLook(place.part, place.seconds, (place.seconds - place.left + fraction) / place.seconds);
      }
      beat.clear();
      stopPeek();
      hooks.stopSound();
      run.completed = Math.min(run.planned, taken());
      run.second = FIRST_SECOND;
      run.resumed = true;
      run.settling = settle.kind === "settle" ? settle : null;
      paused = true;
      hooks.draw();
      if (run.settling !== null) {
        settleTimer.set(SETTLE_MS, () => {
          run.settling = null;
          hooks.draw();
        });
      }
    },

    resume() {
      go();
    },

    skipReady() {
      // At the count's last second the breaths start within a second anyway.
      if (paused || run.second >= -1) return;
      stopPeek();
      run.startAt = skippedBreathAt(Date.now(), run.skew);
      clockEpoch += 1;
      beat.clear();
      step(-1);
    },

    showCount() {
      peeking = true;
      hooks.draw();
      peekTimer.set(PEEK_MS, () => {
        peeking = false;
        hooks.draw();
      });
    },

    stop() {
      const outcome = {
        breaths: taken(),
        planned: run.planned,
        seconds: breathingSeconds(run.pace, run.completed, run.second),
      };
      stopTimers();
      paused = false;
      return outcome;
    },

    get paused() {
      return paused;
    },

    get ready() {
      return !paused && run.second < 0;
    },

    get picture() {
      return run.picture;
    },

    get pace() {
      return run.pace;
    },

    view() {
      const shown = { look: look(), peek: peeking ? { breath: Math.min(run.planned, taken() + 1), of: run.planned } : null };
      if (paused) return { ...shown, words: "paused", left: 0 };
      if (run.second < 0) return { ...shown, words: "ready", left: readyCount(run.second) };
      return { ...shown, words: placeIn(run.pace, run.second).part, left: 0 };
    },

    progress() {
      const done = taken();
      const end = endsAt(run.pace, run.planned, run.completed, run.startAt);
      const part = !paused && run.second >= 0 ? placeIn(run.pace, run.second).part : null;
      return {
        picture: run.picture,
        part,
        breath: Math.min(run.planned, done + 1),
        of: run.planned,
        taken: done,
        // The BUSY Bar counts the time down only once the breaths run: during Ready it stands at the session's length.
        due: paused || run.second < 0 ? 0 : Math.round((end + run.skew) / 1000),
        left: (run.planned - run.completed) * cycle(run.pace),
        paused,
        ready: !paused && run.second < 0,
        clockEpoch,
      };
    },
  };
}
