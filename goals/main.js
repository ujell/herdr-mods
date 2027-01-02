// Goals: what you want to get done, beside the terminals. Say it in the box at the top and a model of
// Ollama turns it into goals; it also says which of them look finished, but only you tick them off.
//
// The goals are in goals.md in Herdr's folder, for you and your agents to edit as well. Herdr's
// shared values keep only what the model thought of them, which times have rung, and the last day
// you were greeted. What agents' terminals said is kept in memory, and goes to Ollama alone.
//
// Roles (props.role): the panel (default), and "toggle", the button by the tabs that shows or hides
// the layout's "goals-panel". A hidden panel only starts once it is shown, so the button looks at
// the agents and rings; without a button the panel does.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, Textarea, TextareaState } from "gpui-base";
import { readdir, unlink, writeFile } from "fs/promises";
import { agents, appHome, checking, exec, hc, home, knownAgents, layout, notify, playSound, props, readTextFile, run, setShared, shared, spaces, theme, window, writeTextFile } from "herdr";
import { CHANGES, GIT, VERDICTS, apply, askChanges, askFinished, dayCount, dayStart, due, forOthers, format, gitDid, goalsOf, hash, issueOf, lastLines, learn, linkIn, lookBack, marksOf, newlySaid, open, parse, parseToken, plainChanges, readChanges, readSuggestion, readVerdicts, same, sayChange, sayTime, tidy, today, undoOf } from "./model.js";
import { HOST, ollama } from "./ollama.js";
import { isRepo, mergeHints, sync } from "./sync.js";

// title -> { finished, why, no: you said not yet, issue: when its issue was closed, at: when that was
// found, by: the computer that found it }. The same on all computers that sync.
const HINTS = "goals.hints";
const SEEN = "goals.seen"; // title -> the evidence that was judged, on this computer
const REFUSED = "goals.refused"; // title -> { at: when you said not yet, marks: of what agents had said by then }, on this computer
const COMPUTER = "goals.computer"; // what tells this computer from others; it is random
const SYNC = "goals.sync"; // { error } of the last sync, or null
const RUNG = "goals.rung"; // title -> the time it rang for
const GREETED = "goals.greeted"; // the last day whose look back you closed
const TODAY = "goals.today"; // the goals for the button and for other mods, see forOthers() and the README
const CHECKING = "goals.checking"; // { project, at } while the model looks at its goals, for other mods
const PANEL = "goals-panel"; // the layout node the button shows and hides
const LOOK_MS = 5000;
const CHECK_GAP_MS = 20000; // between two looks at whether goals are finished
const ASK_MS = 120000; // loading a large model takes a while
const ISSUE_MS = 5 * 60000; // between two looks at whether issues are closed
const SYNC_MS = 60000; // how often it looks for what other computers changed
const SYNC_SOON_MS = 10000; // and after a change here
const UNDO_MS = 10000;
const LATE_MS = 10 * 60000;
const SETTLE_MS = 30000; // after the start, until the agents that are there have been read
const DRAG_PX = 5; // a press that moves less is a click
// What a stored color name looks like, as on the Spaces panel's avatars.
const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// The settings are the button's, for the panel too.
function options() {
  const buttonOf = (node) => (node?.content?.mod === "goals" && node.content.props?.role === "toggle" ? node : (node?.children ?? []).map(buttonOf).find(Boolean));
  return { ...props(), ...buttonOf(layout())?.content.props };
}

// The Gitea hosts you named for the Gitea mod's button. The token goes to these only, whatever
// host a goal's link names.
function giteaHosts(node = layout()) {
  const own = node?.content?.mod === "gitea" && Array.isArray(node.content.props?.hosts) ? node.content.props.hosts : [];
  return [...own.map((h) => String(h).trim().toLowerCase()).filter(Boolean), ...(node?.children ?? []).flatMap((n) => giteaHosts(n))];
}

export default class Goals extends View {
  init(_props, cx) {
    this.role = props()?.role ?? "panel";
    this.text = null; // the file
    this.doc = parse(null);
    this.loaded = false;
    this.error = null; // the file couldn't be read or written
    this.busy = false; // the model reads what you typed
    this.reply = null; // { changes, answer, error } to what you typed
    this.talk = []; // what you and the model said about it, until you apply or discard it
    this.talkOf = null; // the file it was about
    this.inbox = []; // what agents suggested: { file, from, changes, all: also those you left out }
    this.gone = new Set(); // files you have answered
    this.issuesAt = 0;
    this.syncing = false;
    this.syncedAt = 0;
    this.synced = null; // what was here after the last sync
    this.removed = null; // what brings back what you removed last
    this.over = this.overStep = null; // what the pointer is on
    this.press = null; // the last press on a goal or step, and where it is dragged to; see grab()
    this.checking = null; // the project being looked at
    this.checkedAt = 0;
    this.pending = new Set(); // projects where something happened
    this.first = true;
    this.lookedAt = null; // when it first looked at the agents
    this.live = new Map(); // agents at the last look
    this.said = new Map(); // agent -> { project, title, status, text }, also after its tab is closed
    this.minute = 0;
    if (this.role === "panel") {
      this.input = TextareaState.new({ placeholder: "What do you want to get done?" });
      this.input.set_auto_grow(1, 10);
      this.input.on("change", (_e, cx) => cx.notify());
      // Shift and Enter is a new line, which the box makes itself.
      this.input.on("submit", (e, cx) => { if (!e?.shift) this.submit(cx); });
    }
    if (checking()) return;
    this.load(cx);
    cx.timer.every(LOOK_MS, (cx) => {
      this.load(cx);
      if (!this.watches()) return;
      this.ring(cx);
      this.look(cx);
      this.issues(cx);
      this.sync(cx);
    });
  }

