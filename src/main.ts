// Huff and Puff: breathing for children. Pick a picture, press Start, and breathe along with it: a balloon fills as
// you breathe in and lets its air out as you breathe out, birthday candles light and are blown out, a dandelion's
// seeds grow and blow away, a pinwheel spins, a bubble grows and floats off. A happy ending after one to three minutes.
//
//   menu      wheel: picture      Start or OK: go                                     Back: leave
//   session   wheel or OK: the breath count   Start: pause, go on (in Ready: skip)    Back: stop
//   done      wheel or OK: pictures           Start: again                            Back: pictures
//
// A held press counts as a press (input.ts). The end goes back to the pictures after two minutes untouched.
//
// This file only wires the parts together: what each control does, what to save, and when to draw. A running
// session is runner.ts; its rules are session.ts; the pictures' sections are pictures.ts; the screens are front.ts
// and back.ts.
import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import type { Week } from "./back.ts";
import { breathingBack, doneBack, hintBack, menuBack } from "./back.ts";
import { createSettings } from "./watcher.ts";
import type { Summary } from "./front.ts";
import { breathingFront, doneFront, hintFront, menuFront } from "./front.ts";
import { TURN_GUARD_MS, createHints } from "./hints.ts";
import type { Intent } from "./input.ts";
import { decode } from "./input.ts";
import type { Pace } from "./pace.ts";
import { PACES, breathsIn } from "./pace.ts";
import type { Look, Picture } from "./pictures.ts";
import { PARTY_MS, PICTURES } from "./pictures.ts";
import type { Outcome } from "./runner.ts";
import { createRunner } from "./runner.ts";
import { createScreen } from "./screen.ts";
import { measureSkew } from "./skew.ts";
import { createPlayer } from "./sound.ts";
import type { Saved } from "./store.ts";
import {
  clearOpen,
  earnsStar,
  hintSeen,
  load,
  markHintSeen,
  readOpen,
  recordSession,
  save,
  saveOpen,
  today,
  weekStars,
  weekStart,
} from "./store.ts";
import { createTimer } from "./timer.ts";

const APP = manifest.id;

/** On the end screen, the words take turns between the breaths taken and "Again? Start", this often. */
const DONE_LINE_MS = 4000;
/** The end screen goes back to the pictures when it has been left alone this long. */
const DONE_IDLE_MS = 2 * 60 * 1000;
/** A session left paused this long ends as if Back had stopped it. */
const PAUSE_IDLE_MS = 10 * 60 * 1000;
/** A Start pressed before the settings were first read waits for them this long at most. */
const SETTINGS_WAIT_MS = 1500;

type Mode = "menu" | "session" | "done";

