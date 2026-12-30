# ujell mod settings

One panel for setting up the mods of this repository, with a welcome page that
shows which ones are ready and which still need something.

![The welcome page: cheering characters above a card for each mod with its state](../docs/ujell-mod-settings.png)

| Tab | What it changes |
|---|---|
| **Welcome** | Every mod with its state. Click one to go to its tab. |
| **Spaces extended** | Whether it takes the place of the Spaces panel. |
| **Where was I?** | Whether it shows under the spaces; how many days it goes back. |
| **Quick answer** | Whether it shows; the height of the terminal it opens. |
| **Tabs extended** | Whether it takes the place of the tab bar. |
| **Files extended** | Whether it takes the place of the Files panel; the Files button in the tab bar; whether Markdown opens formatted or as source. |
| **Office hours** | Whether it shows; location, light, weather, the manager who follows your goals, outfits for models, and the decorations: seasons, extras and each festive day. Click a day's name to see it now. |
| **Goals** | Whether it shows; whether it says what looks finished; Ollama's model and address; the private git repository that keeps them the same on several computers. |
| **Gitea issues** | Whether it shows; the Gitea hosts and the token. |
| **ujell mod updates** | Whether it shows; the folder of your checkout. |
| **Remote clients** | Whether it shows; names for addresses, and the line along its top. |
| **OpenCode config** | Opens its dialog. |
| **ujell core** | Whether it runs; which mods use it. |
| **Shortcuts** | Keys for this panel, quick answer, the office, the goals and the OpenCode dialog. |

Each of the office's festive days has its own switch, and can be looked at any time:

![The festive days as a list of switches, with Halloween shown now](../docs/ujell-mod-settings-office.png)

It sets up mods that are installed; it doesn't install or update them.

Turning on a mod that uses [ujell core](../ujell-core/README.md) turns the core on
too, if it is installed. **Where was I?** can't work without it, so it isn't turned
on when the core is missing, and the core stays on as long as it is. The others work
without it, and their tab says what the core would add.

## Where changes go

Like Herdr's own Settings, it saves each change at once:

- **A mod's settings and place:** the file of the layout you're looking at
  (`layouts/<name>.json`). Turning a mod on puts its block where it fits: by the
  tabs, under the spaces, above, below or beside the terminals, or in the status bar. Turned off, its settings and
  place are remembered. Before its first change after opening, the panel saves
  the layout as `<name>.json.bak-ujell-mod-settings`. Herdr's own layouts can't be
  changed, so there the panel offers to make your own copy.
- **The Files button:** `workspace.panels` in Herdr's `shared.json`, as Herdr's own
  welcome page does. Turning on Files extended turns the button on too.
- **Shortcuts:** `keys.json`. A key that already does something else is refused.
- **The Gitea token:** the `GITEA_TOKEN` line of `~/.config/mcp-secrets.env`;
  other lines stay as they are. On macOS and Linux the file is made readable
  only by you. The panel never shows a saved token, only whether there is one.

Settings it doesn't know, such as the office's `demo`, are left alone.

## Install

Use Herdr 0.1.21 or newer. From the root of the checkout, run the commands for
your OS. They stop if the mod is already installed.

**macOS / Linux**

```sh
mods="${HERDR_APP_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-app}/mods"
mkdir -p "$mods" &&
  mkdir "$mods/ujell-mod-settings" &&
  cp -R ujell-mod-settings/. "$mods/ujell-mod-settings/"
```

**Windows (PowerShell)**

```powershell
& {
    $app = if ($env:HERDR_APP_HOME) { $env:HERDR_APP_HOME }
           elseif ($env:XDG_CONFIG_HOME) { Join-Path $env:XDG_CONFIG_HOME "herdr-app" }
           else { Join-Path $HOME ".config\herdr-app" }
    $mods = Join-Path $app "mods"
    $target = Join-Path $mods "ujell-mod-settings"
    New-Item -ItemType Directory -Force -Path $mods -ErrorAction Stop | Out-Null
    New-Item -ItemType Directory -Path $target -ErrorAction Stop | Out-Null
    Copy-Item -Path ".\ujell-mod-settings\*" -Destination $target -Recurse -ErrorAction Stop
}
```

## Setup

Open it from the command palette: **ujell mod settings**. For a button, add a block
to a custom layout, for example at the end of the tab bar's row. The first time
the button shows, it opens the welcome page by itself, once.

```json
{
  "id": "ujell-mod-settings",
  "type": "block",
  "content": { "mod": "ujell-mod-settings", "props": { "role": "button" } },
  "size": { "px": 40 }
}
```

While the panel is open, `ujell-mod-settings.goto:<tab>` (`welcome`, a mod's folder
name, or `shortcuts`) and `ujell-mod-settings.close` work as key actions.

## Verify

Run `node --test` from this folder, and `herdr-app check ujell-mod-settings` from the
root of the checkout. Then open the panel: a mod you turn off disappears from the
layout, and comes back to the same place when you turn it on.
