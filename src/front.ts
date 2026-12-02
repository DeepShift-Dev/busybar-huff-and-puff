// The front display (72x16), for the child: the picture on the right (x 37 to 71), and on the left (x 1 to 35) one
// big word or two short lines. Control names are drawn in button blue.
import { BUTTON_BLUE, buttonLine, buttonPicture } from "./buttons.ts";
import { COLOR, text } from "./elements.ts";
import type { Card } from "./hints.ts";
import type { Part } from "./pace.ts";
import type { Look, Picture } from "./pictures.ts";
import { section } from "./pictures.ts";
import type { Element } from "./screen.ts";

/** Where the picture stands: its canvas is 35 x 16, drawn by tools/make_art.py (PICTURE_X there). */
export const PICTURE_X = 37;
/** The words' room is x 1 to 35, the picture's from 37; the big word is centred in that room. */
export const WORDS_X = 1;
export const WORDS_ROOM = 35;
const WORDS_MID_X = WORDS_X + Math.floor(WORDS_ROOM / 2);
/** The two lines: small text set at these y values sits 1 px inside the top and bottom edges. */
const TOP_Y = -1;
const BOTTOM_Y = 17;
/** Big capitals (large and extra_large) start 2 px below y: at 1 they stand on rows 3 to 12, in the middle. */
const BIG_Y = 1;
/** Where the words of a tip card begin, right of the button's picture. */
const CARD_X = 15;

/** The picture, playing the section of its file that the look names. */
export function pictureElement(picture: Picture, look: Look): Element {
  const { name, loop } = section(look);
  const path = `animations/${picture.file}.anim`;
  return { id: "pic", type: "animation", path, loop, section: name, x: PICTURE_X, y: 0, align: "top_left" };
}

/** The menu: the picture moving gently, its name, and "Start" in button blue: the button that begins. */
export function menuFront(picture: Picture): Element[] {
  return [
    pictureElement(picture, { kind: "idle" }),
    text({ id: "top", text: picture.name, x: WORDS_X, y: TOP_Y }),
    text({ id: "low", text: "Start", color: BUTTON_BLUE, x: WORDS_X, y: BOTTOM_Y, align: "bottom_left" }),
  ];
}

/** What a session's words say: a part of the breath, "Ready" (with its count), or "Paused". */
export type Words = Part | "ready" | "paused";

export interface SessionView {
  readonly look: Look;
  readonly words: Words;
  /** Ready's count: 3, 2, 1, or 0 before it. */
  readonly left: number;
  /** For a moment after OK or the wheel: which breath this is, for the grown-up. */
  readonly peek: { readonly breath: number; readonly of: number } | null;
}

/** The big word for a part of the breath: IN, then the picture's own word for the breath out. */
function bigWord(picture: Picture, part: Part): { text: string; color: string } {
  return part === "in" ? { text: "IN", color: COLOR.in } : { text: picture.out, color: COLOR.out };
}

function big(value: string, color: string, font: "large" | "extra_large" = "extra_large"): Element {
  return text({ id: "word", text: value, font, color, x: WORDS_MID_X, y: BIG_Y, align: "top_mid" });
}

/**
 * A session: the picture breathing, and IN or the picture's word for the breath out (OUT, BLOW, AHHH) in big capitals;
 * "Ready" and its 3, 2, 1 before the breaths.
 */
export function breathingFront(picture: Picture, view: SessionView): Element[] {
  const frame = [pictureElement(picture, view.look)];
  if (view.peek !== null) {
    frame.push(
      text({ id: "top", text: `Breath ${view.peek.breath}`, color: COLOR.soft, x: WORDS_X, y: TOP_Y }),
      text({ id: "low", text: `of ${view.peek.of}`, color: COLOR.soft, x: WORDS_X, y: BOTTOM_Y, align: "bottom_left" }),
    );
    return frame;
  }
  switch (view.words) {
    case "paused":
      frame.push(
        text({ id: "top", text: "Paused", color: COLOR.soft, x: WORDS_X, y: TOP_Y }),
        text({ id: "low", text: "Start", color: BUTTON_BLUE, x: WORDS_X, y: BOTTOM_Y, align: "bottom_left" }),
      );
      break;
    case "ready":
      frame.push(view.left > 0 ? big(String(view.left), COLOR.white) : big("Ready", COLOR.soft, "large"));
      break;
    default: {
      const word = bigWord(picture, view.words);
      frame.push(big(word.text, word.color));
    }
  }
  return frame;
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

export interface Summary {
  /** Whole breaths taken. */
  readonly breaths: number;
  /** True when the session ran to its end; false when Back ended it early. */
  readonly whole: boolean;
  /** True when it earned today's star. */
  readonly star: boolean;
}

/**
 * The happy ending: the picture's party, and the breaths taken. Now and then (`asksAgain`) the words ask "Again?"
 * above "Start", the button that does it.
 */
export function doneFront(picture: Picture, look: Look, s: Summary, asksAgain: boolean): Element[] {
  const frame = [pictureElement(picture, look)];
  if (asksAgain) {
    frame.push(
      text({ id: "top", text: "Again?", x: WORDS_X, y: TOP_Y }),
      text({ id: "low", text: "Start", color: BUTTON_BLUE, x: WORDS_X, y: BOTTOM_Y, align: "bottom_left" }),
    );
  } else {
    frame.push(
      text({ id: "top", text: s.whole ? "You did it!" : "Well done!", x: WORDS_X, y: TOP_Y }),
      text({
        id: "low",
        text: plural(s.breaths, "breath", "breaths"),
        color: COLOR.soft,
        x: WORDS_X,
        y: BOTTOM_Y,
        align: "bottom_left",
      }),
    );
  }
  return frame;
}

/** A tip card: a picture of the button in the corner on the left, the control beside it, what it does below. */
export function hintFront(card: Card): Element[] {
  return [
    buttonPicture(card.button),
    ...buttonLine("h0", card.control, COLOR.white, CARD_X, TOP_Y, "top_left"),
    ...buttonLine("h1", card.effect, COLOR.soft, CARD_X, BOTTOM_Y, "bottom_left"),
  ];
}
