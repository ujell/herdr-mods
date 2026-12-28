# Tabs extended

Your next agent is one click away. This is Herdr's tab bar with shortcuts right after
the last tab: **+ Terminal**, and one for each installed agent, such as
**+ Claude Code** or **+ OpenCode**. A click opens it in a new tab of the current space.

![Two open tabs, followed by faded shortcuts for Terminal, Claude Code, Codex and OpenCode](../docs/tabs-extended.png)

- They are faded, with a dashed outline and a **+**, so they don't look like open
  tabs.
- Only agents installed on the space's machine are there. It is asked when you
  first show one of its spaces, then at most every five minutes while you're in
  one. Until it answers, only **+ Terminal** shows.
- The agents are in order of name, so a shortcut keeps its place.
- With many tabs the shortcuts scroll out of view along with them. The **+** at
  the right keeps its menu, with new spaces and worktrees.

## Merge tabs

Right-click a tab and choose **Merge with** to see the space's other tabs. Pick one
and its terminals move in beside the tab's own, still running. The list stays open,
so you can add more; Esc or a click elsewhere closes it.

- A new pane always comes last: it splits the last one, to its right and below it in
  turn.
- To change the order, move the pointer to the middle of a pane's top edge and drag the
  dots that appear: onto the middle of another pane to swap the two, or near its edge to
  put it there. This is Herdr's own.
- A pane keeps its name. A tab with one pane passes its name on to it.
- Tabs with a mod in one of their panes aren't listed: Herdr can move only terminals.
- If a terminal can't be placed within ten seconds, it gets a tab of its own, and a
  notification says so.

It has no settings beyond being on or off. Everything else is Herdr's own `tabs`
mod, and the tab part of its `menu` mod, copied: later changes to those don't reach
this one by themselves.

## Install

Use Herdr 0.1.21 or newer. From the root of the checkout, run the commands for
your OS. They stop if the mod is already installed.

**macOS / Linux**

```sh
mods="${HERDR_APP_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-app}/mods"
mkdir -p "$mods" &&
  mkdir "$mods/tabs-extended" &&
  cp -R tabs-extended/. "$mods/tabs-extended/"
```

**Windows (PowerShell)**

```powershell
& {
    $app = if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME }
           elseif ($env:XDG_CONFIG_HOME) { Join-Path $env:XDG_CONFIG_HOME "herdr-app" }
           else { Join-Path $HOME ".config\herdr-app" }
    $mods = Join-Path $app "mods"
    $target = Join-Path $mods "tabs-extended"
    New-Item -ItemType Directory -Force -Path $mods -ErrorAction Stop | Out-Null
    New-Item -ItemType Directory -Path $target -ErrorAction Stop | Out-Null
    Copy-Item -Path ".\tabs-extended\*" -Destination $target -Recurse -ErrorAction Stop
}
```

## Setup

Turn it on in [ujell mod settings](../ujell-mod-settings/README.md), or in a custom layout
put `tabs-extended` in place of `tabs`:

```json
{
  "id": "tabs",
  "type": "block",
  "content": { "mod": "tabs-extended" },
  "size": { "px": 42 },
  "window_drag": true
}
```

It takes the place of the `tabs` mod only. Herdr's default layout has another tab
bar, `sheet-tabs`, which this one doesn't replace.

## Verify

Run `node --test` from this folder, and `herdr-app check tabs-extended` from the
root of the checkout. Then click a shortcut: a tab with that program opens at the
end of the bar, before the shortcuts. Right-click a tab, choose **Merge with** and
then that new tab: its terminal moves in beside the first, and its tab is gone.
