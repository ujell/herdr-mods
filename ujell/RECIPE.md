# ujell

Your coding agents have an office, and it runs along the top of the window. Every space is a
room in the space's color, every agent a person at a desk. Whoever needs you waves, whoever is done
cheers, whoever has nothing to do goes to the waiting room, and a ginger cat sits with the
agent whose terminal you are looking at. Around it is a calm window for a day with many agents: one
list of spaces with their agents, the last conversation of every project, and a line at the bottom
for each agent that waits for an answer, which you can give without leaving your space.

![ujell](preview.png)

The projects and agents in the picture are made up, and its Files panel has been opened.

## What you see

A sidebar on the left, everything else in a column on its right. Herdr's own theme colors
throughout, light or dark with the system, so the office is the only colorful thing. 1px dividers
in `border`. No title bar; on macOS the traffic lights are in the sidebar at 12, 16.

**Sidebar, 268px, background `chrome`,** top to bottom:

- **Brand row, 46px:** Herdr's icon and name, a search button, a button that folds the sidebar.
  Moves the window when dragged.
- **Spaces and agents, the rest of the height, at least 90px:** a row per space with a colored
  letter tile, and under it a row per agent: program icon, the tab's name, how long it has been in its state,
  and the state. An agent's subagents are a tree beneath it. The shown space has a clock for its past
  conversations. Spaces with agents have a chevron that folds them away.
- **Where was I?, 300px, 31px when folded:** projects under Today, Yesterday and Earlier, newest first.
  Each has its git branch with `±2` for uncommitted files, `↑1` to push and `↓2` to pull, how its
  agent left off, the conversation's title, and two lines of the last thing you asked. Three
  buttons: a note, away until tomorrow, done.
- **Footer, 69px:** Settings and Add machine.

**The column on the right,** top to bottom:

- **Tab bar, 42px:** the space's tabs; after the last one faded, dashed shortcuts, `+ Terminal` and one for each
  installed agent; at the right `+`, Files, Changes, and a sliders button for the mods' settings.
- **The office, 160px, 156 to 400:** pixel art at 2px per art pixel, 3px when it fits (the scene is 78 art
  pixels high). From left to right: a bin, a room per space with a desk per agent, a hall with a door
  to the spaces without agents and a dot-matrix board that counts them, the waiting room with a
  whiteboard of today's numbers (turns done, commits, how long agents waited), and a
  garden when there is room left. A tiled corridor runs along the front.
- **The terminals:** 8px padding, 8px between panes, each with a 1px border, 10px radius and a 30px header; the
  focused one has a border in `accent`. Terminal text has 14px and 12px of room around it.
- **Files and Changes, 420px, hidden at first,** right of the terminals.
- **Quick answer:** nothing until an agent waits, then a 31px line per agent.
- **Status bar, 28px:** the machine, the branch, how many agents there are and how many need you, the shortcut for
  the command palette, and, while another computer is connected to this Herdr, which one.

**On a desk:** a sticker names the model's provider, and is a bar of the quota left. One book is 10% of the context.
A small screen is a subagent, a lamp on the floor is the folder's git state (green clean, amber
changed, blue to push or pull, blinking red in conflict). Papers and mugs pile up as the session goes on.
Clothes show the model; the person in them is picked by the agent's address, so it stays the same one.

## How it behaves

| Status | In the sidebar | In the office |
|---|---|---|
| working | a turning ring | sits at the desk and acts out its last tool: reads a book, writes on a sheet of paper, hammers the keys, looks through binoculars for the web. Not known what: types at the laptop |
| blocked | a red "Needs you" | waves under a red "!"; after 2 minutes looks at a watch; after 10 sits there fed up, with a spider on the "!". Also gets a line in Quick answer |
| done | a blue dot | cheers under a green check and stays at the desk until its terminal had the focus for 3 seconds |
| idle | a grey ring | walks to the waiting room: sofa, coffee, snacks, a nap nook or a game console |

**Clicks**

- A person, a desk or an agent's row opens its tab. A nameplate or a space's row shows the space.
- The door in the hall opens to a key for each space without agents.
- A Quick answer line opens that agent's own terminal beneath it, 320px high, with the keyboard in it. When the
  agent works again it closes, and the keyboard goes back to where it was. It never moves on to
  the next agent by itself.
- A project in Where was I? goes to its agent, or continues the conversation in a new tab.
- A tab shortcut opens that program in a new tab.

**Hovers:** a person tells the space, title and status; the sticker each limit and when it starts over; the
lamp the branch and counts; the books the percentage.

**Keys:** none are needed. `quick-answer.next` and `quick-answer.close` can be bound, for example to
`cmd-j` and `cmd-shift-j`, in the settings panel or in `keys.json`.

**What moves:** people walk along the corridor (never longer than 3 seconds; from far away they run), the cat
runs to the agent you switch to (at most 1.5 seconds) or jumps onto the rack of a plain terminal, a courier fetches a parcel after a push,
and a janitor empties the bin. Two agents in one folder with uncommitted changes get a tangled cable
between their desks and glare at each other. Everything else changes picture at most four times a second. With a
location set, the office follows the sun and the weather there. It dresses up for 28 festive days.

## Built from

The node tree, with sizes in px:

