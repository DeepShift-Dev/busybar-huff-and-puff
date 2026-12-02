// How a child breathes here: a breath in, then a breath out, with no holds, at one of three paces (a setting), for
// one to three minutes (a setting). Pure, so the rules can be tested away from the bar.

/** The two parts of a breath. */
export type Part = "in" | "out";

export type PaceName = "gentle" | "slower" | "slowest";

export interface Pace {
  readonly name: PaceName;
  /** As the back display writes it. */
  readonly label: string;
  /** The seconds of a breath in and of a breath out. */
  readonly in: number;
  readonly out: number;
}

// Every length used here needs its sections in the pictures' animation files: tools/make_art.py draws them, and a
// test checks that none is missing. The breath out is always the longer, which is what calms. Gentle is the
// quickest and the starting pace; each slower one adds a second to both parts. The names say the order at a glance.
export const PACES: Record<PaceName, Pace> = {
  gentle: { name: "gentle", label: "Gentle", in: 3, out: 4 },
  slower: { name: "slower", label: "Slower", in: 4, out: 5 },
  slowest: { name: "slowest", label: "Slowest", in: 5, out: 6 },
};

/** The session lengths the Minutes setting offers. */
export const MINUTES: readonly number[] = [1, 2, 3];

/** The seconds one whole breath takes. */
export function cycle(pace: Pace): number {
  return pace.in + pace.out;
}

/** How many whole breaths come nearest to this many minutes: a session always ends at the end of a breath out. */
export function breathsIn(pace: Pace, minutes: number): number {
  return Math.max(1, Math.round((minutes * 60) / cycle(pace)));
}

/** Where a breath stands this many whole seconds after it began. */
export interface Place {
  readonly part: Part;
  /** The seconds this part lasts in all, and the seconds it has left. */
  readonly seconds: number;
  readonly left: number;
  /** True in the first second of the part. */
  readonly begins: boolean;
}

export function placeAt(pace: Pace, second: number): Place {
  const s = ((second % cycle(pace)) + cycle(pace)) % cycle(pace);
  if (s < pace.in) return { part: "in", seconds: pace.in, left: pace.in - s, begins: s === 0 };
  return { part: "out", seconds: pace.out, left: pace.in + pace.out - s, begins: s === pace.in };
}

/** The pace in words for the back display: "Gentle: in 3 s, out 4 s". */
export function spelled(pace: Pace): string {
  return `${pace.label}: in ${pace.in} s, out ${pace.out} s`;
}
