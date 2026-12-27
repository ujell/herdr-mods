import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { ANIMS, FRAMES, SCALES, SHEET_SIZE, SHEETS, SIZE, STRIPS } from "../assets.js";
import { animOf, fileOf, frameAt, partOf, TICK_MS } from "../frames.js";

const play = (anim, ticks) => Array.from({ length: ticks }, (_, i) => frameAt(anim, i));

test("shows each frame for its time, in whole ticks, and starts over", () => {
  assert.deepEqual(play([[0, 1], 2 * TICK_MS, 2], 6), [0, 0, 1, 1, 0, 0]);
  assert.deepEqual(play([[0, 0, 1], TICK_MS, 2], 4), [0, 0, 1, 0]);
});

test("skips no frame of what is faster than the ticks", () => {
  assert.deepEqual(play([[0, 1, 2, 3], 90, 4], 5), [0, 1, 2, 3, 0]);
});

test("finds people by their animation and things by name; still pictures and loops have none", () => {
  assert.equal(animOf("c-gpt-sol-6.1-3-sip"), ANIMS.sip);
  assert.equal(animOf("laptop-on"), ANIMS["laptop-on"]);
  for (const name of ["laptop-off", "c-claude-0-walk", "dog-walk-r"]) assert.equal(animOf(name), undefined);
});

test("finds a frame's place on its sheet; a picture of its own has none", () => {
  const { file, x, y, w, h } = partOf("c-gpt-sol-6.1-3-sip", 1);
  assert.equal(file, "c-gpt-sol-6.1-3-break");
  assert.deepEqual([[x, y], [w, h]], [FRAMES.sip[1][1], SHEET_SIZE.break]);
  assert.equal(partOf("couch"), null);
  assert.deepEqual(["couch", "laptop-off", "c-claude-0-walk"].map(fileOf), ["couch", "s-office", "c-claude-0-work"]);
});

test("the animated ones have frames for their whole order, each on its sheet", () => {
  for (const [key, [order, ms, n]] of Object.entries(ANIMS)) {
    assert.ok(ms > 0 && Math.max(...order) === n - 1 && FRAMES[key][1].length === n, key);
    assert.ok(!STRIPS[key], key);
  }
  for (const [key, [n]] of Object.entries(STRIPS)) assert.equal(FRAMES[key][1].length, n, key);
  for (const name of Object.keys(SIZE)) {
    for (let i = 0; partOf(name) && i < (animOf(name)?.[2] ?? 1); i++) {
      const { x, y, w, h } = partOf(name, i), [nx, ny] = SHEETS[name] ?? [1, 1];
      assert.ok(x + SIZE[name][0] * nx <= w && y + SIZE[name][1] * ny <= h, name);
    }
  }
});

test("every picture is there, in its size, and no other file", () => {
  const files = new Set(Object.keys(SIZE).flatMap((name) => SCALES.map((k) => `${fileOf(name)}@${k}x.png`)));
  assert.deepEqual(readdirSync(new URL("../assets/", import.meta.url)).filter((f) => !f.startsWith(".")).sort(), [...files].sort());
  for (const name of Object.keys(SIZE)) for (const k of SCALES) {
    const part = partOf(name);
    if (!part) continue;
    const head = readFileSync(new URL(`../assets/${part.file}@${k}x.png`, import.meta.url)).subarray(16, 24);
    assert.deepEqual([head.readUInt32BE(0), head.readUInt32BE(4)], [part.w * k, part.h * k], part.file);
  }
});
