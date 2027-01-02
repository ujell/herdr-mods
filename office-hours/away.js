// Since when other machines can't be reached: their offices are dark at first, and go after a while.
// Kept in one shared value, so a restart doesn't bring them back.
// No imports from "herdr" here: test/ runs this file with node.

export const AWAY = "office-hours.away"; // machine -> since when, in ms
export const GONE_MS = 15 * 60 * 1000;   // from then on its office is gone
const KEEP_MS = 30 * 24 * 60 * 60 * 1000; // for machines Herdr doesn't list any more

// What to keep now, or null when `kept` is right. `hosts`: Herdr's machines. Only one that is
// ready is back: while Herdr tries again it says "loading".
export function awaySince(hosts, kept, now) {
  const next = {}, listed = new Map(hosts.filter((h) => h.name).map((h) => [h.name, h.layout]));
  for (const [name, since] of Object.entries(kept ?? {})) {
    const layout = listed.get(name);
    if (layout ? layout !== "ready" : now - since < KEEP_MS) next[name] = since;
  }
  for (const [name, layout] of listed) if (layout === "unavailable") next[name] ??= now;
  const names = Object.keys(next);
  return names.length === Object.keys(kept ?? {}).length && names.every((n) => kept[n] === next[n]) ? null : next;
}

// The machines that can't be reached: name -> since when.
export function offline(hosts, kept, now) {
  const out = new Map();
  for (const h of hosts) {
    if (!h.name || h.layout === "ready") continue;
    const since = kept?.[h.name];
    if (since !== undefined || h.layout === "unavailable") out.set(h.name, since ?? now);
  }
  return out;
}

// How long until the next of their offices goes, in ms, or null.
export function nextGone(since, now) {
  const left = [...since.values()].map((t) => t + GONE_MS - now).filter((ms) => ms > 0);
  return left.length ? Math.min(...left) : null;
}

export function howLong(ms) {
  const min = Math.max(1, Math.floor(ms / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return h < 48 ? `${h} h` : `${Math.floor(h / 24)} days`;
}
