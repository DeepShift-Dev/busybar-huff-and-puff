// The sounds: which one goes with each part of a breath, and how long each lasts (the lengths tools/make_sounds.py
// prints; tests/rules.test.ts checks them against the files).
import type { Part } from "./pace.ts";

/** in: a soft rising whoo; out: a falling one; tick: Ready's 3, 2, 1; done: the happy ending's tune. */
export type Sound = "in" | "out" | "tick" | "done";

export const SOUND_MS: Record<Sound, number> = { in: 620, out: 760, tick: 90, done: 1700 };

export const CUE_FOR: Record<Part, Sound> = { in: "in", out: "out" };
