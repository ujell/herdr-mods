// The edits behind the panel, on plain layout trees, key bindings and text.
// No imports from "herdr" here: test/ runs this file with node.

export const MODS = [
  { id: "spaces-extended", title: "Spaces extended", about: "Every space with its agents and subagents beneath it, in the sidebar." },
  { id: "where-was-i", title: "Where was I?", about: "The last agent of every project in the sidebar, to pick up where you left off." },
  { id: "quick-answer", title: "Quick answer", about: "A line at the bottom for each agent that needs you; answer it without leaving your space." },
  { id: "tabs-extended", title: "Tabs extended", about: "The tab bar with shortcuts after the last tab, for a terminal and each installed agent. Right-click a tab to merge others into it." },
  { id: "files-extended", title: "Files extended", about: "The Files panel with what's new, changed or deleted, and Markdown you can read." },
  { id: "office-hours", title: "Office hours", about: "A pixel-art office with a room per space and a desk per agent." },
  { id: "goals", title: "Goals", about: "What you want to get done today, beside your terminals. A model on your computer sorts it, and says what looks finished." },
  { id: "gitea", title: "Gitea issues", about: "A button for the open issues of the current space's repository." },
  { id: "ujell-mod-updates", title: "ujell mod updates", about: "Says when your copies of these mods are older than the ones on the git server." },
  { id: "remote-clients", title: "Remote clients", about: "Shows when Herdr on another computer is connected to this one." },
  { id: "opencode-config", title: "OpenCode config", about: "A dialog for OpenCode's providers, models, permissions and agents." },
  { id: "ujell-core", title: "ujell core", about: "What several of these mods share: it watches OpenCode and reads conversations and git for them. It shows nothing itself." },
];

// The mod the others share, those that are nothing without it, and what the rest gain from it.
export const CORE = "ujell-core";
export const NEEDS_CORE = ["where-was-i"];
export const USES_CORE = {
  "spaces-extended": "OpenCode's subagents and models, what Claude Code runs, and past conversations.",
  "quick-answer": "One line for an OpenCode agent and its subagents, not one for each of their tabs.",
  "office-hours": "Git lamps, commits, pushes and shared folders, screens and racks for what an agent runs, and OpenCode's models, errors and tokens; how much quota is left, how full a context is, and what an agent does right now.",
};
export const wantsCore = (mod) => NEEDS_CORE.includes(mod) || mod in USES_CORE;

const BLOCKS = {
  "where-was-i": { id: "where-was-i", size: { px: 360 }, min: 31 }, // folded, it is 31 high
  "quick-answer": { id: "quick-answer", size: { px: 1 } }, // it grows by a line per agent
  "office-hours": { id: "office-hours", size: { px: 160 }, min: 156, max: 400 },
  goals: { id: "goals-toggle", props: { role: "toggle" }, size: { px: 122 } }, // and its panel, below
  gitea: { id: "gitea-toggle", props: { role: "toggle" }, size: { px: 96 } },
  "ujell-mod-updates": { id: "ujell-mod-updates", size: { px: 1 } }, // it widens itself
  "remote-clients": { id: "remote-clients", size: { px: 130 } },
  "ujell-mod-settings": { id: "ujell-mod-settings", props: { role: "button" }, size: { px: 40 } },
  "ujell-core": { id: "ujell-core", size: { px: 1 } }, // it shows nothing, but must be in the layout to run
};
// What the button of Goals opens; it finds it by its id. The mod's own block, with its settings, is
// the button.
const GOALS_PANEL = "goals-panel";
const goalsPanel = () => ({
  id: GOALS_PANEL, type: "column", children: [{ id: "goals", type: "block", content: { mod: "goals" } }],
  size: { px: 372 }, min: 280, max: 720, hidden: true,
});
const SELF_SIZED =["ujell-mod-updates", "quick-answer"]; // they find their block by its id
const ANSWERING = "quick-answer-terminal"; // the block quick-answer adds while an agent is open
const TAB_BARS = ["tabs", "tabs-extended", "sheet-tabs", "terminals-bar"];
// Mods that take the place of one of Herdr's own, instead of a block of their own.
export const REPLACES = {
  "spaces-extended": { mod: "spaces", what: "Spaces panel" },
  "tabs-extended": { mod: "tabs", what: "tab bar" },
  "files-extended": { mod: "files", what: "Files panel" },
};

