// How full an agent's context is, as books on its desk, and what it does right now, which it acts out.
// No imports from "herdr" here: test/ runs this file with node.

// A book for every 10% that is full, 0 to 10.
export const booksOf = (context) => (context ? Math.max(0, Math.min(10, Math.floor(context.used / 10))) : 0);

const tokens = (n) => (n >= 1e6 ? `${Math.round(n / 1e5) / 10}M` : `${Math.round(n / 1000)}k`);
export const contextTip = ({ used, size }) => `Context: ${used}% full${size ? ` of ${tokens(size)} tokens` : ""}`;

const isClaude = (a) => a.app === "claude-code" || a.program?.key === "claude";

// { used, size } of an agent, or null when it isn't known. `labels`: its terminal's; `claude`: the
// core's reader of them; `opencode`: what the core found of OpenCode's, by terminal. A demo agent
// gives a percentage.
export function contextOf(a, { labels, claude, opencode }) {
  if (Number.isFinite(a.context)) return { used: a.context, size: null };
  if (isClaude(a)) return claude?.context?.(labels) ?? null; // a core from before it has none
  const c = opencode?.[a.address];
  return Number.isFinite(c?.used) ? c : null;
}

// What it does, "read", "edit", "run" or "web", or null: only in its turn, and not while it waits
// for something it left running.
const DOING = { read: ["reading", "reading"], edit: ["editing files", "writing"], run: ["running a command", "typing"], web: ["looking on the web", "looking"] };
export function doingOf(a, { labels, claude, opencode }) {
  if (a.status !== "working" || a.waiting) return null;
  const kind = a.doing ?? (isClaude(a) ? claude?.doing?.(labels) : opencode?.[a.address]);
  return Object.hasOwn(DOING, kind ?? "") ? kind : null;
}
export const doingText = (kind) => DOING[kind][0];
export const doingPose = (kind) => DOING[kind][1];