  // Only one copy looks at the agents and rings: the button, or else whichever panel came first.
  watches() {
    const now = Date.now(), one = globalThis.goalsWatch;
    if (one && one.copy !== this && now - one.at < 3 * LOOK_MS && (one.toggle || this.role !== "toggle")) return false;
    globalThis.goalsWatch = { copy: this, at: now, toggle: this.role === "toggle" };
    return true;
  }

  // Tells the button and other mods; only what is new, as every mod draws itself again then.
  tell() {
    // With what you left out: other copies don't know of it, and all have to tell the same.
    const goals = forOthers(this.doc, shared(HINTS), Date.now(), this.inbox.map((s) => ({ ...s, changes: s.all })));
    if (!same(goals, shared(TODAY))) setShared(TODAY, goals);
  }

  path() {
    return `${appHome()}/goals.md`;
  }

  load(cx) {
    cx.spawn(async (cx) => {
      let text, error = null;
      try { text = await readTextFile(this.path()); } catch { error = "goals.md couldn't be read"; }
      const news = await this.readInbox();
      const minute = Math.floor(Date.now() / 60000), known = this.loaded && error === this.error && (error || text === this.text);
      if (known && !news && minute === this.minute) return;
      this.minute = minute;
      this.error = error;
      if (!error && !known) {
        this.text = text;
        this.doc = parse(text);
        this.issuesAt = 0;
        if (goalsOf(this.doc, "today").concat(goalsOf(this.doc, "whenever")).some((g) => g.ticked)) this.change([], cx);
      }
      this.loaded = true;
      if (!error) this.tell();
      cx.notify();
    });
  }

  // What agents left through mcp.mjs. True when that is something else than before.
  async readInbox() {
    const dir = `${appHome()}/goals-inbox`, found = [];
    let files = [];
    try { files = (await readdir(dir)).filter((f) => /^\d+-[0-9a-f]{8}\.json$/.test(f)).sort().slice(0, 50); } catch { /* no agent suggested anything yet */ }
    for (const file of files) {
      const known = this.inbox.find((s) => s.file === file);
      if (known) { found.push(known); continue; }
      const said = readSuggestion(await readTextFile(`${dir}/${file}`).catch(() => null), spaces());
      if (said) found.push({ file, ...said, all: said.changes });
    }
    const next = found.filter((s) => !this.gone.has(s.file)), news = next.map((s) => s.file).join() !== this.inbox.map((s) => s.file).join();
    this.inbox = next;
    return news;
  }

  // Adds what is left of a suggestion, or nothing of it; its file goes once that is done.
  answer(said, add, cx) {
    this.gone.add(said.file);
    this.inbox = this.inbox.filter((s) => s !== said);
    this.change(add ? said.changes : [], cx, (ok) => {
      if (ok) unlink(`${appHome()}/goals-inbox/${said.file}`).catch(() => {});
      else this.gone.delete(said.file); // it comes back with the next look
    });
    cx.notify();
  }

