// How long agents have been waiting for you, and what they do about it: at first they wave,
// then they point at their watch, and in the end they sit there, chin in hand, while a spider
// moves in on their "!".
// No imports from "herdr" here: test/ runs this file with node.

const MIN = 60000;
export const STAGES = [2 * MIN, 10 * MIN]; // from when on they look at the watch, and are fed up
const POSES = ["wave", "watch", "bored"];

export class Waits {
  constructor() {
    this.seen = {}; // address -> when it was first seen waiting, for those that don't say since when
  }

  // Gives how long until the next one loses patience, in ms (null: nobody will).
  look(list, now) {
    const blocked = list.filter((a) => a.status === "blocked"), live = new Set(blocked.map((a) => a.address));
    for (const k of Object.keys(this.seen)) if (!live.has(k)) delete this.seen[k];
    let next = null;
    for (const a of blocked) {
      this.seen[a.address] ??= now;
      const waited = this.waited(a, now);
      for (const ms of STAGES) if (ms > waited) next = Math.min(next ?? Infinity, ms - waited);
    }
    return next;
  }

  // How long, in ms. Another machine's clock may be ahead of this one's.
  waited(a, now) {
    return Math.max(0, now - (a.since ?? this.seen[a.address] ?? now));
  }

  // 0 to 2.
  stage(a, now) {
    const waited = this.waited(a, now);
    return STAGES.filter((ms) => waited >= ms).length;
  }

  pose(a, now) {
    return POSES[this.stage(a, now)];
  }
}

// "under a minute", "12 min", "3 h", "1 h 20 min".
export function long(ms) {
  const min = Math.floor(ms / MIN), h = Math.floor(min / 60);
  if (!min) return "under a minute";
  return [h && `${h} h`, min % 60 && `${min % 60} min`].filter(Boolean).join(" ");
}
