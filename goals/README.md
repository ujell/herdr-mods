# Goals

Say what you want to get done today, and see beside your terminals what is left of it.

![A Herdr window with a Goals button by the tabs, filled in blue and saying that 1 looks done, and the panel it opened beside the terminal: one goal has an agent working on it, another looks done](../docs/goals-window.png)

The button by the tabs opens and closes the panel. It shows how many of today's goals are
done. When one looks finished, it turns blue and says "1 looks done" until you click Done or
Not yet; point at it to see which one.

<img src="../docs/goals.png" width="1148" alt="The panel three times: in the morning with what was finished yesterday; with a new goal and its four steps to apply; and later with an agent working on one goal, a × to remove it or its step, and another goal that looks done">

- **Type it as you'd say it:** "implement dark mode in storefront, check the load test
  at 3, read that paper some time". A model on your computer makes goals of it, with
  their project and time. "The paper is done", "the load test can wait" and "what's left
  for billing?" work too. Enter sends, Shift+Enter makes a new line.
- **Work comes with steps to tick off.** "Make sure the shop works on phones, with the cart
  and the new checkout" gets steps for trying and fixing each of the two. "The cart is done"
  ticks its step, and "split the merge into steps" breaks an open goal down. If it can't
  tell what is meant, as in only "test it", it asks.
- **Nothing changes before you click Apply.** Until then, type on to correct it, such as
  "call the second one Release 2.1", or leave out a goal or a step with its ×.
- **Today** is for work, **Whenever** for what has no day, such as reading. What you
  don't finish stays, and shows how many days it has been there.
- **Drag** a goal up or down to put it in your order, or into the other list; one that goes to
  Whenever loses its time, as with its button. Steps can be dragged within their goal. New goals
  come last.
- **Remove** a goal or a step with the × that shows when you point at it, or type "remove
  the export goal". After the × there is an Undo for ten seconds.
- **Looks done:** when an agent stops or its tab is closed, the model looks at the goals of
  that project. Only you tick a goal off. After **Not yet** only
  what agents say and git does from then on counts, so it doesn't suggest it again for the
  same reason.