  // Changes the file as it is now, not as it was last read: an agent may have written to it.
  change(changes, cx, then = () => {}) {
    cx.spawn(async (cx) => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const before = await readTextFile(this.path()), doc = parse(before), now = Date.now();
          tidy(doc, now);
          for (const c of changes) apply(doc, c, now);
          const text = format(doc);
          if (text !== before) await writeTextFile(this.path(), text, before);
          Object.assign(this, { text, doc, error: null, loaded: true });
          this.tell();
          then(true);
          return cx.notify();
        } catch { /* someone else wrote it meanwhile */ }
      }
      then(false);
      this.error = "goals.md couldn't be written";
      cx.notify();
    });
  }

  // ---- The model --------------------------------------------------------------------------------

  async ask(cx, messages, schema) {
    const own = options(), host = ollama(own.host || HOST);
    const model = own.model || (await host.models())[0];
    if (!model) throw new Error("Ollama has no model yet");
    return Promise.race([host.ask(model, messages, schema), cx.sleep(ASK_MS).then(() => { throw new Error("Ollama took too long"); })]);
  }

  submit(cx) {
    const text = this.input.value().trim();
    if (!text || this.busy) {
      if (!text) this.input.set_value(""); // Enter made an empty line
      return;
    }
    // The model knows goals by their number, so a talk ends when the list changes.
    if (this.talkOf !== this.text) this.talk = [];
    this.talkOf = this.text;
    const before = this.talk, last = before.length ? this.reply : null;
    this.talk = [...before, { role: "user", content: text }];
    this.busy = true;
    this.reply = null;
    this.input.set_value("");
    cx.notify();
    cx.spawn(async (cx) => {
      const all = spaces(), projects = all.map((s) => s.name), doc = this.doc;
      try {
        const answer = await this.ask(cx, askChanges(text, doc, projects, Date.now(), { talk: before, changes: last?.changes, here: all.find((s) => s.active)?.name }), CHANGES);
        this.reply = readChanges(answer, doc, projects, Date.now(), last?.changes);
        if (!this.reply.changes.length && !this.reply.answer) {
          this.busy = false;
          if (last?.changes.length) return this.endTalk(cx); // you dropped all of it
          this.reply.answer = "I found nothing to change in that.";
        }
        if (this.reply.answer) this.talk = [...this.talk, { role: "assistant", content: this.reply.answer }];
      } catch (e) {
        // A correction isn't a goal: what it was about stays, and it goes back into the box.
        if (last) {
          this.reply = { ...last, error: e.message };
          this.talk = before;
          if (!this.input.value()) this.input.set_value(text);
        } else this.reply = { changes: plainChanges(text), answer: "", error: `${e.message}, so this is as you typed it` };
      }
      this.busy = false;
      cx.notify();
    });
  }

  accept(cx) {
    this.change(this.reply?.changes ?? [], cx);
    this.endTalk(cx);
  }

  // Leaves one change out of a proposal: the model's `this.reply`, or what an agent suggested.
  leaveOut(from, change, cx) {
    const changes = from.changes.filter((c) => c !== change);
    if (!changes.length) return from.file ? this.answer(from, false, cx) : this.endTalk(cx);
    from.changes = changes;
    cx.notify();
  }

  leaveOutStep(from, change, step, cx) {
    const steps = change.steps.filter((s) => s !== step);
    if (!steps.length && change.do === "steps") return this.leaveOut(from, change, cx);
    from.changes = from.changes.map((c) => (c === change ? { ...c, steps } : c));
    cx.notify();
  }

  endTalk(cx) {
    this.reply = null;
    this.talk = [];
    cx.notify();
  }

  // Looks at the agents: one that stopped, or whose tab was closed, is a reason to ask whether the
  // goals of its project are finished.
  look(cx) {
    if (options().suggest === false || !this.loaded) return;
    const wanted = new Set(open(this.doc).map((g) => g.project).filter(Boolean));
    const now = new Map(agents().map((a) => [a.address, { project: a.space_name, title: a.tab_name && !/^\d+$/.test(a.tab_name) ? a.tab_name : a.title, status: a.status }]));
    for (const [address, a] of now) {
      const before = this.live.get(address);
      if (wanted.has(a.project) && a.status !== "working" && before?.status !== a.status) this.listen(address, a, cx);
    }
    for (const [address, a] of this.live) if (!now.has(address) && wanted.has(a.project)) this.pending.add(a.project);
    this.live = now;
    if (this.first) for (const p of wanted) this.pending.add(p); // the look back when you start
    this.first = false;
    this.lookedAt ??= Date.now();
    this.noteRefused();
    if (!this.checking && this.pending.size && Date.now() - this.checkedAt > CHECK_GAP_MS) {
      const [name] = this.pending;
      this.pending.delete(name);
      this.check(name, cx);
    }
  }

  // What agents had said when you answered "Not yet" is no reason to suggest it again. The panel
  // takes the answer, but only the copy that looks at the agents knows what they said.
  noteRefused() {
    if (Date.now() - this.lookedAt < SETTLE_MS) return;
    const hints = shared(HINTS) ?? {}, before = shared(REFUSED) ?? {};
    const next = Object.fromEntries(open(this.doc).filter((g) => hints[g.title]?.no).map((g) => {
      const { at } = hints[g.title], known = before[g.title];
      return [g.title, known?.at === at ? known : { at, marks: marksOf([...this.said.values()].filter((s) => s.project === g.project)) }];
    }));
    if (!same(next, before)) setShared(REFUSED, next);
  }

  // Keeps the end of what an agent said, as it is gone with its tab.
  listen(address, a, cx) {
    cx.spawn(async () => {
      try {
        const r = await hc(["read", address, "--lines", "60"]);
        if (r.code === 0) this.said.set(address, { ...a, text: lastLines(r.stdout) });
      } catch { /* closed already */ }
      while (this.said.size > 30) this.said.delete(this.said.keys().next().value);
      this.pending.add(a.project);
    });
  }

  // Adds to what is known of goals, and forgets those that aren't open any more.
  hint(news) {
    const hints = shared(HINTS) ?? {}, stamp = { at: Date.now(), by: this.computer() };
    const next = Object.fromEntries(open(this.doc).filter((g) => hints[g.title] || news[g.title]).map((g) => [g.title, learn(hints[g.title], news[g.title], stamp)]));
    if (!same(next, hints)) setShared(HINTS, next);
    this.tell();
  }

  computer() {
    if (!shared(COMPUTER)) setShared(COMPUTER, Math.random().toString(36).slice(2, 10));
    return shared(COMPUTER);
  }

  // Brings the goals together with those in your repository, if you named one.
  sync(cx) {
    const url = options().sync;
    if (!url || this.syncing || !this.loaded || this.error) return;
    const mark = (text) => hash(JSON.stringify([url, text, shared(HINTS) ?? {}]));
    const failed = Boolean(shared(SYNC)?.error), wait = !failed && this.synced !== mark(this.text) ? SYNC_SOON_MS : SYNC_MS;
    if (Date.now() - this.syncedAt < wait) return;
    this.syncing = true;
    cx.spawn(async (cx) => {
      let error = null;
      try {
        if (!isRepo(url)) throw new Error("The address of the repository isn't one that git can use");
        const { text, hints } = await sync({
          url, dir: `${appHome()}/goals-sync/${hash(url)}`,
          io: { git: (args) => exec("git", args, { timeout: 60000 }).catch(() => { throw new Error("git isn't installed"); }), read: (path) => readTextFile(path), write: (path, said) => writeFile(path, said) },
          mine: { read: async () => ({ text: await readTextFile(this.path()), hints: shared(HINTS) ?? {} }), write: (said, expected) => writeTextFile(this.path(), said, expected) },
        });
        // What you clicked meanwhile is newer.
        const next = mergeHints(shared(HINTS) ?? {}, hints, text);
        if (!same(next, shared(HINTS) ?? {})) setShared(HINTS, next);
        this.synced = mark(text);
      } catch (e) { error = e.message; }
      this.syncing = false;
      this.syncedAt = Date.now();
      if ((shared(SYNC)?.error ?? null) !== error) setShared(SYNC, error ? { error } : null);
      this.load(cx);
      this.tell();
      cx.notify();
    });
  }

  // A goal whose Gitea issue was closed looks done; that needs no model.
  issues(cx) {
    if (options().suggest === false || !this.loaded || Date.now() - this.issuesAt < ISSUE_MS) return;
    this.issuesAt = Date.now();
    const hosts = giteaHosts(), goals = open(this.doc).map((g) => ({ title: g.title, issue: issueOf(g) })).filter((g) => g.issue && hosts.includes(g.issue.host)).slice(0, 30);
    if (!goals.length) return;
    cx.spawn(async (cx) => {
      const token = parseToken(await readTextFile(`${home()}/.config/mcp-secrets.env`).catch(() => null)), news = {};
      for (const { title, issue } of goals) {
        try {
          const r = await exec("curl", ["-s", "-f", "-m", "15", ...(token ? ["-H", `Authorization: token ${token}`] : []), `https://${issue.host}/api/v1${issue.path}`], { timeout: 20000 });
          if (r.code !== 0) continue;
          const { state, closed_at } = JSON.parse(r.stdout), before = (shared(HINTS) ?? {})[title]?.issue ?? null;
          const closed = state === "closed" ? closed_at || "closed" : null;
          if (closed && closed !== before) news[title] = { issue: closed, finished: true, why: `Issue #${issue.number} is closed`, no: false };
          if (state === "open" && before) news[title] = { issue: null, finished: false, why: "" };
        } catch { /* not reachable now; it is asked again later */ }
      }
      if (Object.keys(news).length) { this.hint(news); cx.notify(); }
    });
  }

  check(name, cx) {
    const space = spaces().find((s) => s.name === name), goals = open(this.doc).filter((g) => g.project === name);
    if (!goals.length) return;
    this.checking = name;
    cx.spawn(async (cx) => {
      try {
        const hints = shared(HINTS) ?? {}, refusal = (g) => (hints[g.title]?.no ? hints[g.title] : null);
        const sinceOf = (g) => Math.max(dayStart(g.since ?? today(Date.now())), refusal(g)?.at ?? 0);
        const gitIn = async (folder, on, of) => {
          const r = await exec("git", GIT, { cwd: folder, on, timeout: 10000 }).catch(() => null);
          return r?.code === 0 ? gitDid(r.stdout, Math.min(...of.map(sinceOf))) : [];
        };
        const all = [...this.said.values()].filter((s) => s.project === name).slice(-4), fresh = goals.filter((g) => !refusal(g));
        // One you said "Not yet" to is asked about alone, with only what came since.
        for (const group of [fresh, ...goals.filter(refusal).map((g) => [g])].filter((of) => of.length)) {
          const no = refusal(group[0]), noted = (shared(REFUSED) ?? {})[group[0].title];
          const git = space?.folder ? await gitIn(space.folder, space.machine, group) : [], own = {};
          // A goal can have a folder of its own on this computer, such as another worktree.
          for (const g of group) if (g.folder && !(space && !space.machine && g.folder === space.folder)) own[g.title] = await gitIn(g.folder, null, [g]);
          // Until it is noted what agents had said by then, what they say isn't known to be new.
          const said = !no ? all : noted?.at === no.at ? newlySaid(all, noted.marks) : [];
          const judged = shared(SEEN) ?? {}, seen = (g) => hash(JSON.stringify([git, said, ...(own[g.title]?.length ? [own[g.title]] : [])]));
          // The same evidence isn't judged twice, and a closed issue needs no judging.
          const asked = group.filter((g) => (git.length || said.length || own[g.title]?.length) && judged[g.title] !== seen(g) && !(hints[g.title]?.issue && hints[g.title].finished && !no));
          if (!asked.length) continue;
          setShared(CHECKING, { project: name, at: Date.now() });
          cx.notify();
          const verdicts = readVerdicts(await this.ask(cx, askFinished(asked, { name, git, said, own, refused: no ? { [group[0].title]: no.why } : {} }), VERDICTS), asked);
          const titles = new Set(open(this.doc).map((g) => g.title));
          setShared(SEEN, { ...Object.fromEntries(Object.entries(shared(SEEN) ?? {}).filter(([title]) => titles.has(title))), ...Object.fromEntries(verdicts.map((v) => [v.title, seen(asked.find((g) => g.title === v.title))])) });
          // That nothing shows it here says nothing against what another computer found, and an
          // answer you gave while the model was thinking is newer than what it thought.
          const now = shared(HINTS) ?? {}, elsewhere = (h) => h?.finished && h.by && h.by !== this.computer(), answered = (v) => now[v.title]?.no && now[v.title].at !== no?.at;
          this.hint(Object.fromEntries(verdicts.filter((v) => !answered(v) && (v.finished || !elsewhere(now[v.title]))).map((v) => [v.title, { finished: v.finished, why: v.why, no: false }])));
        }
      } catch { /* No model, no suggestions: the box says so when you type. */ } finally {
        this.checking = null;
        if (shared(CHECKING)) setShared(CHECKING, null);
        this.checkedAt = Date.now();
        cx.notify();
      }
    });
  }

  ring(cx) {
    const now = Date.now(), rung = shared(RUNG) ?? {}, goals = due(this.doc, rung, now);
    if (!goals.length) return;
    const titles = new Set(open(this.doc).map((g) => g.title));
    setShared(RUNG, { ...Object.fromEntries(Object.entries(rung).filter(([t]) => titles.has(t))), ...Object.fromEntries(goals.map((g) => [g.title, g.at])) });
    for (const g of goals) {
      const late = now - new Date(g.at.replace(" ", "T")).getTime() > LATE_MS;
      notify({ title: g.title, body: late ? `Was due ${sayTime(g.at, now)}` : "It's time", level: "info", timeout: 60000 });
    }
    playSound("blocked");
    cx.notify();
  }

  // ---- What a click does ------------------------------------------------------------------------

  browse(link) {
    const platform = window()?.platform;
    const [command, ...args] = platform === "macos" ? ["open"] : platform === "windows" ? ["rundll32", "url.dll,FileProtocolHandler"] : ["xdg-open"];
    exec(command, [...args, link]).catch(() => notify({ title: "The link couldn't be opened", level: "error" }));
  }

  show(goal) {
    const link = linkIn(goal.title);
    if (link) return this.browse(link);
    const agent = this.agentOf(goal), space = spaces().find((s) => s.name === goal.project);
    if (agent) run("pane.focus", { terminal: agent.address });
    else if (space) run("space.select", { id: space.id });
  }

  // The agent started for a goal is the one in the tab named after it.
  agentOf(goal) {
    return agents().find((a) => a.space_name === goal.project && a.tab_name === goal.title) ?? null;
  }

  start(goal, cx) {
    const space = spaces().find((s) => s.name === goal.project);
    if (!space) return;
    cx.spawn(async () => {
      try {
        const agent = (await knownAgents({ on: space.machine })).find((a) => a.installed);
        if (!agent) return void notify({ title: "No agent is installed here", level: "warning" });
        run("tab.new", { space: space.id, name: goal.title, folder: space.folder, argv: agent.run });
      } catch { notify({ title: "Couldn't start an agent", level: "error" }); }
    });
  }

  notYet(goal, cx) {
    this.hint({ [goal.title]: { no: true } });
    cx.notify();
  }

  // Gone at once, and for a while there is an Undo.
  remove(list, goal, step, cx) {
    const undo = undoOf(this.doc, list, goal.title, step?.title ?? null);
    if (!undo) return;
    this.removed = undo;
    this.change([step ? { do: "unstep", title: goal.title, step: step.title } : { do: "remove", title: goal.title, from: list }], cx);
    cx.spawn(async (cx) => {
      await cx.sleep(UNDO_MS);
      if (this.removed === undo) { this.removed = null; cx.notify(); }
    });
  }

  undo(cx) {
    const undo = this.removed;
    this.removed = null;
    if (undo) this.change([undo], cx);
  }

  // ---- Dragging to another place ------------------------------------------------------------------
  // this.press is { from: its list, title, step: its title or null, x, y, held, moved, over }, `over`
  // being { list, before }: the goal or step it would come before, null for the end. It stays after
  // the release, held or not, as the click that comes with that has to know it was a drag.

  grab(el, from, title, step) {
    return el.on_mouse_down("left", (e, cx) => {
      if (step) cx.stop_propagation(); // else its goal is grabbed
      this.press = { from, title, step, x: e.position.x, y: e.position.y, held: true, moved: false, over: null };
      cx.notify();
    });
  }

  drags(step = false) {
    const p = this.press;
    return Boolean(p?.held && p.moved && Boolean(p.step) === step);
  }

  aim(over, cx) {
    if (same(this.press.over, over)) return;
    this.press.over = over;
    cx.notify();
  }

  // Lets what is dragged be dropped here. `all`: the titles of this list or of this goal's steps;
  // `title`: the one this is, null for what is after the last. `goal`: whose steps these are.
  target(el, t, list, all, title, goal = null) {
    const p = this.press, fits = () => this.drags(Boolean(goal)) && (!goal || (this.press.title === goal && this.press.from === list));
    if (!p?.held) return el;
    const next = all[all.indexOf(title) + 1] ?? null, moving = p.step ?? p.title, over = fits() ? p.over : null;
    // No line where it is already.
    const stays = over && over.list === p.from && (over.before === moving || (all.includes(moving) && (all[all.indexOf(moving) + 1] ?? null) === over.before));
    const shows = title !== null && over?.list === list && !stays;
    return el.relative()
      .on_mouse_move((e, cx) => { if (fits()) this.aim({ list, before: title === null ? null : e.local_position.y < e.bounds.height / 2 ? title : next }, cx); })
      .when(shows && over.before === title, (x) => x.child(this.line(t).top(0)))
      .when(shows && over.before === null && title === all.at(-1), (x) => x.child(this.line(t).bottom(0)))
      .when(Boolean(fits() && title === moving), (x) => x.opacity(0.5));
  }

  line(t) {
    return div().absolute().left(0).right(0).h(2).bg(t.accent);
  }

  // Around the list: follows the pointer while something is held, wherever it goes. It always hears
  // the release, as that can come before the press is drawn.
  follows(el) {
    return el.when(Boolean(this.press?.held), (x) => x.on_window_mouse_move((e, cx) => {
      const p = this.press, at = e.local_position;
      if (!p?.held) return;
      if (!p.moved && Math.hypot(e.position.x - p.x, e.position.y - p.y) >= DRAG_PX) { p.moved = true; cx.notify(); }
      if (at.x < 0 || at.y < 0 || at.x > e.bounds.width || at.y > e.bounds.height) this.aim(null, cx);
    })).on_window_mouse_up("left", (_e, cx) => {
      const p = this.press;
      if (!p?.held) return;
      p.held = false;
      if (p.moved && p.over) this.change([{ do: "move", title: p.title, step: p.step, from: p.from, ...p.over }], cx);
      cx.notify();
    });
  }

  // ---- Pieces -----------------------------------------------------------------------------------

  // What the pointer is on shows its ×; `key` is "over" for a goal and "overStep" for a step.
  hovers(el, key, id) {
    return el.on_hover((on, cx) => {
      if (on) this[key] = id;
      else if (this[key] === id) this[key] = null;
      else return;
      cx.notify();
    });
  }

  // Its place is kept free, so that nothing moves when it shows.
  cross(t, id, shown, tip, onClick) {
    return shown ? this.action(t, `remove-${id}`, "x", tip, onClick) : div().size(20).flex_none();
  }

  undoLine(t) {
    return h_flex().flex_none().mx(8).mb(8).pl(10).pr(6).py(5).gap(8).items_center().rounded(9).bg(t.selected)
      .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.muted).child(`Removed: ${this.removed.step?.title ?? this.removed.title}`))
      .child(this.button(t, "undo", "Undo", false, (cx) => this.undo(cx)));
  }

  icon(name, size, color) {
    return svg(`mods/workspace-chrome/${name}.svg`).size(size).flex_none().text_color(color);
  }

  action(t, id, name, tip, onClick) {
    return div().id(id).size(20).flex_none().flex().items_center().justify_center().rounded(5).cursor_pointer()
      .hover((s) => s.bg(t.raised)).tooltip(tip)
      .on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); }).child(this.icon(name, 12, t.dim));
  }

  button(t, id, text, solid, onClick) {
    return div().id(id).flex_none().h(22).px(9).flex().items_center().rounded(6).cursor_pointer().text_size(11.5).font_medium()
      .when(solid, (el) => el.bg(t.solid).text_color(t.solid_foreground)).when(!solid, (el) => el.border(1).border_color(t.input).text_color(t.muted))
      .on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); }).child(text);
  }

  row(t, goal, list, now, all) {
    const space = spaces().find((s) => s.name === goal.project), color = (shared("space.colors") ?? {})[space?.id];
    const fill = !color ? t.dim : color.startsWith("#") ? color : MARK[color] ?? t[color] ?? t.dim;
    const h = (shared(HINTS) ?? {})[goal.title], hint = h?.finished && !h.no ? h : null;
    const agent = this.agentOf(goal), days = dayCount(goal.since, now), late = goal.at && new Date(goal.at.replace(" ", "T")).getTime() <= now;
    const id = `${list}-${goal.title}`, small = (text, c = t.dim) => div().flex_none().text_size(11).text_color(c).child(text);
    const status = agent && { working: ["Agent working", t.working], blocked: ["Agent needs you", t.blocked], done: ["Agent finished", t.done], idle: ["Agent idle", t.dim] }[agent.status];
    const steps = goal.steps ?? [], ticked = steps.filter((s) => s.ticked).length, link = linkIn(goal.link ?? "");
    const more = [
      steps.length > 0 && small(`${ticked}/${steps.length}`, t.muted),
      goal.project && h_flex().flex_initial().min_w(0).gap(5).items_center().child(div().size(7).rounded(2.5).flex_none().bg(fill)).child(div().min_w(0).truncate().text_size(11).text_color(t.muted).child(goal.project)),
      goal.at && h_flex().flex_none().gap(3).items_center().child(this.icon("clock", 10, late ? t.blocked : t.dim)).child(small(sayTime(goal.at, now), late ? t.blocked : t.muted)),
      link && small(issueOf(goal) ? `#${issueOf(goal).number}` : "Link", t.done).id(`link-${id}`).cursor_pointer().tooltip(link).on_click((_e, cx) => { cx.stop_propagation(); this.browse(link); }),
      status && small(status[0], status[1]),
      days > 1 && small(`day ${days}`),
    ].filter(Boolean);
    const el = this.grab(this.hovers(v_flex().id(`goal-${id}`), "over", id), list, goal.title, null);
    return this.target(el, t, list, all, goal.title).flex_none().w_full().px(8).py(6).gap(5).rounded(8).cursor_pointer()
      .when(Boolean(hint), (el) => el.bg(t.surface).border(1).border_color(t.border)).hover((s) => s.bg(t.hover))
      .tooltip(linkIn(goal.title) ? "Open the link" : goal.check ? `Done when: ${goal.check}` : agent ? "Show its agent" : space ? "Show its space" : goal.title).on_click(() => { if (!this.press?.moved) this.show(goal); })
      .child(h_flex().w_full().gap(9).items_start()
        .child(div().id(`tick-${id}`).mt(2).size(15).flex_none().rounded_full().border(1.5).border_color(hint ? t.done : t.idle).flex().items_center().justify_center()
          .tooltip("Done").hover((s) => s.bg(t.raised)).on_click((_e, cx) => { cx.stop_propagation(); this.change([{ do: "done", title: goal.title }], cx); })
          .when(Boolean(hint), (el) => el.child(div().size(7).rounded_full().bg(t.done))))
        .child(v_flex().flex_1().min_w(0).gap(2)
          .child(div().w_full().text_size(12.5).line_height("18px").text_color(t.foreground).child(goal.title))
          .when(more.length > 0, (el) => el.child(h_flex().w_full().gap(9).items_center().children(more))))
        .when(Boolean(space) && !agent && !hint, (el) => el.child(this.action(t, `start-${id}`, "terminal", "Start an agent in a tab named after it", (cx) => this.start(goal, cx))))
        .child(this.action(t, `move-${id}`, list === "today" ? "archive" : "pin", list === "today" ? "Whenever" : "Today", (cx) => this.change([{ do: list === "today" ? "whenever" : "today", title: goal.title }], cx)))
        .child(this.cross(t, id, this.over === id, "Remove", (cx) => this.remove(list, goal, null, cx))))
      .when(steps.length > 0, (el) => el.child(v_flex().w_full().pl(20).children(steps.map((s, i) => this.step(t, list, goal, s, `${id}-${i}`)))))
      .when(Boolean(hint), (el) => el.child(h_flex().w_full().pl(24).gap(6).items_center()
        .child(div().flex_1().min_w(0).text_size(11.5).line_height("16px").text_color(t.done).child(`Looks done: ${hint.why}`))
        .child(this.button(t, `yes-${id}`, "Done", true, (cx) => this.change([{ do: "done", title: goal.title }], cx)))
        .child(this.button(t, `no-${id}`, "Not yet", false, (cx) => this.notYet(goal, cx)))));
  }

  // A step of a goal: a click anywhere on it ticks it, or takes the tick back.
  step(t, list, goal, step, id) {
    const el = this.grab(this.hovers(h_flex().id(`step-${id}`), "overStep", id), list, goal.title, step.title);
    return this.target(el, t, list, goal.steps.map((s) => s.title), step.title, goal.title).flex_none().w_full().pl(4).py(3).gap(8).items_start().rounded(6).cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { cx.stop_propagation(); if (!this.press?.moved) this.change([{ do: "step", title: goal.title, step: step.title, ticked: !step.ticked }], cx); })
      .child(div().mt(2).size(13).flex_none().rounded(4).flex().items_center().justify_center()
        .when(step.ticked, (el) => el.bg(t.idle).child(this.icon("check", 9, t.surface))).when(!step.ticked, (el) => el.border(1.5).border_color(t.idle)))
      .child(div().flex_1().min_w(0).text_size(12).line_height("17px").text_color(step.ticked ? t.dim : t.foreground).child(step.title))
      .child(this.cross(t, `step-${id}`, this.overStep === id, "Remove this step", (cx) => this.remove(list, goal, step, cx)));
  }

  finished(t, goal) {
    const id = `done-${goal.title}`;
    return this.hovers(h_flex().id(id), "over", id).flex_none().w_full().px(8).py(4).gap(9).items_center().rounded(8).cursor_pointer().hover((s) => s.bg(t.hover)).tooltip("Not done after all")
      .on_click((_e, cx) => this.change([{ do: "today", title: goal.title }], cx))
      .child(div().size(15).flex_none().rounded_full().bg(t.idle).flex().items_center().justify_center().child(this.icon("check", 10, t.surface)))
      .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(t.dim).child(goal.title))
      .child(this.cross(t, id, this.over === id, "Remove", (cx) => this.remove("done", goal, null, cx)));
  }

  card(t) {
    return v_flex().flex_none().mx(8).mb(8).p(10).gap(7).rounded(9).bg(t.surface).border(1).border_color(t.border);
  }

  // The first look of a day: what came of the last one.
  greeting(t, back, now) {
    const yesterday = today(now - 24 * 3600000), when = !back.day || back.day === yesterday ? "Yesterday" : `On ${back.day.slice(8)}.${back.day.slice(5, 7)}.`;
    const text = (s, c) => div().w_full().text_size(12).line_height("17px").text_color(c).child(s);
    return this.card(t).child(div().text_size(12.5).font_semibold().text_color(t.foreground).child("Good morning"))
      .when(back.done.length > 0, (el) => el.child(text(`${when} you finished ${back.done.map((g) => g.title).join(", ")}.`, t.muted)))
      .when(back.left.length > 0, (el) => el.child(text(`${back.left.length} ${back.left.length === 1 ? "goal came" : "goals came"} along to today.`, t.muted)))
      .child(h_flex().w_full().justify_end().child(this.button(t, "greeted", "Start the day", true, (cx) => { setShared(GREETED, today(now)); cx.notify(); })));
  }

  // What the model made of what you typed, or what an agent suggested (it has a `file`): nothing
  // changes before you say so.
  proposal(t, said, now) {
    const { changes, answer, error, file, from } = said, id = file ?? "reply";
    const close = (cx) => (file ? this.answer(said, false, cx) : this.endTalk(cx));
    // What an agent says about a goal, so that you see what you add.
    const about = (c) => [c.link, c.folder && spaces().find((s) => s.name === c.project)?.folder !== c.folder && c.folder, c.check && `Done when: ${c.check}`].filter(Boolean);
    return this.card(t).mx(0).mb(0)
      .when(Boolean(from), (el) => el.child(div().w_full().truncate().text_size(11.5).font_semibold().text_color(t.done).child(`From ${from}`)))
      .when(Boolean(error), (el) => el.child(div().w_full().text_size(11.5).line_height("16px").text_color(t.working).child(`${error}.`)))
      .when(Boolean(answer), (el) => el.child(div().w_full().text_size(12.5).line_height("18px").text_color(t.foreground).child(answer)))
      .children(changes.map((c, i) => {
        const s = sayChange(c, now);
        const head = h_flex().w_full().gap(8).items_start().child(div().w(10).flex_none().text_size(12.5).font_semibold().text_color(t.done).child(s.sign))
          .child(v_flex().flex_1().min_w(0).child(div().w_full().text_size(12.5).line_height("17px").text_color(t.foreground).child(s.text)).child(div().text_size(11).text_color(t.dim).child(s.more))
            .children(about(c).map((text) => div().w_full().text_size(11).line_height("15px").text_color(t.dim).child(text))))
          .child(this.action(t, `out-${id}-${i}`, "x", "Leave this out", (cx) => this.leaveOut(said, c, cx)));
        return v_flex().flex_none().w_full().gap(3).child(head).children((c.steps ?? []).map((step, n) => h_flex().w_full().pl(18).gap(8).items_start()
          .child(div().mt(3).size(11).flex_none().rounded(3).border(1.5).border_color(t.idle))
          .child(div().flex_1().min_w(0).text_size(12).line_height("17px").text_color(t.muted).child(step))
          .child(this.action(t, `out-${id}-${i}-${n}`, "x", "Leave this step out", (cx) => this.leaveOutStep(said, c, step, cx)))));
      }))
      .child(h_flex().w_full().gap(6).justify_end()
        .when(changes.length > 0, (el) => el.child(this.button(t, `discard-${id}`, "Discard", false, close)).child(this.button(t, `apply-${id}`, `${file ? "Add" : "Apply"}${changes.length === 1 ? "" : ` all ${changes.length}`}`, true, (cx) => (file ? this.answer(said, true, cx) : this.accept(cx)))))
        .when(!changes.length, (el) => el.child(this.button(t, "close", "OK", false, close))));
  }

  // Under the box: what you said last, and what the model makes of it.
  outcome(t, now) {
    const said = this.talk.filter((m) => m.role === "user").at(-1)?.content;
    return v_flex().id("goals-outcome").flex_none().max_h(420).px(8).pb(8).gap(6).overflow_y_scroll()
      .when(Boolean(said), (el) => el.child(div().flex_none().w_full().px(10).max_h(48).overflow_hidden().text_size(11.5).line_height("16px").text_color(t.dim).child(said)))
      .when(this.busy, (el) => el.child(h_flex().flex_none().px(4).py(4).gap(8).items_center()
        .child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900)).child(div().text_size(12).text_color(t.dim).child("Sorting it…"))))
      .when(Boolean(this.reply), (el) => el.child(this.proposal(t, this.reply, now)));
  }

  // Grows with what is in it. Enter sends.
  box(t) {
    const ready = Boolean(this.input.value().trim()) && !this.busy;
    return h_flex().flex_none().mx(8).mb(8).pl(10).pr(6).py(6).gap(6).items_end().rounded(10).bg(t.surface).border(1).border_color(t.input)
      .child(div().flex_1().min_w(0).py(2).child(Textarea.new(this.input).w_full().text_size(12.5).line_height("18px").text_color(t.foreground)))
      .child(div().id("goals-send").size(24).flex_none().rounded(7).flex().items_center().justify_center().text_size(13).font_semibold()
        .bg(ready ? t.solid : t.selected).text_color(ready ? t.solid_foreground : t.dim).tooltip("Enter sends, Shift+Enter makes a new line")
        .when(ready, (el) => el.cursor_pointer()).on_click((_e, cx) => this.submit(cx)).child("↑"));
  }

  // The button by the tabs: how far today is, or in color how many goals look done or were
  // suggested by agents, until you have answered for each.
  toggle(t) {
    const panel = find(layout(), PANEL), on = panel && !panel.hidden, { goals = [], suggested = [] } = shared(TODAY) ?? {};
    const now_ = goals.filter((g) => g.list === "today"), done = now_.filter((g) => g.done).length, looks = goals.filter((g) => g.looksDone);
    const all = looks.length + suggested.length, titles = (of) => of.map((g) => g.title).join(", ");
    const says = !all ? "Goals" : !looks.length ? `${all} new` : suggested.length ? `${all} to check` : all === 1 ? "1 looks done" : `${all} look done`;
    const color = all ? t.solid_foreground : on ? t.foreground : t.muted;
    return h_flex().size_full().px(4).items_center().bg(t.chrome).border_b(1).border_color(t.border)
      .child(h_flex().id("toggle-goals").h(26).px(8).gap(5).flex_none().items_center().rounded(6).text_size(12).cursor_pointer()
        .bg(all ? t.done : on ? t.selected : t.chrome).text_color(color)
        .when(!all, (el) => el.hover((s) => s.bg(t.hover))).when(all > 0, (el) => el.font_medium())
        .tooltip([looks.length && `Looks done: ${titles(looks)}`, suggested.length && `Suggested: ${titles(suggested)}`].filter(Boolean).join(". ") || "Goals")
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(() => run("layout.toggle", { id: PANEL }))
        .child(this.icon("circle-check", 14, color)).child(says)
        .when(!all && now_.length > 0, (el) => el.child(div().text_size(11).text_color(t.dim).child(`${done}/${now_.length}`))));
  }

  render() {
    if (this.role === "toggle") return this.toggle(theme());
    const t = theme(), now = Date.now(), day = today(now);
    const now_ = goalsOf(this.doc, "today"), whenever = goalsOf(this.doc, "whenever"), done = goalsOf(this.doc, "done").filter((g) => g.done === day);
    const back = shared(GREETED) === day ? null : lookBack(this.doc, now);
    const heading = (text) => div().px(8).pt(10).pb(3).flex_none().text_size(10.5).font_semibold().text_color(t.dim).child(text);
    const titles = { today: now_.map((g) => g.title), whenever: whenever.map((g) => g.title) };
    // An empty list shows its heading while a goal is dragged, to drop it there.
    const end = (el, list) => this.target(el, t, list, titles[list], null), dragged = this.drags();
    const empty = (text, list) => end(heading(text), list).when(dragged && this.press.over?.list === list, (el) => el.child(this.line(t).bottom(0)));
    const note = (text) => div().px(8).py(4).flex_none().text_size(12).line_height("17px").text_color(t.dim).child(text);
    return v_flex().id("goals").size_full().min_h(0)
      .child(h_flex().w_full().h(30).flex_none().pl(16).pr(14).gap(6).items_center().text_size(11.5).text_color(t.dim)
        .child(div().flex_1().min_w(0).truncate().child(this.error ?? "Goals"))
        .when(Boolean(options().sync && shared(SYNC)?.error), (el) => el.child(div().id("goals-sync").flex_none().text_color(t.working).tooltip(shared(SYNC)?.error ?? "").child("Not synced")))
        .when(Boolean(this.checking), (el) => el.child(svg("mods/workspace-chrome/spinner.svg").size(11).flex_none().text_color(t.dim).spin(900)))
        .when(now_.length + done.length > 0, (el) => el.child(`${done.length}/${now_.length + done.length}`)))
      // At the top, as Herdr's notifications cover the bottom; the list can scroll clear of them.
      .child(this.box(t))
      .when(this.busy || Boolean(this.reply), (el) => el.child(this.outcome(t, now)))
      .when(Boolean(this.removed), (el) => el.child(this.undoLine(t)))
      .when(Boolean(back), (el) => el.child(this.greeting(t, back, now)))
      .child(this.follows(v_flex().id("goals-list")).flex_1().min_h(0).px(8).pb(90).overflow_y_scroll()
        .children(this.inbox.map((said) => div().flex_none().w_full().pb(8).child(this.proposal(t, said, now))))
        .when(this.loaded && !this.inbox.length && !now_.length && !whenever.length && !done.length, (el) => el.child(note("Nothing yet. Say above what you want to do today, in your own words.")))
        .when(now_.length + done.length > 0 || dragged, (el) => el.child(now_.length ? heading("Today") : empty("Today", "today")))
        .children(now_.map((g) => this.row(t, g, "today", now, titles.today)))
        .children(done.map((g) => end(this.finished(t, g), "today")))
        .when(whenever.length > 0 || dragged, (el) => el.child(whenever.length ? heading("Whenever") : empty("Whenever", "whenever")))
        .children(whenever.map((g) => this.row(t, g, "whenever", now, titles.whenever))));
  }
}
