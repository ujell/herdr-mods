// Pushes, and agents that share a folder.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { GLARE_EVERY, cable, glaring, pushed, sharing, sideOf, tagLeft } from "../folders.js";

const at = (more) => ({ commit: "c1", branch: "main", upstream: true, ahead: 0, ...more });

test("a push leaves fewer commits to push, at the same commit", () => {
  assert.equal(pushed(at({ ahead: 2 }), at()), true);
  assert.equal(pushed(at({ upstream: false }), at()), true); // a branch's first
  assert.equal(pushed(at(), at()), false);
  assert.equal(pushed(at({ ahead: 1 }), at({ commit: "c0" })), false); // taken back
  assert.equal(pushed(at({ ahead: 1 }), at({ branch: "other" })), false);
  assert.equal(pushed(undefined, at()), false);
  assert.equal(pushed(at({ ahead: 1 }), undefined), false);
});

test("agents share a folder while at least two work there with changes", () => {
  const list = ["working", "blocked", "working", "idle"].map((status, i) => ({ address: `a${i}`, status }));
  const inOne = (changes) => (a) => ({ key: a.address === "a2" ? "other" : "one", changes });
  const [g, ...more] = sharing(list, inOne(3));
  assert.deepEqual([g.agents.map((a) => a.address), g.changes, more], [["a0", "a1"], 3, []]);
  assert.deepEqual(sharing(list, inOne(0)), []);
  assert.deepEqual(sharing(list, () => null), []);
});

test("the cable goes from the first desk to the last, a knot between each two", () => {
  assert.deepEqual(cable([90, 10, 50]), { from: 10, to: 90, plugs: [10, 50, 90], knots: [30, 70] });
});

test("the tag goes left of the knot when the cat sits right of it", () => {
  assert.deepEqual([10, 58, 110, undefined].map((cat) => tagLeft(47, cat)), [false, true, false, false]);
});

test("they glare at the nearest one, all in the same block", () => {
  assert.deepEqual([10, 50, 60].map((x, _, xs) => sideOf(x, xs)), ["r", "r", "l"]);
  assert.deepEqual([0, 11, 12, 12 * GLARE_EVERY].map((t) => glaring(t, 12)), [true, true, false, true]);
});
