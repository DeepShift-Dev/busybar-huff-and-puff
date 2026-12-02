// The two displays, checked on Node alone: every text fits its room in the BUSY Bar's own letter widths, control
// names are blue, and the help lines follow the format all the apps share. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { HELP, breathingBack, doneBack, hintBack, menuBack, weekRows } from "../src/back.ts";
import { BUTTON_BLUE, advance } from "../src/buttons.ts";
import { PICTURE_X, WORDS_ROOM, WORDS_X, breathingFront, doneFront, hintFront, menuFront } from "../src/front.ts";
import type { SessionView } from "../src/front.ts";
import { CARDS } from "../src/hints.ts";
import { MINUTES, PACES, breathsIn, spelled } from "../src/pace.ts";
import { PICTURES } from "../src/pictures.ts";
import { FRESH } from "../src/store.ts";
import type { Element } from "../src/screen.ts";
import { widthIn } from "./fonts.ts";

type Text = Element & { text: string; color: string; font: string; x: number; y: number; display?: string };

const texts = (frame: Element[]): Text[] => frame.filter((e) => e.type === "text") as Text[];
const front = (frame: Element[]): Text[] => texts(frame).filter((e) => e.display !== "back");
const back = (frame: Element[]): Text[] => texts(frame).filter((e) => e.display === "back");

/** The most breaths any session can have. */
const MOST = Math.max(...Object.values(PACES).flatMap((pace) => MINUTES.map((m) => breathsIn(pace, m))));

const view = (over: Partial<SessionView>): SessionView => ({
  look: { kind: "breath", part: "in", seconds: 3 },
  words: "in",
  left: 0,
  peek: null,
  ...over,
});

/** Every front frame the app can show, with the longest values. */
function frontFrames(): Element[][] {
  const frames: Element[][] = [];
  for (const picture of PICTURES) {
    frames.push(menuFront(picture));
    for (const words of ["in", "out", "paused"] as const) frames.push(breathingFront(picture, view({ words })));
    for (const left of [0, 1, 2, 3]) frames.push(breathingFront(picture, view({ words: "ready", left })));
    frames.push(breathingFront(picture, view({ peek: { breath: MOST, of: MOST } })));
    for (const whole of [true, false]) {
      for (const asks of [true, false]) {
        frames.push(doneFront(picture, { kind: "cheer" }, { breaths: MOST, whole, star: whole }, asks));
      }
    }
  }
  return frames;
}

test("the words on the left of the front stay in their room (x 1 to 35), clear of the picture", () => {
  assert.equal(WORDS_X + WORDS_ROOM + 1, PICTURE_X);
  for (const frame of frontFrames()) {
    for (const t of front(frame)) {
      const width = widthIn(t.font, t.text);
      const left = t.align === "top_mid" ? t.x - Math.floor(width / 2) : t.x;
      assert.ok(left >= WORDS_X && left + width <= WORDS_X + WORDS_ROOM, `"${t.text}" (${t.font}) is ${width} px`);
    }
  }
});

test("during a session one big word, IN or OUT, unless the breath count is shown for a moment", () => {
  const picture = PICTURES.find((p) => p.name === "Balloon") ?? PICTURES[0];
  const words = (v: SessionView) => front(breathingFront(picture, v)).map((t) => [t.text, t.font]);
  assert.deepEqual(words(view({ words: "in" })), [["IN", "extra_large"]]);
  assert.deepEqual(words(view({ words: "out" })), [["OUT", "extra_large"]]);
  assert.deepEqual(words(view({ words: "ready", left: 0 })), [["Ready", "large"]]);
  assert.deepEqual(words(view({ words: "ready", left: 2 })), [["2", "extra_large"]]);
  assert.deepEqual(words(view({ peek: { breath: 3, of: 17 } })), [["Breath 3", "small"], ["of 17", "small"]]);
});

test("each screen that waits for a press names Start in button blue", () => {
  const isStart = (t: Text) => t.text === "Start" && t.color === BUTTON_BLUE;
  for (const picture of PICTURES) {
    assert.ok(front(menuFront(picture)).some(isStart), picture.name);
    assert.ok(front(breathingFront(picture, view({ words: "paused" }))).some(isStart), picture.name);
    assert.ok(front(doneFront(picture, { kind: "party" }, { breaths: 9, whole: true, star: true }, true)).some(isStart));
  }
});

/** The text parts of a frame on one line (ids `id`, `id_1`...), left to right. */
const partsOf = (frame: Element[], id: string) =>
  front(frame)
    .filter((e) => e.id === id || e.id.startsWith(`${id}_`))
    .sort((a, b) => a.x - b.x);

test("every tip card pictures its button, fits the 56 px beside it, and names its control in button blue", () => {
  for (const card of CARDS) {
    const frame = hintFront(card);
    assert.ok(frame.some((e) => e.type === "xpmbitmap"), card.control);
    for (const [id, value, color] of [["h0", card.control, "#FFFFFFFF"], ["h1", card.effect, "#FFFFFFB0"]] as const) {
      assert.ok(widthIn("small", value) <= 56, `"${value}" is ${widthIn("small", value)} px`);
      const parts = partsOf(frame, id);
      assert.equal(parts.map((p) => p.text).join("").replace(/ /g, ""), value.replace(/ /g, ""));
      for (const part of parts) {
        const control = /^(Hold Start|Hold OK|Start\/Pause|Start|OK|Back|Turn)$/.test(part.text);
        assert.equal(part.color, control ? BUTTON_BLUE : color, `"${part.text}" in "${value}"`);
        assert.equal(part.x, parts[0].x + advance(value.slice(0, value.indexOf(part.text))), `"${part.text}"`);
      }
    }
    assert.ok(partsOf(frame, "h0").some((p) => p.color === BUTTON_BLUE), card.control);
  }
});

