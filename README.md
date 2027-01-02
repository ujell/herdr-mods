# Herdr mods for working with coding agents

Mods for running Claude Code, OpenCode and other agents in Herdr: see who is doing what,
answer whoever needs you, and look at what they changed. And they get a pixel-art office.

| Mod | What it does |
|---|---|
| [ujell mod settings](ujell-mod-settings/README.md) | A welcome page and one settings panel for all the mods below. |
| [Spaces extended](spaces-extended/README.md) | The Spaces panel with each space’s agents, sub-agents and OpenCode and Claude Code subagents listed beneath it. |
| [Where was I?](where-was-i/README.md) | Under the spaces, the last agent of every project, also after a restart: continue it, leave a note, or put it away. |
| [Quick answer](quick-answer/README.md) | A line at the bottom for each agent that needs you, from every space; click it to answer in its terminal without leaving yours. |
| [Tabs extended](tabs-extended/README.md) | The tab bar with shortcuts after the last tab, for a terminal and each installed agent; right-click a tab to merge others into it. |
| [Files extended](files-extended/README.md) | The Files panel with what is new, changed or deleted in every repository of the folder, each file’s changes, and formatted Markdown. |
| [Goals](goals/README.md) | What you want to get done today, typed as you’d say it, in a panel beside the terminals; a local Ollama model sorts it and says what looks finished. |
| [Gitea issues](gitea/README.md) | Tab-bar button and read-only dialog for the open issues of the current space’s Gitea repository. |
| [Office hours](office-hours/README.md) | Pixel-art strip with a room per space and a desk per agent; idle agents walk to a waiting room, and clothes show the model. |
| [Remote clients](remote-clients/README.md) | Shows on a computer when Herdr on another one is connected to it over SSH, and from where. |
| [ujell mod updates](ujell-mod-updates/README.md) | Says when the installed mods are older than the ones on the git server; checks on start and hourly. |
| [OpenCode config](opencode-config/README.md) | For OpenCode users: a dialog for editing its providers, models, permissions, and agents in JSON or JSONC. |
| [ujell core](ujell-core/README.md) | What several of these mods share. **Where was I?** needs it; Spaces extended, Office hours and Quick answer do more with it. |

