import test from "node:test";
import assert from "node:assert/strict";
import { SIZE } from "../assets.js";
import { animOf, partOf } from "../frames.js";
import { booksOf, contextOf, contextTip, doingOf, doingPose, doingText } from "../work.js";

test("a book for every 10% of the context, each with its picture", () => {
  assert.deepEqual([0, 9, 10, 55, 99, 100, 140].map((used) => booksOf({ used })), [0, 0, 1, 5, 9, 10, 10]);
  assert.equal(booksOf(null), 0);
  for (let n = 1; n <= 10; n++) assert.ok(SIZE[`context-${n}`], n);
});

test("tells how full it is, and of how much when that is known", () => {
  assert.equal(contextTip({ used: 62, size: 200000 }), "Context: 62% full of 200k tokens");
  assert.equal(contextTip({ used: 5, size: 1050000 }), "Context: 5% full of 1.1M tokens");
  assert.equal(contextTip({ used: 5, size: null }), "Context: 5% full");
});

const claude = { context: (l) => l?.c ?? null, doing: (l) => l?.d ?? null };
const opencode = { t2: { used: 30, size: 1000 } };

test("Claude's context comes from its labels, OpenCode's from the core, the demo's from itself", () => {
  const c = { used: 10, size: 1 };
  assert.equal(contextOf({ address: "t1", app: "claude-code" }, { labels: { c }, claude, opencode }), c);
  assert.equal(contextOf({ address: "t1", program: { key: "claude" } }, { labels: { c }, claude, opencode }), c);
  assert.equal(contextOf({ address: "t2", app: "opencode" }, { claude, opencode }), opencode.t2);
  assert.deepEqual(contextOf({ address: "d", context: 40 }, {}), { used: 40, size: null });
  // Without the core, with one from before it knew, or of another agent, it isn't known.
  assert.equal(contextOf({ address: "t1", app: "claude-code" }, { labels: { c } }), null);
  assert.equal(contextOf({ address: "t1", app: "claude-code" }, { labels: { c }, claude: {} }), null);
  assert.equal(contextOf({ address: "t3", app: "codex" }, { claude, opencode }), null);
});

test("what it does shows only in its own turn, and only what has a picture", () => {
  const a = { address: "t1", app: "claude-code", status: "working" }, from = { labels: { d: "edit" }, claude, opencode: { t2: "run" } };
  assert.equal(doingOf(a, from), "edit");
  assert.equal(doingOf({ address: "t2", app: "opencode", status: "working" }, from), "run");
  for (const status of ["idle", "done", "blocked"]) assert.equal(doingOf({ ...a, status }, from), null);
  assert.equal(doingOf({ ...a, waiting: true }, from), null);
  assert.equal(doingOf({ ...a, doing: "toString" }, from), null);
  assert.equal(doingOf(a, {}), null);
  // Each is acted out, and all four are on one sheet, which is loaded for the first of them.
  const sheets = ["read", "edit", "run", "web"].map((kind) => {
    const name = `c-plain-0-${doingPose(kind)}`;
    assert.ok(doingText(kind) && SIZE[name] && animOf(name), kind);
    return partOf(name).file;
  });
  assert.equal(new Set(sheets).size, 1);
});
