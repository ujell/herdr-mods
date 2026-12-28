// What Claude Code has running, as its agent shows it.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { leftWaiting, outOfQuota, settled, withTasks } from "../claude.js";
import { claudeTasks } from "../../ujell-core/claude.js";

const label = (kind, title) => JSON.stringify({ kind, title });
const server = { "claude.task.s.a": label("shell", "Dev server") };
const shell = claudeTasks(server), both = claudeTasks({ ...server, "claude.task.s.b": label("subagent", "Find it") });
const claude = { address: "host/t1", app: "claude-code", status: "idle" };

test("an agent whose turn ended waits at its desk for a subagent, not for a server", () => {
  const waits = withTasks(claude, both);
  assert.deepEqual([waits.status, waits.waiting, waits.task, waits.subagents.length], ["working", true, "Find it", 1]);
  const free = withTasks(claude, shell);
  assert.deepEqual([free.status, free.waiting, free.subagents.length], ["idle", undefined, 0]);
});

test("subagents and commands are kept apart: screens and racks", () => {
  const a = withTasks({ ...claude, status: "working" }, both);
  assert.deepEqual([a.subagents.map((t) => t.title), a.commands.map((t) => t.title)], [["Find it"], ["Dev server"]]);
});

test("an agent that needs you or is in its turn keeps its state", () => {
  for (const status of ["blocked", "working"]) {
    const a = withTasks({ ...claude, status }, both);
    assert.deepEqual([a.status, a.waiting], [status, undefined]);
  }
});

test("labels left by a Claude that is gone don't count for another program", () => {
  const other = { address: "t2", app: "opencode", status: "idle" };
  assert.equal(withTasks(other, both), other);
  assert.equal(withTasks(claude, []), claude);
});

const busy = { ...claude, status: "working" }, msg = "1 shell still running";

test("with only a shell left running it's done, and waits on that once you've looked", () => {
  const a = settled(busy, { msg, turn: 4, tasks: shell });
  assert.deepEqual([a.status, a.turn, a.left], ["done", 4, "Dev server"]);
  const looked = leftWaiting(a);
  assert.deepEqual([looked.status, looked.waiting, looked.task], ["working", true, "Dev server"]);
  assert.equal(settled(busy, { msg: "2 shells still running" }).left, "a shell"); // without the core
  assert.equal(settled(claude, { tasks: shell, background: "Dev server" }).status, "done");
  assert.equal(leftWaiting(claude), claude);
});

test("it isn't done in its turn, with a subagent at work, or with a task nobody knows", () => {
  assert.equal(settled(busy, { msg: "Checking why 1 shell still running blocks the port", tasks: shell }), busy);
  assert.equal(settled(busy, { tasks: shell }), busy);
  assert.equal(settled(busy, { msg, tasks: both }), busy);
  assert.equal(settled(claude, { background: "Something" }), claude);
  const other = { address: "t2", app: "opencode", status: "idle" };
  assert.equal(settled(other, { tasks: shell, background: "A subagent" }), other);
});

test("stopped by its usage limit it's out of quota, not waiting for you", () => {
  const blocked = { ...claude, status: "blocked" };
  for (const given of [{ msg: "dialog open", left: 0 }, { left: 1 }, { msg: "Usage limit reached" }]) {
    const a = outOfQuota(blocked, given);
    assert.deepEqual([a.status, a.out], ["idle", true]);
  }
  // It asks you something, has quota left, or nobody knows how much: it needs you.
  for (const msg of ["permission prompt", "input needed", "sandbox request", "goal proposal"]) assert.equal(outOfQuota(blocked, { msg, left: 0 }), blocked);
  for (const left of [40, undefined, null]) assert.equal(outOfQuota(blocked, { msg: "dialog open", left }), blocked);
  assert.equal(outOfQuota(busy, { left: 0 }), busy);
  const other = { address: "t2", app: "opencode", status: "blocked" };
  assert.equal(outOfQuota(other, { left: 0 }), other);
});

test("without ujell core an agent is as Herdr tells it", () => {
  assert.equal(withTasks(claude, undefined), claude);
});
