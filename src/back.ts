// The back display (160x80, grey), for the grown-up: what to say aloud, the plan or the progress of a session, the
// week's stars, and the controls in two lines. Its right 12 px are the BUSY Bar's status bar.
import { COLOR, bitmap, box, text } from "./elements.ts";
import type { Summary } from "./front.ts";
import type { Pace, Part } from "./pace.ts";
import { spelled } from "./pace.ts";
import type { Picture } from "./pictures.ts";
import type { Element } from "./screen.ts";

// The grid: a title row and a rule, then rows of small text, and two help lines at the bottom.
const LEFT = 4;
const RIGHT = 144;
const TITLE_Y = 2;
const RULE_Y = 15;
const ROW_Y = [18, 28, 38] as const;
const BAR_Y = 53;
const BAR_HEIGHT = 5;
/** The week's stars: a label on the left, seven stars beside it with their days' letters under them. */
const WEEK_Y = 49;
const WEEK_X = 60;
/** The help lines' baselines: text set bottom-aligned here ends 3 px above. */
const HELP_Y = [71, 79] as const;
/** Where a value stands after its label ("Time left  01:23"). */
const VALUE_X = 54;

/**
 * The help lines of each screen, in the format all the apps share: every control that does something there,
 * named as the BUSY Bar labels its buttons. Start/Pause first, then OK, then the wheel; Back always, last.
 */
export const HELP = {
  tips: ["START: NEXT   OK: NEXT   TURN: NEXT", "BACK: END TIPS"],
  menu: ["START: GO   OK: GO", "TURN: PICTURE   BACK: LEAVE"],
  ready: ["START: SKIP   OK: COUNT", "TURN: COUNT   BACK: STOP"],
  session: ["START: PAUSE   OK: COUNT", "TURN: COUNT   BACK: STOP"],
  paused: ["START: GO ON   OK: COUNT", "TURN: COUNT   BACK: STOP"],
  done: ["START: AGAIN   OK: PICTURES", "TURN: PICTURES   BACK: PICTURES"],
} as const satisfies Record<string, readonly [string, string]>;

export type Screen = keyof typeof HELP;

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

function line(id: string, value: string, row: number, color: string = COLOR.white): Element {
  return text({ id, text: value, color, x: LEFT, y: ROW_Y[row], back: true });
}

function help(screen: Screen): Element[] {
  return HELP[screen].map((value, i) =>
    text({ id: `b_help${i}`, text: value, color: COLOR.dim, x: LEFT, y: HELP_Y[i], align: "bottom_left", back: true }),
  );
}

function head(title: string, side: string): Element[] {
  return [
    text({ id: "b_name", text: title, font: "bold", x: LEFT, y: TITLE_Y, back: true }),
    text({
      id: "b_side",
      text: side,
      font: "bold",
      color: COLOR.soft,
      x: RIGHT,
      y: TITLE_Y,
      align: "top_right",
      back: true,
    }),
    box("b_rule", LEFT, RULE_Y, RIGHT - LEFT, 1, COLOR.faint),
  ];
}

// The week's stars as one picture: a filled star for each day that earned one, a dot for the others, and the day's
// letter under each, today's brighter. Drawn into the picture, since marks drawn over a picture on the back display
// do not show.
const STAR = ["..#..", ".###.", "#####", ".###.", ".#.#."];
const NONE = [".....", ".....", "..+..", ".....", "....."];
const LETTERS: Record<string, readonly string[]> = {
  M: ["#.#", "###", "#.#", "#.#", "#.#"],
  T: ["###", ".#.", ".#.", ".#.", ".#."],
  W: ["#.#", "#.#", "#.#", "###", "#.#"],
  F: ["###", "#..", "##.", "#..", "#.."],
  S: [".##", "#..", ".#.", "..#", "##."],
};
const DAYS = "MTWTFSS";
const SLOT = 5;
const GAP = 5;
/** The letters' first row in the picture, under the stars with a row between. */
const LETTER_ROW = SLOT + 1;

/** The rows of the week's picture: stars on rows 0 to 4, letters on rows 6 to 10. */
export function weekRows(stars: readonly boolean[], todayIndex: number): string[] {
  const width = 7 * SLOT + 6 * GAP;
  const rows = Array.from({ length: LETTER_ROW + 5 }, () => Array.from({ length: width }, () => "."));
  stars.forEach((earned, day) => {
    const x0 = day * (SLOT + GAP);
    (earned ? STAR : NONE).forEach((row, y) => {
      for (let x = 0; x < SLOT; x += 1) if (row[x] !== ".") rows[y][x0 + x] = row[x];
    });
    LETTERS[DAYS[day]].forEach((row, y) => {
      for (let x = 0; x < 3; x += 1) {
        if (row[x] === "#") rows[LETTER_ROW + y][x0 + 1 + x] = day === todayIndex ? "t" : "l";
      }
    });
  });
  return rows.map((row) => row.join(""));
}

function week(stars: readonly boolean[], todayIndex: number): Element[] {
  const colors = { "#": "#FFFFFF", "+": "#707070", l: "#909090", t: "#FFFFFF" };
  return [
    text({ id: "b_week", text: "THIS WEEK", color: COLOR.dim, x: LEFT, y: WEEK_Y - 2, back: true }),
    bitmap("b_stars", weekRows(stars, todayIndex), colors, WEEK_X, WEEK_Y, true),
  ];
}