// The panels with a button in the tab bar (Herdr's shared "workspace.panels", where nothing
// means all of them), with Files among them or not.
export const hasFilesButton = (panels) => !Array.isArray(panels) || panels.includes("files");
export function withFilesButton(panels, on) {
  const now = Array.isArray(panels) ? panels : ["files", "changes"];
  if (now.includes("files") === on) return now;
  return on ? ["files", ...now] : now.filter((p) => p !== "files");
}

// ---- Layout trees ---------------------------------------------------------------------------

// The way from the root to the first node `match` accepts, both included, or null.
export function pathTo(node, match) {
  if (!node || typeof node !== "object") return null;
  if (match(node)) return [node];
  for (const child of node.children ?? []) {
    const rest = pathTo(child, match);
    if (rest) return [node, ...rest];
  }
  return null;
}

const shows = (...mods) => (n) => mods.includes(n.content?.mod) && (n.content.mod !== "goals" || n.content.props?.role === "toggle");
export const blockOf = (tree, mod) => pathTo(tree, shows(mod))?.at(-1) ?? null;
export const propsOf = (tree, mod) => blockOf(tree, mod)?.content.props ?? {};

function freeId(tree, id) {
  let name = id;
  for (let n = 2; pathTo(tree, (x) => x.id === name); n++) name = `${id}-${n}`;
  return name;
}

// Puts `block` right of the node at the end of `path`, making a row of the two when it isn't in one.
function putBeside(tree, path, block) {
  const node = path.at(-1), parent = path.at(-2);
  if (!parent) return false;
  const at = parent.children.indexOf(node);
  if (parent.type === "row") {
    parent.children.splice(at + 1, 0, block);
    return true;
  }
  const { size, min, max, hidden, ...inner } = node;
  const outer = Object.fromEntries(Object.entries({ size, min, max, hidden }).filter(([, v]) => v !== undefined));
  parent.children[at] = {
    id: freeId(tree, `${node.id ?? "block"}-row`), type: "row", children: [inner, block], ...outer, resizable: false, divider: null,
  };
  return true;
}

// Adds a mod where it belongs in a layout, or where it was: `was` is what removeMod returned.
// Returns what is missing when the layout has no such place, else null.
export function addMod(tree, mod, was) {
  const kept = was?.block;
  if (blockOf(tree, mod)) return null;
  const replaced = REPLACES[mod];
  if (replaced) {
    const own = blockOf(tree, replaced.mod);
    if (!own) return `This layout has no ${replaced.what} to replace.`;
    own.content = { ...own.content, mod };
    return null;
  }
  if (mod === "goals" && !pathTo(tree, (n) => n.id === GOALS_PANEL)) {
    const terminals = pathTo(tree, (n) => n.content?.tab !== undefined);
    if (!(terminals?.length > 1)) return "This layout has no place beside its terminals for the panel.";
    if (!(pathTo(tree, shows(...TAB_BARS))?.length > 1)) return "This layout has no tab bar to put it by.";
    const panel = was?.panel ? structured(was.panel) : goalsPanel();
    if (terminals.at(-2).type === "row") terminals.at(-2).children.push(panel);
    else putBeside(tree, terminals, panel);
  }
  const { id, size, min, max, props } = BLOCKS[mod];
  const block = kept ? structured(kept) : {
    id, type: "block", content: { mod, ...(props ? { props: { ...props } } : {}) }, size: { ...size },
    ...(min ? { min } : {}), ...(max ? { max } : {}),
  };
  block.id = SELF_SIZED.includes(mod) ? id : freeId(tree, block.id ?? id);

  const parent = was?.parent && pathTo(tree, (n) => n.id === was.parent && Array.isArray(n.children))?.at(-1);
  if (parent) {
    const before = was.after ? parent.children.findIndex((c) => c.id === was.after) : -1;
    if (before >= 0 || !was.after) {
      parent.children.splice(before + 1, 0, block);
      return null;
    }
  }

  if (mod === "office-hours" || mod === "quick-answer") {
    const below = mod === "quick-answer" ? 1 : 0;
    const path = pathTo(tree, (n) => n.content?.tab !== undefined);
    for (let i = (path?.length ?? 0) - 2; i >= 0; i--) {
      if (path[i].type !== "column") continue;
      path[i].children.splice(path[i].children.indexOf(path[i + 1]) + below, 0, block);
      return null;
    }
    return below ? "This layout has no column to put the lines under its terminals."
      : "This layout has no column above its terminals to put the office in.";
  }
  if (mod === "where-was-i") {
    const spaces = pathTo(tree, (n) => shows("spaces-extended", "spaces")(n) || (n.content?.mod === "sheet-side" && n.content.props?.part === "spaces"));
    if (spaces?.at(-2)?.type !== "column") return "This layout has no Spaces panel in a column to put it under.";
    spaces.at(-2).children.splice(spaces.at(-2).children.indexOf(spaces.at(-1)) + 1, 0, block);
    return null;
  }
  if (mod === "remote-clients") {
    const status = pathTo(tree, shows("workspace-status"));
    if (status) {
      if (!kept) block.content.props = { border: true };
      if (putBeside(tree, status, block)) return null;
    }
    const foot = pathTo(tree, (n) => n.id === "sidebar-footer");
    if (foot?.at(-2)?.type === "column") {
      if (!kept) block.size = { px: 24 };
      foot.at(-2).children.splice(foot.at(-2).children.indexOf(foot.at(-1)), 0, block);
      return null;
    }
    return "This layout has no status bar or sidebar footer to put it by.";
  }
  const bar = pathTo(tree, shows(...TAB_BARS));
  if (bar && putBeside(tree, bar, block)) return null;
  // The core shows nothing, so any place does.
  if (mod === CORE && (tree.type === "row" || tree.type === "column") && Array.isArray(tree.children)) {
    tree.children.push(block);
    return null;
  }
  return "This layout has no tab bar to put it by.";
}

