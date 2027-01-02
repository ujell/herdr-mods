import test from "node:test";
import assert from "node:assert/strict";
import { ANIMS, SIZE, STRIPS } from "../assets.js";
import { frameAt, partOf } from "../frames.js";
import { CHEER_MS, LOOK_EVERY, LOOK_MS, Rounds, STEP_MS, checkingNow, closedPanel, goalsDay, hasGoals, managerTip, poseOf, readGoals, starsFor } from "../manager.js";
import { forOthers, parse, today } from "../../goals/model.js";

const NOW = new Date(2027, 0, 5, 12, 0).getTime(), DAY = goalsDay(NOW), HERE = new Set(["shop", "api"]);
const goal = (title, more = {}) => ({ title, project: "shop", list: "today", at: null, done: false, looksDone: null, steps: [], ...more });
const read = (...goals) => readGoals({ day: DAY, goals }, NOW);

test("reads what Goals shares, on Goals' own day", () => {
  for (const at of [NOW, new Date(2027, 0, 5, 3, 59).getTime(), new Date(2027, 0, 1, 2).getTime()]) assert.equal(goalsDay(at), today(at));
  const doc = parse(`## Today\n\n- [ ] Fix the cart · @shop · since ${DAY}\n\n## Whenever\n\n- [ ] Read\n\n## Done\n\n- [x] Merge · @api · done ${DAY}\n`);
  const goals = readGoals(forOthers(doc, { "Fix the cart": { finished: true, why: "Merged" } }, NOW), NOW);
  assert.deepEqual([goals.known, goals.today.length, goals.done, goals.looks.map((g) => g.title)], [true, 2, 1, ["Fix the cart"]]);
  for (const old of [undefined, null, {}, { day: "2027-01-04", goals: [goal("x")] }, { day: DAY }]) {
    assert.deepEqual([readGoals(old, NOW).known, readGoals(old, NOW).today], [false, []]);
  }
});

test("Goals is there when the layout has it", () => {
  const block = (props) => ({ type: "block", content: { mod: "goals", props } });
  const tree = (hidden) => ({ children: [{ children: [block({ role: "toggle" })] }, { id: "goals-panel", hidden, children: [block()] }] });
  assert.equal(hasGoals(tree(true)), true);
  assert.equal(closedPanel(tree(true)), "goals-panel");
  assert.equal(closedPanel(tree(undefined)), null);
  for (const none of [null, undefined, {}, { children: [{ content: { mod: "gitea" } }, { content: {} }] }]) assert.deepEqual([hasGoals(none), closedPanel(none)], [false, null]);
});

test("a check that was cut off is over some time", () => {
  assert.equal(checkingNow({ project: "shop", at: NOW - 60000 }, NOW), "shop");
  for (const none of [null, undefined, { project: null, at: NOW }, { project: "shop", at: NOW - 3600000 }]) assert.equal(checkingNow(none, NOW), null);
});

test("goes to see a check, stays a moment, and not again for ten minutes", () => {
  const r = new Rounds(), goals = read(goal("a"));
  assert.deepEqual(r.duty(goals, null, HERE, NOW), { does: "home" });
  assert.deepEqual(r.duty(goals, "shop", HERE, NOW), { does: "look", project: "shop" });
  assert.equal(r.due(NOW), LOOK_MS);
  assert.equal(r.duty(goals, null, HERE, NOW + 1000).does, "look");
  assert.equal(r.duty(goals, null, HERE, NOW + LOOK_MS).does, "home");
  assert.equal(r.due(NOW + LOOK_MS), null);
  assert.equal(r.duty(goals, "api", HERE, NOW + LOOK_EVERY - 1).does, "home");
  assert.deepEqual(r.duty(goals, "api", HERE, NOW + LOOK_EVERY), { does: "look", project: "api" });
  assert.equal(r.duty(goals, "api", HERE, NOW + LOOK_EVERY + 60000).does, "look"); // as long as it takes
  assert.equal(r.duty(goals, "api", new Set(), NOW + LOOK_EVERY + 60000).does, "home"); // the room is gone
  assert.equal(new Rounds().duty(goals, "elsewhere", HERE, NOW).does, "home");
});

test("holds the sign up for one goal after the other, always, and from his desk without a room", () => {
  const r = new Rounds(), a = goal("a", { looksDone: "Merged" }), b = goal("b", { project: "api", looksDone: "Merged" });
  assert.equal(r.duty(read(a), null, HERE, NOW).goal.title, "a");
  assert.equal(r.duty(read(b, a), "shop", HERE, NOW).goal.title, "a"); // not away from the one he asks about
  assert.deepEqual(r.duty(read(b, { ...a, looksDone: null }), null, HERE, NOW), { does: "sign", goal: b, project: "api" });
  assert.equal(r.duty(read(goal("a")), null, HERE, NOW).does, "home");
  for (const project of [null, "elsewhere"]) assert.equal(new Rounds().duty(read({ ...a, project }), null, HERE, NOW).project, null);
});

