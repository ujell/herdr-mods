// What is left of an agent's quota: how full the plate on its desk is, and how tired it gets.
// No imports from "herdr" here: test/ runs this file with node.

// Whose quota (a key of the core's "agents.quota") an agent uses, or null when it isn't known.
export function ownerOf(a, model) {
  if (a.app === "claude-code") return "claude";
  if (a.app === "codex") return "codex";
  return /^github-copilot\//.test(model) ? "copilot" : null;
}

const LOW = 10; // percent: from here on a longer window counts, if it has less left than the hours

// { name, left, resets, windows } of a quota: the percentage left in the window that counts. That's
// the one of hours, as long as no longer one is nearly used up: 40% of a week isn't 40% of five
// hours. Without one of hours it's the one with the least. A window that has started over since it
// was read says nothing. Null when none is left to tell.
export function leftOf(quota, now) {
  const windows = (quota?.windows ?? []).filter((w) => Number.isFinite(w.used) && !(w.resets && w.resets <= now))
    .map((w) => ({ name: w.name, resets: w.resets ?? null, left: Math.max(0, Math.min(100, Math.ceil(100 - w.used))) })); // 0 only when it's all used
  if (!windows.length) return null;
  const least = windows.reduce((a, b) => (b.left < a.left ? b : a));
  const { name, left, resets } = least.left <= LOW ? least : windows.find((w) => / hours$/.test(w.name)) ?? least;
  return { name, left, resets, windows };
}

// A window's name, short enough for the plate: "5h", "wk", "mo", "3d".
export const shortName = (name) => ({ week: "wk", month: "mo" })[name] ?? String(name).replace(/^(\d+) ([a-z]).*$/, "$1$2");

// 0 (fresh) to 5 (nothing left).
const STEPS = [75, 50, 25, 10, 0];
export const stageOf = (left) => STEPS.filter((s) => left <= s).length;

// The plate's filled part, light enough for dark text on it.
export const plateColor = (left) => ["#a9dfa0", "#cfe39a", "#ffe08a", "#ffc48a", "#ffaca3", "#ffaca3"][stageOf(left)];

const pad = (n) => String(n).padStart(2, "0");
export function when(ms, now) {
  const d = new Date(ms), clock = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (d.toDateString() === new Date(now).toDateString()) return clock;
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
  return ms - now < 6 * 86400000 ? `${day} ${clock}` : `${d.getDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]}`;
}
export const quotaTip = (q, now) => q.windows
  .map((w) => `${w.name}: ${w.left}% left${w.resets ? `, resets ${when(w.resets, now)}` : ""}`).join(" · ");

// Someone at work, by stage: how they sit there, and what they do now and then: one of `acts`
// for one block in `every`. A block is one round of those animations.
export const BLOCK = 12; // ticks of frames.js
const PLANS = [
  { base: "idle", every: 1, acts: [] },
  { base: "idle", every: 20, acts: ["stretch"] },
  { base: "idle", every: 10, acts: ["yawn", "stretch"] },
  { base: "tired", every: 6, acts: ["yawn", "rub"] },
  { base: "tired", every: 3, acts: ["nod", "sip", "nod", "yawn"] },
  { base: "tired", every: 2, acts: ["nod"] },
];
const REFRESHED = ["stretch", "cheer"]; // a block each, when the quota starts over

// The poses to have ready for a stage; `since` as in poseAt.
export const posesOf = (stage, since = null) => (stage || since !== null ?[...new Set(["tired", "stretch", PLANS[stage].base, ...PLANS[stage].acts])] : []);

// The pose at a tick. `hash` is the agent's: those on one quota don't yawn all at once.
// `since`: the tick at which its quota started over, if it did.
export function poseAt(stage, ticks, hash, since = null) {
  const block = Math.floor(ticks / BLOCK);
  if (since !== null) {
    const now = REFRESHED[block - Math.ceil(since / BLOCK)];
    if (now) return now;
  }
  const { base, every, acts } = PLANS[stage], n = block + (hash % 997);
  return acts.length && n % every === 0 ? acts[(n / every) % acts.length] : base;
}

export const REFRESH_TICKS = (REFRESHED.length + 1) * BLOCK; // until that is over

// Whether one of a quota's windows started over, and that helps. `before`: window -> what was
// left of it when last known, which this brings up to date.
export function startedOver(before, q) {
  const over = q.windows.some((w) => w.left > 75 && w.left - (before[w.name] ?? 100) >= 30);
  for (const w of q.windows) before[w.name] = w.left;
  return over && q.left > 25;
}
