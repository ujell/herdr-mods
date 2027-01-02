# Office hours

Your agents have an office. This pixel-art strip for a Herdr layout gives every space
with agents a room in the space's color, with a desk per agent, so one look tells you
who works, who waits for you and who is on the sofa.

![Two rooms with agents at their desks, two more chatting on a sofa, and a garden with blossoming trees](../docs/office-hours.png)

It follows your sun, your weather and the calendar:

![The office on a summer night, the lamps on and the garden dark](../docs/office-hours-night.png)
![The office on Halloween, with pumpkins, bats and cobwebs](../docs/office-halloween.png)

## What you see

### The agents

- Working agents sit at their desk, and their laptop blinks.
- Agents that are only waiting on a shell command lean back with their hands
  behind their neck. For OpenCode that's a running shell tool, seen by the
  [ujell core](../ujell-core/README.md) mod; for Claude Code, a status
  saying a shell is still running. An agent whose turn ended (done or idle)
  while a task it started still runs in the background stays at its desk
  that way too, the task in its tooltip: the terminal's records say so, and
  the office asks `hc get` about such agents every 10 seconds while the
  window is active. When Claude Code's turn is over and all it left running is a
  shell, such as a dev server, it's done first: it waves until you've checked on it, and
  leans back then. The office can't tell a server from a build, so it waves for both.
