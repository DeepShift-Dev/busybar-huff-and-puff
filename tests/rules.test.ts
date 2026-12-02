// The app's rules, checked on Node alone (no BUSY Bar): npm test
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { CUE_FOR, SOUND_MS } from "../src/cues.ts";
import { DEFAULTS, parseConfig } from "../src/config.ts";
import { decode } from "../src/input.ts";
import type { Part } from "../src/pace.ts";
import { MINUTES, PACES, breathsIn, cycle, placeAt, spelled } from "../src/pace.ts";
import type { Look } from "../src/pictures.ts";
import { PARTY_MS, PICTURES, SETTLE_MS, SETTLE_STEPS, section, settleLook } from "../src/pictures.ts";
import {
  FIRST_SECOND,
  READY_LEAD_MS,
  READY_SECONDS,
  breathingSeconds,
  breathsTaken,
  firstBreathAt,
  isOver,
  readyCount,
} from "../src/session.ts";
import { FRESH, earnsStar, formatSaved, parseSaved, recordSession, weekStars, weekStart } from "../src/store.ts";

const gentle = PACES.gentle;
const FRAME_MS = 40;

/** A number or a tuple of numbers from tools/make_art.py, read from its source. */
function fromArtTool(name: string): number[] {
  const source = readFileSync(new URL("../tools/make_art.py", import.meta.url), "utf8");
  const match = new RegExp(`^${name} = \\(?([0-9., ]+)\\)?$`, "m").exec(source);
  assert.ok(match, `${name} in tools/make_art.py`);
  return match[1].split(",").filter((part) => part.trim() !== "").map(Number);
}

test("paces: a breath in, then a longer breath out, and no holds", () => {
  for (const pace of Object.values(PACES)) assert.ok(pace.out > pace.in, pace.name);
  assert.equal(cycle(gentle), 7);
  assert.equal(spelled(gentle), "Gentle: in 3 s, out 4 s");
  assert.equal(spelled(PACES.slower), "Slower: in 4 s, out 5 s");
  assert.equal(spelled(PACES.slowest), "Slowest: in 5 s, out 6 s");
});

test("a session is the whole number of breaths nearest to its minutes, and at least one", () => {
  assert.equal(breathsIn(gentle, 1), 9);
  assert.equal(breathsIn(gentle, 2), 17);
  assert.equal(breathsIn(gentle, 3), 26);
  assert.equal(breathsIn(PACES.slower, 2), 13);
  assert.equal(breathsIn(PACES.slowest, 1), 5);
  assert.equal(breathsIn(PACES.slowest, 3), 16);
  for (const pace of Object.values(PACES)) for (const m of MINUTES) assert.ok(breathsIn(pace, m) >= 1);
});

test("every second of a breath falls in the right part, with the right seconds left", () => {
  const at = (s: number): [Part, number, number, boolean] => {
    const place = placeAt(gentle, s);
    return [place.part, place.seconds, place.left, place.begins];
  };
  assert.deepEqual(at(0), ["in", 3, 3, true]);
  assert.deepEqual(at(2), ["in", 3, 1, false]);
  assert.deepEqual(at(3), ["out", 4, 4, true]);
  assert.deepEqual(at(6), ["out", 4, 1, false]);
  assert.deepEqual(at(7), ["in", 3, 3, true]);
  assert.deepEqual(at(7 * 20 + 4), ["out", 4, 3, false]);
});

test("Ready stands alone first, then counts 3, 2, 1", () => {
  const shown = [];
  for (let s = FIRST_SECOND; s < 0; s += 1) shown.push(readyCount(s));
  assert.deepEqual(shown, [0, 3, 2, 1]);
});

test("the breaths start on a whole second of the BUSY Bar's clock, after the lead and the count", () => {
  for (const now of [1_000_000_000, 1_000_000_001, 1_000_000_499, 1_000_000_999]) {
    for (const skew of [0, 250, -3000]) {
      const start = firstBreathAt(now, skew);
      assert.equal((start + skew) % 1000, 0);
      assert.ok(start - now >= READY_LEAD_MS + READY_SECONDS * 1000);
      assert.ok(start - now < READY_LEAD_MS + (READY_SECONDS + 1) * 1000);
    }
  }
});