// Turns a mod on, and with it the core it needs or uses. `kept`: mod -> what removeMod returned.
// Returns an error or null; a mod that only gains from the core is turned on without it, too.
export function turnOn(tree, mod, installed, kept = {}) {
  const needs = NEEDS_CORE.includes(mod);
  if (needs && !installed.has(CORE)) return "It needs the ujell core mod: install that first.";
  const error = addMod(tree, mod, kept[mod]);
  if (error || !wantsCore(mod) || !installed.has(CORE)) return error;
  const missing = addMod(tree, CORE, kept[CORE]);
  return needs ? missing : null;
}

// Why a mod can't be turned off, or null.
export function keepsOn(tree, mod) {
  const by = mod === CORE ? MODS.filter((m) => NEEDS_CORE.includes(m.id) && blockOf(tree, m.id)) : [];
  return by.length ? `${by.map((m) => m.title).join(" and ")} can't work without it: turn that off first.` : null;
}

const structured = (value) => JSON.parse(JSON.stringify(value));

// Takes the node at the end of `path` out, and undoes the row putBeside made for it.
function takeOut(path) {
  const parent = path.at(-2), above = path.at(-3);
  parent.children.splice(parent.children.indexOf(path.at(-1)), 1);
  const [left] = parent.children;
  if (above && parent.type === "row" && parent.children.length === 1 && parent.id === `${left.id}-row`) {
    const { size, min, max, hidden } = parent;
    const outer = Object.fromEntries(Object.entries({ size, min, max, hidden }).filter(([, v]) => v !== undefined));
    above.children[above.children.indexOf(parent)] = { ...left, ...outer };
  }
}

// Takes a mod out of a layout. Returns { block, parent, after } to put it back with addMod: the
// block, and the ids of the node it was in and of the one it came after; for Goals also its
// `panel`. Null when it wasn't there.
export function removeMod(tree, mod) {
  const path = pathTo(tree, shows(mod));
  if (!path || path.length < 2) return null;
  const node = path.at(-1), parent = path.at(-2);
  if (REPLACES[mod]) {
    node.content = { ...node.content, mod: REPLACES[mod].mod };
    return null;
  }
  if (mod === "quick-answer") parent.children = parent.children.filter((c) => c.id !== ANSWERING);
  const index = parent.children.indexOf(node);
  const taken = { block: structured(node), parent: parent.id ?? null, after: parent.children[index - 1]?.id ?? null };
  takeOut(path);
  const panel = mod === "goals" ? pathTo(tree, (n) => n.id === GOALS_PANEL) : null;
  if (panel?.length > 1) {
    taken.panel = structured(panel.at(-1));
    takeOut(panel);
  }
  return taken;
}

