// How an office cat gets from one place to another.
// No imports from "herdr" here: test/ runs this file with node.
//
// A place is { x, on }. `on`: "bed", "rack" (on top of a server rack) or null, the corridor's
// floor. `x` is counted from the office's left, and null at home (its bed, or the hall).

export const CAT_SPEED = 0.12, CAT_MS = 1500; // it runs, and is never longer on the way than this
export const CAT_HOP_MS = 250; // from the corridor to its bed or a rack, or back
const LEAP = 29;               // so far it leaps from rack to rack: two racks on, at most

export const samePlace = (a, b) => a.x === b.x && a.on === b.on;

// The legs of its way from `was` to `to`, each a place and how long it takes to get there: down
// first, along the corridor, and up last. `way`: how far it is, negative to the left.
export function legsTo(was, to, way) {
  if (was.on === "rack" && to.on === "rack" && Math.abs(way) <= LEAP) return [{ ...to, dur: CAT_HOP_MS }];
  const legs = [];
  if (was.on) legs.push({ x: was.x, on: null, dur: CAT_HOP_MS });
  if (was.x !== to.x) legs.push({ x: to.x, on: null, dur: Math.max(200, Math.min(CAT_MS, Math.abs(way) / CAT_SPEED)) });
  if (to.on) legs.push({ ...to, dur: CAT_HOP_MS });
  return legs;
}

// Where it goes. `at`: the place of whoever you're looking at, or null; `bed`: whether it has one;
// `rackAt(x)`: whether a rack stands there. Without a bed it stays where it is, but not in the
// air, when the rack below it is gone. `now`: whether it goes at once, or stays a moment.
export function goalOf(was, at, bed, rackAt) {
  if (at) return { to: at, now: true };
  const fell = was.on === "rack" && !rackAt(was.x);
  if (bed) return { to: { x: null, on: "bed" }, now: fell };
  return { to: { x: was.x, on: fell ? null : was.on }, now: true };
}
