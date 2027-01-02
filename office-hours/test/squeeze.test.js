import test from "node:test";
import assert from "node:assert/strict";
import { SIZE } from "../assets.js";
import { BUNKS_W, CALM_MS, Level, SQUEEZED, cabinets, edges, levelFor, levels, scrollTo, stacks, turned } from "../squeeze.js";

test("gives up one thing after the other, the manager's room last", () => {
  const all = levels(true), none = levels(false);
  assert.deepEqual(all[0], { bin: true, keep: true, bunks: false, cabinets: false, halls: true, room: true });
  assert.deepEqual(all.at(-1), { bin: false, keep: false, bunks: true, cabinets: true, halls: false, room: false });
  assert.deepEqual(all.map((l) => l.room), [true, true, true, true, true, true, false]);
  assert.equal(none.length, all.length - 1);
  assert.ok(none.every((l) => !l.room));
  assert.ok(!all[SQUEEZED - 1].bunks && all[SQUEEZED].bunks);
});

test("takes the first that fits, and goes back only with room to spare", () => {
  const widths = [500, 450, 400, 300];
  assert.equal(levelFor(widths, 520, 0, 40), 0);
  assert.equal(levelFor(widths, 499, 0, 40), 1);
  assert.equal(levelFor(widths, 510, 1, 40), 1); // 500 would fit, but hardly
  assert.equal(levelFor(widths, 540, 1, 40), 0);
  assert.equal(levelFor(widths, 200, 0, 40), 3); // and is scrolled
});

test("stays as it is while someone walks, and goes back only after a calm while", () => {
  const level = new Level(), choose = (wide, now, { walking = false, width = 400 } = {}) => level.choose([wide, 300], width, 40, walking, now);
  assert.equal(choose(390, 0), 0);
  assert.equal(choose(450, 0, { walking: true }), 0);
  assert.equal(level.due(0), null);
  assert.equal(choose(450, 3000), 1);
  assert.equal(choose(350, 4000), 1);
  assert.equal(level.due(4000), CALM_MS);
  assert.equal(choose(450, 5000), 1); // that was no calm while
  assert.equal(choose(350, 6000), 1);
  assert.equal(choose(350, 6000 + CALM_MS, { walking: true }), 1);
  assert.equal(choose(350, 6001 + CALM_MS), 0);
  assert.equal(choose(450, 6002 + CALM_MS, { walking: true, width: 350 }), 1); // the window was made smaller
});

test("four desks to a cabinet", () => {
  assert.deepEqual([0, 1, 4, 6].map(cabinets), [[], [1], [4], [4, 2]]);
  for (const n of [1, 2, 3, 4]) assert.ok(SIZE[`cabinet-${n}`]);
});

test("bunks are never before the whiteboard", () => {
  const board = { under: 35, beside: 58 }, [boardW, boardH] = SIZE.whiteboard; // as in main.js: at 3, -6
  for (let n = 0; n <= 9; n++) for (const b of [null, board]) {
    const all = stacks(n, b);
    assert.ok(all.reduce((k, s) => k + s.high, 0) >= n);
    all.forEach((s, i) => {
      assert.equal(s.first, all.slice(0, i).reduce((k, t) => k + t.high, 0));
      if (i) assert.ok(s.x >= all[i - 1].x + BUNKS_W);
      if (b && s.x < 3 + boardW) assert.ok(49 - SIZE[`bunks-${s.high}`][1] >= -6 + boardH, `${n}`);
    });
  }
});

test("the signs say what is out of sight and who waits there", () => {
  const places = [{ name: "shop", x0: 0, x1: 100 }, { name: "waiting room", x0: 100, x1: 300 }, { name: "build-box", x0: 300, x1: 400 }, { name: "gpu-box", x0: 400, x1: 500 }];
  const people = [{ x: 50, status: "blocked" }, { x: 350, status: "working" }, { x: 450, status: "blocked" }, { x: 480, status: "done" }];
  assert.deepEqual(edges(places, people, 0, 500, 500), { left: null, right: null });
  assert.deepEqual(edges(places, people, 0, 420, 500).right, { text: "gpu-box · 1 waiting · 1 done", waiting: true, tip: "gpu-box", at: 450 });
  assert.deepEqual(edges(places, people, 0, 465, 500).right, { text: "1 waiting · 1 done", waiting: true, tip: "", at: 450 }); // half cut off
  const both = edges(places, people, 120, 340, 500);
  assert.deepEqual([both.left.text, both.left.at, both.right.text, both.right.tip], ["shop · 1 waiting", 50, "2 more · 1 waiting · 1 done", "build-box\ngpu-box"]);
  assert.deepEqual(edges(places, [], 0, 480, 500).right, { text: "", waiting: false, tip: "", at: 500 }); // only a bit of it
});

test("scrolls to the middle and not beyond the ends", () => {
  assert.deepEqual([0, 450, 990].map((x) => scrollTo(x, 400, 1000)), [0, 250, 600]);
  assert.equal(scrollTo(50, 400, 300), 0);
  assert.equal(turned({ x: -12, y: 3 }), 12);
  assert.equal(turned({ x: 0, y: -40 }), 40);
  assert.equal(turned({ x: 0, y: 40 }), -40);
});
