import test from "node:test";
import assert from "node:assert/strict";
import { SIZE } from "../assets.js";
import { BUNKS_W, CALM_MS, Level, SQUEEZED, atStations, awakeFirst, cabinets, edges, filed, levelFor, levels, packed, scrollTo, stacks, turned } from "../squeeze.js";

test("gives up one thing after the other, and bunks come when nothing else is left", () => {
  const all = levels(true), none = levels(false);
  assert.deepEqual(all[0], { bin: true, keep: true, halls: true, packed: false, filed: 0, room: true, bunks: 0 });
  assert.deepEqual(all.at(-1), { bin: false, keep: false, halls: false, packed: true, filed: Infinity, room: false, bunks: Infinity });
  for (const l of all) {
    if (l.filed) assert.ok(!l.bin && !l.keep && !l.halls && l.packed); // desks go after all that
    if (!l.room) assert.equal(l.filed, Infinity);
    if (l.bunks) assert.ok(!l.room);
  }
  assert.equal(none.length, all.length - 1);
  assert.ok(none.every((l) => !l.room));
  assert.ok(all[SQUEEZED - 1].halls && !all[SQUEEZED].halls);
});

test("files the desks left alone the longest, and every room keeps one", () => {
  const a = (address, touched, left = true) => ({ address, touched, left });
  const rooms = [[a("a", 5), a("b", 1), a("c", 3)], [a("d", 2)], [a("e", 9, false), a("f", 4)]];
  assert.deepEqual([...filed(rooms, 0)], []);
  assert.deepEqual([...filed(rooms, 2)], ["b", "c"]);
  assert.deepEqual([...filed(rooms, Infinity)], ["b", "c", "f"]); // a, d and e are their rooms' last
  assert.deepEqual([...filed([[a("x", 1, false), a("y", 2, false)]], Infinity)], []);
});

test("who you just had to do with is at a station, not in a bunk", () => {
  assert.deepEqual([0, 2, 5, 9].map((awake) => atStations(5, Infinity, awake)), [0, 2, 5, 5]);
  const sleeps = (k) => k.startsWith("old"), no = () => false;
  assert.deepEqual(awakeFirst({ old1: 0, new1: 1, old2: 2, new2: 3 }, 2, sleeps, no), { old1: 3, new1: 1, old2: 2, new2: 0 });
  assert.deepEqual(awakeFirst({ new1: 1, new2: 3 }, 2, sleeps, no), { new1: 1, new2: 0 }); // a free place
  assert.deepEqual(awakeFirst({ old1: 0, new2: 3 }, 1, sleeps, (k) => k === "old1"), { old1: 0, new2: 3 }); // on their way
});

test("only who finds no place at a station is in a bunk", () => {
  assert.deepEqual([0, 1, 2, 3, Infinity].map((b) => atStations(5, b)), [5, 2, 0, 0, 0]);
  assert.deepEqual([0, 1, 2, 5, 7].map(packed), [[], ["pod"], ["coffee"], ["sofa", "coffee"], ["sofa", "sofa", "pod"]]);
  assert.deepEqual(stacks(3, null, 86), [{ x: 86, high: 3, first: 0 }]);
  assert.deepEqual(stacks(4, null, 86).map((s) => [s.x, s.first]), [[86, 0], [136, 3]]);
});

test("takes the first that fits", () => {
  const widths = [500, 450, 400, 300, 300];
  assert.deepEqual([520, 500, 499, 300].map((w) => levelFor(widths, w)), [0, 0, 1, 3]);
  assert.equal(levelFor(widths, 200), 3); // and is scrolled; what gains nothing isn't given up
});

test("stays as it is while someone walks, and goes back only after a calm while", () => {
  const level = new Level(), choose = (wide, now, { walking = false, width = 400 } = {}) => level.choose([wide, 300], width, walking, now);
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
  for (let n = 0; n <= 9; n++) for (const b of [null, board]) for (const after of [null, 35, 90]) {
    const all = stacks(n, b, after);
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
