// The palette and the few kinds of element the app draws, built in one place so both displays use them alike.
import type { Element } from "./screen.ts";

/** A few colours, each with one meaning. The pictures' own colours are drawn into their animation files. */
export const COLOR = {
  white: "#FFFFFFFF",
  soft: "#FFFFFFB0",
  dim: "#FFFFFF70",
  faint: "#FFFFFF38",
  /** Breathing in: a fresh green. */
  in: "#5CE6B4FF",
  /** Breathing out: a soft blue. */
  out: "#7CAEFFFF",
} as const;

export type Font = "small" | "bold" | "large" | "extra_large";
export type Align = "top_left" | "top_mid" | "top_right" | "bottom_left" | "bottom_mid" | "bottom_right";

export interface TextSpec {
  readonly id: string;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly align?: Align;
  readonly font?: Font;
  readonly color?: string;
  /** On the back display instead of the front. */
  readonly back?: boolean;
}

export function text(spec: TextSpec): Element {
  const base = {
    id: spec.id,
    type: "text" as const,
    text: spec.text,
    font: spec.font ?? "small",
    color: spec.color ?? COLOR.white,
    x: spec.x,
    y: spec.y,
    align: spec.align ?? "top_left",
  };
  // On the front, text stands above the picture.
  return spec.back ? { ...base, display: "back" } : { ...base, z_index: 1 };
}

/** A solid rectangle on the back display; with `outline`, only its border. */
export function box(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  outline = false,
): Element {
  return {
    id,
    type: "rectangle",
    display: "back",
    x,
    y,
    width,
    height,
    fill: outline ? "none" : "solid",
    fill_colors: [color],
    border_width: outline ? 1 : 0,
    border_color: color,
    align: "top_left",
  };
}

/** A small picture from rows of letters, one colour per letter and "." clear: one xpmbitmap element. */
export function bitmap(
  id: string,
  rows: readonly string[],
  colors: Record<string, string>,
  x: number,
  y: number,
  back = false,
): Element {
  const letters = Object.keys(colors);
  const data = [
    "! XPM2",
    `${rows[0].length} ${rows.length} ${letters.length + 1} 1`,
    ". c none",
    ...letters.map((letter) => `${letter} c ${colors[letter]}`),
    ...rows,
  ].join("\n");
  const element = { id, type: "xpmbitmap" as const, data, x, y, align: "top_left" as const };
  return back ? { ...element, display: "back" } : element;
}