```
root (row, background canvas, terminal_padding 14 12, titlebar none)
├─ sidebar (column, 268, min 44, max 480, chrome)
│  ├─ brand            workspace-chrome                       46
│  ├─ sidebar-lists (column)
│  │  ├─ spaces        spaces-extended                        weight 1, min 90
│  │  └─ where-was-i   where-was-i {days: 7}                  300, min 31
│  └─ sidebar-footer   workspace-chrome {footer: true}        69
└─ work (column)
   ├─ tab-row (row, 42)
   │  ├─ tabs                tabs-extended
   │  ├─ ujell-core          ujell-core                       1
   │  └─ ujell-mod-settings  ujell-mod-settings {role: "button"}  40
   ├─ office-hours           office-hours                     160, min 156, max 400
   ├─ work-body (row, padding 8, gap 8)
   │  ├─ main                tab: active, pane header: pane
   │  └─ panel (column, 420, hidden) > panel-body (stack): files-extended | changes
   ├─ quick-answer           quick-answer                     1, grows by itself
   └─ status-row (row, 28)
      ├─ status              workspace-status
      └─ remote-clients      remote-clients {border: true}    130
```

**Shipped with Herdr:** `workspace-chrome`, `workspace-status`, `pane`, `changes`, and the icons of `files` and `tabs`.

**In `mods/`:**

| Mod | What it does | How |
|---|---|---|
| `office-hours` | the office | `agents`, `spaces`, `terminals`, `focused`, `machines`; `hc get` for what an ended turn left running; `fetch` to Open-Meteo, only with a location |
| `spaces-extended` | spaces and agents in one list | `spaces`, `agents`, `terminals`, `watchFolder`; runs `git` and `hc machine ls` |
| `where-was-i` | the last agent of every project | reads through `ujell-core` |
| `quick-answer` | the lines at the bottom | `agents`, `layout.set` to add and remove the terminal's block |
| `tabs-extended` | tab bar with shortcuts; merges tabs | `knownAgents`, `tab.new`; `terminal.park` and `terminal.keep` to move terminals between tabs |
| `files-extended` | files with their git state, Markdown, changes | `watchFolder`, `readTextFile`; runs `git` |
| `remote-clients` | who is connected to this Herdr | runs `ps` every 10 seconds (PowerShell and `netstat` on Windows, every 30) |
| `ujell-core` | shows nothing; reads for the others | `git status` and `git log`, the ends of Claude Code's history and transcripts, `opencode api`, Codex's newest session for its quota. Puts what it finds on `globalThis.ujellCore` and in shared keys |
| `ujell-mod-settings` | the settings panel | reads and edits the layout and `keys.json` |

**Network:** the only request is the office's weather, to `api.open-meteo.com`, and only after you set a location. Conversations are
read on your computer and not sent anywhere.

**Art:** the office's pictures are its own, drawn by scripts: sheets of frames at 4 and 6 screen pixels
per art pixel, in `mods/office-hours/assets/`, with their places in `assets.js`. Each outfit is worn by six
different people. MIT, like the code. The scripts, the tests and a README per mod are in
[ujell/herdr-mods](https://github.com/ujell/herdr-mods).

## Watch out

**In a fresh build**

- `ujell-core` must be in the layout and shown, 1px wide. Hidden, it doesn't run: Where was I? is then
  empty but for a note, and the office has no lamps, books, quota or subagents.
- Keep the block id `quick-answer`. The mod finds its block by it to make it as high as its lines. Don't hide it either.
- A mod can't import another mod's files. That is why the core offers its functions on `globalThis`, with a heartbeat the
  others check.
- Don't use animated image files for the office: one makes Herdr draw the whole window at the screen's full rate. Use
  a still sheet and change the shown frame on a timer, and native loops for people who walk.
- Ending a walk or a run needs a timer, as a view may not redraw itself from `render`.

**What it can't know without help**

- Claude Code's subagents, its context and what it is doing come from hooks and a status line in `~/.claude/settings.json`,
  on each machine it runs on. They are not part of this layout, and without them those things just don't show.
  Setup: [subagents](https://github.com/ujell/herdr-mods/blob/main/spaces-extended/README.md#claude-codes-subagents),
  [context and activity](https://github.com/ujell/herdr-mods/blob/main/ujell-core/README.md#claudes-context-and-what-it-does).
- Claude's and Copilot's quota need the Agent Usage mod, which isn't included. Codex's works by itself.
- OpenCode's part needs OpenCode V2.
- Without a location the office stays in daylight. Set one in the settings panel, under Office hours.

**Limits**

- When the rooms don't fit the width at 2px per art pixel, the office is cut off at the right. The garden and
  the bin make way first.
- A desk shows up to 3 subagents and a room up to 3 terminals; more are a "+N".
- The settings panel also lists three mods that aren't in this folder: Gitea issues, ujell mod updates and OpenCode config. Their
  tabs say so.
- Used and tested on macOS. The mods have code for Windows and Linux, but this layout hasn't been tried there.
- Needs Herdr 0.1.21 or newer, and `git` on the PATH.

## Done when

- `herdr-app check` passes for each of the nine mods, and `herdr-app status` shows `"layout": "ujell"` and no errors.
- With an agent in each of two spaces, there are two rooms with a desk each, in the colors of the sidebar's tiles.
- This, run in a tab of another space on macOS or Linux, shows "Needs you" in the sidebar, someone waving in the office, and a line at the
  bottom; a click on the line opens that terminal, and Enter closes it again:
  `printf '\033]7501;state=blocked:app=demo:kind=permission\033\\'; read answer; printf '\033]7501;state=working:app=demo\033\\'; sleep 5`
- Switching between two agents' tabs sends the cat from one desk to the other.
- An agent that is done keeps its green check until its terminal had the focus for 3 seconds, then walks to the waiting room.
- Changing a file in an agent's folder turns its lamp from green to amber within 15 seconds, and marks the file in the Files panel.
- After a restart of Herdr, a Claude Code conversation is still under Where was I?, and a click continues it.
- The sliders button opens a panel that says Ready for the mods in this folder.