/** The week as the displays show it: which days earned a star, Monday first, and which day is today. */
export interface Week {
  readonly stars: readonly boolean[];
  readonly today: number;
}

/** Behind the menu: what the picture does, in words to read aloud, the plan, and the week's stars. */
export function menuBack(picture: Picture, pace: Pace, minutes: number, breaths: number, w: Week): Element[] {
  return [
    ...head(picture.name, `${minutes} min`),
    line("b_r0", picture.say.menu[0], 0),
    line("b_r1", picture.say.menu[1], 1),
    line("b_r2", `${spelled(pace)}, ${plural(breaths, "breath", "breaths")}`, 2, COLOR.soft),
    ...week(w.stars, w.today),
    ...help("menu"),
  ];
}

export interface Progress {
  readonly picture: Picture;
  /** The part of the breath now; null while "Ready" shows or paused. */
  readonly part: Part | null;
  /** The breath being taken, from 1; how many the session has; and how many are done. */
  readonly breath: number;
  readonly of: number;
  readonly taken: number;
  /** When the session ends, in seconds since 1970 on the BUSY Bar's clock; 0 while it is paused. */
  readonly due: number;
  /** The seconds the session has left, shown while no clock counts them. */
  readonly left: number;
  readonly paused: boolean;
  /** True while "Ready" counts down. */
  readonly ready: boolean;
  /** Goes up whenever the clock is set anew. */
  readonly clockEpoch: number;
}

const two = (n: number): string => (n < 10 ? `0${n}` : String(n));

/** Seconds as the display's own clocks write them: MM:SS. */
function clockText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${two(Math.floor(s / 60))}:${two(s % 60)}`;
}

/** What the grown-up can say now: the picture's line for the part of the breath, or what is happening. */
function sayNow(g: Progress): string {
  if (g.paused) return "Paused: Start goes on";
  if (g.part === null) return "Get ready...";
  return `Say: ${g.part === "in" ? g.picture.say.in : g.picture.say.out}`;
}

/** Behind a session: what to say, which breath this is, the time left counted by the BUSY Bar, a progress bar. */
export function breathingBack(g: Progress, minutes: number): Element[] {
  const frame = [
    ...head(g.picture.name, `${minutes} min`),
    line("b_r0", sayNow(g), 0),
    line("b_r1", `Breath ${g.breath} of ${g.of}`, 1, COLOR.soft),
    line("b_r2", "Time left", 2, COLOR.soft),
    box("b_bar", LEFT, BAR_Y, RIGHT - LEFT, BAR_HEIGHT, COLOR.faint, true),
    ...help(g.paused ? "paused" : g.ready ? "ready" : "session"),
  ];
  const filled = Math.round(((RIGHT - LEFT - 2) * g.taken) / g.of);
  if (filled > 0) frame.push(box("b_fill", LEFT + 1, BAR_Y + 1, filled, BAR_HEIGHT - 2, COLOR.soft));
  if (g.due > 0) {
    // A clock set anew goes under the other of two ids: the BUSY Bar repaints a running one only on its own tick.
    frame.push({
      id: `b_clock${g.clockEpoch % 2}`,
      type: "countdown",
      display: "back",
      timestamp: String(g.due),
      direction: "time_left",
      show_hours: "when_non_zero",
      color: COLOR.white,
      x: VALUE_X,
      y: ROW_Y[2],
      align: "top_left",
    });
  } else {
    frame.push(text({ id: "b_time", text: clockText(g.left), x: VALUE_X, y: ROW_Y[2], back: true }));
  }
  return frame;
}

/** A length of breathing time in words: "57 s", "2 min". */
function took(seconds: number): string {
  return seconds < 60 ? `${seconds} s` : `${Math.round(seconds / 60)} min`;
}

/** Behind the happy ending: the session in a line, whether it earned a star, the totals and the week's stars. */
export function doneBack(picture: Picture, s: Summary, seconds: number, sessions: number, w: Week): Element[] {
  const star = s.star ? (s.whole ? "A star for today!" : "Half done: a star for today!") : "A good start: no star this time";
  return [
    ...head(s.whole ? "Well done!" : "Stopped", picture.name),
    line("b_r0", `${plural(s.breaths, "breath", "breaths")} in ${took(seconds)}`, 0),
    line("b_r1", star, 1, COLOR.soft),
    line("b_r2", `${plural(sessions, "session", "sessions")} in all`, 2, COLOR.dim),
    ...week(w.stars, w.today),
    ...help("done"),
  ];
}

/** Behind the tips. */
export function hintBack(): Element[] {
  return [
    text({ id: "b_name", text: "Huff and Puff", font: "bold", x: LEFT, y: TITLE_Y, back: true }),
    box("b_rule", LEFT, RULE_Y, RIGHT - LEFT, 1, COLOR.faint),
    line("b_r0", "Turn to pick a picture, then", 0),
    line("b_r1", "press Start and breathe along:", 1),
    line("b_r2", "in as it fills, out as it goes.", 2, COLOR.soft),
    ...help("tips"),
  ];
}