- Blocked agents wave with a red "!". After 2 minutes they frown and look at their
  watch; after 10 they sit there, chin in hand, and a spider moves in on the "!". So
  you see who has waited longest. Hover them for how long.

  ![Three agents waiting for you, one waving, one looking at a watch, one fed up under a cobweb; one stamping a commit beside a parcel; two glaring at each other over a tangled cable; a whiteboard with the day's numbers](../docs/office-events.png)
- Done agents show a green check and wave both hands. They wait at their desk until
  you've checked on them: until their own terminal had the focus for 3 seconds, in a
  window you're using. Click one to go there. A look at another agent in the same
  tab, or on another computer's Herdr, doesn't count, even if Herdr then calls them idle.
  (Kept in the shared `office-hours.checks` key, so a restart doesn't send them off.)
- When an OpenCode agent's model gives an error instead of an answer, you see it.
  Out of quota, the agent puts its head on the desk under an empty battery. For any
  other error the laptop blows up, and the agent wonders what that was, with soot on
  its face. Once you've checked on it, it walks off under a rain cloud, which stays until a message works
  again. Hover the agent for what the provider said.

  ![Three desks: a head on the desk under an empty battery, a laptop blowing up, and an agent with soot on its face scratching its head; a fourth agent drinks coffee under a rain cloud](../docs/office-errors.png)

- The sticker on a desk is also a bar of what is left of the agent's quota, and the
  less there is, the more tired the agent gets at work:

  ![Six agents at their desks with ever emptier bars: awake, stretching, yawning, rubbing an eye, nodding off, and worn out under an empty battery](../docs/office-quota.png)

  | Left | At work |
  |---|---|
  | over 75% | wide awake |
  | 75% or less | a stretch every minute |
  | 50% or less | a yawn or a stretch every half minute |
  | 25% or less | heavy lids; yawns and rubs an eye every 18 seconds |
  | 10% or less | nods off, drinks coffee or yawns every 9 seconds |
  | nothing | nods off again and again, under an empty battery |

  When the quota starts over, they stretch and cheer. Waving for you, being done and
  waiting on a command always come first. The sticker says which limit it shows, `5h` or
  `wk` for example; hover it for each limit and when it resets. A Claude Code or Codex agent that is idle with nothing left puts its head on
  the desk and walks off under a rain cloud. So does Claude Code when its usage limit
  stopped it: it calls itself blocked then, but there's nothing for you to do. If it still
  waits for you once the limit has reset, or asks you something, it waves as usual.
  See [Quota](#quota) for whose is known.
- A working agent acts out what it does: it reads a book, writes on a sheet of paper when it
  edits files, hammers the keys when it runs a command, and looks around through
  binoculars when it is on the web. While it thinks, it goes on with what it did last. For
  Claude Code and OpenCode; see [Context and activity](#context-and-activity) for what
  Claude needs.
- A ginger cat sits with whoever's terminal you're looking at, the one with the focus: before
  their desk or in the waiting room. Switch to another, and it runs there. For a terminal
  without an agent it jumps onto its server rack, and leaps from rack to rack when they
  stand side by side. For a tab opened on a subagent it sits with that subagent's agent. Every other machine's office has a cat of its own, which goes with its style: a gray
  tabby, a tuxedo cat, a Siamese, a calico or a white one. None leaves its building: when
  you aren't looking at anyone there, it curls up and sleeps. The ginger one goes to its bed
  for that, in the waiting room.

  ![Five agents at work, reading a book, writing on a sheet of paper, typing, and looking through binoculars, a ginger cat sitting before one of the desks; the stack of books on each desk is higher than on the one before, and the desks get messier](../docs/office-work.png)

- The books on a desk are how full the agent's context is: one for every 10%. Hover
  them for the percentage.
- Idle agents get up and walk along the corridor at the front to the waiting
  room, with a tag in their space's color. It grows with them: a sofa (where
  they chat, or doze when alone), a coffee machine, a snack machine, a nap
  nook with curtains and a game console with two beanbags turn up as needed,
  in a different order each time the office opens, only as many as it takes
  for everyone. Now and then (every minute or two) someone gets up and goes
  to a free place at another station, if there is one.
  A station stays once it's there, so the office keeps its size, until the
  office opens again or the pane gets too narrow for it. When they have work
  again, they walk back. No trip takes more than 3 seconds: from far rooms
  they run.
- Comings and goings: a new agent walks in through its office's door to its
  desk (or straight to the waiting room when idle), and one you close walks
  out through it and fades. On another machine they use that office's door.
  A new room, desk, station or bin fades in. (What's there when the office
  opens is just there.)

### The building and the garden

- Spaces without agents are free rooms behind a door in a hall between the
  rooms and the waiting room; a dot-matrix board over it shows how many.
  Click the door for a key to each.
- With few agents the office stays small: the waiting room takes a little of
  the spare width, and the rest becomes a garden behind a brick wall, with
  trees, bushes, tulips, daisies and a sunflower, a lamp, and birds perched
  in the trees (asleep at night). A dog sits by its house (inside it at night
  or in bad weather), a cat on the fence; by day a rabbit and butterflies, at
  night a hedgehog. Now and then a bird flies to another tree, the dog wanders
  off and back, or the cat walks along the fence. Rain and snow send them in. Too little
  room for one, and there's no garden. With other machines and still more
  room (once this garden has room for the doghouse), smaller gardens with
  trees, flowers and a lamp go between their offices too, each behind a brick
  wall.

### The whiteboard

In the waiting room, or [the manager's](#the-manager), hangs a board with today's numbers: turns your agents finished,
commits, and how long they waited for you, all of them added up. Hover it for each
space. It starts clean at midnight.

- A turn or a wait counts when the office sees it end, so nothing is counted while the
  office isn't open. A turn you interrupt counts too.
- Commits are those made today in the folders your agents are in, by them or by you,
  also before the office opened. Pulled and amended ones don't count.
- The board is kept in the shared `office-hours.today` key: numbers, commit ids and the
  ids of spaces and terminals, nothing of what was said or written.

### The manager

![The manager at his desk in a room of his own, with the whiteboard and the cat's bed; below, he stands in a project's room and holds up a sign with a check and a question mark](../docs/office-manager.png)

With the [Goals](../goals/README.md) mod in your layout, the office has a manager who keeps
an eye on today's goals. He has a room between the hall and the waiting room, and the
whiteboard and the ginger cat's bed move in with him.

- Mostly he sits at his desk with his clipboard. With no goals for today it is empty, and he
  scratches his head; with all of them done he has a coffee.
- While Goals looks at whether a project's goals are finished, he goes to its room and takes
  notes, at most once every 10 minutes. Otherwise he takes them at his desk.
- When a goal looks done, he stands in that project's room and holds up a sign until you have
  ticked it off or said not yet. With several, he does one after the other.
- When you tick one off, he cheers, and the whiteboard gets a star beside "done"; when the stars
  don't fit any more, it is one star and a number. For a step of a goal he makes a tick on his
  clipboard and nods, unless he is holding up the sign.

Hover him for what is left today, and click him to open the Goals panel. For a goal without a
project, or with one that has no room here, he stays at his desk. When the window is too narrow
for his room, he stands by the door in the hall and reads his clipboard, does all of the above
from there, and the board and the bed are in the waiting room. Turn him off in the settings
panel or with `"manager": false`.

### When the office gets too long

![A crowded office: file cabinets beside the desks, a stack of bunks with sleeping agents, and two other computers' offices; below, a narrower one with a red sign at its right edge that says who is waiting out of sight](../docs/office-long.png)

When everything doesn't fit the window, the office gives things up one after the other, only as
far as it must:

1. the bin's corner, then stations in the waiting room that nobody needs;
2. halls without free rooms, and the dark rooms of computers where nobody works;
3. the variety in the waiting room: it has the stations that take the least room for everyone;
4. desks of idle agents you left alone for over an hour, one by one, the longest first: each
   becomes a drawer with their photo in a file cabinet in their room, until you're back with
   them. Hover a drawer for whose it is; click it to open its tab;
5. the manager's room;
6. and only when nothing else is left, places at the stations: of those you left alone for over
   an hour, who finds none sleeps in bunks above each other, under a blanket with their space's
   name (a gray one after a model's error). The bunks never hide the whiteboard.

Every room keeps at least one real desk, and so does every agent who works, waits for you, is
done, or whom you had to do with in the last hour: whose turn ended since, or whose terminal you
were at. The office stays as it is while someone walks, and gets its things back after 20 seconds
in which they would fit.

If that isn't enough, scroll sideways over the office (or turn the mouse wheel). A sign at the
edge says what is out of sight, and is red when an agent there waits for you; click it to go
there. The office never scrolls by itself.

### Commits, pushes and shared folders

- When there's a new commit in its folder, an agent there stamps a paper.
- When commits were pushed, a parcel stands by the desk, and a courier comes in and
  fetches it.
- When two or more agents work in the same checkout while it has changes not committed, a
  tangled cable lies between their desks, and now and then they glare at each other: they
  may overwrite each other's work. A tag on it says how many files are changed; hover the
  knot for who works there and the first few files by name. Worktrees
  are checkouts of their own, so they don't count.

All of it comes with the git lamps' look every 15 seconds, so it may be that late. If
several agents are in a folder, the office can't tell whose commit it was: one that is
working gets to stamp it.

### Racks, lamps and the bin

- Terminals that aren't agents (a shell, a dev server, an editor) are server
  racks at the end of their space's room: only the power lights on while the
  shell waits for a command, blinking green and amber while something runs.
  Hover one for what runs; click it to open its tab. A room shows three; more
  get a "+N". A space with only such terminals stays a free room. A command that
  Claude Code runs in the background is a rack too, blinking; click it for its agent.
- A small lamp on the floor right of each desk shows the git status of the
  agent's folder, when it's a repository: green when clean, amber with changes
  not committed, blue with commits to push or pull, blinking red with merge
  conflicts (gray until known). Hover it for the branch and counts.
- In a corner left of the rooms stands a bin. When you close an agent, the
  mess on its desk goes in it: the messier the desk, the more. It fills up and
  then overflows with bags beside it, until now and then a janitor comes in
  through the hall's door, empties it and leaves with the bag. When the pane
  is short of room, the bin's corner goes first. (The count is kept in the
  shared `office-hours.waste` key, so every window shows the same bin.)

### Other computers

- Behind a brick wall where this office ends, each other Herdr machine has an
  office of its own, each in a different style (floor, desks, screens, walls):
  the machine's name on a wooden sign hanging on chains at the top middle, a
  hall with its own free rooms' door and board, then a room per space. Their
  agents show up only while they work or wait for you; done, they stay at
  their desk with the check until you've checked on them; idle, they've gone home, and
  with nobody at work the lights are off over an empty desk, and the hall and
  the corridor are dim. So is this office when it has no agents at all.
  When the machine can't be reached, everyone leaves, its whole office is dark
  and its board says OFFLINE. After 15 minutes the office goes, also across a restart,
  and is back as soon as the machine is.
- While such an office is gone, a satellite dish with a red light stands in the garden, if there
  is room for one. Hover it for which machines are out of reach and for how long; click it to see
  their offices anyway, and click it or a dark office to put them away again.

  ![Two rooms with agents at work, the waiting room, and a garden with a satellite dish whose light is red](../docs/office-dish.png)
- While another computer's Herdr is connected to this one (someone controls
  this computer from theirs), a security camera hangs high in the corner of
  each of this office's rooms, its red light blinking. Nobody connected, no
  cameras. Hover one for who. The
  [remote-clients](../remote-clients/README.md) mod sees the connections: it
  has to be in a layout on this computer too (it shares the shared
  `remote.clients` key).

### Day, weather and seasons

- With a location set, the office follows the sun and the weather: at dusk the
  windows show a sunset, at night stars, and the lamps come on; clouds, rain,
  snow, fog or a storm show in the windows and the garden, and on a clear day
  the sun.
- After dark, the lights in the waiting room are off while nobody is in it,
  and come on when someone walks in. Decorations with lights or candles of
  their own, like the Christmas tree, stay on.
- The garden follows the seasons, and the office is decorated on festive days
  (see [Seasons and festive days](#seasons-and-festive-days)).

### Hover and click

Hover a person for their space, title and status; click them or their desk to
open their tab. Click a room's nameplate, or a key behind the door, to show
that space.

### Clothes and desks

An agent's clothes show its model: Claude Code agents wear a terracotta hoodie;
OpenCode agents wear their model's outfit (Qwen, DeepSeek, Gemma, Llama,
Mistral, Nemotron, NuExtract, GLM), and anything else a plain grey tee. Who the
person is (hair, skin, glasses, hats) is separate from the model: each outfit
comes with six different people.

Desks fill up as a session goes on, in six steps: papers; a mug; books and a
phone; a folder under the books and a pile of books behind the desk; a tall
stack of paper, a second pile and paper balls on the floor; a higher pile,
another mug and more paper balls (the desk's flowers make way). Where it's known how
full the context is, the books on the desk are for that alone, and the session's
piles stand on the floor at the right. An OpenCode
session counts by its tokens (100k, 400k, 1M, 2.5M, 6M, 15M), from the shared
`opencode.tokens` key that [ujell core](../ujell-core/README.md) writes. Other
agents, and all of them without the core, count by time (10
and 30 minutes, then 1, 2, 3 and 5 hours) since their session started
(`opencode.started`) or since the office first saw them, kept in the shared
`office-hours.seen` key so a restart doesn't tidy every desk. A demo agent can
give its `tokens`, or its `age` in minutes.

An OpenCode agent's running subagents each get a screen of their own on its
desk, which grows to make room: the first on the right, the second on the
left, the third on the right again; with more, a small "+N" shows how many
more (hover a screen or the badge for what they're doing). They come from the
shared `opencode.subagents` key that ujell core writes; a demo
agent can give `subagents` as a number or a list of `{ "title", "agent" }`.
A tab opened on a subagent gets no desk of its own: it's already on its agent's.
Once the subagent has finished, its screen is off, and goes when you close the tab.

OpenCode's errors come from the shared `opencode.errors` key that ujell core
writes. It asks OpenCode after each turn, so an agent waits at its desk for up
to 5 seconds until that is known. An agent that is done stays at
its desk with its error until you've checked on it. A demo agent that is idle or done can
have an `error`: `limit` or `error`.

Claude Code's subagents and workflows get screens the same way, on this machine
and on others; its background commands get server racks. Claude can't be asked for
them: the hook of
[Spaces extended](../spaces-extended/README.md#claude-codes-subagents)
labels Claude's terminal with each, and ujell core reads those labels. Claude tells
of its background commands only when its turn ends or a subagent stops, so a rack
comes, and goes, no sooner than that. An agent whose turn ended stays at its desk
while a subagent of its own still works.

The git lamp, which needs ujell core too, runs
`git --no-optional-locks status --porcelain=v2 --branch` in
each agent's folder every 15 seconds (on that agent's machine, through Herdr,
for other machines), and only while the window is active after the first
look. It needs `git` on the machine's PATH; it takes no locks, so it doesn't
get in the way of an agent's own git commands. Once per folder it also asks for the
checkout's top folder (`git rev-parse --show-toplevel`), and when the last commit
changed, for the commits made there (`git log -g`, git's own log of the checkout).

A sticker on each desk names who provides the
model: OpenCode's provider, or `anthropic` for Claude Code (hover it for the
full model).

### Context and activity

| Agent | Books (context) | What it acts out |
|---|---|---|
| OpenCode | the tokens of its last answer, of what its model's context holds | its last tool, looked at every three seconds |
| Claude Code | what Claude tells its status line: the share of what fits before it compacts the conversation | each tool call, by a hook |
| Others | not known: books come with a long session, as part of the mess | not known: it sits at its laptop |

Both need [ujell core](../ujell-core/README.md), and work for agents on other machines
too. Claude Code needs [a status line and a hook](../ujell-core/README.md#claudes-context-and-what-it-does)
on each machine it runs on. Only the percentage, the context's size and the kind of thing
an agent does are passed on, never a file's name, a command or a prompt. A demo agent can
give its `context`, a percentage, and what it is `doing`: `read`, `edit`, `run` or `web`.

### Quota

The bar, and how tired they are, follow the limit of a few hours, as Claude's five. A
longer one, such as the week, takes over once 10% or less of it is left and that is less
than what the hours have. Without a current reading for the hours, it's the limit with
the least left. The sticker says which it is: `5h`, `wk` for the week or `mo` for the month.

It comes from the shared `agents.quota` key that ujell core writes, for agents on this
computer:

| Agent | Whose quota |
|---|---|
| Claude Code | your Claude subscription's |
| Codex | your ChatGPT subscription's, as its newest session last heard it |
| OpenCode with a `github-copilot` model | Copilot's month |

For any other agent, and those on other machines, it isn't known, and the sticker
stays plain. So it does once a limit has started over, until there is a new reading.
Agents on one subscription share its quota, so all of them tire, but not in step.
A demo agent can give its `quota`, the percentage left.

## Install

What is needed:

| For | You need |
|---|---|
| The office | Herdr 0.1.21 or newer, and [a layout that shows it](#setup) |
| Git lamps, commits, pushes and shared folders, and OpenCode's subagents, errors, model outfits, context and what it does | [ujell core](../ujell-core/README.md) in the layout; without it there are none of these, the board counts no commits, and OpenCode agents have no screens for subagents and plain clothes, and just leave when their model gives an error |
| Claude Code's subagents and background commands | ujell core, and the [five hooks in Claude's settings](../spaces-extended/README.md#claude-codes-subagents) that come with Spaces extended, on each machine Claude runs on; without them these screens and racks never appear, and nothing says so |
| How full Claude's context is, and what it does | ujell core, and [its status line and one more hook](../ujell-core/README.md#claudes-context-and-what-it-does) in Claude's settings, on each machine Claude runs on; without them Claude's desks have no books for the context, and it only sits at its laptop |
| Claude's quota | ujell core, and the Claude Code status line of Herdr's Agent Usage (its settings, Subscriptions, Claude Code statusline), on this computer; without it Claude's stickers stay plain. If Herdr's sidebar shows Claude's limits, it's there already |
| Copilot's quota | ujell core, and Herdr's Agent Usage in the layout; without it these stickers stay plain |
| Codex's quota | ujell core; on Windows it runs PowerShell |

Only the first row is a must. From the root of the checkout, run the commands for
your OS. They stop if the mod is already installed.

**macOS / Linux**

```sh
test ! -e ~/.config/herdr-app/mods/office-hours && mkdir -p ~/.config/herdr-app/mods/office-hours && cp -R office-hours/main.js office-hours/mod.json office-hours/assets.js office-hours/calendar.js office-hours/checks.js office-hours/claude.js office-hours/festive.js office-hours/folders.js office-hours/frames.js office-hours/quota.js office-hours/today.js office-hours/trouble.js office-hours/waits.js office-hours/work.js office-hours/assets ~/.config/herdr-app/mods/office-hours/
```

**Windows (PowerShell)**

```powershell
$dest = "$env:USERPROFILE\.config\herdr-app\mods\office-hours"
if (Test-Path $dest) { throw "office-hours is already installed" }
New-Item -ItemType Directory -Path $dest | Out-Null
Copy-Item office-hours\main.js, office-hours\mod.json, office-hours\assets.js, office-hours\calendar.js, office-hours\checks.js, office-hours\claude.js, office-hours\festive.js, office-hours\folders.js, office-hours\frames.js, office-hours\quota.js, office-hours\today.js, office-hours\trouble.js, office-hours\waits.js, office-hours\work.js -Destination $dest
Copy-Item office-hours\assets -Destination $dest -Recurse
```

## Setup

Add a block to your layout where the strip should go, for example in the column
with your terminals:

```json
{
  "id": "office-hours",
  "type": "block",
  "content": { "mod": "office-hours" },
  "size": { "px": 160 },
  "min": 156,
  "max": 400
}
```

The scene is 78 art pixels tall and is drawn at 3 px per art pixel when it fits
(about 234 px tall and wide enough for every room), else at 2 px (156 px). A
taller block shows more wall above the rooms. When the rooms don't fit the
width at 2 px, [it makes do with less](#when-the-office-gets-too-long), and then scrolls.

Room colors come from the shared `space.colors` key that a spaces sidebar mod
sets (as [Spaces extended](../spaces-extended/README.md) does); without
it each space gets a color from its ID.

OpenCode models come from the shared `opencode.models` key that
[ujell core](../ujell-core/README.md) writes. Without that mod, OpenCode
agents wear the plain tee. Herdr doesn't say which model a Claude Code agent
runs, so all of them wear the Claude hoodie.

To dress another model in one of the outfits, give the block an `outfits` prop:
part of the model's name (case ignored) to an outfit, tried before the built-in
matches.

```json
"content": { "mod": "office-hours", "props": { "outfits": { "my-model": "scarf" } } }
```

Outfits: `plain`, `claude`, `qwen4`, `qwen3.6`, `qwen3.8`, `deepseek-v4`,
`deepseek-v4.1`, `gemma`, `scarf` (green hoodie and pink scarf, matched by no
model), `llama`, `mistral`, `nemotron`, `nuextract`, `glm`, and for GPT
`gpt-terra`, `gpt-sol` and `gpt-astra`, each also as `-6.1`, `-6.2` and `-6.3`
(for example `gpt-sol-6.2`).

GPT models dress by tier: Terra in green with a leaf, Sol in orange with a
sun, Astra in deep blue with a star. One, two or three marks on the hem tell
6.1, 6.2 and 6.3 apart; other versions (such as 6 or 5.6) wear the tier
without marks, and other tiers (such as Luna) the plain outfit. Ids written
`gpt-6.1-sol`, `gpt-6-1-sol` or `gpt-61-sol` all match.

To follow the sun, give the block a `location` prop with your latitude and
longitude in degrees (north and east positive). The sun's position is computed
in the mod from the clock. The weather is asked of
[Open-Meteo](https://open-meteo.com) for that latitude and longitude every half
hour; that's the only thing the mod sends anywhere. Without a location the
office stays in clear daylight. A `sky` prop of `"day"`, `"dusk"` or `"night"`
fixes the light instead, and a `weather` prop of `"clear"`, `"clouds"`,
`"rain"`, `"snow"`, `"fog"` or `"storm"` fixes the weather (and asks nothing
online).

```json
"props": { "location": { "lat": 48.1, "lon": 11.6 } }
```

### Animations

Almost everything moves in steps, up to four a second, also while you work in
another app, but not while Herdr's window can't be seen; only people and animals
crossing the scene and agents waving are native loops. That keeps the office
light: on one Mac it takes about 4% of a processor core.

### Seasons and festive days

![Christmas in the snow, with a tree, string lights and a snowman](../docs/office-christmas.png)
![Cherry blossom at dusk, with lanterns and a picnic](../docs/office-cherry-blossom.png)
![Midsummer, with a maypole and flower wreaths](../docs/office-midsummer.png)

All of it is on until you turn it off, each by itself, in the
[settings panel](../ujell-mod-settings/README.md) or with the props below.

- **Seasons** (`seasons`): blossom, full green, falling leaves, bare trees. They
  go by the month, and are half a year apart south of the equator (from
  `location`). Snow lies only while it snows there.
- **Festive days**, in the order of the year: `carnival`, `lunar-new-year`,
  `ramadan`, `valentines-day`, `sugar-feast`, `st-patricks-day`, `nowruz`,
  `holi`, `easter`, `cherry-blossom`, `1-may`, `hidrellez`,
  `feast-of-sacrifice`, `pride`, `midsummer`, `mid-autumn-festival`,
  `oktoberfest`, `german-unity`, `halloween`, `turkish-republic-day`, `diwali`,
  `dia-de-muertos`, `st-martins-day`, `thanksgiving`, `advent`, `hanukkah`,
  `christmas` and `new-year`.
- **Extras**: the office's birthday (`birthday`), every year on the day it first
  opened, kept in the shared `office-hours.born` key; and pizza on Fridays from
  3 pm (`friday`).

When days overlap, the shortest shows; if they are equally long, they take turns
each time the office opens. 24 to 26 December is always Christmas. Garlands and
hats leave status, outfits and the free rooms' board readable; someone whose hair
or headwear a hat doesn't fit goes without.

Lanterns and pumpkins in the garden light up after dark, when it's dry. Fires burn
in any weather. Fireworks go up over the garden after dark while the window is
active: three every two minutes at New Year, one every ten minutes at Lunar New
Year, Turkish Republic Day and Diwali. A garden needs its room, so a narrow office
shows only what's inside.

The dates are worked out in the mod for any year; nothing is asked online. Days
that follow the moon can differ by a day from those announced where you live, the
Islamic ones above all, and more likely in far years.

`decorationsOff` lists what you don't want. `decorationsShow` shows one now: a
name from above, a season (`winter`, `spring`, `summer`, `autumn`) or a date such
as `"2027-02-06"`. Take it out to go back to today.

```json
"props": { "decorationsOff": ["carnival", "friday"], "decorationsShow": "halloween", "sky": "night" }
```

### Made-up agents

To see the scene with agents you don't have, give a block a `demo` prop with
made-up spaces and agents (an agent may name a `model`, such as
`"provider/deepseek-v4"`). They are drawn like real ones, and clicking them does
nothing:

```json
"props": { "demo": {
  "spaces": [{ "id": "d1", "name": "api", "machine": "build-box" }],
  "agents": [{ "space": "d1", "status": "working" }, { "space": "d1", "status": "blocked" }]
} }
```

Add `"only": true` to the demo to leave out your real spaces and agents, and
`"doorOpen": true` to start with the free rooms' door open, `"order"` (for
example `["games", "sofa"]`) to fix the order the waiting room's stations
appear in, `"offline"` (a list of machine names, or `{ "name": "build-box", "minutes": 20 }`)
to show those machines as unreachable, `"waste"` (a number, 0 to 20) to fill the bin, and
`"janitorEvery"` (seconds) to have the janitor come by more often. A demo
agent can `arrive` and `leave` so many seconds after the office opens, and
a working one with `"waiting": true` waits on a shell. A demo agent's `git`
(`"clean"`, `"changes"`, `"ahead"`, `"behind"` or `"conflict"`) lights its
lamp, and `"terminals"` adds racks: `[{ "space": "d1", "name": "npm",
"running": true }]`. An agent or a rack with `"looking": true` has the cat. A blocked one has `waited` so many minutes; those with the same
`folder` (and `git`) share it; `stamps` and `ships` show a commit and a parcel all the
time. `"today"` fills the whiteboard: `{ "done": 12, "commits": 5, "waited": 80 }`
(minutes). `"goals"` (a list like the one [Goals shares](../goals/README.md#for-other-mods)) brings the
manager, and `"checking"` names the space whose goals are looked at. `"connected"` (a number) sets how many computers the
camera sees.

## The pictures

Everything is drawn as text grids in Python: people in `tools/characters.py`
(layers for legs, torso and outfit, head with face and identity, and arms, so a
new animation is drawn once for everyone), furniture in
`tools/build-assets.py`, seasons and decorations in `tools/festive.py`. To
rebuild `assets/` and `assets.js` after changing them (Python 3 with Pillow):

```sh
python3 office-hours/tools/build-assets.py
```

Each picture is written at 4x and 6x, so it is drawn pixel for pixel at 2 or 3
px per art pixel on a 2x display.

Each redraw of a mod redraws Herdr's whole window, so what counts is how often:

- An animated image file (WebP, GIF), even a tiny one, has Herdr draw at the
  screen's full rate while its window is focused, and stands still otherwise. So
  there are none: an animation's frames are in a still picture (`save_anim` in
  `build-assets.py`), of which `picture()` in `main.js` shows the next one up to
  four times a second (`frames.js`).
- A native loop draws some 30 times a second, focused or not. Whatever moves
  across the scene (people walking or running, the janitor, the dog, the cat,
  birds, butterflies) and agents waving for you are two or three frames flipped by
  loops (`save_strip`, `figure()`), as they're soon over. A loop swings back and
  forth, so it can only play 0 1 or 0 1 2 1.
- What is there for hours may be neither. The clouds and the Zs over a sleeper
  move one step twice a second (`BEAT_MS`), and butterflies sit in the grass
  between flights.

The frames of several animations are together on a sheet, each different one once:
a person has one for work, for being weary, for a break, for trouble and for events
(long waits, commits, a shared folder), and things
that are used together share one (`PEOPLE_SHEETS` and `THING_SHEETS` in
`build-assets.py`; `FRAMES` in `assets.js` says where each frame is). Draw whatever
may be on a sheet with `picture()` or `img()`, and what loops flip with `figure()`.
A sheet is loaded as a whole, so put on it only what is needed at the same time.

Nothing steps while the window can't be seen. Every picture drawn costs time in
each frame too: the ones repeated over an area (grass, fence, floors, bricks,
rain, snow) are in their file several times over (`SHEETS` in `build-assets.py`).

## Verify

Run `node --test` from this folder for the dates, decorations, pictures, quota, waits, board and shared folders, and from
the root of the checkout:

```sh
herdr-app check office-hours
```

Then watch the strip: a room appears for each space with agents; leave an agent
idle and it walks to the waiting room; give it work and it walks back. Set
`"sky": "night"` to see the lamps without waiting for the evening. Tested
on macOS only, with agents on one other machine for the annex. The mod uses
only Herdr's own API, its own files and Open-Meteo, with no paths or commands
of its own, so nothing should differ on Windows or Linux, but it wasn't tried
there.
