// What the whiteboard counts.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Watcher, dayOf, midnight, record, short, totals, withCommits } from "../today.js";

const MIN = 60000, NOON = new Date(2026, 5, 10, 12).getTime(), START = midnight(NOON);
const agent = (status, since, address = "a", space = "s1") => ({ address, space, status, since });
const watch = (...looks) => {
  const w = new Watcher();
  return looks.reduce((rec, list) => w.look(list, rec, NOON), record(null, NOON));
};

test("counts a turn when it ends, once, also when you look at it", () => {
  const rec = watch([agent("working", NOON - 9 * MIN)], [agent("done", NOON - MIN)], [agent("idle", NOON - MIN)]);
  assert.deepEqual(rec.done, { s1: 1 });
});

test("an agent that was idle when the office opened didn't finish anything", () => {
  assert.deepEqual(watch([agent("idle", NOON)], [agent("idle", NOON)]).done, {});
});

test("two offices on one board count a turn and a wait once", () => {
  const one = new Watcher(), two = new Watcher();
  let rec = record(null, NOON);
  for (const list of [[agent("blocked", NOON - 9 * MIN)], [agent("done", NOON - 4 * MIN)]]) {
    rec = one.look(list, rec, NOON);
    const same = two.look(list, rec, NOON);
    assert.equal(same, rec);
  }
  assert.deepEqual([rec.done, rec.waited], [{ s1: 1 }, { s1: 5 * MIN }]);
});

test("a wait counts from midnight on, and one that goes on counts too", () => {
  const rec = watch([agent("blocked", START - 60 * MIN)], [agent("working", START + 10 * MIN)]);
  assert.deepEqual(rec.waited, { s1: 10 * MIN });
  const t = totals(rec, [{ space: "s2", since: NOON - 5 * MIN }], NOON);
  assert.equal(t.waited, 15 * MIN);
  assert.deepEqual(t.spaces.map((s) => s.space).sort(), ["s1", "s2"]);
});

test("the board is the same one while nothing happens, and clean the next day", () => {
  const rec = watch([agent("working", NOON - MIN)], [agent("done", NOON)]);
  assert.equal(record(rec, NOON + MIN), rec);
  const next = record(rec, NOON + 24 * 60 * MIN);
  assert.deepEqual([next.day, next.done], ["2026-06-11", {}]);
  assert.equal(dayOf(NOON), "2026-06-10");
});

test("a commit counts once, whichever folder it was seen in", () => {
  const rec = withCommits(record(null, NOON), "s1", ["x", "y"]);
  assert.equal(withCommits(rec, "s2", ["y"]), rec);
  assert.deepEqual(totals(withCommits(rec, "s2", ["y", "z"]), [], NOON).spaces.map((s) => [s.space, s.commits]), [["s1", 2], ["s2", 1]]);
});

test("writes times short enough for the board", () => {
  assert.deepEqual([0, 23, 60, 80, 65, 12 * 60 + 5].map((m) => short(m * MIN)), ["0m", "23m", "1h", "1h20", "1h05", "12h"]);
});