test("breaths taken, the end, and the time spent breathing", () => {
  assert.equal(breathsTaken(gentle, 0, FIRST_SECOND), 0);
  assert.equal(breathsTaken(gentle, 0, 6), 0);
  assert.equal(breathsTaken(gentle, 0, 7), 1);
  assert.equal(breathsTaken(gentle, 2, 15), 4);
  assert.equal(isOver(gentle, 9, 0, 62), false);
  assert.equal(isOver(gentle, 9, 0, 63), true);
  assert.equal(isOver(gentle, 9, 3, 42), true);
  // A whole session breathes exactly its breaths; "Ready" never counts.
  assert.equal(breathingSeconds(gentle, 0, 63), 63);
  assert.equal(breathingSeconds(gentle, 3, 42), 63);
  assert.equal(breathingSeconds(gentle, 2, FIRST_SECOND), 14);
});

test("each look names its section: breaths by part and seconds, a pause's settle by its eighth", () => {
  assert.deepEqual(section({ kind: "idle" }), { name: "idle", loop: true });
  assert.deepEqual(section({ kind: "ready" }), { name: "ready", loop: false });
  assert.deepEqual(section({ kind: "rest" }), { name: "rest", loop: true });
  assert.deepEqual(section({ kind: "breath", part: "in", seconds: 3 }), { name: "in3", loop: false });
  assert.deepEqual(section({ kind: "breath", part: "out", seconds: 5 }), { name: "out5", loop: false });
  assert.deepEqual(section({ kind: "settle", part: "in", seconds: 3, step: 4 }), { name: "si3_4", loop: false });
  assert.deepEqual(section({ kind: "party" }), { name: "party", loop: false });
  assert.deepEqual(section({ kind: "cheer" }), { name: "cheer", loop: true });
});

test("a pause settles from the nearest eighth of the breath, or rests at once where a breath begins or ends", () => {
  assert.deepEqual(settleLook("in", 3, 0.04), { kind: "rest" });
  assert.deepEqual(settleLook("in", 3, 0.5), { kind: "settle", part: "in", seconds: 3, step: 4 });
  assert.deepEqual(settleLook("in", 3, 1), { kind: "settle", part: "in", seconds: 3, step: 8 });
  assert.deepEqual(settleLook("out", 4, 0), { kind: "settle", part: "out", seconds: 4, step: 0 });
  assert.deepEqual(settleLook("out", 4, 0.97), { kind: "rest" });
  assert.deepEqual(settleLook("out", 4, 1.5), { kind: "rest" });
});

test("the app's numbers match tools/make_art.py", () => {
  assert.deepEqual(fromArtTool("SETTLE_STEPS"), [SETTLE_STEPS]);
  assert.equal(fromArtTool("SETTLE_FRAMES")[0] * FRAME_MS, SETTLE_MS);
  // The party is one pass of the cheer's loop (LOOP in tools/art/pictures.py), and the app waits it out.
  assert.equal(100 * FRAME_MS, PARTY_MS);
  const ins = fromArtTool("IN_SECONDS");
  const outs = fromArtTool("OUT_SECONDS");
  for (const pace of Object.values(PACES)) {
    assert.ok(ins.includes(pace.in), `in${pace.in}`);
    assert.ok(outs.includes(pace.out), `out${pace.out}`);
  }
});

/** Every look the app can show for some pace. */
function everyLook(): Look[] {
  const looks: Look[] = [{ kind: "idle" }, { kind: "ready" }, { kind: "rest" }, { kind: "party" }, { kind: "cheer" }];
  for (const pace of Object.values(PACES)) {
    for (const [part, seconds] of [["in", pace.in], ["out", pace.out]] as const) {
      looks.push({ kind: "breath", part, seconds });
      for (let step = 0; step <= SETTLE_STEPS; step += 1) {
        const look = settleLook(part, seconds, step / SETTLE_STEPS);
        if (look.kind === "settle") looks.push(look);
      }
    }
  }
  return looks;
}

test("every picture's animation file holds every section the app can name", () => {
  for (const picture of PICTURES) {
    const file = readFileSync(new URL(`../src/animations/${picture.file}.anim`, import.meta.url)).toString("latin1");
    for (const look of everyLook()) {
      const { name } = section(look);
      assert.ok(file.includes(`${name}\u0000`) || file.includes(name), `${picture.file}: ${name}`);
    }
  }
});

test("each sound lasts as long as the app thinks it does", () => {
  for (const [sound, ms] of Object.entries(SOUND_MS)) {
    // 16-bit samples, one channel, 44100 a second (tools/make_sounds.py).
    const bytes = statSync(new URL(`../src/sounds/${sound}.snd`, import.meta.url)).size;
    assert.ok(Math.abs((bytes / 2 / 44100) * 1000 - ms) < 20, sound);
  }
  assert.deepEqual(CUE_FOR, { in: "in", out: "out" });
});