Each mod’s README covers installation, setup, and verification. To get them all, see
[Install everything](#install-everything).

## Get it all as one layout

![A dark Herdr window: spaces with their agents in the sidebar, a pixel-art office above the terminal, the changed files beside it, and a line at the bottom for an agent that wants permission](ujell/preview.png)

The folder [`ujell`](ujell/RECIPE.md) is a finished Herdr layout with nine of these mods in place. To
add it, ask your agent in Herdr: *Add the layout in the `ujell` folder of github.com/ujell/herdr-mods,
the way `~/.config/herdr-app/AGENTS.md` describes.* Your own layout stays; `ctrl-shift-l`
(`cmd-shift-l` on macOS) switches between them. Or take only the mods you like, see below.

[More about the layout](ujell/RECIPE.md)

## Your agents have an office

![A pixel-art office: two rooms with agents at their desks, two more chatting on a sofa, and a garden with blossoming trees](docs/office-hours.png)

Every space is a room, every agent has a desk. Whoever needs you waves, and looks at
their watch if you take long; whoever is done cheers, and whoever has nothing to do walks over to the sofa. The sign on a desk
is a bar of the quota that is left, and the lower it gets, the more they yawn, until
the head goes down on the desk. They act out what they do: reading, writing, typing or, on the web,
looking through binoculars. The office cat sits with whoever's terminal you're looking at
(every machine's office has its own), and a book lands on the desk for every 10% of the context that is full. Clothes show the model, desks get messier as a session goes on, and the lamp beside each desk shows
the state of its git repository. A whiteboard counts the day's finished turns and commits,
and a tangled cable warns you when two agents work in the same folder. With [Goals](goals/README.md)
there is a manager too, who comes by with a sign when a goal looks done. When it gets too
crowded, the desks of agents you left alone for long go into file cabinets, and a sign tells you who waits out of sight.

![Five agents at work, reading, writing, typing and looking through binoculars, a ginger cat before one of the desks, and more books on each desk than on the one before](docs/office-work.png)

![Three agents waiting for you, for longer and longer; one stamping a commit beside a parcel; two glaring at each other over a tangled cable; a whiteboard with the day's numbers](docs/office-events.png)

It gets dark when it gets dark where you are, rains when it rains, and dresses up for
28 festive days.

![The same office on a dark Halloween night, with pumpkins, bats and cobwebs](docs/office-halloween.png)
![The same office at Christmas, with a tree, string lights and a snowman in the snow](docs/office-christmas.png)

[More about Office hours](office-hours/README.md)

## See who is doing what

<img src="docs/spaces-extended.png" width="372" alt="A sidebar with projects and, under each, its agents with their state; two of them say Needs you">

Spaces and agents in one list. Each agent shows how long it has been at it and whether
it **needs you**, with its helpers beneath it. The clock on a space brings back its past
conversations: click one to go on where it stopped.

[More about Spaces extended](spaces-extended/README.md)

## Pick up where you left off

<img src="docs/where-was-i.png" width="372" alt="A list of projects by day, each with its git branch, its last conversation and how it left off">

Shut the computer down, come back tomorrow, and still know what was going on: the last
agent of every project, what you asked it, and what isn't committed yet. Leave yourself
a note, put a project away until tomorrow, or click it to continue.

[More about Where was I?](where-was-i/README.md)

## Know what you wanted to do today

![A Herdr window with a Goals button by the tabs and its panel beside the terminal: one goal has an agent working on it, another looks done](docs/goals-window.png)

Type it as you'd say it, and a model on your own computer makes goals of it, which you drag
into your order. When an agent stops, the button by the tabs says when one looks finished; you tick it off. Agents can suggest
goals too, which you add or discard. What is left comes along to the next day, and to your
other computers through a private git repository of yours.

[More about Goals](goals/README.md)

## Answer without losing your place

![Two lines with waiting agents; one is open, with its terminal and a permission question beneath it](docs/quick-answer.png)

An agent in another project has a question? It shows up as one line at the bottom.
Click it, answer in its own terminal, and you're back where you were. While nobody
needs you, there is nothing to see.

[More about Quick answer](quick-answer/README.md)

## Start an agent with one click

![A tab bar with two open tabs, followed by faded shortcuts for Terminal, Claude Code, Codex and OpenCode](docs/tabs-extended.png)

A terminal and every agent you have installed, right after your last tab. Want two side
by side? Right-click a tab and merge others into it, while they keep running.

[More about Tabs extended](tabs-extended/README.md)

## See what changed, right in your files

![A file tree with two repositories and their changed files, a Markdown file shown formatted, and a file with its added and removed lines](docs/files-extended.png)

New files are green, changed ones yellow, deleted ones red, also when the folder holds
several repositories. Click a file to see what changed in it, or to read its Markdown
nicely formatted.

[More about Files extended](files-extended/README.md)

## Set it all up in one place

![The welcome page of the settings panel: cheering characters above a card for each mod with its state](docs/ujell-mod-settings.png)

One panel turns the mods on and off, holds their settings and shortcuts, and says what
is still missing.

[More about ujell mod settings](ujell-mod-settings/README.md)

## Read the issues next to the code

![A list of open Gitea issues with labels, and one issue opened with its comments](docs/gitea.png)

The open issues of the repository you're in, one click from the tab bar. **Copy to chat**
hands one to your agent.

[More about Gitea issues](gitea/README.md)

## Edit OpenCode's settings in a dialog

![A dialog with OpenCode's providers on the left and one provider's settings and models on the right](docs/opencode-config.png)

Providers, models, permissions and agents, without hunting for the right file or key.

[More about OpenCode config](opencode-config/README.md)

## Know what changed, and who is there

<img src="docs/ujell-mod-updates.png" width="600" alt="A small text saying 2 mod updates, and its tooltip naming them">
<br>
<img src="docs/remote-clients.png" width="480" alt="A small text saying 1 connected, and its tooltip naming the computer">

Two small texts that show up only when there is something to say: your mods are older
than the server's, or another computer's Herdr is connected to this one.

More about [ujell mod updates](ujell-mod-updates/README.md) and [Remote clients](remote-clients/README.md)

## Let one mod do the looking

![The same sidebar without and with ujell core; with it, an OpenCode subagent, model names and past conversations are listed too](docs/ujell-core.png)

Several of these mods want to know the same things: what OpenCode is doing, what you
talked about, what git says. ujell core finds out once, for all of them. **Where was I?**
can't do without it; the others work without it and show more with it.

[More about ujell core](ujell-core/README.md)

## Install everything

You need Herdr 0.1.21 or newer. A coding agent can do this for you: point it at this section.

**1. Copy the mods.** Run this from the root of the checkout. It installs every mod that
isn't there yet and leaves the others alone.

macOS / Linux:

```sh
mods="${HERDR_APP_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-app}/mods"
mkdir -p "$mods"
for file in */mod.json; do
  mod=$(dirname "$file")
  if [ -e "$mods/$mod" ]; then echo "already installed: $mod"
  else cp -R "$mod" "$mods/$mod" && echo "installed: $mod"; fi
done
```

Windows (PowerShell):

```powershell
$app = if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME }
       elseif ($env:XDG_CONFIG_HOME) { Join-Path $env:XDG_CONFIG_HOME "herdr-app" }
       else { Join-Path $HOME ".config\herdr-app" }
$mods = Join-Path $app "mods"
New-Item -ItemType Directory -Force -Path $mods | Out-Null
Get-ChildItem -Directory | Where-Object { Test-Path (Join-Path $_.FullName "mod.json") } | ForEach-Object {
    $target = Join-Path $mods $_.Name
    if (Test-Path $target) { "already installed: $($_.Name)" }
    else { Copy-Item $_.FullName $target -Recurse; "installed: $($_.Name)" }
}
```

**2. Turn them on.** Open **ujell mod settings** from Herdr's command palette, or with
`herdr-app do mod.open --name ujell-mod-settings`. Pick a mod and switch it on; the panel finds
its place in the layout, and turns on ujell core with the mods that use it. To edit the
layout file by hand instead, each mod's README has its block under Setup.

**3. See what is left.** These need something from you:

| For | You need |
|---|---|
| Claude Code's subagents and background commands | [Five hooks in Claude's settings](spaces-extended/README.md#claude-codes-subagents) |
| Goals from what you type, and what looks finished | [Ollama with a model](goals/README.md#install) |
| The same goals on several computers | [A private git repository](goals/README.md#the-same-goals-on-several-computers) |
| Goals that agents suggest | [Node, and a small MCP server added to each agent](goals/README.md#let-agents-suggest-goals) |
| Gitea issues | [Your Gitea host and a token](gitea/README.md) |
| ujell mod updates | [The folder of your checkout](ujell-mod-updates/README.md) |

**To update,** pull the repository and copy the folders over the installed ones, all of
them together: mods and ujell core are made to fit each other. Your settings are in the
layout, not in these folders; changes you made to a mod's code would be lost.

macOS / Linux, with `mods` as above:

```sh
for file in */mod.json; do
  mod=$(dirname "$file")
  if [ -d "$mods/$mod" ]; then cp -R "$mod/." "$mods/$mod/" && echo "updated: $mod"; fi
done
```

Windows (PowerShell), with `$mods` as above:

```powershell
Get-ChildItem -Directory | Where-Object { Test-Path (Join-Path $_.FullName "mod.json") } | ForEach-Object {
    $target = Join-Path $mods $_.Name
    if (Test-Path $target) { Copy-Item (Join-Path $_.FullName "*") $target -Recurse -Force; "updated: $($_.Name)" }
}
```

If you update from a version without ujell core, do step 1 as well, and turn the core on
in the panel: **Where was I?** stays empty without it.

**Renamed mods:** six mods have new names. The commands above install them as new mods
and leave the old copies where they are.

| Old folder | New folder |
|---|---|
| `mod-settings` | `ujell-mod-settings` |
| `mod-updates` | `ujell-mod-updates` |
| `spaces-agents` | `spaces-extended` |
| `tab-shortcuts` | `tabs-extended` |
| `files-git` | `files-extended` |
| `office-rooms` | `office-hours` |

Put the new names in your layout and in `keys.json`, and the new path in Claude's
[hooks](spaces-extended/README.md#claude-codes-subagents). Then remove the old folders.

---

The pictures are drawn by the mods' own code with made-up projects and people.

[MIT license](LICENSE)
