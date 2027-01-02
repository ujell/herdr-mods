// Keeps the goals the same on several computers, through a private git repository of yours.
// In it are goals.md, without the folders, which differ between computers, and goals.json with
// what looks done. Both sides' changes are merged goal by goal. Nothing here knows of Herdr, so
// the tests run it with real repositories.
import { LISTS, arrange, format, goalsOf, open, parse, put, same } from "./model.js";

// ---- Merging -----------------------------------------------------------------------------------

const FIELDS = ["project", "at", "since", "done", "link", "check", "from"];
const eachGoal = (doc, change) => { for (const list of LISTS) for (const g of goalsOf(doc, list)) change(g, list); };

// The goals as the repository has them.
export function shareable(text) {
  if (text === null) return null;
  const doc = parse(text);
  eachGoal(doc, (g) => { delete g.folder; });
  return format(doc);
}

// The repository's goals with the folders that this computer knows.
export function withFolders(text, local) {
  const doc = parse(text), folders = new Map();
  eachGoal(parse(local), (g) => { if (g.folder) folders.set(g.title, g.folder); });
  eachGoal(doc, (g) => { if (folders.has(g.title)) g.folder = folders.get(g.title); });
  return format(doc);
}

// An open goal is known by its title; one that is done also by its day, as it can come again.
function index(doc) {
  const goals = new Map();
  eachGoal(doc, (goal, list) => goals.set(list === "done" ? `done ${goal.done} ${goal.title}` : `open ${goal.title}`, { goal, list }));
  return goals;
}

function drop(doc, goal) {
  for (const s of doc) {
    const i = s.lines.indexOf(goal);
    if (i >= 0) s.lines.splice(i, 1);
  }
}

// What changed here wins over what is there, and what is there over what didn't change here.
const pick = (was, mine, theirs) => (was === undefined ? theirs ?? mine : same(mine ?? null, was ?? null) ? theirs : mine);

const titlesOf = (all) => (all ?? []).map((x) => x.title);
// Whether these were put in another order since `was`: not when some only went, or came at the end.
const reordered = (was, mine) => !same(mine, [...was.filter((x) => mine.includes(x)), ...mine.filter((x) => !was.includes(x))]);

function mergeSteps(was, mine = [], theirs = []) {
  const of = (steps, title) => (steps ?? []).find((s) => s.title === title);
  const order = titlesOf(mine), merged = [
    ...theirs.filter((s) => !of(was, s.title) || of(mine, s.title)).map((s) => {
      const own = of(mine, s.title), old = of(was, s.title);
      return { ...s, ticked: !own ? s.ticked : old ? pick(old.ticked, own.ticked, s.ticked) : own.ticked || s.ticked };
    }),
    ...mine.filter((s) => !of(theirs, s.title) && !of(was, s.title)),
  ];
  if (!was || !reordered(titlesOf(was), order)) return merged;
  // In the order here; what only they have stays where it is.
  const sorted = merged.filter((s) => order.includes(s.title)).sort((a, b) => order.indexOf(a.title) - order.indexOf(b.title));
  return merged.map((s) => (order.includes(s.title) ? sorted.shift() : s));
}

const headOf = (s) => s.list ?? (/^#/.test(s.lines[0] ?? "") ? s.lines[0] : "");
const notesOf = (s) => (s?.lines ?? []).slice(s && headOf(s) ? 1 : 0).filter((l) => typeof l === "string" && l.trim());

// Makes the changes from `base` to `local` in `remote`. A goal that one side removed or ticked off
// stays so, whatever the other did to it meanwhile.
function replay(base, local, remote) {
  const was = parse(base ?? ""), mine = parse(local), out = parse(remote), old = index(was), own = index(mine), there = index(out);
  for (const [key, { goal }] of there) if (old.has(key) && !own.has(key)) drop(out, goal);
  for (const [key, { goal, list }] of own) {
    const before = old.get(key), theirs = there.get(key);
    if (!theirs) { if (!before) put(out, list, goal); continue; }
    if (before && before.list === list && same(before.goal, goal)) continue;
    for (const f of FIELDS) theirs.goal[f] = pick(before && (before.goal[f] ?? null), goal[f], theirs.goal[f]);
    theirs.goal.steps = mergeSteps(before?.goal.steps, goal.steps, theirs.goal.steps);
    const to = pick(before?.list, list, theirs.list);
    if (to !== theirs.list) { drop(out, theirs.goal); put(out, to, theirs.goal); }
  }
  // An order given here wins, as any change here does; without one theirs stays. Lists that never
  // met have no order in common.
  for (const list of base === null ? [] : ["today", "whenever"]) {
    const order = titlesOf(goalsOf(mine, list));
    if (reordered(titlesOf(goalsOf(was, list)), order)) arrange(out, list, order);
  }
  for (const s of mine) {
    const same_ = (x) => headOf(x) === headOf(s), before = notesOf(was.find(same_)), notes = notesOf(s), to = out.find(same_);
    if (!to) { if (notes.length && !was.some(same_)) out.push({ list: null, lines: [...(headOf(s) ? ["", headOf(s)] : []), "", ...notes] }); continue; }
    to.lines = to.lines.filter((l, i) => typeof l !== "string" || i === 0 || !before.includes(l) || notes.includes(l));
    to.lines.push(...notes.filter((l) => !before.includes(l) && !to.lines.includes(l)));
  }
  return format(out);
}

// Three times shareable() text, or null for what isn't there: what both last agreed on, this
// computer's, and the repository's. If only one side changed, that side is taken as it is, order
// and all; otherwise two computers would go on correcting each other.
export function mergeText(base, local, remote) {
  if (remote === null || remote === local) return local;
  if (local === null || local === base) return remote;
  return remote === base ? local : replay(base, local, remote);
}

const text = (v, most) => (typeof v === "string" ? v.slice(0, most) : null);
// What looks done, title -> { finished, why, no, issue, at, by }: for each open goal what was found last.
export function mergeHints(mine, theirs, goals) {
  const at = (h) => (Number.isFinite(h?.at) ? h.at : 0), out = {};
  for (const { title } of open(parse(goals ?? ""))) {
    const a = mine?.[title], b = theirs?.[title], h = !b || (a && at(a) > at(b)) ? a : b;
    if (h && typeof h === "object") out[title] = { finished: h.finished === true, why: text(h.why, 200) ?? "", no: h.no === true, issue: text(h.issue, 40), at: at(h), by: text(h.by, 20) };
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)));
}