test("stars: one a day for a whole session or half of one, kept for this week and the last", () => {
  const monday = weekStart(20000);
  assert.equal((monday + 3) % 7, 0);
  assert.ok(monday <= 20000 && 20000 - monday < 7);
  assert.equal(earnsStar(9, 9, true), true);
  assert.equal(earnsStar(5, 9, false), true);
  assert.equal(earnsStar(4, 9, false), false);
  assert.equal(earnsStar(0, 9, true), false);

  let saved = recordSession(FRESH, monday + 1, 9, 9, true);
  saved = recordSession(saved, monday + 1, 9, 9, true);
  saved = recordSession(saved, monday + 3, 2, 17, false);
  assert.deepEqual(saved.stars, [monday + 1]);
  assert.equal(saved.sessions, 3);
  assert.equal(saved.breaths, 20);
  assert.deepEqual(weekStars(saved, monday + 4), [false, true, false, false, false, false, false]);
  // A new week starts with no stars; last week's are kept a week, then dropped.
  assert.deepEqual(weekStars(saved, monday + 7), [false, false, false, false, false, false, false]);
  saved = recordSession(saved, monday + 15, 17, 17, true);
  assert.deepEqual(saved.stars, [monday + 15]);
  // A session with no breath changes nothing.
  assert.equal(recordSession(saved, monday + 15, 0, 17, false), saved);
});

test("saved data: written and read back, and anything unexpected gives a fresh start", () => {
  const saved = { picture: 2, stars: [20001, 20003], sessions: 4, breaths: 61 };
  assert.deepEqual(parseSaved(formatSaved(saved)), saved);
  assert.deepEqual(parseSaved(null), FRESH);
  assert.deepEqual(parseSaved("{oops"), FRESH);
  assert.deepEqual(parseSaved("[1,2]"), FRESH);
  assert.deepEqual(parseSaved('{"picture":"Kite","stars":"x","sessions":-3}'), FRESH);
  assert.deepEqual(parseSaved('{"picture":"Candles","stars":[20003,20003,"20001",-1],"sessions":2.4}').stars, [20001, 20003]);
});

test("a control: the wheel turns either way; a button counts once, on a short or a held press", () => {
  assert.deepEqual(decode({ key: "encoder", action: "clockwise" }), { kind: "turn", delta: 1 });
  assert.deepEqual(decode({ key: "encoder", action: "counterclockwise" }), { kind: "turn", delta: -1 });
  for (const action of ["short", "long"]) {
    assert.deepEqual(decode({ key: "ok", action }), { kind: "ok" });
    assert.deepEqual(decode({ key: "start", action }), { kind: "start" });
    assert.deepEqual(decode({ key: "back", action }), { kind: "back" });
  }
  for (const action of ["press", "release", "repeat"]) assert.equal(decode({ key: "start", action }), null);
});

test("settings: the values the bar answers with, and anything unexpected gives the default", () => {
  assert.deepEqual(parseConfig({ minutes: "3", pace: "slowest", sounds: false, tips: "always" }), {
    minutes: 3,
    pace: "slowest",
    sounds: false,
    tipsAlways: true,
  });
  assert.deepEqual(parseConfig({}), DEFAULTS);
  assert.deepEqual(parseConfig({ minutes: "10", pace: "toString", tips: "never" }), DEFAULTS);
});

test("the settings file's defaults are the app's: 2 minutes at the Gentle pace, the quickest", () => {
  const file = JSON.parse(readFileSync(new URL("../src/appmeta/settings.json", import.meta.url), "utf8"));
  assert.equal(Number(file.fields.minutes.default), DEFAULTS.minutes);
  assert.equal(file.fields.pace.default, DEFAULTS.pace);
  assert.equal(DEFAULTS.pace, "gentle");
  assert.deepEqual([PACES.gentle.in, PACES.gentle.out], [3, 4]);
  const order = file.fields.pace.options.map((o: { value: string }) => o.value);
  assert.deepEqual(order, ["gentle", "slower", "slowest"]);
  assert.ok(PACES.gentle.in < PACES.slower.in && PACES.slower.in < PACES.slowest.in);
  assert.equal(file.fields.sounds.default, DEFAULTS.sounds);
  assert.equal(file.fields.tips.default === "always", DEFAULTS.tipsAlways);
});
