import test from "node:test";
import assert from "node:assert/strict";
import { SIZE } from "../assets.js";
import { GONE_MS, awaySince, howLong, nextGone, offline } from "../away.js";

const host = (name, layout) => ({ name, layout });
const DAY = 24 * 60 * 60 * 1000;

test("keeps since when a machine can't be reached, until it's ready again", () => {
  const down = [host(null, "ready"), host("build-box", "unavailable"), host("gpu-box", "ready")];
  const kept = awaySince(down, undefined, 1000);
  assert.deepEqual(kept, { "build-box": 1000 });
  assert.equal(awaySince(down, kept, 5000), null);
  assert.equal(awaySince([host("build-box", "loading")], kept, 5000), null); // Herdr tries again
  assert.deepEqual(awaySince([host("build-box", "ready")], kept, 5000), {});
  assert.equal(awaySince([], kept, 5000), null); // not listed yet after a start
  assert.deepEqual(awaySince([], kept, 1000 + 31 * DAY), {});
});

test("tells who is offline and when the next office goes", () => {
  const now = 100 * 60000, since = offline([host(null, "ready"), host("a", "unavailable"), host("b", "loading"), host("c", "loading"), host("d", "unavailable")], { a: now - GONE_MS, b: now - 60000 }, now);
  assert.deepEqual([...since], [["a", now - GONE_MS], ["b", now - 60000], ["d", now]]); // c only starts
  assert.equal(nextGone(since, now), GONE_MS - 60000);
  assert.equal(nextGone(new Map([["a", now - GONE_MS]]), now), null);
  assert.deepEqual([0, 20 * 60000, 3 * 3600000, 3 * DAY].map(howLong), ["1 min", "20 min", "3 h", "3 days"]);
  assert.ok(SIZE.dish);
});