const empty = (v) => v === undefined || v === null || v === "" ||
  (typeof v === "object" && Object.keys(v).length === 0);

// Changes a mod's props; an empty value takes the prop out. Returns an error or null.
export function setProps(tree, mod, patch) {
  const block = blockOf(tree, mod);
  if (!block) return "Turn the mod on in this layout first.";
  const props = { ...(block.content.props ?? {}) };
  for (const [key, value] of Object.entries(patch)) {
    if (empty(value)) delete props[key];
    else props[key] = value;
  }
  const { props: _old, ...content } = block.content;
  block.content = Object.keys(props).length ? { ...content, props } : content;
  return null;
}

// ---- Values people type ---------------------------------------------------------------------

// A Gitea host as the mod compares it: a name with an optional port. Accepts a pasted address.
export function readHost(text) {
  const host = String(text).trim().toLowerCase().replace(/^[a-z+]+:\/\//, "").replace(/^[^@/]*@/, "").replace(/\/.*$/, "");
  return /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/.test(host) ? host : null;
}

// Where Ollama is: an http or https address without what follows the port, or null.
export function readAddress(text) {
  const address = String(text).trim().replace(/\/+$/, "");
  return /^https?:\/\/(?:[a-z0-9]([a-z0-9.-]*[a-z0-9])?|\[[0-9a-f:]+\])(:\d{1,5})?$/i.test(address) ? address : null;
}

// The address of a git repository, over ssh or https and without a password in it, or null.
export function readRepoAddress(text) {
  const address = String(text).trim();
  return /^(?:https:\/\/[^\s@]+|ssh:\/\/[^\s-][^\s]*|[\w.][\w.-]*@[\w.][\w.-]*:[^\s]+)$/.test(address) ? address : null;
}

// { location } (undefined when both are empty), or { error }.
export function readLocation(lat, lon) {
  const [a, b] = [lat, lon].map((s) => String(s).trim().replace(",", "."));
  if (!a && !b) return { location: undefined };
  if (!a || !b) return { error: "Fill in both latitude and longitude." };
  const ok = (s, max) => /^[+-]?\d+(\.\d+)?$/.test(s) && Math.abs(Number(s)) <= max;
  if (!ok(a, 90)) return { error: "Latitude is a number from -90 to 90." };
  if (!ok(b, 180)) return { error: "Longitude is a number from -180 to 180." };
  return { location: { lat: Number(a), lon: Number(b) } };
}

// ---- The office's decorations ----------------------------------------------------------------

// The festive days and the extras an installed office knows, each [id, name], out of the text
// of its calendar.js. Empty for an office from before it had any.
export function readDecorations(text) {
  const list = (name) => {
    try {
      const found = JSON.parse(new RegExp(`${name} = (\\[[^;]*\\]);`).exec(text ?? "")?.[1] ?? "[]");
      return found.filter((e) => Array.isArray(e) && e.length === 2 && e.every((s) => typeof s === "string"));
    } catch {
      return [];
    }
  };
  return { days: list("OCCASIONS"), extras: list("EXTRAS") };
}

// How the office's people move, out of the text of its assets.js, for partAt.
export function readMoves(text) {
  const read = (name) => JSON.parse(new RegExp(`const ${name} = (\\{[^;]*\\});`).exec(text)[1]);
  try {
    return { anims: read("ANIMS"), frames: read("FRAMES"), sizes: read("SHEET_SIZE") };
  } catch {
    return { anims: {}, frames: {}, sizes: {} };
  }
}

// What of which sheet shows a pose after so many ticks (as the office's frames.js does it):
// { sheet, x, y, w, h }, or null when that isn't known.
export const MOVE_MS = 250;
export function partAt({ anims, frames, sizes }, pose, ticks) {
  if (!anims[pose] || !frames[pose]) return null;
  const [order, ms] = anims[pose], [sheet, at] = frames[pose];
  const spot = at[order[Math.floor(ticks / Math.max(1, Math.round(ms / MOVE_MS))) % order.length]], size = sizes[sheet];
  return spot && size ? { sheet, x: spot[0], y: spot[1], w: size[0], h: size[1] } : null;
}

// The ids that are off, with `ids` turned on or off. Everything is on until it's in the list.
export function switchOff(off, ids, on) {
  const rest = (Array.isArray(off) ? off : []).filter((id) => !ids.includes(id));
  return on ? rest : [...rest, ...ids];
}

// ---- The token's line in the secrets file ----------------------------------------------------

const TOKEN_LINE = /^[ \t]*(?:export[ \t]+)?GITEA_TOKEN[ \t]*=[ \t]*(.*)$/m;

export const hasToken = (text) => Boolean(TOKEN_LINE.exec(text ?? "")?.[1].trim().replace(/^(["'])\s*\1$/, ""));

// The file with the token set, every other line as it was; null when `token` can't be one.
export function withToken(text, token) {
  if (!/^[A-Za-z0-9._~+/=-]+$/.test(token)) return null;
  const line = `export GITEA_TOKEN=${token}`;
  const old = text ?? "";
  if (TOKEN_LINE.test(old)) return old.replace(TOKEN_LINE, (all) => line + (all.endsWith("\r") ? "\r" : ""));
  return `${old}${old && !old.endsWith("\n") ? "\n" : ""}${line}\n`;
}

// ---- Keys -----------------------------------------------------------------------------------

const MODIFIERS = ["ctrl", "alt", "shift", "cmd", "fn", "secondary"];
const ALIASES = { super: "cmd", win: "cmd" };

// A key as keys.json writes it, with its modifiers in one order, or null when it isn't one.
// Plain letters are refused: they would no longer reach the terminal.
export function readKey(text) {
  const parts = /^((?:[a-z]+-)*)(\S+)$/.exec(String(text).trim().toLowerCase().replace(/\s*\+\s*(?=\S)/g, "-").replace(/\s+/g, "-"));
  if (!parts) return null;
  const mods = parts[1].split("-").filter(Boolean).map((m) => ALIASES[m] ?? m);
  const key = parts[2];
  if (mods.some((m) => !MODIFIERS.includes(m)) || !/^([^\s]|f\d{1,2}|[a-z]{2,})$/.test(key)) return null;
  if (MODIFIERS.includes(ALIASES[key] ?? key)) return null;
  const alone = /^f\d{1,2}$/.test(key) || key === "escape";
  if (!alone && !mods.some((m) => m !== "shift")) return null;
  return [...MODIFIERS.filter((m) => mods.includes(m)), key].join("-");
}

export function keyOf(keys, section, action) {
  return Object.entries(keys?.[section] ?? {}).find(([, a]) => a === action)?.[0] ?? "";
}

// Binds `key` to an action in place of its old one; an empty key only unbinds. Returns an error
// or null, and changes nothing on an error.
export function bindKey(keys, section, action, text) {
  const wanted = String(text).trim();
  const key = wanted ? readKey(wanted) : "";
  if (key === null) return "Write it like ctrl-shift-i, with ctrl, alt or cmd (or a key like f5).";
  if (key) {
    for (const s of new Set([section, "global"])) {
      for (const [k, a] of Object.entries(keys[s] ?? {})) {
        if (readKey(k) === key && !(s === section && a === action)) {
          return `${key} already runs ${typeof a === "string" ? a : a?.command ?? "something else"}.`;
        }
      }
    }
  }
  const rest = Object.fromEntries(Object.entries(keys[section] ?? {}).filter(([, a]) => a !== action));
  if (key) rest[key] = action;
  if (Object.keys(rest).length) keys[section] = rest;
  else delete keys[section];
  return null;
}

// ---- What a mod still needs -------------------------------------------------------------------

// "missing" (not installed), "off", "setup" with what to do, or "ready".
export function statusOf(mod, { installed, tree, token }) {
  if (!installed.has(mod)) return { state: "missing", text: "Not installed" };
  if (mod === "opencode-config") return { state: "ready", text: "Ready" };
  if (!blockOf(tree, mod)) return { state: "off", text: "Off in this layout" };
  const props = propsOf(tree, mod);
  if (mod === "gitea" && !props.hosts?.length) return { state: "setup", text: "Needs a Gitea host" };
  if (mod === "gitea" && !token) return { state: "setup", text: "Needs a token" };
  if (mod === "ujell-mod-updates" && !props.repo) return { state: "setup", text: "Needs your checkout's folder" };
  if (wantsCore(mod) && !(installed.has(CORE) && blockOf(tree, CORE))) {
    return NEEDS_CORE.includes(mod) ? { state: "setup", text: "Needs ujell core" } : { state: "ready", text: "Ready; ujell core adds more" };
  }
  return { state: "ready", text: "Ready" };
}
