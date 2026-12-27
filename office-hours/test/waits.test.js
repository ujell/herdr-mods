// How agents wait for you.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { STAGES, Waits, long } from "../waits.js";

const MIN = 60000, NOW = 1e12;
const blocked = (since, address = "a") => ({ address, status: "blocked", since });

test("waves, then looks at the watch, then is fed up", () => {
  const w = new Waits(), a = blocked(NOW);
  assert.deepEqual([0, STAGES[0] - 1, STAGES[0], STAGES[1]].map((ms) => w.pose(a, NOW + ms)), ["wave", "wave", "watch", "bored"]);
});

test("tells when the next one loses patience", () => {
  const w = new Waits();
  assert.equal(w.look([blocked(NOW), blocked(NOW - 9 * MIN, "b")], NOW), MIN);
  assert.equal(w.look([blocked(NOW - 60 * MIN)], NOW), null);
  assert.equal(w.look([{ address: "a", status: "working", since: 0 }], NOW), null);
});

test("without a time, it's from when it was first seen waiting, and anew after work", () => {
  const w = new Waits(), a = blocked(null);
  w.look([a], NOW);
  assert.equal(w.waited(a, NOW + 3 * MIN), 3 * MIN);
  w.look([{ ...a, status: "working" }], NOW + 4 * MIN);
  w.look([a], NOW + 5 * MIN);
  assert.equal(w.waited(a, NOW + 6 * MIN), MIN);
});

test("another machine's clock may be ahead", () => assert.equal(new Waits().waited(blocked(NOW + 5000), NOW), 0));

test("tells a time in words", () => {
  assert.deepEqual([30000, MIN, 59 * MIN, 60 * MIN, 80 * MIN].map(long), ["under a minute", "1 min", "59 min", "1 h", "1 h 20 min"]);
});
