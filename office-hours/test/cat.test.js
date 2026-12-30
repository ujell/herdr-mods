import test from "node:test";
import assert from "node:assert/strict";
import { CAT_MS, goalOf, legsTo, samePlace } from "../cat.js";

const BED = { x: null, on: "bed" }, floor = (x) => ({ x, on: null }), rack = (x) => ({ x, on: "rack" });
const places = (was, to, way) => legsTo(was, to, way).map(({ x, on }) => ({ x, on }));

test("runs along the corridor, and hops up and down at its ends", () => {
  assert.deepEqual(places(floor(20), floor(90), 70), [floor(90)]);
  assert.deepEqual(places(floor(20), rack(90), 70), [floor(90), rack(90)]);
  assert.deepEqual(places(rack(90), BED, 200), [floor(90), floor(null), BED]);
  assert.deepEqual(places(BED, rack(90), -200), [floor(null), floor(90), rack(90)]);
  assert.ok(legsTo(floor(0), floor(9000), 9000)[0].dur <= CAT_MS);
});

test("only hops when it's there already", () => {
  assert.deepEqual(places(floor(90), rack(90), 0), [rack(90)]);
  assert.deepEqual(places(rack(90), floor(90), 0), [floor(90)]);
});

test("leaps between racks side by side, not across the office", () => {
  assert.deepEqual(places(rack(90), rack(104), 14), [rack(104)]);
  assert.deepEqual(places(rack(90), rack(62), -28), [rack(62)]);
  assert.deepEqual(places(rack(90), rack(290), 200), [floor(90), floor(290), rack(290)]);
});

test("every way ends where it should", () => {
  const all = [BED, floor(null), floor(20), floor(90), rack(20), rack(90)];
  for (const was of all) for (const to of all) if (!samePlace(was, to)) assert.ok(samePlace(legsTo(was, to, 50).at(-1), to));
});

test("goes to bed after a moment, or sleeps where it is", () => {
  const there = () => true, gone = () => false;
  assert.deepEqual(goalOf(BED, rack(90), true, there), { to: rack(90), now: true });
  assert.deepEqual(goalOf(rack(90), null, true, there), { to: BED, now: false });
  assert.deepEqual(goalOf(rack(90), null, false, there).to, rack(90));
  // The rack below it is gone.
  assert.deepEqual(goalOf(rack(90), null, true, gone), { to: BED, now: true });
  assert.deepEqual(goalOf(rack(90), null, false, gone).to, floor(90));
  assert.deepEqual(goalOf(floor(90), null, false, gone).to, floor(90));
});
