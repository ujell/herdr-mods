// What goes on in the agents' folders: commits, pushes, and two agents at work in the same one.
// No imports from "herdr" here: test/ runs this file with node.

// Whether commits were pushed between two looks at a folder (each the core's git.js): the same
// commit, on the same branch, with fewer to push than before. The first push of a branch only
// gives it an upstream.
export function pushed(before, now) {
  if (!before?.commit || before.commit !== now?.commit || before.branch !== now.branch || !now.upstream) return false;
  return before.upstream ? now.ahead < before.ahead : now.ahead === 0;
}

// Groups of agents that work in one checkout while it has changes not committed, so that they
// may overwrite each other's: [{ key, agents, changes, files }]. `checkoutOf(a)`: { key, changes,
// files } or null; `files`: the names of the first few.
export function sharing(list, checkoutOf) {
  const groups = new Map();
  for (const a of list) {
    if (a.status !== "working" && a.status !== "blocked") continue;
    const c = checkoutOf(a);
    if (!c) continue;
    const g = groups.get(c.key) ?? { key: c.key, agents: [], changes: 0, files: [] };
    g.agents.push(a);
    if (c.changes > g.changes) { g.changes = c.changes; g.files = c.files ?? []; }
    groups.set(c.key, g);
  }
  return [...groups.values()].filter((g) => g.agents.length > 1 && g.changes > 0);
}

// The cable between the desks of a group: from the first to the last, a knot between each two.
// `xs`: the desks' middles.
export function cable(xs) {
  const at = [...xs].sort((a, b) => a - b);
  return { from: at[0], to: at.at(-1), plugs: at, knots: at.slice(1).map((x, i) => (x + at[i]) / 2) };
}

// The changed files on the cable's tag and, by name, in its tooltip.
export const filesTag = (n) => `${n} file${n === 1 ? "" : "s"}`;
// The tag's place is this wide, right of the cable's knot; left of it when the office cat, 16 wide
// and with its middle at `cat`, would sit on it.
export const TAG_W = 30;
export const tagLeft = (knot, cat) => cat > knot && cat < knot + 5 + TAG_W + 8;
export function filesTip({ changes, files }) {
  const more = changes - files.length;
  return files.length ? `\nChanged there:\n${files.join("\n")}${more > 0 ? `\nand ${more} more` : ""}` : "";
}

// Which side the nearest other desk is on: "l" or "r".
export function sideOf(x, xs) {
  const others = xs.filter((o) => o !== x);
  const near = others.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a), others[0] ?? x);
  return near < x ? "l" : "r";
}

// Now and then, both at once, they glare at each other: for one block (quota.js) in so many.
export const GLARE_EVERY = 5;
export const glaring = (ticks, block) => Math.floor(ticks / block) % GLARE_EVERY === 0;
