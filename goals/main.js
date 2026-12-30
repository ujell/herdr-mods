// Goals: what you want to get done, in the sidebar. Say it in the box at the bottom and a model of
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
import { h_flex, v_flex, Input, InputState } from "gpui-base";
import { agents, appHome, checking, exec, hc, knownAgents, layout, notify, playSound, props, readTextFile, run, setShared, shared, spaces, theme, window, writeTextFile } from "herdr";
import { CHANGES, GIT, VERDICTS, apply, askChanges, askFinished, dayCount, dayStart, due, format, gitDid, goalsOf, lastLines, linkIn, lookBack, open, parse, readChanges, readVerdicts, sayChange, sayTime, tidy, today } from "./model.js";
import { HOST, ollama } from "./ollama.js";

const HINTS = "goals.hints"; // title -> { seen: the evidence it's about, finished, why, no: you said not yet }
const RUNG = "goals.rung"; // title -> the time it rang for
const GREETED = "goals.greeted"; // the last day whose look back you closed
const COUNT = "goals.count"; // { done, all } of today, for the button
const PANEL = "goals-panel"; // the layout node the button shows and hides
const LOOK_MS = 5000;
const CHECK_GAP_MS = 20000; // between two looks at whether goals are finished
const ASK_MS = 120000; // loading a large model takes a while
const LATE_MS = 10 * 60000;
// What a stored color name looks like, as on the Spaces panel's avatars.
const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };

const hash = (text) => { let h = 5381; for (const c of text) h = (h * 33 + c.codePointAt(0)) >>> 0; return h.toString(36); };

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

export default class Goals extends View {
  init(_props, cx) {
    this.role = props()?.role ?? "panel";
    this.text = null; // the file
    this.doc = parse(null);
    this.loaded = false;
    this.error = null; // the file couldn't be read or written
    this.busy = false; // the model reads what you typed
    this.reply = null; // { changes, answer, error } to what you typed
    this.checking = null; // the project being looked at
    this.checkedAt = 0;
    this.pending = new Set(); // projects where something happened
    this.first = true;
    this.live = new Map(); // agents at the last look
    this.said = new Map(); // agent -> { project, title, status, text }, also after its tab is closed
    this.minute = 0;
    if (this.role === "panel") {
      this.input = InputState.new({ placeholder: "What do you want to get done?" });
      this.input.on("submit", (_e, cx) => this.submit(cx));
    }
    if (checking()) return;
    this.load(cx);
    cx.timer.every(LOOK_MS, (cx) => {
      this.load(cx);
      if (!this.watches()) return;
      this.ring(cx);
      this.look(cx);
    });
  }

  // Only one copy looks at the agents and rings: the button, or else whichever panel came first.
  watches() {
    const now = Date.now(), one = globalThis.goalsWatch;
    if (one && one.copy !== this && now - one.at < 3 * LOOK_MS && (one.toggle || this.role !== "toggle")) return false;
    globalThis.goalsWatch = { copy: this, at: now, toggle: this.role === "toggle" };
    return true;
  }

  count() {
    const done = goalsOf(this.doc, "done").filter((g) => g.done === today(Date.now())).length;
    const count = { done, all: done + goalsOf(this.doc, "today").length }, before = shared(COUNT);
    if (before?.done !== count.done || before?.all !== count.all) setShared(COUNT, count);
  }

  path() {
    return `${appHome()}/goals.md`;
  }

  load(cx) {
    cx.spawn(async (cx) => {
      let text, error = null;
      try { text = await readTextFile(this.path()); } catch { error = "goals.md couldn't be read"; }
      const minute = Math.floor(Date.now() / 60000), same = this.loaded && error === this.error && (error || text === this.text);
      if (same && minute === this.minute) return;
      this.minute = minute;
      this.error = error;
      if (!error && !same) {
        this.text = text;
        this.doc = parse(text);
        if (goalsOf(this.doc, "today").concat(goalsOf(this.doc, "whenever")).some((g) => g.ticked)) this.change([], cx);
      }
      this.loaded = true;
      this.count();
      cx.notify();
    });
  }

