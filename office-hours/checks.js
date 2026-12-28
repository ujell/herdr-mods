// Whether you've checked on an agent since its turn ended. Herdr's own "done" isn't enough: it
// turns idle as soon as the agent's tab shows, here or on any other Herdr, even if you were
// looking at the agent beside it; and an agent whose tab shows is never done at all. Here an agent
// waits at its desk until its own terminal had the focus for a moment, in a window you're using.
// Kept in one shared value, so it survives a restart and a look in one window counts in all.
// No imports from "herdr" here: test/ runs this file with node.

export const CHECKS = "office-hours.checks";
export const LOOK_MS = 3000; // shorter is only passing by
const KEEP_MS = 7 * 24 * 60 * 60 * 1000; // for agents not there now: their machine may be off

const over = (a) => a.status === "idle" || a.status === "done";
// Whether two are of the same turn. `since` alone doesn't tell for an agent with a shell left
// running: it calls itself working from one turn to the next, so those have their `turn` too.
const sameTurn = (a, b) => (a?.since ?? null) === (b?.since ?? null) && (a?.turn ?? null) === (b?.turn ?? null);

export class Checks {
  constructor() {
    this.marks = {}; // address -> { since, turn, looked }, for those whose turn was seen to end
    this.busy = {};  // address -> true: was at work at the last look
    this.eyes = {};  // address -> since when you've been looking at it
  }

  // `here`: the terminal you're looking at, or null. `kept`: the shared value. Gives how long
  // until a look counts, in ms (null: you aren't looking at anyone who waits for it).
  look(list, here, kept, now) {
    let next = null;
    for (const a of list) {
      const k = a.address, since = a.since ?? null;
      if (!over(a)) {
        delete this.marks[k];
        delete this.eyes[k];
        this.busy[k] = true;
        continue;
      }
      const saved = since !== null && sameTurn(kept?.[k], a) ? kept[k] : null;
      if (!this.marks[k] && (this.busy[k] || a.status === "done" || saved)) this.marks[k] = { since, looked: false };
      delete this.busy[k];
      const m = this.marks[k];
      if (!m) continue;
      m.since = since;
      m.turn = a.turn ?? null;
      if (saved?.looked) m.looked = true;
      if (m.looked || here !== k) { delete this.eyes[k]; continue; }
      this.eyes[k] ??= now;
      const left = this.eyes[k] + LOOK_MS - now;
      if (left > 0) next = left;
      else { m.looked = true; delete this.eyes[k]; }
    }
    return next;
  }

  // Its turn is over and you haven't looked yet.
  waiting(a) {
    return over(a) && this.marks[a.address]?.looked === false;
  }

  // What to share now, or null when `kept` has it all.
  save(list, kept, now) {
    const here = new Set(list.map((a) => a.address)), next = {};
    for (const [k, m] of Object.entries(kept ?? {})) if (!here.has(k) && now - m.since < KEEP_MS) next[k] = m;
    for (const k of here) {
      const m = this.marks[k];
      if (!m || m.since === null) continue;
      next[k] = { since: m.since, looked: m.looked || (sameTurn(kept?.[k], m) && kept[k].looked) };
      if (m.turn !== null) next[k].turn = m.turn;
    }
    const keys = Object.keys(next);
    const same = keys.length === Object.keys(kept ?? {}).length
      && keys.every((k) => kept[k] && sameTurn(kept[k], next[k]) && kept[k].looked === next[k].looked);
    return same ? null : next;
  }
}