- **In the morning** (from four o'clock) it says what you finished last and what is left.
- **A time** rings with a notification in Herdr and a sound; one you missed, at the next start.
- **The terminal button** starts your most used agent in a tab named after the goal. It
  isn't told the goal.

## Let agents suggest goals

<img src="../docs/goals-agent.png" width="420" alt="The Goals button says 1 new, and the panel shows a goal from Claude Code with its issue, what shows that it is done and three steps, with the buttons Discard and Add">

Tell any agent "put the Safari bug on my goals". What it suggests waits at the top of the
panel, and the button says "1 new". Leave out a goal or a step with its ×, then click
**Add** or **Discard**.

Agents do this through a small MCP server, `mcp.mjs`, with one tool: `suggest_goals`. It
can't read or change your list. (An agent that may run commands could still open
`goals.md` like any file of yours; the server doesn't tell it of that file.)

An agent knows more than you'd type, so a goal can also carry:

- **A link**, such as its issue; the number in the panel opens it. When a Gitea issue is
  closed, the goal looks done, without asking a model. This works for the hosts named in the
  [Gitea](../gitea/README.md) button's settings, with that mod's token, and is looked up every five
  minutes.
- **A folder**, such as another worktree, where git is looked at too. It also tells which
  project the goal is for.
- **Done when**: what must be true, which the model goes by.

To set it up, add the server to each agent. For Claude Code on macOS and Linux:

```sh
claude mcp add --scope user goals -- node "${HERDR_APP_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-app}/mods/goals/mcp.mjs"
```

On Windows (PowerShell):

```powershell
$app = if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME }
       elseif ($env:XDG_CONFIG_HOME) { Join-Path $env:XDG_CONFIG_HOME "herdr-app" }
       else { Join-Path $HOME ".config\herdr-app" }
claude mcp add --scope user goals '--' node (Join-Path $app "mods\goals\mcp.mjs")
```

Other agents need the same in their own settings: a local (stdio) server with the command
`node` and the full path of `mcp.mjs`. Only agents on the computer Herdr runs on can
suggest goals, not those on other machines.

## The same goals on several computers

Give each computer the address of the same private git repository, in
[ujell mod settings](../ujell-mod-settings/README.md) or as `sync` in the button's `props`:

```json
"sync": "git@git.example.com:alice/goals.git"
```

An empty repository is best. git has to be able to log in there without asking, so try
`git ls-remote git@git.example.com:alice/goals.git` in a terminal first. A password in the
address isn't accepted.

- What you change goes there after about ten seconds, and what others changed comes within a
  minute. Without a connection you go on as usual; the panel says "Not synced", and why when
  you point at it.
- Changes on both sides are merged goal by goal. A goal that you ticked off or removed on one
  computer stays so. Lists that never met before are put together. Your order goes along; if two
  computers changed it meanwhile, the one that syncs last wins.
- "Looks done" and "Not yet" go along, so you answer once.
- A goal's folder stays on its computer. Projects are matched by name, so name your spaces the
  same.
- What agents suggested waits only on the computer where they did. A time rings on every
  computer with Herdr open, unless the goal is ticked off by then.

Whoever can read the repository, such as the server's administrators, can read your goals,
their links and what shows that they are done. Its history also keeps those you removed. The
commits are made as "Goals", without your name, but the server knows who pushed them.

## What it reads, and where that goes

To see whether goals of a project are finished, it reads git's log of what was
committed, merged and pulled there since the goal was added, and the last 40 lines of
the terminals of that project's agents once they stop. These lines are kept in memory only.
After a "Not yet", Herdr's shared values keep a short checksum of each, to tell what is new.
They go to Ollama and nowhere else; Ollama's cloud models are used only if you
name one. A `host` on another computer gets them too.

If a goal links to an issue on one of your Gitea hosts, it asks that host whether the issue
is closed, with the `GITEA_TOKEN` from `~/.config/mcp-secrets.env`. No other host gets the
token, whatever a link says. As in the Gitea mod, `curl` gets it as a command-line header,
which other users of the same computer can see while it runs. What agents suggest waits in the
folder `goals-inbox` beside `goals.md` until you answer.

The goals are in `goals.md` in Herdr's folder (`~/.config/herdr-app`), which you and your
agents can edit. Notes you add to it stay:

```markdown
## Today

- [ ] Merge the export branch · @billing-api · 2026-06-10 15:00 · since 2026-06-09
- [ ] Make the shop work on phones · @storefront
  Link: https://gitea.example.com/team/storefront/issues/12
  Done when: The fix is merged and the tests pass
  - [x] Try the cart on a phone
  - [ ] Try the new checkout on a phone
```

Limits:

- Only goals with a project, which is the name of an open space, or with a Gitea issue are
  looked at.
- An agent whose tab is closed while it still works leaves only what git knows.
- Nothing rings while Herdr is closed.

## Install

What is needed:

| For | You need |
|---|---|
| The panel | Herdr 0.1.21 or newer, and a layout that shows it |
| Goals from what you type, and "Looks done" | [Ollama](https://ollama.com) running, with a model. Without it, each line you type becomes a goal as it is, and an indented one a step |
| What was committed and merged | `git` on the PATH of the machine the project is on |
| The same goals on several computers | A [private git repository](#the-same-goals-on-several-computers), and `git` that can log in to it, on each of them. Without it, each has its own |
| Goals from agents | [Node](https://nodejs.org) 20 or newer, and `mcp.mjs` [added to each agent](#let-agents-suggest-goals), on the computer Herdr runs on. Without it, only you add goals |
| Seeing that a Gitea issue was closed | The [Gitea](../gitea/README.md) button with your host and `GITEA_TOKEN`, and `curl` on the PATH. Without it, such a goal is judged like the others |

From the root of the checkout, run the commands for your OS. They stop if the mod is
already installed.

**macOS / Linux**

```sh
mods="${HERDR_APP_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-app}/mods"
mkdir -p "$mods" &&
  mkdir "$mods/goals" &&
  cp -R goals/. "$mods/goals/"
```

**Windows (PowerShell)**

```powershell
& {
    $app = if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME }
           elseif ($env:XDG_CONFIG_HOME) { Join-Path $env:XDG_CONFIG_HOME "herdr-app" }
           else { Join-Path $HOME ".config\herdr-app" }
    $mods = Join-Path $app "mods"
    $target = Join-Path $mods "goals"
    New-Item -ItemType Directory -Force -Path $mods -ErrorAction Stop | Out-Null
    New-Item -ItemType Directory -Path $target -ErrorAction Stop | Out-Null
    Copy-Item -Path ".\goals\*" -Destination $target -Recurse -ErrorAction Stop
}
```

## Setup

Turn it on in [ujell mod settings](../ujell-mod-settings/README.md), which also has its
settings. Or add two things to a custom layout yourself. The button goes in the row of the tab bar, after the tabs:

```json
{ "id": "goals-toggle", "type": "block", "content": { "mod": "goals", "props": { "role": "toggle" } }, "size": { "px": 122 } }
```

The panel goes at the end of the row with the terminals. Keep its `id`, the button looks for it:

```json
{ "id": "goals-panel", "type": "column", "children": [{ "id": "goals", "type": "block", "content": { "mod": "goals" } }], "size": { "px": 372 }, "min": 280, "max": 720, "hidden": true }
```

The button looks at the agents and rings, also while the panel is closed. These settings go
into the button's `props`, and hold for the panel too:

| Setting | What it does |
|---|---|
| `model` | The Ollama model, such as `"qwen4"`; without it, the first one that runs on your computer |
| `host` | Where Ollama is, if not at `http://127.0.0.1:11434` |
| `suggest` | `false`: never look whether goals are finished |
| `sync` | A private git repository that [keeps the goals the same on several computers](#the-same-goals-on-several-computers) |

## For other mods

Goals keeps what it knows in the shared `goals.today` key, so another mod can show it with
`shared("goals.today")`. Like every shared value, Herdr keeps it on this computer.

```js
{
  day: "2026-06-10", // a day starts at four in the morning
  goals: [{ // in the order of the panel
    title: "Merge the export branch",
    project: "billing-api", // the name of a space, or null
    list: "today", // or "whenever"
    at: "2026-06-10 15:00", // or null
    link: "https://gitea.example.com/team/billing/issues/7", // or null
    done: false, // true: you ticked it off today
    looksDone: "Merged, and the tests pass", // why it looks finished, or null
    steps: [{ title: "Run the tests", done: true }],
  }],
  // What agents suggested and you haven't answered yet.
  suggested: [{ title: "Fix the checkout in Safari", project: "storefront", from: "Claude Code" }],
}
```

It is only for reading: Goals writes it anew from `goals.md`. Without Goals the key is
missing, and it is as old as its `day` if Goals was taken out of the layout.

While the model looks at whether a project's goals are finished, `goals.checking` is
`{ project: "billing-api", at: 1781000000000 }`, `at` being when it began, and `null` otherwise.
If Herdr was closed meanwhile it can stay, so don't believe one that began minutes ago.
[Office hours](../office-hours/README.md#the-manager) has a manager who follows both.

## Verify

Run `node --test` from this folder, and `herdr-app check goals` from the root of the
checkout. Then open the panel, type something you want to do and press Enter: it shows
the goals it made of it, and after **Apply** they are in the list and in `goals.md`. Drag one
above another: a line shows where it goes, and `goals.md` has them in that order. If you
added the MCP server, ask an agent to put something on your goals: within a few seconds the
button says "1 new".