  // Changes the file as it is now, not as it was last read: an agent may have written to it.
  change(changes, cx) {
    cx.spawn(async (cx) => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const before = await readTextFile(this.path()), doc = parse(before), now = Date.now();
          tidy(doc, now);
          for (const c of changes) apply(doc, c, now);
          const text = format(doc);
          if (text !== before) await writeTextFile(this.path(), text, before);
          Object.assign(this, { text, doc, error: null, loaded: true });
          this.count();
          return cx.notify();
        } catch { /* someone else wrote it meanwhile */ }
      }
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
    if (!text || this.busy) return;
    this.busy = true;
    this.reply = null;
    this.input.set_value("");
    cx.notify();
    cx.spawn(async (cx) => {
      const projects = spaces().map((s) => s.name), doc = this.doc;
      try {
        this.reply = readChanges(await this.ask(cx, askChanges(text, doc, projects, Date.now()), CHANGES), doc, projects, Date.now());
        if (!this.reply.changes.length && !this.reply.answer) this.reply.answer = "I found nothing to change in that.";
      } catch (e) {
        // Without a model it is still a list: what you typed is one goal.
        this.reply = { changes: [{ do: "add", title: text, list: "today", project: null, at: null }], answer: "", error: e.message };
      }
      this.busy = false;
      cx.notify();
    });
  }

  accept(cx) {
    this.change(this.reply?.changes ?? [], cx);
    this.reply = null;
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
    if (!this.checking && this.pending.size && Date.now() - this.checkedAt > CHECK_GAP_MS) {
      const [name] = this.pending;
      this.pending.delete(name);
      this.check(name, cx);
    }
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

  check(name, cx) {
    const space = spaces().find((s) => s.name === name), goals = open(this.doc).filter((g) => g.project === name);
    if (!goals.length) return;
    this.checking = name;
    cx.spawn(async (cx) => {
      try {
        let git = [];
        if (space?.folder) {
          const r = await exec("git", GIT, { cwd: space.folder, on: space.machine, timeout: 10000 }).catch(() => null);
          if (r?.code === 0) git = gitDid(r.stdout, Math.min(...goals.map((g) => dayStart(g.since ?? today(Date.now())))));
        }
        const said = [...this.said.values()].filter((s) => s.project === name).slice(-4);
        if (!git.length && !said.length) return;
        const seen = hash(JSON.stringify([git, said])), hints = shared(HINTS) ?? {};
        const asked = goals.filter((g) => hints[g.title]?.seen !== seen); // the same evidence isn't judged twice
        if (!asked.length) return;
        cx.notify();
        const verdicts = readVerdicts(await this.ask(cx, askFinished(asked, { name, git, said }), VERDICTS), asked);
        const kept = Object.fromEntries(Object.entries(shared(HINTS) ?? {}).filter(([title]) => open(this.doc).some((g) => g.title === title)));
        for (const v of verdicts) kept[v.title] = { seen, finished: v.finished, why: v.why };
        setShared(HINTS, kept);
      } catch { /* No model, no suggestions: the box says so when you type. */ } finally {
        this.checking = null;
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

  show(goal) {
    const link = linkIn(goal.title), platform = window()?.platform;
    if (link) {
      const [command, ...args] = platform === "macos" ? ["open"] : platform === "windows" ? ["rundll32", "url.dll,FileProtocolHandler"] : ["xdg-open"];
      return void exec(command, [...args, link]).catch(() => notify({ title: "The link couldn't be opened", level: "error" }));
    }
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
    const hints = shared(HINTS) ?? {};
    setShared(HINTS, { ...hints, [goal.title]: { ...hints[goal.title], no: true } });
    cx.notify();
  }

  // ---- Pieces -----------------------------------------------------------------------------------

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

  row(t, goal, list, now) {
    const space = spaces().find((s) => s.name === goal.project), color = (shared("space.colors") ?? {})[space?.id];
    const fill = !color ? t.dim : color.startsWith("#") ? color : MARK[color] ?? t[color] ?? t.dim;
    const h = (shared(HINTS) ?? {})[goal.title], hint = h?.finished && !h.no ? h : null;
    const agent = this.agentOf(goal), days = dayCount(goal.since, now), late = goal.at && new Date(goal.at.replace(" ", "T")).getTime() <= now;
    const id = `${list}-${goal.title}`, small = (text, c = t.dim) => div().flex_none().text_size(11).text_color(c).child(text);
    const status = agent && { working: ["Agent working", t.working], blocked: ["Agent needs you", t.blocked], done: ["Agent finished", t.done], idle: ["Agent idle", t.dim] }[agent.status];
    const more = [
      goal.project && h_flex().flex_initial().min_w(0).gap(5).items_center().child(div().size(7).rounded(2.5).flex_none().bg(fill)).child(div().min_w(0).truncate().text_size(11).text_color(t.muted).child(goal.project)),
      goal.at && h_flex().flex_none().gap(3).items_center().child(this.icon("clock", 10, late ? t.blocked : t.dim)).child(small(sayTime(goal.at, now), late ? t.blocked : t.muted)),
      status && small(status[0], status[1]),
      days > 1 && small(`day ${days}`),
    ].filter(Boolean);
    return v_flex().id(`goal-${id}`).flex_none().w_full().px(8).py(6).gap(5).rounded(8).cursor_pointer()
      .when(Boolean(hint), (el) => el.bg(t.surface).border(1).border_color(t.border)).hover((s) => s.bg(t.hover))
      .tooltip(linkIn(goal.title) ? "Open the link" : agent ? "Show its agent" : space ? "Show its space" : goal.title).on_click(() => this.show(goal))
      .child(h_flex().w_full().gap(9).items_start()
        .child(div().id(`tick-${id}`).mt(2).size(15).flex_none().rounded_full().border(1.5).border_color(hint ? t.done : t.idle).flex().items_center().justify_center()
          .tooltip("Done").hover((s) => s.bg(t.raised)).on_click((_e, cx) => { cx.stop_propagation(); this.change([{ do: "done", title: goal.title }], cx); })
          .when(Boolean(hint), (el) => el.child(div().size(7).rounded_full().bg(t.done))))
        .child(v_flex().flex_1().min_w(0).gap(2)
          .child(div().w_full().text_size(12.5).line_height("18px").text_color(t.foreground).child(goal.title))
          .when(more.length > 0, (el) => el.child(h_flex().w_full().gap(9).items_center().children(more))))
        .when(Boolean(space) && !agent && !hint, (el) => el.child(this.action(t, `start-${id}`, "terminal", "Start an agent in a tab named after it", (cx) => this.start(goal, cx))))
        .child(this.action(t, `move-${id}`, list === "today" ? "archive" : "pin", list === "today" ? "Whenever" : "Today", (cx) => this.change([{ do: list === "today" ? "whenever" : "today", title: goal.title }], cx))))
      .when(Boolean(hint), (el) => el.child(h_flex().w_full().pl(24).gap(6).items_center()
        .child(div().flex_1().min_w(0).text_size(11.5).line_height("16px").text_color(t.done).child(`Looks done: ${hint.why}`))
        .child(this.button(t, `yes-${id}`, "Done", true, (cx) => this.change([{ do: "done", title: goal.title }], cx)))
        .child(this.button(t, `no-${id}`, "Not yet", false, (cx) => this.notYet(goal, cx)))));
  }

  finished(t, goal) {
    return h_flex().id(`done-${goal.title}`).flex_none().w_full().px(8).py(4).gap(9).items_center().rounded(8).cursor_pointer().hover((s) => s.bg(t.hover)).tooltip("Not done after all")
      .on_click((_e, cx) => this.change([{ do: "today", title: goal.title }], cx))
      .child(div().size(15).flex_none().rounded_full().bg(t.idle).flex().items_center().justify_center().child(this.icon("check", 10, t.surface)))
      .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(t.dim).child(goal.title));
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

  // What the model made of what you typed: nothing changes before you say so.
  proposal(t, now) {
    const { changes, answer, error } = this.reply;
    const close = (cx) => { this.reply = null; cx.notify(); };
    return this.card(t)
      .when(Boolean(error), (el) => el.child(div().w_full().text_size(11.5).line_height("16px").text_color(t.working).child(`${error}, so this is as you typed it.`)))
      .when(Boolean(answer), (el) => el.child(div().w_full().text_size(12.5).line_height("18px").text_color(t.foreground).child(answer)))
      .children(changes.map((c) => {
        const s = sayChange(c, now);
        return h_flex().w_full().gap(8).items_start().child(div().w(10).flex_none().text_size(12.5).font_semibold().text_color(t.done).child(s.sign))
          .child(v_flex().flex_1().min_w(0).child(div().w_full().text_size(12.5).line_height("17px").text_color(t.foreground).child(s.text)).child(div().text_size(11).text_color(t.dim).child(s.more)));
      }))
      .child(h_flex().w_full().gap(6).justify_end()
        .when(changes.length > 0, (el) => el.child(this.button(t, "discard", "Discard", false, close)).child(this.button(t, "apply", changes.length === 1 ? "Apply" : `Apply all ${changes.length}`, true, (cx) => this.accept(cx))))
        .when(!changes.length, (el) => el.child(this.button(t, "close", "OK", false, close))));
  }

  // The button by the tabs: how far today is, and a dot when a goal looks done.
  toggle(t) {
    const panel = find(layout(), PANEL), on = panel && !panel.hidden, count = shared(COUNT), hints = shared(HINTS) ?? {};
    const looksDone = open(this.doc).some((g) => hints[g.title]?.finished && !hints[g.title].no);
    return h_flex().size_full().px(4).items_center().bg(t.chrome).border_b(1).border_color(t.border)
      .child(h_flex().id("toggle-goals").h(26).px(8).gap(5).flex_none().items_center().rounded(6).text_size(12).cursor_pointer()
        .bg(on ? t.selected : t.chrome).text_color(on ? t.foreground : t.muted).hover((s) => s.bg(t.hover))
        .tooltip(looksDone ? "Something looks done" : "Goals")
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(() => run("layout.toggle", { id: PANEL }))
        .child(this.icon("circle-check", 14, on ? t.foreground : t.muted)).child("Goals")
        .when(count?.all > 0, (el) => el.child(div().text_size(11).text_color(t.dim).child(`${count.done}/${count.all}`)))
        .when(looksDone, (el) => el.child(div().size(6).flex_none().rounded_full().bg(t.done))));
  }

  render() {
    if (this.role === "toggle") return this.toggle(theme());
    const t = theme(), now = Date.now(), day = today(now);
    const now_ = goalsOf(this.doc, "today"), whenever = goalsOf(this.doc, "whenever"), done = goalsOf(this.doc, "done").filter((g) => g.done === day);
    const back = shared(GREETED) === day ? null : lookBack(this.doc, now);
    const heading = (text) => div().px(8).pt(10).pb(3).flex_none().text_size(10.5).font_semibold().text_color(t.dim).child(text);
    const note = (text) => div().px(8).py(4).flex_none().text_size(12).line_height("17px").text_color(t.dim).child(text);
    return v_flex().id("goals").size_full().min_h(0)
      .child(h_flex().w_full().h(30).flex_none().pl(16).pr(14).gap(6).items_center().text_size(11.5).text_color(t.dim)
        .child(div().flex_1().min_w(0).truncate().child(this.error ?? "Goals"))
        .when(Boolean(this.checking), (el) => el.child(svg("mods/workspace-chrome/spinner.svg").size(11).flex_none().text_color(t.dim).spin(900)))
        .when(now_.length + done.length > 0, (el) => el.child(`${done.length}/${now_.length + done.length}`)))
      .when(Boolean(back), (el) => el.child(this.greeting(t, back, now)))
      .child(v_flex().id("goals-list").flex_1().min_h(0).px(8).pb(8).overflow_y_scroll()
        .when(this.loaded && !now_.length && !whenever.length && !done.length, (el) => el.child(note("Nothing yet. Say below what you want to do today, in your own words.")))
        .when(now_.length + done.length > 0, (el) => el.child(heading("Today")))
        .children(now_.map((g) => this.row(t, g, "today", now)))
        .children(done.map((g) => this.finished(t, g)))
        .when(whenever.length > 0, (el) => el.child(heading("Whenever")))
        .children(whenever.map((g) => this.row(t, g, "whenever", now))))
      .when(Boolean(this.reply), (el) => el.child(this.proposal(t, now)))
      .child(h_flex().flex_none().mx(8).mb(8).h(34).px(10).gap(8).items_center().rounded(9).bg(t.surface).border(1).border_color(t.input)
        .when(this.busy, (el) => el.child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900)).child(div().text_size(12.5).text_color(t.dim).child("Sorting it…")))
        .when(!this.busy, (el) => el.child(div().flex_1().min_w(0).child(Input.new(this.input).h(24).w_full().text_size(12.5).text_color(t.foreground)))));
  }
}
