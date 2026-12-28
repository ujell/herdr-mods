// Which shortcuts the bar shows, what tabs are called and how they merge. No imports from "herdr"
// here: test/ runs this file with node.

// Same as the agents mod: drops a status glyph, keeps a leading bracket or quote.
const clean = (s) => (s ?? "").replace(/^[^\p{L}\p{N}\p{Ps}\p{Pi}]+/u, "").replace(/^\[ [!.] \] /, "").trim();

// The pane a tab is called after: its first agent, else its first pane.
export const leadOf = (tab, panes) => panes.find((p) => p.tab === tab.id && p.program?.agent) ?? panes.find((p) => p.tab === tab.id);

// A tab Herdr named (unnamed, or after its program) follows its agent's live
// title, as the agents list does; a name the person gave stays.
export function label(tab, lead) {
  const prog = lead?.program?.name;
  const base = tab.named ? tab.name : prog ?? "Terminal";
  if (!lead?.program?.agent) return base;
  const live = clean(lead.title);
  // clean() would strip a path's leading ~ or /: test the title with only its status glyph gone.
  const path = /^[~/]|^[A-Za-z]:\\/.test((lead.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
  const telling = live && live !== lead.terminal && live !== prog && !path && !live.includes("@") && live.toLowerCase() !== lead.program.key;
  return (tab.name === prog || !tab.named) && telling ? live : base;
}

// The tabs that can move into `target`. One with a mod's pane can't: Herdr moves only terminals.
export const mergeable = (tabs, panes, target) => tabs.filter((tab) => {
  const own = panes.filter((p) => p.tab === tab.id);
  return tab.id !== target && own.length > 0 && own.every((p) => p.terminal);
});

// Where the next pane goes in a tab with `count`: beside the first, then a 2×2 grid, then
// beside each in turn. Herdr doesn't say how big panes are.
const spot = (count) => (count === 1 ? [0, "right"] : count === 2 ? [1, "down"] : count === 3 ? [0, "down"] : [count % 4, "right"]);

// The terminals of tab `source` on their way into tab `target`, with the names their panes keep.
export function movesOf(target, source, panes) {
  const own = panes.filter((p) => p.tab === source.id);
  // The tab goes away: a name someone gave it stays on its only pane.
  return own.map(({ terminal, name }) => ({ terminal, target, name: name || (source.named && own.length === 1 ? source.name : null) }));
}

export const PATIENCE = 10000, AGAIN = 1000;

// What to do next for a terminal on its way: { commands, done?, failed? }. Asked again and again,
// as Herdr carries out each command only later, and a tab that closes can take the focus along.
// `shown` is the tab on screen. Notes in `move` what it has asked for.
export function nextStep(move, panes, shown, now) {
  move.since ??= now;
  const here = panes.find((p) => p.terminal === move.terminal), there = panes.filter((p) => p.tab === move.target);
  if (here?.tab === move.target) {
    return { done: true, commands: move.name && here.name !== move.name ? [["pane.rename", { pane: here.pane, name: move.name }]] : [] };
  }
  // Without a pane it would run on unseen: a tab of its own then.
  if (!there.length || now - move.since >= PATIENCE) {
    return { done: true, failed: true, commands: here ? [] : [["terminal.keep", { terminal: move.terminal, place: "tab" }]] };
  }
  const [at, place] = spot(there.length);
  if (shown !== move.target || !there[at].focused) {
    if (move.asked !== undefined && now - move.asked < AGAIN) return { commands: [] };
    move.asked = now;
    return { commands: [["tab.select", { id: move.target }], ["pane.focus", { pane: there[at].pane }]] };
  }
  if (here) {
    if (move.parked) return { commands: [] };
    move.parked = true;
    return { commands: [["terminal.park", { terminal: move.terminal }]] };
  }
  if (move.kept) return { commands: [] };
  move.kept = true;
  return { commands: [["terminal.keep", { terminal: move.terminal, place }]] };
}

export const ASK_EVERY = 5 * 60 * 1000;

// What knownAgents() says, down to the installed ones. By name, not by use as Herdr lists them,
// so a shortcut stays where it is.
export const installedAgents = (known) =>
  (known ?? []).filter((a) => a.installed && a.run?.length).sort((a, b) => a.name.localeCompare(b.name));

// The shortcuts for a space: a terminal, then its machine's agents. None without a space.
export function shortcutsFor(space, agents) {
  if (!space) return [];
  const open = (argv) => ({ space: space.id, ...(argv ? { argv } : {}) });
  return [
    { id: "terminal", name: "Terminal", icon: "icons/shell.svg", tint: true, open: open() },
    ...(agents ?? []).map((a) => ({ id: `agent-${a.key}`, name: a.name, icon: a.icon, tint: Boolean(a.tint), open: open(a.run) })),
  ];
}

// Whether to ask a machine again, given when it was last asked.
export const due = (asked, now) => asked === undefined || now - asked >= ASK_EVERY;
