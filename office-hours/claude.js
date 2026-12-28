// How a Claude Code agent shows what it has running besides its own turn. `tasks` come from the
// ujell-core mod (its claude.js), which reads them from the labels on Claude's terminal.

const isClaude = (a) => a.app === "claude-code" || a.program?.key === "claude";
const over = (a) => a.status === "done" || a.status === "idle";

// An agent with its tasks: "subagents" (a screen each on its desk) and "commands" (a
// server rack each in its room). One whose turn ended while work of its own goes on is
// still at its desk, waiting on it.
export function withTasks(a, tasks) {
  if (!tasks?.length || !isClaude(a)) return a;
  const subagents = tasks.filter((t) => t.work), commands = tasks.filter((t) => !t.work);
  return subagents.length && over(a)
    ? { ...a, subagents, commands, status: "working", waiting: true, task: subagents[0].title } : { ...a, subagents, commands };
}

// Claude Code's message once its turn is over and only shells are left. It calls itself
// "working" as long as they run, which for a server may be hours.
const ONLY_SHELLS = /^\s*\d+ shells? still running\s*$/i;

// Claude with its turn over, but a shell `left` running (its title): done, whatever it calls
// itself. Not with a subagent at work: that one's turn goes on by itself. `msg` and `turn` are
// its terminal's, `background` the title of a task its records say is running. That may be a
// subagent too, so it only counts when the tasks are known.
export function settled(a, { msg, turn, tasks, background } = {}) {
  if (!isClaude(a) || tasks?.some((t) => t.work)) return a;
  const shells = a.status === "working" && ONLY_SHELLS.test(msg ?? "");
  if (!shells && !(over(a) && background && tasks?.length)) return a;
  return { ...a, status: "done", turn: turn ?? null, left: tasks?.[0]?.title ?? background ?? "a shell" };
}

// What Claude says it's blocked by when it asks you something: a "permission prompt", "input
// needed", a "sandbox request", a "goal proposal".
const ASKS = /permission|input|question|approv|request|proposal|plan\b/i;
const LIMIT = /\b(?:usage|session|weekly|5-hour) limit\b/i;

// Claude stopped by its usage limit: it opens a menu about that and calls itself blocked, but
// there's nothing to do for you until the limit resets. So it's idle, and `out` of quota. `left`:
// percent of its quota, null when unknown; the last number read may be from just before the end.
// One that asks you something still does: usage credits may let it go on.
export function outOfQuota(a, { msg, left } = {}) {
  if (!isClaude(a) || a.status !== "blocked") return a;
  const none = Number.isFinite(left) && left <= 1 && !ASKS.test(msg ?? "");
  return none || LIMIT.test(msg ?? "") ? { ...a, status: "idle", out: true } : a;
}

// Once you've checked on it, it's at its desk, waiting on what it left running.
export const leftWaiting = (a) => (a.left ? { ...a, status: "working", waiting: true, task: a.left } : a);
