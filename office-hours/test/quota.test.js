import test from "node:test";
import assert from "node:assert/strict";
import { ANIMS, SIZE } from "../assets.js";
import { TICK_MS } from "../frames.js";
import { BLOCK, leftOf, ownerOf, plateColor, poseAt, posesOf, quotaTip, shortName, stageOf, startedOver, when } from "../quota.js";
import { quotaOwner } from "../../ujell-core/quota.js";

const NOW = new Date(2027, 0, 5, 12, 0).getTime(), HOUR = 3600000;
const quota = (...windows) => ({ windows: windows.map(([name, used, resets]) => ({ name, used, resets })) });

test("the hours count, unless the week is nearly used up", () => {
  const counts = (hours, week) => {
    const { name, left } = leftOf(quota(["5 hours", 100 - hours, NOW + HOUR], ["week", 100 - week, NOW + 48 * HOUR]), NOW);
    return [name, left];
  };
  assert.deepEqual(counts(74, 27), ["5 hours", 74]);
  assert.deepEqual(counts(100, 11), ["5 hours", 100]);
  assert.deepEqual(counts(100, 10), ["week", 10]);
  assert.deepEqual(counts(40, 0), ["week", 0]);
  assert.deepEqual(counts(5, 8), ["5 hours", 5]);
  assert.equal(leftOf(quota(["week", 60, null], ["3 days", 70, null]), NOW).name, "3 days"); // no hours: the least
});

test("a short name for each window", () => {
  assert.deepEqual(["5 hours", "week", "month", "3 days"].map(shortName), ["5h", "wk", "mo", "3d"]);
});

test("a window that started over doesn't count", () => {
  const q = quota(["5 hours", 26, NOW + HOUR], ["week", 73, NOW + 48 * HOUR]);
  assert.equal(leftOf(q, NOW + 2 * HOUR).name, "week");
  assert.equal(leftOf(q, NOW + 49 * HOUR), null);
  assert.equal(leftOf(quota(["5 hours", 99, NOW - 1], ["week", 40, NOW + HOUR]), NOW).left, 60);
  assert.equal(leftOf(quota(["month", 104, null]), NOW).left, 0);
  assert.equal(leftOf(quota(["month", 99.6, null]), NOW).left, 1);
  for (const none of [null, undefined, {}, quota(), quota(["week", null, null])]) assert.equal(leftOf(none, NOW), null);
});

test("each step down is a stage of its own", () => {
  assert.deepEqual([100, 76, 75, 51, 50, 26, 25, 11, 10, 1, 0].map(stageOf), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5]);
  for (const left of [100, 60, 30, 20, 5, 0]) assert.match(plateColor(left), /^#[0-9a-f]{6}$/);
});

test("tells each window and when it resets", () => {
  const q = leftOf(quota(["5 hours", 26, NOW + 2 * HOUR], ["week", 73, NOW + 48 * HOUR]), NOW);
  assert.equal(quotaTip(q, NOW), "5 hours: 74% left, resets 14:00 · week: 27% left, resets Thu 12:00");
  assert.equal(when(NOW + 20 * 24 * HOUR, NOW), "25 Jan");
});

test("the less is left, the more often they show it", () => {
  const busy = [1, 2, 3, 4, 5].map((stage) => {
    let n = 0;
    for (let b = 0; b < 600; b++) if (!["idle", "tired"].includes(poseAt(stage, b * BLOCK, 7))) n++;
    return n;
  });
  assert.deepEqual(busy, [30, 60, 100, 200, 300]);
  for (let t = 0; t < 1000; t++) assert.equal(poseAt(0, t, 7), "idle");
});

test("a pose is kept for a whole block, every one planned is drawn and loaded, and turns come round", () => {
  for (let stage = 1; stage <= 5; stage++) {
    const seen = new Set();
    for (let t = 0; t < 3000; t++) {
      const pose = poseAt(stage, t, 3);
      assert.equal(pose, poseAt(stage, t - (t % BLOCK), 3));
      seen.add(pose);
    }
    for (const pose of seen) assert.ok(pose === "idle" || posesOf(stage).includes(pose), pose);
    for (const pose of posesOf(stage)) assert.ok(SIZE[`c-claude-0-${pose}`], pose);
  }
  // One round is one block, so each starts at its beginning.
  for (const pose of ["stretch", "yawn", "rub", "nod"]) assert.equal(ANIMS[pose][0].length * Math.round(ANIMS[pose][1] / TICK_MS), BLOCK, pose);
});

test("those on one quota don't yawn all at once", () => {
  const poses = Array.from({ length: 10 }, (_, hash) => poseAt(2, 0, hash));
  assert.equal(poses.filter((p) => p !== "idle").length, 1);
});

test("a new quota is a stretch and a cheer", () => {
  const over = (before, ...windows) => startedOver(before, leftOf(quota(...windows.map(([name, left]) => [name, 100 - left, null])), NOW));
  assert.ok(over({ week: 4 }, ["week", 100]));
  assert.ok(over({ week: 4, "5 hours": 70 }, ["week", 100], ["5 hours", 70])); // though another has less left
  assert.ok(!over({ week: 3, "5 hours": 4 }, ["week", 3], ["5 hours", 100])); // that doesn't help
  assert.ok(posesOf(0, 13).includes("stretch"));
  assert.deepEqual(posesOf(0), []);
  for (const [before, left] of [[undefined, 100], [80, 100], [4, 40], [90, 80]]) assert.ok(!over({ week: before }, ["week", left]));
  const before = {};
  for (const [left, now] of [[4, false], [100, true], [99, false]]) assert.equal(over(before, ["week", left]), now); // once
  assert.deepEqual([12, 24, 36, 48].map((t) => poseAt(0, t, 1, 13)), ["idle", "stretch", "cheer", "idle"]);
});

test("agrees with the core on whose quota it is", () => {
  for (const [app, model] of [["claude-code", "claude"], ["codex", ""], ["opencode", "github-copilot/x"], ["opencode", "openai/x"], ["pi", ""]]) {
    const [providerID, id] = model.split("/"); // the core has OpenCode's own form
    assert.equal(ownerOf({ app }, model), quotaOwner({ app, address: "t1" }, { providerID, id }));
  }
});