test("cheers when you finish one, but not for what was finished before or at a new day", () => {
  const r = new Rounds(), a = goal("a", { done: true }), b = goal("b");
  assert.equal(r.duty(read(a, b), null, HERE, NOW).does, "home");
  assert.equal(r.duty(read(a, { ...b, done: true }), null, HERE, NOW).does, "cheer");
  assert.equal(r.due(NOW), CHEER_MS);
  assert.equal(r.duty(read(a, { ...b, done: true }), null, HERE, NOW + CHEER_MS).does, "home");
  assert.equal(r.duty(read(a, b), null, HERE, NOW + 5000).does, "home"); // taken back
  const next = NOW + 24 * 3600000;
  assert.equal(r.duty(readGoals({ day: goalsDay(next), goals: [a, { ...b, done: true }] }, next), null, HERE, next).does, "home");
});

test("nods when you tick a step off, but not when you take it back or for a goal that is new", () => {
  const steps = (...done) => ({ steps: done.map((d, i) => ({ title: `${i}`, done: d })) });
  const r = new Rounds(), does = (at, ...goals) => r.duty(read(...goals), null, HERE, at).does;
  assert.equal(does(NOW, goal("a", steps(true, false))), "home");
  assert.equal(does(NOW, goal("a", steps(true, true))), "nod");
  assert.equal(r.due(NOW), STEP_MS);
  assert.equal(does(NOW + STEP_MS, goal("a", steps(true, true))), "home");
  assert.equal(does(NOW + STEP_MS, goal("a", steps(false, true)), goal("b", steps(true))), "home");
  assert.equal(does(NOW + STEP_MS, goal("a", { ...steps(true, true), looksDone: "Merged" }), goal("b", steps(true))), "sign"); // he keeps it up
  assert.equal(does(NOW + STEP_MS, goal("a", { ...steps(true, true), done: true }), goal("b", steps(true))), "cheer");
  const [order, ms] = ANIMS["manager-nod"]; // all of it is seen, whenever it begins
  assert.equal(order.length * ms, STEP_MS);
});

test("what he does at his desk", () => {
  const pose = (goals, checking = null) => poseOf("home", goals, checking);
  assert.equal(pose(read(goal("a"), goal("b", { done: true }))), "idle");
  assert.equal(pose(read(goal("a", { done: true }))), "sip");
  assert.equal(pose(read()), "empty");
  assert.equal(pose(read(goal("Read", { list: "whenever" }))), "empty");
  assert.equal(pose(readGoals(null, NOW)), "idle");
  assert.equal(pose(read(goal("a")), "shop"), "notes");
  // In the hall, without his room, he reads; the rest is the same.
  assert.deepEqual([read(goal("a")), readGoals(null, NOW), read()].map((g) => poseOf("home", g, null, false)), ["read", "read", "empty"]);
  for (const p of ["idle", "read", "nod", "sip", "empty", "notes", "cheer", "look", "sign"]) assert.ok(SIZE[`manager-${p}`] && partOf(`manager-${p}`), p);
  assert.ok(STRIPS["manager-walk"]);
});

test("at his desk he sits still nearly all the time", () => {
  const anim = ANIMS["manager-idle"], shown = Array.from({ length: 240 }, (_, t) => frameAt(anim, t)); // a minute
  assert.ok(shown.filter((i, t) => t && i !== shown[t - 1]).length <= 16);
  assert.ok(shown.filter((i) => i === shown[0]).length / shown.length > 0.85);
});

test("tells what is left, and why a goal looks done", () => {
  const goals = read(goal("a", { looksDone: "Merged" }), goal("Load test", { at: `${DAY} 15:00` }), goal("c", { done: true }));
  assert.equal(managerTip({ does: "sign", goal: goals.looks[0] }, goals, null), "The manager\n“a” looks done: Merged\n1 of 3 goals done today\n15:00 Load test");
  assert.equal(managerTip({ does: "home" }, read(), "shop"), "The manager\nLooking at what is done in shop\nNo goals for today yet");
  assert.equal(managerTip({ does: "home" }, readGoals(null, NOW), null), "The manager");
});

test("a star for each goal, or how many when they don't fit", () => {
  assert.deepEqual([0, 1, 2, 3, 12].map((n) => starsFor(n, 19)), [{ stars: 0, count: "" }, { stars: 1, count: "" }, { stars: 2, count: "" }, { stars: 3, count: "" }, { stars: 1, count: "12" }]);
  assert.deepEqual(starsFor(3, 8), { stars: 1, count: "" });
  assert.deepEqual(starsFor(3, 5), { stars: 0, count: "" });
});
