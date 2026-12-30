# Goals

Say what you want to get done today, and see beside your terminals what is left of it.

![A Herdr window with a Goals button by the tabs, showing 1/4 and a dot, and the panel it opened beside the terminal: one goal has an agent working on it, another looks done](../docs/goals-window.png)

The button by the tabs opens and closes the panel. It shows how many of today's goals are
done, and a dot when one looks finished.

<img src="../docs/goals.png" width="1148" alt="The panel three times: in the morning with what was finished yesterday; with three new goals to apply; and later with an agent working on one goal and another that looks done">

- **Type it as you'd say it:** "implement dark mode in storefront, check the load test
  at 3, read that paper some time". A model on your computer makes goals of it, with
  their project and time. "The paper is done", "the load test can wait" and "what's left
  for billing?" work too. Nothing changes before you click **Apply**.
- **Today** is for work, **Whenever** for what has no day, such as reading. What you
  don't finish stays, and shows how many days it has been there.
- **Looks done:** when an agent stops or its tab is closed, the model looks at the goals of
  that project. Only you tick a goal off. After **Not yet** it doesn't suggest it again
  until something new happens.
- **In the morning** (from four o'clock) it says what you finished last and what is left.
- **A time** rings with a notification in Herdr and a sound; one you missed, at the next start.
- **The terminal button** starts your most used agent in a tab named after the goal. It
  isn't told the goal.

## What it reads, and where that goes

To see whether goals of a project are finished, it reads git's log of what was
committed, merged and pulled there since the goal was added, and the last 40 lines of
the terminals of that project's agents once they stop. These lines are kept in memory only.
They go to Ollama and nowhere else; Ollama's cloud models are used only if you
name one. A `host` on another computer gets them too.

The goals are in `goals.md` in Herdr's folder (`~/.config/herdr-app`), which you and your
agents can edit. Notes you add to it stay:

```markdown
## Today

- [ ] Merge the export branch · @billing-api · 2026-06-10 15:00 · since 2026-06-09
```

Limits:

- Only goals with a project, which is the name of an open space, are looked at.
- An agent whose tab is closed while it still works leaves only what git knows.
- Nothing rings while Herdr is closed.

## Install

What is needed:

| For | You need |
|---|---|
| The panel | Herdr 0.1.21 or newer, and a layout that shows it |
| Goals from what you type, and "Looks done" | [Ollama](https://ollama.com) running, with a model. Without it, what you type becomes one goal as it is |
| What was committed and merged | `git` on the PATH of the machine the project is on |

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

## Verify

Run `node --test` from this folder, and `herdr-app check goals` from the root of the
checkout. Then open the panel, type something you want to do and press Enter: it shows
the goals it made of it, and after **Apply** they are in the list and in `goals.md`.
