import { test } from "node:test";
import { strict as assert } from "node:assert";
import { ASK_EVERY, due, installedAgents, label, mergeable, movesOf, nextStep, shortcutsFor } from "../model.js";

const pane = (tab, terminal, more = {}) => ({ pane: `p-${terminal}`, tab, terminal, name: null, ...more });

test("merges with the space's other tabs of terminals", () => {
  const tabs = ["a", "b", "c", "d"].map((id) => ({ id }));
  const panes = [pane("a", "t1"), pane("b", "t2"), pane("c", "t3"), pane("c", null, { mod: "board" })];
  assert.deepEqual(mergeable(tabs, panes, "a").map((t) => t.id), ["b"], "not itself, a mod's or an empty one");
});

// A Herdr that carries commands out some steps after they were sent, and shows another tab (z)
// when one closes.
function herdr(panes, delay = 3) {
  const h = { panes: [...panes, pane("z", "tz")], shown: "b", log: [], late: [], refuses: false };
  const focus = (id) => { h.panes = h.panes.map((p) => ({ ...p, focused: p.pane === id })); };
  const act = {
    "tab.select": ({ id }) => { h.shown = id; },
    "pane.focus": ({ pane }) => focus(pane),
    "pane.rename": ({ pane, name }) => { h.panes = h.panes.map((p) => (p.pane === pane ? { ...p, name } : p)); },
    "terminal.park": ({ terminal }) => {
      const { tab } = h.panes.find((p) => p.terminal === terminal);
      h.panes = h.panes.filter((p) => p.terminal !== terminal);
      if (!h.panes.some((p) => p.tab === tab)) { h.shown = "z"; focus("p-tz"); }
    },
    "terminal.keep": ({ terminal, place }) => {
      assert.ok(!h.panes.some((p) => p.terminal === terminal), "it has no pane by now");
      if (place === "tab") h.shown = "new";
      else if (h.refuses) return;
      // As Herdr does: right after the focused pane, not at the end.
      h.panes.splice(h.panes.findIndex((p) => p.focused) + 1, 0, pane(h.shown, terminal));
      focus(`p-${terminal}`);
    },
  };
  h.run = (moves) => {
    let now = 0;
    const failed = [];
    while (moves.length && now < 60000) {
      const step = nextStep(moves[0], h.panes, h.shown, now += 50);
      if (step.failed) failed.push(moves[0].terminal);
      if (step.done) moves.shift();
      for (const c of step.commands) { h.log.push(c); h.late.push([now + delay * 50, c]); }
      while (h.late[0]?.[0] <= now) { const [, [name, args]] = h.late.shift(); act[name](args); }
    }
    for (const [, [name, args]] of h.late.splice(0)) act[name](args);
    return failed;
  };
  h.tab = (id) => h.panes.filter((p) => p.tab === id).map((p) => p.terminal);
  return h;
}

test("moves each terminal after the ones there, however late Herdr is", () => {
  for (const delay of [0, 3, 15, 30]) {
    const h = herdr([pane("a", "t1"), pane("b", "t2"), pane("b", "t3"), pane("b", "t4", { name: "logs" })], delay);
    assert.deepEqual(h.run(movesOf("a", { id: "b", named: true, name: "api" }, h.panes)), []);
    assert.deepEqual([h.tab("a"), h.tab("b")], [["t1", "t2", "t3", "t4"], []], `delay ${delay}`);
    assert.deepEqual(h.log.filter(([c]) => c === "terminal.keep").map(([, a]) => a.place), ["right", "down", "right"]);
    assert.equal(h.log.filter(([c]) => c === "terminal.park").length, 3, "each parked once");
    assert.equal(h.panes.find((p) => p.terminal === "t4").name, "logs");
  }
});

test("a tab's own name stays on its only pane", () => {
  const panes = [pane("a", "t1"), pane("b", "t2")];
  assert.equal(movesOf("a", { id: "b", named: true, name: "api" }, panes)[0].name, "api");
  assert.equal(movesOf("a", { id: "b", named: false, name: "2" }, panes)[0].name, null);
});

test("a terminal that finds no place gets a tab of its own", () => {
  const h = herdr([pane("a", "t1"), pane("b", "t2")]);
  h.refuses = true;
  assert.deepEqual(h.run(movesOf("a", { id: "b" }, h.panes)), ["t2"]);
  assert.deepEqual(h.tab("new"), ["t2"]);
});

test("a terminal stays where it is when the other tab is gone", () => {
  const h = herdr([pane("b", "t2")]);
  assert.deepEqual(h.run(movesOf("gone", { id: "b" }, h.panes)), ["t2"]);
  assert.deepEqual([h.tab("b"), h.log], [["t2"], []]);
});

test("a tab is called after its agent's title, unless someone named it", () => {
  const lead = { terminal: "t1", title: "✳ Fix login", program: { key: "claude", name: "Claude Code", agent: true } };
  assert.equal(label({ name: "1", named: false }, lead), "Fix login");
  assert.equal(label({ name: "api", named: true }, lead), "api");
  assert.equal(label({ name: "1", named: false }, undefined), "Terminal");
});

const agent = (key, name, installed = true) => ({ key, name, installed, icon: `icons/${key}.svg`, tint: key === "opencode", run: [key] });

test("only installed agents, by name", () => {
  const known = [agent("opencode", "OpenCode"), agent("other", "Another", false), agent("claude", "Claude Code")];
  assert.deepEqual(installedAgents(known).map((a) => a.key), ["claude", "opencode"]);
  assert.deepEqual(known.map((a) => a.key), ["opencode", "other", "claude"], "leaves Herdr's list alone");
  assert.deepEqual(installedAgents([{ ...agent("x", "X"), run: [] }]), []);
  assert.deepEqual(installedAgents(undefined), []);
});

test("a terminal first, then the agents, all in the space", () => {
  const list = shortcutsFor({ id: "s1" }, [agent("claude", "Claude Code"), agent("opencode", "OpenCode")]);
  assert.deepEqual(list.map((s) => s.name), ["Terminal", "Claude Code", "OpenCode"]);
  assert.deepEqual(list.map((s) => s.open), [{ space: "s1" }, { space: "s1", argv: ["claude"] }, { space: "s1", argv: ["opencode"] }]);
  assert.deepEqual(list.map((s) => s.tint), [true, false, true]);
});

test("a terminal while the agents aren't known, nothing without a space", () => {
  assert.deepEqual(shortcutsFor({ id: "s1" }, undefined).map((s) => s.name), ["Terminal"]);
  assert.deepEqual(shortcutsFor(undefined, [agent("claude", "Claude Code")]), []);
});

test("asks a machine at once, then every five minutes", () => {
  assert.equal(due(undefined, 0), true);
  assert.equal(due(1000, 1000 + ASK_EVERY - 1), false);
  assert.equal(due(1000, 1000 + ASK_EVERY), true);
});
