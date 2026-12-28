// Agents wait at their desk until you've checked on them.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { Checks, LOOK_MS } from "../checks.js";

const NOW = 1e12;
const agent = (status, since = NOW, address = "box/t1") => ({ address, status, since });

test("waits when its turn ends, also when Herdr says at once that it was seen", () => {
  for (const status of ["done", "idle"]) {
    const c = new Checks(), a = agent(status);
    c.look([agent("working", 1)], null, null, NOW);
    c.look([a], null, null, NOW);
    assert.equal(c.waiting(a), true, status);
  }
});

test("still waits when another Herdr, or a look at its neighbour, made it idle", () => {
  const c = new Checks(), a = agent("idle");
  c.look([agent("done")], null, null, NOW);
  c.look([a], "box/t2", null, NOW + 1);
  c.look([a], "box/t2", null, NOW + 60000);
  assert.equal(c.waiting(a), true);
});

test("goes once you've looked at it for a moment, not when passing by", () => {
  const c = new Checks(), a = agent("idle");
  c.look([agent("done")], null, null, NOW);
  assert.equal(c.look([a], a.address, null, NOW), LOOK_MS);
  assert.equal(c.look([a], null, null, NOW + 1000), null);
  assert.equal(c.look([a], a.address, null, NOW + LOOK_MS), LOOK_MS);
  assert.equal(c.waiting(a), true);
  c.look([a], a.address, null, NOW + 2 * LOOK_MS);
  assert.equal(c.waiting(a), false);
});

test("one that was idle all along doesn't wait", () => {
  const c = new Checks(), a = agent("idle");
  c.look([a], null, null, NOW);
  assert.equal(c.waiting(a), false);
});

test("waits again after its next turn", () => {
  const c = new Checks(), a = agent("idle"), later = agent("idle", NOW + 9e4);
  c.look([agent("done")], a.address, null, NOW);
  c.look([a], a.address, null, NOW + LOOK_MS);
  assert.equal(c.waiting(a), false);
  c.look([agent("working", NOW + 8e4)], null, null, NOW + 8e4);
  c.look([later], null, null, NOW + 9e4);
  assert.equal(c.waiting(later), true);
});

test("a restart keeps who waits, and a look in one window counts in the other", () => {
  const one = new Checks(), a = agent("idle");
  one.look([agent("done")], null, null, NOW);
  const kept = one.save([a], null, NOW);
  assert.equal(one.save([a], kept, NOW), null);
  const two = new Checks();
  two.look([a], a.address, kept, NOW);
  assert.equal(two.waiting(a), true);
  two.look([a], a.address, kept, NOW + LOOK_MS);
  const looked = two.save([a], kept, NOW + LOOK_MS);
  one.look([a], null, looked, NOW + LOOK_MS);
  assert.equal(one.waiting(a), false);
  assert.equal(one.save([a], looked, NOW + LOOK_MS), null);
});

test("with a shell left running, a look counts for its turn only, though `since` stays", () => {
  const c = new Checks(), one = { ...agent("done"), turn: 1 }, two = { ...agent("done"), turn: 2 };
  c.look([one], one.address, null, NOW);
  c.look([one], one.address, null, NOW + LOOK_MS);
  const kept = c.save([one], null, NOW + LOOK_MS);
  assert.equal(c.save([one], kept, NOW + LOOK_MS), null);
  const restarted = new Checks();
  restarted.look([one], null, kept, NOW + 5000);
  assert.equal(restarted.waiting(one), false);
  c.look([agent("working")], null, kept, NOW + 6000);
  c.look([two], null, kept, NOW + 7000);
  assert.equal(c.waiting(two), true);
  assert.deepEqual(c.save([two], kept, NOW + 7000)[two.address], { since: NOW, turn: 2, looked: false });
});

test("doesn't wait again when the shell it left ends", () => {
  const c = new Checks(), a = { ...agent("done"), turn: 1 }, ended = agent("done", NOW + 9e4);
  c.look([a], a.address, null, NOW);
  c.look([a], a.address, null, NOW + LOOK_MS);
  c.look([ended], null, null, NOW + 9e4);
  assert.equal(c.waiting(ended), false);
});

test("keeps those of a machine that is off, for a week", () => {
  const c = new Checks(), kept = { "box/t1": { since: NOW, looked: false } };
  assert.equal(c.save([], kept, NOW + 60000), null);
  assert.deepEqual(c.save([], kept, NOW + 8 * 24 * 3600e3), {});
});
