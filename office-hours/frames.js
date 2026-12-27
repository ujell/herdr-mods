// The animations: an animated image file has Herdr draw its whole window at the screen's full
// rate for as long as it's there, even a tiny one. So the frames of several are together in
// one still picture, a sheet, and the office shows the next one a few times a second.
import { ANIMS, FRAMES, SHEET_SIZE } from "./assets.js";

export const TICK_MS = 250;

// People (c-<outfit>-<number>-<animation>) have everything by animation, all else by name.
const keyOf = (name) => (name.startsWith("c-") ? name.slice(name.lastIndexOf("-") + 1) : name);

// [the order of its frames, ms each, how many there are], or undefined for a still one.
export const animOf = (name) => ANIMS[keyOf(name)];

// The frame that is up after so many ticks: each for its time, rounded to whole ticks, and
// none skipped, so what is faster than the ticks plays slower.
export function frameAt([order, ms], ticks) {
  return order[Math.floor(ticks / Math.max(1, Math.round(ms / TICK_MS))) % order.length];
}

// Where a picture's frame is: { file, x, y, w, h }, the sheet's file and size and the frame's
// place on it. Null for a picture that has its file to itself.
export function partOf(name, i = 0) {
  const key = keyOf(name), found = FRAMES[key];
  if (!found) return null;
  const [sheet, at] = found, [x, y] = at[i], [w, h] = SHEET_SIZE[sheet];
  return { file: name.slice(0, name.length - key.length) + sheet, x, y, w, h };
}

export const fileOf = (name) => partOf(name)?.file ?? name;
