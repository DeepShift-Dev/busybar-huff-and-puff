// The rules all the apps share, as Huff and Puff keeps them: the tips, a session cut off from outside, and skipping
// "Ready".
// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS, TURN_GUARD_MS, createHints } from "../src/hints.ts";
import { SKIP_LEAD_MS, skippedBreathAt } from "../src/session.ts";
import { parseOpen } from "../src/store.ts";

/** Tips on a clock the test moves by hand; `seen` counts how often they were marked seen. */
function tips(t: { after(run: () => void): void }) {
  let clock = 1000;
  const counts = { seen: 0, changed: 0 };
  const hints = createHints(
    () => counts.changed++,
    () => counts.seen++,
    () => clock,
  );
  t.after(() => hints.stop());
  return { hints, counts, pass: (ms: number) => (clock += ms) };
}

test("each control moves the tips on one card and does nothing else; the last card marks them seen", (t) => {
  const { hints, counts, pass } = tips(t);
  hints.start();
  assert.deepEqual(hints.card, CARDS[0]);
  for (let i = 1; i < CARDS.length; i++) {
    pass(TURN_GUARD_MS);
    hints.step(true);
    assert.deepEqual(hints.card, CARDS[i]);
  }
  assert.equal(counts.seen, 0);
  hints.step(false);
  assert.equal(hints.card, null);
  assert.equal(counts.seen, 1);
});

test("the rest of one wheel turn does not skip a card", (t) => {
  const { hints, pass } = tips(t);
  hints.start();
  pass(TURN_GUARD_MS);
  hints.step(true);
  hints.step(true);
  hints.step(true);
  assert.deepEqual(hints.card, CARDS[1]);
  // A button is never held back by the guard.
  hints.step(false);
  assert.deepEqual(hints.card, CARDS[2]);
});

test("Back puts the tips away and marks them seen; leaving the app partway does not", (t) => {
  const backed = tips(t);
  backed.hints.start();
  backed.hints.end();
  assert.equal(backed.hints.card, null);
  assert.equal(backed.counts.seen, 1);

  const left = tips(t);
  left.hints.start();
  left.hints.stop();
  assert.equal(left.hints.card, null);
  assert.equal(left.counts.seen, 0);
});

test("a cut-off session's note: breaths, planned breaths and day", () => {
  assert.deepEqual(parseOpen("6/11/20000"), { taken: 6, planned: 11, day: 20000 });
  assert.deepEqual(parseOpen("3"), { taken: 3, planned: 0, day: 0 });
  assert.deepEqual(parseOpen(null), { taken: 0, planned: 0, day: 0 });
  assert.deepEqual(parseOpen("x/y"), { taken: 0, planned: 0, day: 0 });
});

test("Start during Ready: the breaths begin on the next whole second of the bar's clock, after a short lead", () => {
  for (const skew of [0, 250, -730, 2999]) {
    for (const now of [1_000_000, 1_000_123, 1_000_599, 1_000_600, 1_000_999]) {
      const at = skippedBreathAt(now, skew);
      assert.equal((at + skew) % 1000, 0, `${now} ${skew}`);
      assert.ok(at - now >= SKIP_LEAD_MS && at - now < SKIP_LEAD_MS + 1000, `${now} ${skew}`);
    }
  }
});
