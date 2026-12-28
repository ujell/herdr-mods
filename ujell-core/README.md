# ujell core

One look at your agents instead of one per mod: what several mods of this
repository share.

<img src="../docs/ujell-core.png" width="764" alt="The same sidebar twice: without ujell core it lists spaces and agents; with it also an OpenCode subagent, model names and past conversations">

It shows nothing itself. While it runs, it

- asks OpenCode what its agents do: their subagents, model, tokens, how full their
  context is, their last tool, and how their last turn ended;
- reads what Claude Code has running from the labels its
  [hook](../spaces-extended/README.md#claude-codes-subagents) puts on Claude's terminal,
  and [how full its context is and what it does](#claudes-context-and-what-it-does);
- finds past Claude Code and OpenCode conversations;
- reads the git state of a folder;
- reads how much of your Claude, Codex and Copilot subscriptions is used.

| Mod | Without the core |
|---|---|
| [Where was I?](../where-was-i/README.md) | **Doesn't work:** it only says that it needs the core. |
| [Spaces extended](../spaces-extended/README.md) | Spaces, agents and sub-agent terminals. No OpenCode subagents or models, nothing of what Claude Code has running, no past conversations. |
| [Office hours](../office-hours/README.md) | Rooms, desks and everyone in them. No git lamps, commits, pushes or shared folders, no screens for subagents, no racks for Claude Code's commands, no OpenCode models or errors, no quota, nothing of how full a context is or what an agent does right now; desks get messy by time only. |
| [Quick answer](../quick-answer/README.md) | A tab opened on an OpenCode subagent gets a line of its own beside its main agent's. |

The other mods don't use it.

## How it finds OpenCode's subagents

While an OpenCode terminal is open and the Herdr window is in front, the core asks
the local OpenCode V2 service (`opencode api`) every three seconds for running
subagent jobs, and at once when an OpenCode agent changes its state. It reads
session IDs from `hc get` terminal records. A session is fetched again only while
it runs or once as it stops; in the background the core asks nothing and catches
up within three seconds of coming back. It matches a job only when exactly one
terminal holds its root session, and hides it otherwise rather than guess.

OpenCode must be on the PATH available to Herdr or in `~/.opencode/bin/`; on
Windows the core recognizes `opencode.exe` and the `opencode.cmd` npm shim.
Terminals on other Herdr machines are asked through herdr-core while they're
connected and run an OpenCode terminal. A turn that ended is asked about once; one
you stopped isn't an error.

## How it knows your quotas

Once a minute while Herdr's window can be seen, and only for the kinds of agents you
have open on this computer. Nothing is asked online:

- **Claude:** `~/.claude/statusline/.usage-cache.json`, which the status line of
  Herdr's Agent Usage writes.
- **Codex:** the lines with limits at the end of the newest file in
  `~/.codex/sessions`, picked out with `sh`, or PowerShell on Windows.
- **Copilot:** what Herdr's Agent Usage shares.

Only percentages and reset times are kept.

## Claude's context, and what it does

[Office hours](../office-hours/README.md) shows both. Claude Code tells how full its
context is only to its status line, and what it does only to a hook. Both go in
`.claude/settings.json` in your home folder, on each machine Claude runs on, and need
`node` and Herdr's `hc` on the PATH Claude runs with. Restart Claude sessions that were
already open. Use the full paths of the installed mods in place of
`/home/user/.config/herdr-app/mods` (on Windows, with forward slashes).

**The context:** the status line [`claude-statusline.mjs`](claude-statusline.mjs). It shows
the context and your limits (`context 62% · 5h 13% · week 40%`):

```json
"statusLine": { "type": "command", "command": "node \"/home/user/.config/herdr-app/mods/ujell-core/claude-statusline.mjs\"" }
```

There can be only one status line. To keep one you have, put it after `--`; it is shown
as before. For the one of Herdr's Agent Usage, which tells your quota, the command is:

```sh
node "/home/user/.config/herdr-app/mods/ujell-core/claude-statusline.mjs" -- node "/home/user/.config/herdr-app/mods/agent-usage/claude-statusline.mjs"
```

What follows `--` is started directly, not by a shell. For a line of shell, use
`-- sh -c '…'`, and on Windows name a program, not a `.cmd` file.

**What it does:** the hook of [Spaces extended](../spaces-extended/README.md#claude-codes-subagents)
once more, for every tool call and with `doing` after it. Add this to `PreToolUse`, next to
what is there:

```json
"PreToolUse": [{ "hooks": [{ "type": "command", "command": "node", "args": ["/home/user/.config/herdr-app/mods/spaces-extended/claude-hook.mjs", "doing"], "async": true, "timeout": 10 }] }]
```

`async` lets Claude go on without waiting for it. It starts `node` for each tool call, for
about a twentieth of a second. The other hooks, `Stop` above all, clear it when the turn is
over, so set those up too.

They label Claude's terminal (see `hc get`) with `claude.context`, the percentage and the
context's size, and `claude.doing`, one of `read`, `edit`, `run` and `web`; never with a
file's name, a command or a prompt. If you remove the mods, take both out of the settings.

## For mods

Herdr lets no mod import another's files, but all mods of a window run in one
JavaScript world. The core puts an object there, `globalThis.ujellCore`, described
in [`core.js`](core.js). Look it up each time, as it may start after your mod or be
turned off:

```js
const core = () => { const c = globalThis.ujellCore; return c?.api === 1 && Date.now() - c.beat < 60000 ? c : null; };
```

It offers `opencode`, `claude`, `history`, and of a folder `git` (its state), `commits`
(those made there since a time) and `checkout` (its top folder). Its readers take your mod's own
`exec`. When `opencode.at` changes there may be news: redraw then.

For mods that need less, it writes these of Herdr's shared values, each by terminal
address and only when it changes. They stay when the core is turned off, so check
that it runs before trusting one:

| Key | Value |
|---|---|
| `opencode.subagents` | `[{ id, title, agent, status, viewer }]`; `viewer` is the terminal of a tab opened on it, or null |
| `opencode.models` | `provider/model` |
| `opencode.started` | when its session started, in milliseconds |
| `opencode.tokens` | tokens its session used, rounded to thousands |
| `opencode.shells` | `true` while it runs a shell command |
| `opencode.errors` | `{ since, error }`: how its last turn ended; `error` is null or `{ kind, message, at }`, `kind` being `limit` for a used-up quota and `error` for the rest |
| `opencode.context` | `{ used, size }`: how full its context is, in percent, and how many tokens it holds |
| `opencode.doing` | `read`, `edit`, `run` or `web`: what it does, or did last in this turn |

One more is by subscription, `claude`, `codex` or `copilot`: `agents.quota`, each
`{ windows: [{ name, used, resets }] }`, `used` in percent and `resets` in
milliseconds or null.

Conversations and prompts are never written there: they stay in memory.

## Install

What is needed:

| For | You need |
|---|---|
| The core | Herdr 0.1.21 or newer, and [a layout it is in](#setup): Herdr runs a mod only then |
| OpenCode's agents | OpenCode V2; nothing to set up |
| What Claude Code has running | [Five hooks in Claude's settings](../spaces-extended/README.md#claude-codes-subagents), on each machine Claude runs on |
| How full Claude's context is, and what it does | [A status line and one more hook](#claudes-context-and-what-it-does) in Claude's settings, on each machine Claude runs on. Without them the office doesn't show it |
| Git | `git` on the PATH of the machine the folder is on |
| Claude's and Copilot's quota | Herdr's Agent Usage; for Claude also its status line (its settings, Subscriptions, Claude Code statusline). Without them those quotas aren't known |
| Codex's quota | Nothing to set up; on Windows it runs PowerShell |

Only the first row is a must. From the root of the checkout, run the commands for
your OS. They stop if the mod is already installed.

**macOS / Linux**

```sh
mods="${HERDR_APP_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-app}/mods"
mkdir -p "$mods" &&
  mkdir "$mods/ujell-core" &&
  cp -R ujell-core/. "$mods/ujell-core/"
```

**Windows (PowerShell)**

```powershell
& {
    $app = if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME }
           elseif ($env:XDG_CONFIG_HOME) { Join-Path $env:XDG_CONFIG_HOME "herdr-app" }
           else { Join-Path $HOME ".config\herdr-app" }
    $mods = Join-Path $app "mods"
    $target = Join-Path $mods "ujell-core"
    New-Item -ItemType Directory -Force -Path $mods -ErrorAction Stop | Out-Null
    New-Item -ItemType Directory -Path $target -ErrorAction Stop | Out-Null
    Copy-Item -Path ".\ujell-core\*" -Destination $target -Recurse -ErrorAction Stop
}
```

**Updating from before the core:** install it together with the new versions of the
mods above, and turn it on. The old Spaces mod, then called `spaces-agents`, did its work.

## Setup

[ujell mod settings](../ujell-mod-settings/README.md) puts it into the layout when you turn
on a mod that uses it, or on its own tab. By hand, add a block where it is always
shown, for example at the end of the tab bar's row. It is one pixel wide; don't hide it.

```json
{
  "id": "ujell-core",
  "type": "block",
  "content": { "mod": "ujell-core" },
  "size": { "px": 1 }
}
```

## Verify

Run `node --test` from this folder, and `herdr-app check ujell-core` from the root
of the checkout. Then look at the Spaces panel: with the core on, the shown space
has a clock for its past conversations, and OpenCode agents show their model.
