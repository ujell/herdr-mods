// What is on the whiteboard: today's finished turns, commits, and how long agents waited for you.
// Kept in one shared value, so a restart doesn't wipe it, and every window's office has the same
// board: what is counted is remembered with it, so that two offices don't count it twice.
// No imports from "herdr" here: test/ runs this file with node.

export const TODAY = "office-hours.today";

const pad = (n) => String(n).padStart(2, "0");
export function dayOf(now) {
  const d = new Date(now);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const midnight = (now) => new Date(now).setHours(0, 0, 0, 0);

// The day's record, clean when `kept` is another day's:
//   done     space -> turns finished
//   waited   space -> ms its agents waited for you, of the waits that are over
//   commits  commit -> space
//   ends     agent -> `since` of the last end of a turn that was counted
//   waits    agent -> `since` of the last wait that was counted
export function record(kept, now) {
  const day = dayOf(now);
  return kept?.day === day ? kept : { day, done: {}, waited: {}, commits: {}, ends: {}, waits: {} };
}

const atWork = (s) => s === "working" || s === "blocked";
const over = (s) => s === "done" || s === "idle";
const plus = (counts, key, n) => ({ ...counts, [key]: (counts[key] ?? 0) + n });

// Sees agents' turns and waits end. Only what it saw begin counts: an agent that is idle when the
// office opens may have been so for days.
export class Watcher {
  constructor() {
    this.was = {}; // address -> { status, since } at the last look
  }

  // The record with what is new since the last look; the same one when nothing is.
  look(list, rec, now) {
    const was = this.was;
    this.was = Object.fromEntries(list.map((a) => [a.address, { status: a.status, since: a.since ?? null }]));
    for (const a of list) {
      const before = was[a.address], since = a.since ?? null;
      if (!before || since === null) continue;
      if (atWork(before.status) && over(a.status) && since >= midnight(now) && rec.ends[a.address] !== since) {
        rec = { ...rec, done: plus(rec.done, a.space, 1), ends: { ...rec.ends, [a.address]: since } };
      }
      if (before.status === "blocked" && a.status !== "blocked" && before.since !== null && rec.waits[a.address] !== before.since) {
        const ms = Math.min(since, now) - Math.max(before.since, midnight(now));
        rec = { ...rec, waited: plus(rec.waited, a.space, Math.max(0, ms)), waits: { ...rec.waits, [a.address]: before.since } };
      }
    }
    return rec;
  }
}

// With commits made in a space's folders; the same record when it has them all.
export function withCommits(rec, space, commits) {
  const fresh = commits.filter((c) => !(c in rec.commits));
  return fresh.length ? { ...rec, commits: { ...rec.commits, ...Object.fromEntries(fresh.map((c) => [c, space])) } } : rec;
}

// { done, commits, waited, spaces: [{ space, done, commits, waited }] }, with those who are
// waiting right now: `waiting` is a list of { space, since }.
export function totals(rec, waiting, now) {
  const spaces = new Map();
  const add = (space, key, n) => {
    if (!spaces.has(space)) spaces.set(space, { space, done: 0, commits: 0, waited: 0 });
    spaces.get(space)[key] += n;
  };
  for (const [s, n] of Object.entries(rec.done)) add(s, "done", n);
  for (const s of Object.values(rec.commits)) add(s, "commits", 1);
  for (const [s, ms] of Object.entries(rec.waited)) add(s, "waited", ms);
  for (const w of waiting) add(w.space, "waited", Math.max(0, now - Math.max(w.since, midnight(now))));
  const list = [...spaces.values()].sort((a, b) => b.done - a.done || b.commits - a.commits || b.waited - a.waited);
  const sum = (key) => list.reduce((n, s) => n + s[key], 0);
  return { done: sum("done"), commits: sum("commits"), waited: sum("waited"), spaces: list };
}

// A time short enough for the board: "0m", "23m", "1h20", "12h".
export function short(ms) {
  const min = Math.floor(ms / 60000), h = Math.floor(min / 60);
  return !h ? `${min}m` : h >= 10 || !(min % 60) ? `${h}h` : `${h}h${pad(min % 60)}`;
}