// ---- The repository ----------------------------------------------------------------------------

// Where a repository may be: over ssh or https, and without a password in it.
export const isRepo = (url) => /^(?:https:\/\/[^\s@]+|ssh:\/\/[^\s-][^\s]*|[\w.][\w.-]*@[\w.][\w.-]*:[^\s]+)$/.test(url ?? "");

export function sayTrouble(stderr) {
  const said = String(stderr);
  if (/could not read (username|password)|authentication failed|permission denied|publickey|host key/i.test(said)) return "git can't log in to the repository on its own";
  if (/resolve host|unable to access|timed out|connection|network/i.test(said)) return "The repository can't be reached";
  if (/not found|does not exist|not appear to be a git/i.test(said)) return "There is no such repository, or you may not see it";
  return said.trim().split("\n").filter(Boolean).at(-1)?.slice(0, 160) || "git didn't work";
}

// No name of yours, no hooks, no signing and no changed line ends: these commits are made by a mod.
const QUIET = ["-c", "user.name=Goals", "-c", "user.email=goals@localhost", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=.git/no-hooks", "-c", "core.autocrlf=false"];
const readJson = (said) => { try { return JSON.parse(said) ?? null; } catch { return null; } };

// Brings both sides together and gives { text, hints }, as they are now on both.
// `dir`: a folder of its own for this repository. `io`: git(args) -> { code, stdout, stderr },
// read(path) -> text or null, write(path, text). `mine`: read() -> { text, hints } and
// write(text, expected), which rejects when the file isn't as expected any more.
export async function sync({ url, dir, io, mine }) {
  const git = async (...args) => {
    const r = await io.git(["-C", dir, ...QUIET, ...args]);
    if (r.code !== 0) throw new Error(sayTrouble(r.stderr));
    return r.stdout;
  };
  if ((await io.read(`${dir}/.git/HEAD`)) === null) {
    const r = await io.git(["init", "-q", "--", dir]);
    if (r.code !== 0) throw new Error(sayTrouble(r.stderr));
  }
  let trouble;
  for (let round = 0; round < 3; round++) {
    const heads = await git("ls-remote", "--symref", "--", url, "HEAD", "refs/heads/main");
    const branch = /^ref: (refs\/heads\/\S+)\tHEAD$/m.exec(heads)?.[1] ?? "refs/heads/main";
    const head = (/^([0-9a-f]{40,64})\tHEAD$/m.exec(heads) ?? /^([0-9a-f]{40,64})\trefs\/heads\/main$/m.exec(heads))?.[1] ?? null;
    // What both sides last agreed on. Without it nothing counts as removed.
    const agreed = readJson(await io.read(`${dir}.json`));
    let theirs = { text: null, hints: {} };
    if (head) {
      if (head !== agreed?.head) await git("fetch", "-q", "--no-tags", "--", url, branch);
      await git("checkout", "-q", "-f", "--detach", head);
      theirs = { text: shareable(await io.read(`${dir}/goals.md`)), hints: readJson(await io.read(`${dir}/goals.json`)) ?? {} };
    }
    const own = await mine.read();
    const goals = mergeText(typeof agreed?.text === "string" ? agreed.text : null, shareable(own.text), theirs.text);
    if (goals === null) return { text: null, hints: own.hints }; // no goals anywhere yet
    const hints = mergeHints(own.hints, theirs.hints, goals);
    let here = own.text;
    if (shareable(own.text) !== goals) {
      here = withFolders(goals, own.text);
      try { await mine.write(here, own.text); } catch { trouble = "goals.md changes all the time"; continue; }
    }
    // Only now, with their changes in the file here, is theirs what both agree on.
    const agree = (commit, said) => io.write(`${dir}.json`, JSON.stringify({ head: commit, text: said }));
    if (theirs.text !== null && head !== agreed?.head) await agree(head, theirs.text);
    if (goals === theirs.text && same(hints, theirs.hints)) return { text: here, hints };
    await io.write(`${dir}/goals.md`, goals);
    await io.write(`${dir}/goals.json`, `${JSON.stringify(hints, null, 2)}\n`);
    await git("add", "-f", "--", "goals.md", "goals.json");
    await git("commit", "-q", "--allow-empty", "-m", "Goals");
    try { await git("push", "-q", "--", url, `HEAD:${branch}`); } catch (e) { trouble = e.message; continue; } // another computer was faster
    await agree((await git("rev-parse", "HEAD")).trim(), goals);
    return { text: here, hints };
  }
  throw new Error(trouble);
}
