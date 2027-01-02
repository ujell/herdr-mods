// What the office does when it gets too long for its window: what it gives up, in which order, and
// what the signs at the edges say when that isn't enough and it has to be scrolled.
// No imports from "herdr" here: test/ runs this file with node.

// From all there is to the shortest. `bin`: its corner; `keep`: stations nobody needs any more;
// `cabinets`: the desks of who is idle are drawers; `halls`: also those without free rooms, and
// dark rooms; `packed`: the stations that take the least room; `room`: the manager's, who waits in
// the hall without it; `bunks`: how many stacks of them there are, for those idle who find no
// place at a station. Sleeping there is dull, so they come last and for as few as it takes.
const ALL = { bin: true, keep: true, cabinets: false, halls: true, packed: false, room: true, bunks: 0 };
const GIVEN_UP = [{}, { bin: false }, { keep: false }, { cabinets: true }, { halls: false }, { packed: true }, { room: false },
  { bunks: 1 }, { bunks: 2 }, { bunks: 3 }, { bunks: Infinity }];
export function levels(manager) {
  let now = manager ? ALL : { ...ALL, room: false };
  return GIVEN_UP.filter((step) => manager || !("room" in step)).map((step) => (now = { ...now, ...step }));
}
export const SQUEEZED = 3; // from this level on it is short of room, and has no garden

// Who of `n` idle agents is at a station, with `bunks` stacks for the others: three to each.
export const atStations = (n, bunks) => Math.max(0, n - 3 * bunks);

// The stations for `n` people that take the least room.
export function packed(n) {
  const kinds = [];
  for (let left = n; left > 0;) {
    const kind = left >= 3 ? "sofa" : left === 2 ? "coffee" : "pod";
    kinds.push(kind);
    left -= { sofa: 3, coffee: 2, pod: 1 }[kind];
  }
  return kinds;
}

// The first level that fits in `width`, or the last one. Back towards `now`'s left only with
// `margin` to spare, so that it doesn't go to and fro.
export function levelFor(widths, width, now, margin) {
  const i = widths.findIndex((w, k) => w <= width - (k < now ? margin : 0));
  return i < 0 ? widths.length - 1 : i;
}

// The level the office is at. While someone walks it stays as it is: on the way to the waiting room
// they still have a desk, and a place there already. Back to more room it goes only after a calm
// while. A new width counts at once.
export const CALM_MS = 20000;
export class Level {
  at = 0;
  of = null;    // the width and the number of levels it was chosen for
  since = null; // since when more would fit
  choose(widths, width, margin, walking, now) {
    const want = levelFor(widths, width, this.at, margin), of = `${width}/${widths.length}`;
    const calm = want < this.at ? now - (this.since ??= now) >= CALM_MS : (this.since = null, want > this.at);
    if (of !== this.of || (calm && !walking)) Object.assign(this, { at: want, of, since: null });
    return this.at;
  }

  // How long until it may go back, in ms, or null.
  due(now) {
    return this.since === null ? null : Math.max(1000, this.since + CALM_MS - now);
  }
}

// The cabinets for `n` desks: how many drawers each has.
export const DRAWERS = 4;
export const cabinets = (n) => Array.from({ length: Math.ceil(n / DRAWERS) }, (_, i) => Math.min(DRAWERS, n - i * DRAWERS));

// The stacks of bunks for `n` people: [{ x, high, first }], x from the waiting room's left. With
// the whiteboard on the wall there, two fit below it; more stand beside it, never before it.
// `after`: where the stations before them end, if there are any.
export const BUNKS_W = 42, BUNKS_GAP = 8;
export function stacks(n, board, after = null) {
  if (!n) return [];
  if (after !== null) {
    const high = n <= 2 ? 2 : 3, x = board && high > 2 ? Math.max(board.beside, after) : after;
    return Array.from({ length: Math.ceil(n / high) }, (_, i) => ({ x: x + i * (BUNKS_W + BUNKS_GAP), high, first: i * high }));
  }
  if (n <= 2) return [{ x: board ? board.under : 6, high: 2, first: 0 }];
  const row = (x, first) => Array.from({ length: Math.ceil((n - first) / 3) }, (_, i) => ({ x: x + i * (BUNKS_W + BUNKS_GAP), high: 3, first: first + i * 3 }));
  if (!board) return row(6, 0);
  // Or a low one below the board and the others after it, when that is shorter.
  const beside = row(board.beside, 0), below = [{ x: board.under, high: 2, first: 0 }, ...row(board.under + BUNKS_W + BUNKS_GAP, 2)];
  return below.at(-1).x < beside.at(-1).x ? below : beside;
}

// What is out of sight at either end, or null: { text, waiting, tip, at }. `places`: [{ name,
// x0, x1 }], out when more than half of it is; `people`: [{ x, status }], of whom those blocked
// or done count, also when they're only partly out; `at`: what to go to, the nearest who waits,
// else the nearest place.
const HALF = 30; // px from the middle of a person to either side, with their bubble
export function edges(places, people, from, to, total) {
  const side = (right) => {
    const room = right ? total - to : from;
    if (room < 1) return null;
    const mid = (p) => (p.x0 + p.x1) / 2, out = (x) => (right ? x > to : x < from);
    const near = (a, b) => (right ? a - b : b - a);
    const gone = places.filter((p) => out(mid(p))).sort((a, b) => near(mid(a), mid(b)));
    const who = (status) => people.filter((p) => p.status === status && out(p.x + (right ? HALF : -HALF))).sort((a, b) => near(a.x, b.x));
    const blocked = who("blocked"), done = who("done");
    const text = [gone.length === 1 ? gone[0].name : gone.length ? `${gone.length} more` : "", blocked.length && `${blocked.length} waiting`, done.length && `${done.length} done`]
      .filter(Boolean).join(" · ");
    return { text, waiting: blocked.length > 0, tip: gone.map((p) => p.name).join("\n"),
      at: blocked[0]?.x ?? done[0]?.x ?? (gone.length ? mid(gone[0]) : right ? total : 0) };
  };
  return { left: side(false), right: side(true) };
}

// Where to scroll for x to be in the middle.
export const scrollTo = (x, view, total) => Math.round(Math.max(0, Math.min(total - view, x - view / 2)));
// How far a turn of the wheel goes: sideways, or with a mouse's only wheel.
export const turned = (delta) => -(Math.abs(delta?.x ?? 0) >= Math.abs(delta?.y ?? 0) ? delta?.x ?? 0 : delta.y);
