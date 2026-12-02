// The pictures a child breathes with, the words a grown-up can read aloud for each, and which section of the
// picture's animation file plays at each moment. The files are drawn by tools/make_art.py; the numbers here must
// agree with the tool's, and tests/rules.test.ts checks that they do.
import type { Part } from "./pace.ts";

export interface Picture {
  /** Its name on both displays. */
  readonly name: string;
  /** Its animation file: animations/<file>.anim. */
  readonly file: string;
  /** The big word on the breath out: OUT, BLOW for what is blown, AHHH for the volcano's sigh. */
  readonly out: "OUT" | "BLOW" | "AHHH";
  /** For the grown-up, on the back display: what the picture does, in two lines, and a line for each part. */
  readonly say: { readonly menu: readonly [string, string]; readonly in: string; readonly out: string };
}

export const PICTURES: readonly Picture[] = [
  {
    name: "Dandelion",
    file: "dandelion",
    out: "BLOW",
    say: {
      menu: ["Breathe in to grow the seeds,", "then blow them all away."],
      in: "Breathe in, the seeds grow",
      out: "Blow the seeds away, slowly",
    },
  },
  {
    name: "Balloon",
    file: "balloon",
    out: "OUT",
    say: {
      menu: ["Your tummy is a balloon:", "fill it up, then let it go."],
      in: "Fill your balloon tummy",
      out: "Let the air out, slowly",
    },
  },
  {
    name: "Volcano",
    file: "volcano",
    out: "AHHH",
    say: {
      menu: ["A big breath in: the volcano rumbles,", "then a loud Ahhh as it erupts!"],
      in: "Big breath in, it rumbles",
      out: "Ahhh! Let it all out",
    },
  },
  {
    name: "Candles",
    file: "candles",
    out: "BLOW",
    say: {
      menu: ["Breathe in to light the candles,", "then blow them out one by one."],
      in: "Breathe in, the candles light",
      out: "Blow them out, one by one",
    },
  },
  {
    name: "Pinwheel",
    file: "pinwheel",
    out: "BLOW",
    say: {
      menu: ["Breathe in, then blow long", "to keep the pinwheel spinning."],
      in: "Breathe in through your nose",
      out: "Blow long, keep it spinning",
    },
  },
  {
    name: "Bubbles",
    file: "bubbles",
    out: "BLOW",
    say: {
      menu: ["Breathe in, then blow slowly", "to make a big bubble."],
      in: "Breathe in, the wand is ready",
      out: "Blow slowly, a big bubble",
    },
  },
];

/** A pause settles the picture from the nearest eighth of the breath it cut short: sections si3_1 ... so5_7. */
export const SETTLE_STEPS = 8;
/** How long a settle section takes before the picture rests. */
export const SETTLE_MS = 1000;
/** How long the happy ending's opening takes before its loop (100 frames at 25 a second). */
export const PARTY_MS = 4000;

/** What the picture is doing, and so which section of its file plays. */
export type Look =
  | { readonly kind: "idle" }
  | { readonly kind: "ready" }
  | { readonly kind: "rest" }
  | { readonly kind: "breath"; readonly part: Part; readonly seconds: number }
  | { readonly kind: "settle"; readonly part: Part; readonly seconds: number; readonly step: number }
  | { readonly kind: "party" }
  | { readonly kind: "cheer" };

/** The section that draws a look, and whether it goes round. */
export function section(look: Look): { name: string; loop: boolean } {
  switch (look.kind) {
    case "idle":
    case "rest":
    case "cheer":
      return { name: look.kind, loop: true };
    case "ready":
    case "party":
      return { name: look.kind, loop: false };
    case "breath":
      return { name: `${look.part}${look.seconds}`, loop: false };
    case "settle":
      return { name: `s${look.part === "in" ? "i" : "o"}${look.seconds}_${look.step}`, loop: false };
  }
}

/**
 * The look a pause starts: a settle from the eighth of the breath nearest to `fraction` (0 to 1 of the part), or the
 * rest at once where the breath already stood there (the start of a breath in, the end of a breath out).
 */
export function settleLook(part: Part, seconds: number, fraction: number): Look {
  const step = Math.round(Math.min(1, Math.max(0, fraction)) * SETTLE_STEPS);
  if ((part === "in" && step === 0) || (part === "out" && step === SETTLE_STEPS)) return { kind: "rest" };
  return { kind: "settle", part, seconds, step };
}
