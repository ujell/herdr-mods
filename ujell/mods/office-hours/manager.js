// The office manager, who keeps an eye on your goals: what the Goals mod shares ("goals.today" and
// "goals.checking", see ../goals/README.md), and where that has him go.
// No imports from "herdr" here: test/ runs this file with node.

export const TODAY_GOALS = "goals.today", CHECKING = "goals.checking";
export const LOOK_EVERY = 10 * 60000; // he goes to see what Goals looks at no more often than this,
export const LOOK_MS = 8000;          // and is away at least so long, with the walk there
export const CHEER_MS = 2500;
export const STEP_MS = 3000;          // ticking a step off and nodding, once through "manager-nod"
const CHECK_MAX = 5 * 60000;          // a check that began longer ago was cut off

const pad = (n) => String(n).padStart(2, "0");
// Goals' day, which starts at four in the morning.
export function goalsDay(now) {
  const d = new Date(now);
  d.setHours(d.getHours() - 4);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const find = (node, test) => (!node || typeof node !== "object" ? null : test(node) ? node : (node.children ?? []).reduce((found, n) => found ?? find(n, test), null));
// Shared values outlive the mod that wrote them, so whether Goals is there is what the layout says.
export const hasGoals = (tree) => Boolean(find(tree, (n) => n.content?.mod === "goals"));
// Goals' panel, when it's there and closed.
export const closedPanel = (tree) => find(tree, (n) => n.id === "goals-panel" && n.hidden === true)?.id ?? null;

// { known, day, today, done, looks, steps }: today's goals, how many of them are done, all those
// that look done, and how many steps each open goal has done (by title). Not `known` when what Goals shared is from another day, or nothing yet.
export function readGoals(value, now) {
  const day = goalsDay(now), known = value?.day === day && Array.isArray(value.goals);
  const goals = known ? value.goals.filter((g) => g && typeof g.title === "string") : [];
  const today = goals.filter((g) => g.list === "today" || g.done);
  const steps = new Map(goals.filter((g) => !g.done).map((g) => [g.title, (g.steps ?? []).filter((s) => s.done).length]));
  return { known, day, today, done: today.filter((g) => g.done).length, looks: goals.filter((g) => !g.done && g.looksDone), steps };
}

// The project whose goals Goals looks at right now, or null.
export const checkingNow = (value, now) => (value?.project && now - value.at < CHECK_MAX ? value.project : null);

// Where he should be, one call per redraw.
export class Rounds {
  asks = null;     // the title of the goal he holds the sign up for
  visit = null;    // { project, until }: seeing what Goals looks at
  last = -Infinity; // when he last went to see that
  seen = null;     // { day, done, steps }: what was finished at the last call
  cheers = 0;      // until when he does
  nods = 0;        // the same, for a step

  // `rooms`: the projects with a room here, a Set. Gives { does: "cheer" } or { does: "nod" }, both
  // where he is, { does: "sign", goal, project }, { does: "look", project } or { does: "home" };
  // `project` null: from his desk.
  duty(goals, checking, rooms, now) {
    if (goals.known) {
      if (this.seen?.day === goals.day && goals.done > this.seen.done) this.cheers = now + CHEER_MS;
      if ([...goals.steps].some(([title, n]) => n > (this.seen?.steps.get(title) ?? n))) this.nods = now + STEP_MS;
      this.seen = { day: goals.day, done: goals.done, steps: goals.steps };
    }
    if (now < this.cheers) return { does: "cheer" };
    // One goal after the other: he stays with one until you have answered.
    const goal = goals.looks.find((g) => g.title === this.asks) ?? goals.looks[0] ?? null;
    this.asks = goal?.title ?? null;
    if (goal) {
      this.visit = null;
      return { does: "sign", goal, project: rooms.has(goal.project) ? goal.project : null };
    }
    if (now < this.nods) return { does: "nod" };
    if (this.visit && (!rooms.has(this.visit.project) || (this.visit.project !== checking && now >= this.visit.until))) this.visit = null;
    if (!this.visit && checking && rooms.has(checking) && now - this.last >= LOOK_EVERY) {
      this.visit = { project: checking, until: now + LOOK_MS };
      this.last = now;
    }
    return this.visit ? { does: "look", project: this.visit.project } : { does: "home" };
  }

  // How long until he does something else by himself, in ms, or null.
  due(now) {
    const next = [this.cheers, this.nods, this.visit?.until ?? 0].filter((t) => t > now);
    return next.length ? Math.min(...next) - now : null;
  }
}

// What he does where he is. Without a room (`desk` false) he stands in the hall and reads.
export function poseOf(does, goals, checking, desk = true) {
  if (does !== "home") return does;
  if (checking) return "notes";
  const usual = desk ? "idle" : "read";
  if (!goals.known) return usual;
  return !goals.today.length ? "empty" : goals.done === goals.today.length ? "sip" : usual;
}

const clock = (at) => /\d{2}:\d{2}$/.exec(at ?? "")?.[0];
export function managerTip(duty, goals, checking) {
  const lines = [];
  if (duty.does === "sign") lines.push(`“${duty.goal.title}” looks done: ${duty.goal.looksDone}`);
  else if (checking) lines.push(`Looking at what is done in ${checking}`);
  if (goals.known) {
    lines.push(goals.today.length ? `${goals.done} of ${goals.today.length} goals done today` : "No goals for today yet");
    const next = goals.today.filter((g) => !g.done && g.at?.startsWith(goals.day) && clock(g.at)).sort((a, b) => a.at.localeCompare(b.at))[0];
    if (next) lines.push(`${clock(next.at)} ${next.title}`);
  }
  return ["The manager", ...lines].join("\n");
}

// The stars for `n` finished goals in `room` art pixels: one each, or one and how many.
const STAR = 7, STEP = 6, DIGIT = 4;
export function starsFor(n, room) {
  if (n <= 0 || room < STAR) return { stars: 0, count: "" };
  if (STAR + STEP * (n - 1) <= room) return { stars: n, count: "" };
  const count = String(n);
  return { stars: 1, count: STAR + 1 + DIGIT * count.length <= room ? count : "" };
}