test("the button words' width table matches the bar's small font", () => {
  for (let code = 32; code <= 126; code++) {
    const letter = String.fromCharCode(code);
    assert.equal(advance(letter) - 1, widthIn("small", letter), `"${letter}"`);
  }
});

const week = { stars: [true, false, true, false, false, false, false], today: 2 };

/** Every back frame the app can show, with the longest values. */
function backFrames(): Element[][] {
  const frames: Element[][] = [hintBack()];
  for (const picture of PICTURES) {
    for (const pace of Object.values(PACES)) {
      for (const minutes of MINUTES) frames.push(menuBack(picture, pace, minutes, breathsIn(pace, minutes), week));
    }
    for (const part of ["in", "out", null] as const) {
      for (const paused of [false, true]) {
        const progress = {
          picture,
          part,
          breath: MOST,
          of: MOST,
          taken: MOST - 1,
          due: paused ? 0 : 2_000_000_000,
          left: 180,
          paused,
          ready: part === null && !paused,
          clockEpoch: 1,
        };
        frames.push(breathingBack(progress, 3));
      }
    }
    for (const [whole, star] of [[true, true], [false, true], [false, false]]) {
      frames.push(doneBack(picture, { breaths: MOST, whole, star }, 179, 1234, week));
    }
  }
  return frames;
}

test("every line of the back display fits between its margin and the status bar", () => {
  for (const frame of backFrames()) {
    const lines = back(frame);
    for (const t of lines) {
      const width = widthIn(t.font, t.text);
      const left = t.align === "top_right" ? t.x - width : t.x;
      assert.ok(left >= 4 && left + width <= 144, `"${t.text}" is ${width} px`);
    }
    // The title and the word on its right never meet.
    const name = lines.find((t) => t.id === "b_name");
    const side = lines.find((t) => t.id === "b_side");
    if (name && side) assert.ok(4 + widthIn("bold", name.text) + 6 <= 144 - widthIn("bold", side.text), name.text);
  }
});

test("the back display never uses the tiny font", () => {
  for (const frame of backFrames()) for (const t of back(frame)) assert.notEqual(t.font, "tiny", t.text);
});

test("the week's stars: seven slots with their days' letters, beside their label and inside the display", () => {
  const rows = weekRows(week.stars, week.today);
  assert.equal(rows.length, 11);
  assert.equal(rows[0].length, 7 * 5 + 6 * 5);
  assert.ok(60 + rows[0].length <= 144);
  assert.ok(4 + widthIn("small", "THIS WEEK") + 6 <= 60);
  // The picture (from row 49) ends with free rows before the first help line (rows 64 to 68).
  assert.ok(49 + rows.length <= 61);
  // A filled star where a day earned one, a dot where not; today's letter brighter.
  assert.equal(rows[2].slice(0, 5), "#####");
  assert.equal(rows[2].slice(10, 15), "..+..");
  assert.ok(rows.slice(6).join("").includes("t") && rows.slice(6).join("").includes("l"));
});

test("every help line is in the shared format: Start first, then OK, the wheel, holds, and Back always last", () => {
  const order = ["START", "OK", "TURN", "HOLD", "BACK"];
  for (const [screen, lines] of Object.entries(HELP)) {
    const pairs = lines.flatMap((line) => line.split("   "));
    for (const pair of pairs) assert.match(pair, /^[A-Z]+: [A-Z][A-Z ]*[A-Z]$/, `${screen}: "${pair}"`);
    const controls = pairs.map((pair) => order.indexOf(pair.split(":")[0].split(" ")[0]));
    assert.ok(!controls.includes(-1), screen);
    assert.deepEqual(controls, [...controls].sort((a, b) => a - b), `${screen}: in order`);
    assert.ok(lines[1].includes("BACK: "), `${screen}: Back is named`);
  }
});

test("the plan on the menu's back spells the pace and the breaths", () => {
  const lines = back(menuBack(PICTURES[1], PACES.gentle, 2, 17, week)).map((t) => t.text);
  assert.ok(lines.includes(`${spelled(PACES.gentle)}, 17 breaths`));
  assert.ok(lines.includes("2 min"));
  assert.ok(lines.includes(PICTURES[1].say.menu[0]));
});

test("the breath out's word: OUT for the balloon, BLOW for what is blown, AHHH for the volcano", () => {
  const word = (name: string) => {
    const picture = PICTURES.find((p) => p.name === name);
    assert.ok(picture, name);
    return front(breathingFront(picture, view({ words: "out" })))[0].text;
  };
  assert.equal(word("Balloon"), "OUT");
  assert.equal(word("Volcano"), "AHHH");
  for (const name of ["Candles", "Dandelion", "Pinwheel", "Bubbles"]) assert.equal(word(name), "BLOW", name);
});

test("the dandelion comes first: the first launch and the menu start on it", () => {
  assert.equal(PICTURES[0].name, "Dandelion");
  assert.equal(PICTURES[FRESH.picture].name, "Dandelion");
  assert.equal(front(menuFront(PICTURES[FRESH.picture]))[0].text, "Dandelion");
});