function main(): void {
  const report = (err: unknown): void =>
    console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);

  const screen = createScreen(APP, device, report);
  const settings = createSettings(report, settingsRead);
  const player = createPlayer(APP, () => settings.current.sounds, report);
  const partyTimer = createTimer();
  const lineTimer = createTimer();
  const idleTimer = createTimer();
  const pauseTimer = createTimer();
  const waitTimer = createTimer();

  let saved: Saved = load();
  /** The picture as last written to storage: it is written again only when it changes. */
  let savedPicture = saved.picture;
  /** Until then, a turn of the wheel does nothing: the rest of the turn that left the end for the pictures. */
  let turnsFrom = 0;
  /** True once any control was used: tips set to Always wait for the settings, and must not cut in later. */
  let touched = false;
  let mode: Mode = "menu";
  /** The latest measurement of the gap between the two clocks: it applies from the next session. */
  let measuredSkew = 0;
  let summary: Summary = { breaths: 0, whole: false, star: false };
  /** The look of the picture on the end screen: its party, then the cheer's loop. */
  let ending: Look = { kind: "party" };
  /** How many breaths the session running now has: noted with each breath, for a session cut off from outside. */
  let planned = 0;
  /** The seconds the last session spent breathing, and the minutes it was set to. */
  let breathingTime = 0;
  let sessionMinutes = 0;
  /** On the end screen: true while the words ask "Again?". */
  let askingAgain = false;
  let stopped = false;

  const chosen = (): Picture => PICTURES[saved.picture];
  const pace = (): Pace => PACES[settings.current.pace];
  const minutes = (): number => settings.current.minutes;

  function week(): Week {
    const day = today();
    return { stars: weekStars(saved, day), today: day - weekStart(day) };
  }

  function draw(): void {
    if (stopped) return;
    const card = hints.card;
    if (card !== null) {
      screen.show([...hintFront(card), ...hintBack()]);
      return;
    }
    switch (mode) {
      case "menu":
        screen.show([
          ...menuFront(chosen()),
          ...menuBack(chosen(), pace(), minutes(), breathsIn(pace(), minutes()), week()),
        ]);
        break;
      case "session":
        screen.show([
          ...breathingFront(runner.picture, runner.view()),
          ...breathingBack(runner.progress(), sessionMinutes),
        ]);
        break;
      case "done":
        screen.show([
          ...doneFront(runner.picture, ending, summary, askingAgain),
          ...doneBack(runner.picture, summary, breathingTime, saved.sessions, week()),
        ]);
        break;
    }
  }

  const hints = createHints(draw, () => {
    if (!markHintSeen()) report(new Error("could not save that the tips were seen"));
  });
  const runner = createRunner({ draw, play: player.play, stopSound: player.stop, breathed, finished });

  function persist(): void {
    if (save(saved)) savedPicture = saved.picture;
    else report(new Error("could not save"));
  }

  /**
   * After each answer from the settings: a Start that waited for the first one begins now; a changed one shows at
   * once; tips set to Always start on the menu.
   */
  function settingsRead(first: boolean, changed: boolean): void {
    if (first && waitTimer.pending) {
      startSession();
      return;
    }
    if (first && settings.current.tipsAlways && !touched && hints.card === null && mode === "menu") {
      hints.start();
      return;
    }
    if (changed) draw();
  }

  function clearTimers(): void {
    partyTimer.clear();
    lineTimer.clear();
    idleTimer.clear();
    pauseTimer.clear();
    waitTimer.clear();
  }

  /** Start or OK: a session, once the length and pace are known (the settings' first answer, a moment at most). */
  function begin(): void {
    if (!settings.answered && !waitTimer.pending) waitTimer.set(SETTINGS_WAIT_MS, startSession);
    else startSession();
  }

  function startSession(): void {
    clearTimers();
    // The end's tune may still be playing when Start begins again.
    player.stop();
    if (saved.picture !== savedPicture) persist();
    mode = "session";
    sessionMinutes = minutes();
    planned = breathsIn(pace(), sessionMinutes);
    runner.start(chosen(), pace(), planned, measuredSkew);
  }

  /** Each breath is noted at once, so a session cut off from outside (another app, a BUSY session) still counts. */
  function breathed(taken: number): void {
    if (!saveOpen({ taken, planned, day: today() })) report(new Error("could not save the breath count"));
  }

  /** The end of a session, whole or stopped early: save it, then the happy ending. */
  function end(outcome: Outcome, whole: boolean): void {
    saved = recordSession(saved, today(), outcome.breaths, outcome.planned, whole);
    persist();
    clearOpen();
    summary = { breaths: outcome.breaths, whole, star: earnsStar(outcome.breaths, outcome.planned, whole) };
    breathingTime = outcome.seconds;
    mode = "done";
    askingAgain = false;
    ending = { kind: "party" };
    draw();
    partyTimer.set(PARTY_MS, () => {
      ending = { kind: "cheer" };
      draw();
    });
    lineTimer.set(DONE_LINE_MS, turnDoneLine);
    idleTimer.set(DONE_IDLE_MS, menu);
  }

  function finished(outcome: Outcome): void {
    player.play("done");
    end(outcome, true);
  }

  /** Back during a session: the end screen shows what was done, or the menu when no breath was. */
  function stopEarly(): void {
    pauseTimer.clear();
    const outcome = runner.stop();
    player.stop();
    if (outcome.breaths === 0) {
      clearOpen();
      menu();
      return;
    }
    end(outcome, false);
  }

  function turnDoneLine(): void {
    askingAgain = !askingAgain;
    draw();
    lineTimer.set(DONE_LINE_MS, turnDoneLine);
  }

  function menu(): void {
    clearTimers();
    player.stop();
    mode = "menu";
    draw();
  }

  /** The wheel picks the picture; the list goes round, so a turn always shows something new. */
  function turnPicture(delta: number): void {
    if (Date.now() < turnsFrom) return;
    saved = { ...saved, picture: (saved.picture + delta + PICTURES.length) % PICTURES.length };
    draw();
  }

  function quit(): void {
    stopped = true;
    runner.stop();
    clearTimers();
    hints.stop();
    settings.unwatch();
    player.stop();
    screen.close();
    // Not from inside the handler: with nothing else left, the unbind ends the app while this still runs.
    setTimeout(unbind, 0);
  }

  function act(intent: Intent): void {
    switch (mode) {
      case "menu":
        if (intent.kind === "turn") turnPicture(intent.delta);
        else if (intent.kind === "back") quit();
        else begin();
        break;
      case "session":
        if (intent.kind === "start") {
          if (runner.paused) {
            pauseTimer.clear();
            runner.resume();
          } else if (runner.ready) {
            runner.skipReady();
          } else {
            runner.pause();
            pauseTimer.set(PAUSE_IDLE_MS, stopEarly);
          }
        } else if (intent.kind === "back") {
          stopEarly();
        } else {
          runner.showCount();
        }
        break;
      case "done":
        if (intent.kind === "start") {
          begin();
        } else {
          // The first turn only goes to the pictures; the picture changes from the next turn on.
          if (intent.kind === "turn") turnsFrom = Date.now() + TURN_GUARD_MS;
          menu();
        }
        break;
    }
  }

  const unbind = listen("input", (event) => {
    if (stopped) return;
    const intent = decode(event);
    if (intent === null) return;
    touched = true;
    // Firmware 1.3.1 clears the app's elements on a short Back: start from a clean display.
    if (intent.kind === "back") screen.reset();
    if (hints.card !== null) {
      // A control moves the tips on one card and does nothing else; Back puts them away.
      if (intent.kind === "back") hints.end();
      else hints.step(intent.kind === "turn");
      return;
    }
    act(intent);
  });

  // A session the app was closed during counts as if Back had stopped it, on the day of its last breath.
  const cutOff = readOpen();
  if (cutOff.taken > 0) {
    saved = recordSession(saved, cutOff.day, cutOff.taken, cutOff.planned, false);
    persist();
    clearOpen();
  }
  if (!hintSeen()) hints.start();
  draw();
  settings.watch();
  void measureSkew(() => stopped)
    .then((measured) => {
      measuredSkew = measured;
    })
    .catch(report);
}

main();
