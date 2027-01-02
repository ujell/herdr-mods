# Builds the office rooms' pictures from text grids: the people (characters.py)
# and the furniture (below). Run from anywhere, with Python 3 and Pillow:
#
#   python3 office-hours/tools/build-assets.py
#
# Writes office-hours/assets/<name>@4x.png and @6x: one art pixel is 4 or 6
# image pixels, so the mod draws them pixel for pixel at 2 or 3 px per art pixel
# on a 2x display. The frames of animations are together on sheets (save_sheets). It
# also writes office-hours/assets.js with each picture's size in art pixels, and where
# on its sheet each frame is.
import json
import math
import shutil
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

import characters as C
import festive

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets"
SCALES = (4, 6)
OUTLINE = C.OUTLINE
# The sidebar's space colours (ANSI slots), as the mod maps them; "plain" for the rest.
MARK = {"ansi1": "#d9649a", "ansi2": "#3fae6a", "ansi3": "#e3814f", "ansi4": "#5b8def",
        "ansi5": "#8b7cf6", "ansi6": "#22a99a", "plain": "#9aa0aa"}
PEOPLE_PER_OUTFIT = 6
# Animations the mod uses, with their frame time in ms (from characters.ANIMATIONS).
PEOPLE_ANIMS = ("idle", "wave", "cheer", "walk", "run", "sleep", "chat", "sip", "munch", "play", "wait",
                "slump", "shock", "scratch", "trudge", "tired", "stretch", "yawn", "rub", "nod",
                "watch", "bored", "glarel", "glarer", "stamp", "reading", "writing", "typing", "looking")
# A new one goes on a sheet too (PEOPLE_SHEETS).
# Of these, the ones that go on while the window isn't focused (see save_strip):
# who crosses the floor, and who waves for you, next to a "!" that moves anyway.
# The rest are save_anim's: a loop keeps the window drawing for as long as it shows.
PEOPLE_STRIPS = ("walk", "run", "wave", "trudge")


def rgba(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


def tint(hexs, white):
    r, g, b, _ = rgba(hexs)
    mix = lambda c: round(c + (255 - c) * white)
    return "#%02x%02x%02x" % (mix(r), mix(g), mix(b))


def sprite(grid, colors, outline=True):
    """A grid of letters -> an RGBA image, with a 1px outline around it."""
    pad = 1 if outline else 0
    w, h = max(len(r) for r in grid) + 2 * pad, len(grid) + 2 * pad
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            if ch != ".":
                im.putpixel((x + pad, y + pad), rgba(colors[ch]))
    if not outline:
        return im
    out = im.copy()
    for y in range(h):
        for x in range(w):
            if im.getpixel((x, y))[3]:
                continue
            if any(0 <= x + dx < w and 0 <= y + dy < h and im.getpixel((x + dx, y + dy))[3]
                   for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out.putpixel((x, y), rgba(OUTLINE))
    return out

# ---------------------------------------------------------------- furniture


def desk(width=32):
    """Seen from the visitor's side: the top from slightly above, a front edge, a
    plain back panel (the drawers face whoever sits there) and two legs."""
    grid = ["h" * width] + ["t" * width] * 3 + ["T" * width] + ["f" * width] * 4 + ["F" * width]
    for _ in range(4):
        grid.append("fF" + "." * (width - 4) + "Ff")
    return sprite(grid, {"h": "#f6dcae", "t": "#ecc892", "T": "#c99a62", "f": "#d6a86f", "F": "#b88a54"})


def clutter(kind):
    """What piles up on a desk over a long session."""
    grids = {
        "papers": (["..wwwwww", ".Wwwwwwww", "WWWWWWWW."], {"w": "#fbfaf6", "W": "#d8d4ca"}),
        "mug": (["mmmm.", "mmmmm", "mmmmm", "mmm.."], {"m": "#e86a6a"}),
        "books": (["rrrrrrrr", "bbbbbbb.", ".yyyyyyy", "gggggggg"],
                  {"r": "#e0504a", "b": "#4a6cc0", "y": "#f2c84b", "g": "#5fb86a"}),
        "phone": (["kkkkk", "kuukk"], {"k": "#2b2d36", "u": "#7fe0ff"}),
        "folder": ([".ff......", "fffffffff", "fffffffff"], {"f": "#e8c070"}),
        "stack": ([".wwwwwww.", "WWWWWWWW.", ".wwwwwwww", "WWWWWWWW.", "wwwwwwww.", "WWWWWWWWW"],
                  {"w": "#fbfaf6", "W": "#d8d4ca"}),
        "ball": ([".ww.", "wWww", "wwWw", ".ww."], {"w": "#fbfaf6", "W": "#c8c2b4"}),
        "mug2": (["mmmm.", "mmmmm", "mmmmm", "mmm.."], {"m": "#5b8def"}),
    }
    rows, colors = grids[kind]
    width = max(len(r) for r in rows)
    return sprite([r.ljust(width, ".") for r in rows], colors)


def book_pile(rows):
    """Books stacked on the floor, each a little off the last."""
    colors = "rbygpo"
    g = []
    for i in range(rows):
        c = colors[(i * 5 + rows) % len(colors)]
        off = (i * 7 + rows) % 2
        width = 7 - (i % 2)
        row = "." * off + c * width
        g.append(row.ljust(8, "."))
        g.append(row.replace(c, c.upper()).ljust(8, "."))
    return sprite(g, BOOK_COLORS)


BOOK_COLORS = {"r": "#e0504a", "R": "#b83a36", "b": "#4a6cc0", "B": "#36529a", "y": "#f2c84b", "Y": "#c9a032",
               "g": "#5fb86a", "G": "#3f8a4a", "p": "#a070d0", "P": "#7a50a8", "o": "#f08a4a", "O": "#c46a32", "w": "#fbfaf6"}


def context_books(n):
    """The books on a desk, one for every 10% of the agent's context that is full: each two
    rows, its pages showing at one end, so they can be counted. The lowest stay the same."""
    g = []
    for i in range(n):
        c, off = "rybgpo"[i % 6], "." * (0, 1, 0, 1, 1)[i % 5]
        g = [(off + c * 8).ljust(9, "."), (off + c.upper() * 7 + "w").ljust(9, ".")] + g
    return sprite(g, BOOK_COLORS)


SIGN_COLORS = {"k": "#3b2a2a", "f": "#6e4a30", "w": "#b8834a", "W": "#a57440", "n": "#e8d8a8", "c": "#8a8f98", "C": "#5a5f68"}


def sign_piece(part):
    """A wooden sign, in three pieces: its left end, a middle that tiles, its right end.
    11 rows: outline, frame, seven of wood with grain, frame, outline."""
    if part == "m":
        rows = ["kkkk", "ffff"] + ["wwww", "WWWw", "wwww", "wwww", "wWWW", "wwww", "wwww"] + ["ffff", "kkkk"]
    else:
        rows = [".kkk", "kfff"] + ["kfnw", "kfww", "kfww", "kfww", "kfww", "kfww", "kfnw"] + ["kfff", ".kkk"]
        if part == "r":
            rows = [r[::-1].replace("n", "n") for r in rows]
    return sprite(rows, SIGN_COLORS, outline=False)


def chain():
    """A link of chain, 3x4, tiling downwards."""
    return sprite([".c.", "c.c", "c.c", ".C."], SIGN_COLORS, outline=False)


def waste_bin(level):
    """A metal bin: empty, half full, full, or overflowing with paper."""
    g = ["............", "mmmmmmmmmmmm", ".MmmmmmmmmM.", ".MmMmmMmmMM.", ".MmMmmMmmMM.", ".MmMmmMmmMM.",
         ".MmMmmMmmMM.", ".MmMmmMmmMM.", ".MmMmmMmmMM.", ".MMMMMMMMMM."]
    g = [list(r) for r in g]
    if level >= 1:
        for x in (3, 4, 7, 8):
            g[1][x] = "w"
    if level >= 2:
        g[0] = list("..wwW.wwW...")
        g[1] = list("mwwwwwwWwwmm")
    if level >= 3:
        g.insert(0, list("....w..W.w.."))
        g[1] = list(".wWwwWwwwWw.")
    return sprite(["".join(r) for r in g], {"m": "#a8b0bc", "M": "#7a828e", "w": "#fbfaf6", "W": "#d8d4ca"})


def trash_bag():
    g = ["..kk..", ".bbbb.", "bbbbbb", "bBbbbb", "bBbbbb", ".bbbb."]
    return sprite(g, {"k": "#2b2d36", "b": "#3a3f4a", "B": "#565c6a"})


def chair_back(color):
    grid = ["..aaaaaaaaaaaa..", ".aaaaaaaaaaaaaa."] + ["a" * 16] * 4 + ["A" * 16] * 4
    return sprite(grid, {"a": tint(color, 0.25), "A": tint(color, 0.05)})


def laptop(lit):
    grid = ["gggggggggggg", "gggggLLggggg", "gggggggggggg", "GGGGGGGGGGGG"]
    return sprite(grid, {"g": "#c9ced8", "G": "#a7adba", "L": "#9fe6ff" if lit else "#b6bcc8"})


WINDOW_SKIES = {
    "day": ("#bfe4f6", "#d8f0fa"),
    "dusk": ("#e88a7a", "#f6c27a"),
    "night": ("#1e2747", "#2c3864"),
}


OVERCAST = {
    "day": ("#b4c0ca", "#c6cfd6"),
    "dusk": ("#a8949a", "#bca8a4"),
    "night": ("#262c3c", "#2e3446"),
}
WEATHERS = ("clear", "clouds", "rain", "snow", "fog", "storm")
WEATHER_FRAMES = {"rain": 4, "storm": 8, "snow": 6}


def window(when="day", weather="clear", frame=0):
    """A window with the sky of the time of day and the weather: by day a sun when
    it's clear; at night a moon and stars; clouds, rain, snow, fog or a storm
    (rain with a flash of lightning) in the panes. `frame`: of the falling rain
    or snow."""
    overcast = weather != "clear"
    top, low = (OVERCAST if overcast else WINDOW_SKIES)[when]
    flash = weather == "storm" and frame == 5
    if flash:
        top, low = "#e8eef8", "#f4f6fa"
    grid = ["b" * 20]
    for y in range(12):
        sky = "ssssssss" if y < 7 else "SSSSSSSS"
        grid.append("b" + sky + "bb" + sky + "b")
    grid += ["b" * 20, "p" * 20]
    grid = [list(r) for r in grid]
    panes = [x for x in range(1, 19) if x not in (9, 10)]

    def put(x, y, c):
        if x in panes and 1 <= y <= 12:
            grid[y][x] = c

    if weather == "clear":
        if when == "night":
            for x, y in ((3, 2), (7, 5), (13, 3), (17, 7), (4, 9)):
                put(x, y, "*")
            for x, y in ((14, 6), (15, 6), (14, 7), (15, 7), (16, 7), (15, 8)):
                put(x, y, "m")
        elif when == "dusk":
            for x in range(12, 18):
                if 13 <= x <= 16:
                    put(x, 11, "u")
            for x in range(13, 17):
                put(x, 12, "u")
        else:
            # The sun, high in the right pane, with a ray or two.
            for x, y in ((14, 2), (15, 2), (13, 3), (14, 3), (15, 3), (16, 3), (13, 4), (14, 4), (15, 4), (16, 4), (14, 5), (15, 5)):
                put(x, y, "u")
            for x, y in ((12, 2), (17, 2), (12, 6), (17, 6)):
                put(x, y, "U")
    if weather in ("clouds", "rain", "storm", "snow"):
        # Clouds across the top of both panes.
        for x, y in ((2, 2), (3, 2), (4, 2), (1, 3), (2, 3), (3, 3), (4, 3), (5, 3), (6, 3), (12, 3), (13, 3), (14, 3),
                     (11, 4), (12, 4), (13, 4), (14, 4), (15, 4), (16, 4), (17, 4)):
            put(x, y, "c")
        if weather == "clouds":
            for x, y in ((5, 7), (6, 7), (4, 8), (5, 8), (6, 8), (7, 8), (8, 8)):
                put(x, y, "c")
    if weather in ("rain", "storm"):
        for i, (x, y0) in enumerate(((2, 5), (5, 8), (7, 4), (12, 7), (15, 5), (17, 9), (3, 11), (13, 11))):
            y = 5 + (y0 + frame * 3) % 8
            put(x, y, "r")
            put(x, y + 1, "r")
    if weather == "snow":
        for i, (x, y0) in enumerate(((2, 0), (6, 3), (4, 6), (12, 1), (16, 4), (14, 7), (8, 2), (11, 5))):
            y = 5 + (y0 + frame) % 8
            put(x + (1 if (frame + i) % 3 == 0 else 0), y, "w")
    if weather == "fog":
        for y in (4, 5, 8, 9, 11):
            for x in panes:
                if (x + y) % 5:
                    put(x, y, "f")
    colors = {"b": "#fffaf2", "s": top, "S": low, "p": "#e8d8bc", "*": "#fff6c8", "m": "#f4ecc8", "u": "#ffd36a",
              "U": "#ffe9a0", "c": "#5a6074" if when == "night" else "#f4f6f8", "r": "#8fa8d0" if when != "night" else "#7080a8",
              "w": "#ffffff", "f": "#e2e6ea" if when != "night" else "#4a5060"}
    return sprite(["".join(r) for r in grid], colors)


def sky_thing(kind):
    """The garden's sky: the sun, the moon, a star, a cloud (light or dark)."""
    grids = {
        "sun": ["...uu...", ".uuuuuu.", ".uuuuuu.", "uuuuuuuu", "uuuuuuuu", ".uuuuuu.", ".uuuuuu.", "...uu..."],
        "moon": ["..mmm.", ".mm...", "mm....", "mm....", "mm....", ".mm...", "..mmm."],
        "cloud": ["......cccc..........", "....cccccccc..ccc...", "..cccccccccccccccc..",
                  ".cccccccccccccccccccc", "cccccccccccccccccccc", ".CCCCCCCCCCCCCCCCCC."],
    }
    colors = {"u": "#ffd36a", "m": "#f4ecc8", "c": "#f8f9fb", "C": "#dde2e8"}
    if kind == "cloud-dark":
        kind, colors = "cloud", {"c": "#8a92a2", "C": "#727a8a"}
    if kind == "star":
        return sprite([".s.", "sss", ".s."], {"s": "#fff6c8"}, outline=False)
    return sprite(grids[kind], colors, outline=(kind != "cloud"))


def falling(kind, frame, frames):
    """A 16x16 tile of rain or snow, `frame` of `frames`: it falls one tile in a loop."""
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    drops = ((1, 0), (6, 9), (11, 4), (14, 12), (4, 13), (9, 6))
    step = 16 / frames
    for i, (x, y0) in enumerate(drops):
        y = int(y0 + frame * step) % 16
        if kind == "rain":
            for d in range(3):
                im.putpixel((x, (y + d) % 16), (200, 216, 240, 200))
        else:
            xx = (x + (1 if (frame + i) % 4 < 2 else 0)) % 16
            im.putpixel((xx, y), (255, 255, 255, 235))
    return im


def glow(w, h, shape):
    """Lamp light as see-through bands, drawn over the dimmed scene: a cone under a
    ceiling lamp ("cone") or a pool on the ground under a street lamp ("pool")."""
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    bands = (34, 22, 12)
    for y in range(h):
        for x in range(w):
            if shape == "cone":
                # Wider further down, brighter near the middle.
                half = 3 + (w / 2 - 3) * y / (h - 1)
                off = abs(x + 0.5 - w / 2) / half
                if off > 1:
                    continue
                band = 0 if off < 0.4 else 1 if off < 0.75 else 2
                fade = 1 - 0.5 * y / h
            else:
                off = ((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h / 2) / (h / 2)) ** 2
                if off > 1:
                    continue
                band = 0 if off < 0.3 else 1 if off < 0.65 else 2
                fade = 1
            im.putpixel((x, y), (255, 226, 150, round(bands[band] * fade * 2.2)))
    return im


def plant():
    grid = ["...g..g...", "..ggggggg.", ".gGggGgggg", "gggGgggGgg", ".ggggGggg.", "..gGgggg..",
            "...pppp...", "..pppppp..", "..pppppp..", "...pPPp...", "...PPPP..."]
    return sprite(grid, {"g": "#6cbf6a", "G": "#4f9a50", "p": "#e08a68", "P": "#c46e50"})


COUCH_SEATS = 3
SEAT_W = 22


def floor_deco(kind):
    """Things standing on the floor: a tall plant, a cactus, a pot of flowers, a
    floor lamp (lit at night)."""
    if kind == "tall":
        g = ["....g..g....", "..gGgggGgg..", ".ggggGgggGg.", "gGgggggGgggg", ".ggGgggggGg.", "gggggGgggggg",
             ".gGggggGggg.", "..ggggGggg..", "....gggg....", ".....tt.....", ".....tt.....", ".....tt.....",
             "...pppppp...", "...pPPPPp...", "...pppppp...", "....pppp...."]
        return sprite(g, {"g": "#5fb86a", "G": "#3f8a4a", "t": "#7a5a3c", "p": "#e8e2d6", "P": "#cfc6b4"})
    if kind == "cactus":
        g = ["...cc...", "...cC...", "c..cc...", "cc.cC..c", ".cccc.cc", "...cccc.", "...cC...",
             "..pppp..", ".pPPPPp.", ".pppppp."]
        return sprite(g, {"c": "#6cbf6a", "C": "#4f9a50", "p": "#e08a68", "P": "#c46e50"})
    if kind == "flowers":
        g = [".y..r..y", "yYyrRryY", ".y.grg.y", "..g.g.g.", "...ggg..", ".pppppp.", ".pPPPPp.", "..pppp.."]
        return sprite(g, {"y": "#ffd36a", "Y": "#e0a838", "r": "#f08aa8", "R": "#d06c8c", "g": "#5fb86a",
                          "p": "#7fa8f0", "P": "#5a80d0"})
    # a floor lamp
    g = [".ssss.", "ssssss", "ssssss", "..bb..", "..kk..", "..kk..", "..kk..", "..kk..", "..kk..", "..kk..",
         "..kk..", "..kk..", "..kk..", "..kk..", "..kk..", "..kk..", "..kk..", ".kkkk."]
    return sprite(g, {"s": "#f6e7c8", "b": "#fff3b0", "k": "#5a5048"})


def tv(frame):
    """A TV on a low cabinet with a game console (34x24). frame: "off", or "a"/"b"/"c"
    for a little platformer running on the screen."""
    w = 34
    g = [["b"] * w for _ in range(15)]
    for y in range(1, 14):
        for x in range(1, w - 1):
            g[y][x] = "o" if frame == "off" else "s"
    if frame != "off":
        k = "abc".index(frame)
        for y in range(10, 14):  # ground
            for x in range(1, w - 1):
                g[y][x] = "G" if y == 10 else "D"
        for x in range(3 + k * 4, 6 + k * 4):  # a block to jump on
            for y in range(7, 10):
                g[y][x] = "y"
        hx, hy = 12 + k * 3, (6, 4, 6)[k]  # the hero, mid-jump in the middle frame
        for y in range(hy, hy + 3):
            for x in range(hx, hx + 2):
                g[y][x] = "r"
        for x, y in ((25 - k * 2, 3), (28 - k, 5)):  # coins
            g[y][x] = "y"
        for x in range(20 - k * 3, 24 - k * 3):  # a cloud drifting left
            g[2][x] = "w"
    rows = ["".join(r) for r in g]
    rows += ["..............bb................"[:w].ljust(w, ".")]
    rows += ["." + "c" * (w - 2) + "."] + ["." + "C" * 4 + "kkkkkkkk" + "C" * (w - 14) + "."]
    rows += ["." + "c" * (w - 2) + "."] * 4 + ["." + "C" * (w - 2) + "."]
    return sprite(rows, {"b": "#2b2d36", "o": "#3a3f4a", "s": "#7fc8f4", "G": "#5fb86a", "D": "#a8744a",
                         "y": "#ffd36a", "r": "#e0504a", "w": "#ffffff", "c": "#a8744a", "C": "#8f5f3a",
                         "k": "#2b2d36"})


def beanbag(color, shade):
    """A beanbag to sit on, low and slouchy (22x9)."""
    g = ["....bbbbbbbbbbbbbb....", "..bbbbbbbbbbbbbbbbbb..", ".bbbbBBbbbbbbbbBBbbbb.", "bbbbbbbbbbbbbbbbbbbbbb",
         "bbbbbbbbbbbbbbbbbbbbbb", "BbbbbbbbbbbbbbbbbbbbbB", ".BBBBBBBBBBBBBBBBBBBB."]
    return sprite(g, {"b": color, "B": shade})


def couch():
    """The couch without its armrests (behind the sitters) and the armrests (over them)."""
    w = COUCH_SEATS * SEAT_W + 10
    body, arms = [], []
    for y in range(18):
        if y < 8:
            body.append(".." + ("a" if y < 6 else "A") * (w - 4) + "..")
        elif y < 11:
            body.append(".." + "c" * (w - 4) + "..")
        elif y < 16:
            body.append(".." + "C" * (w - 4) + "..")
        else:
            body.append("..l" + "." * (w - 6) + "l..")
        if y == 5:
            arms.append(".rrr" + "." * (w - 8) + "rrr.")
        elif 5 < y < 16:
            arms.append("rrrr" + "." * (w - 8) + "rrrr")
        else:
            arms.append("." * w)
    colors = {"a": "#a6c8b0", "A": "#8fb39a", "c": "#c2dcc8", "C": "#97bba2", "r": "#86ab92", "l": "#7a5a3c"}
    return sprite(body, colors), sprite(arms, colors)


BUBBLE = [".wwwwwww.", "wwwwwwwww", "wwwwwwwww", "wwwwwwwww", "wwwwwwwww", "wwwwwwwww",
          ".wwwwwww.", "..ww.....", "..w......"]


def bubble(kind):
    g = [list(r) for r in BUBBLE]
    if kind == "alert":
        for y in (1, 2, 3, 5):
            g[y][4] = "x"
    else:
        for x, y in ((6, 1), (5, 2), (6, 2), (4, 3), (5, 3), (2, 3), (3, 4), (4, 4), (2, 2)):
            g[y][x] = "x"
    return sprite(["".join(r) for r in g], {"w": "#ffffff", "x": "#e0504a" if kind == "alert" else "#3aa05a"})


def old_alert():
    """The "!" of who has waited for long: a web across its corner, and the spider on its thread."""
    pic = bubble("alert")
    im = Image.new("RGBA", (pic.width + 3, pic.height + 5), (0, 0, 0, 0))
    im.paste(pic, (0, 0))
    web = ("...g.g.", "...g.g.", "..g.g..", "gg.g...", "..g....", "gg.....")
    for y, row in enumerate(web):
        for x, ch in enumerate(row):
            if ch == "g" and im.getpixel((x + 1, y + 1))[:3] == (255, 255, 255):
                im.putpixel((x + 1, y + 1), rgba("#9aa0ac"))
    spider = ["..g..", "..g..", "..g..", "k.k.k", ".kkk.", "k.k.k"]
    for y, row in enumerate(spider):
        for x, ch in enumerate(row):
            if ch != ".":
                im.putpixel((im.width - 5 + x, im.height - 7 + y), rgba({"g": "#8a90a0", "k": OUTLINE}[ch]))
    return im


# The whiteboard with today's numbers (main.js writes them on it), and what stands before each.
def whiteboard():
    grid = ["w" * 50] * 19 + ["t" * 50]
    im = sprite(grid, {"w": "#fdfefe", "t": "#c4cad4"})
    for x, color in ((6, "#4a6cc0"), (12, "#e0504a"), (42, "#8a90a0")):  # two pens and a sponge
        for d in range(4):
            im.putpixel((x + d, 20), rgba(color))
    return im


def today_icon(kind):
    """All 7 wide: the check over who is done, the stamp for a commit, the "!" over who waits."""
    grid = {
        "done": [".....gg", "....ggg", "gg.ggg.", "ggggg..", ".ggg..."],
        "commits": ["..hhh..", "..hhh..", "...h...", ".iiiii.", ".iiiii."],
        "waited": ["...rr..", "...rr..", "...rr..", ".......", "...rr.."],
    }[kind]
    return sprite(grid, {"g": "#3aa05a", "h": "#a8744a", "i": "#3a62b8", "r": "#e0504a"}, outline=False)


# What is written on the whiteboard, by hand with a marker: pictures, as no such font is on every
# computer. Each stroke goes in a curve through its points, in art pixels; a letter has its
# width first. The lines are drawn finer than art pixels, for each scale (written()).
LETTERS = {
    "d": (3.3, [(2.1, 2.7), (1.1, 2.3), (0.2, 3.7), (0.9, 5.2), (2.1, 4.2)], [(2.3, 0.6), (2.2, 3), (2.4, 5.2)]),
    "o": (3.1, [(1.3, 2.2), (0.2, 3.6), (1.1, 5.2), (2.2, 3.8), (1.2, 2.2)]),
    "n": (3.1, [(0.2, 2.3), (0.3, 5.2)], [(0.3, 3.5), (1.3, 2.3), (2.1, 3.2), (2.2, 5.2)]),
    "e": (2.9, [(0.3, 3.8), (2.0, 3.5), (1.3, 2.2), (0.2, 3.7), (1.0, 5.2), (2.1, 4.7)]),
    "c": (2.8, [(2.0, 2.7), (1.2, 2.2), (0.2, 3.7), (1.1, 5.2), (2.1, 4.7)]),
    "m": (4.2, [(0.2, 2.3), (0.3, 5.2)], [(0.3, 3.4), (1.1, 2.3), (1.7, 3.2), (1.7, 5.1)],
          [(1.7, 3.4), (2.6, 2.3), (3.2, 3.2), (3.3, 5.2)]),
    "i": (1.5, [(0.3, 2.4), (0.4, 5.2)], [(0.4, 0.9), (0.45, 1.0)]),
    "t": (2.6, [(0.9, 0.9), (0.8, 4.4), (1.2, 5.2), (1.8, 4.9)], [(0.0, 2.4), (1.8, 2.2)]),
    "s": (2.4, [(1.7, 2.5), (0.9, 2.2), (0.3, 3.0), (1.0, 3.7), (1.7, 4.5), (0.9, 5.2), (0.1, 4.9)]),
    "w": (4.0, [(0.1, 2.3), (0.8, 5.2)], [(0.8, 5.2), (1.6, 2.9)], [(1.6, 2.9), (2.4, 5.2)], [(2.4, 5.2), (3.1, 2.2)]),
    "a": (3.2, [(2.0, 2.8), (1.1, 2.2), (0.2, 3.7), (0.9, 5.2), (2.0, 4.0)], [(2.1, 2.3), (2.1, 4.5), (2.5, 5.2)]),
    "h": (3.1, [(0.3, 0.6), (0.3, 5.2)], [(0.3, 3.6), (1.3, 2.5), (2.1, 3.3), (2.2, 5.2)]),
    "0": (3.4, [(1.5, 0.7), (0.3, 2.7), (1.3, 5.2), (2.6, 3.2), (1.3, 0.7)]),
    "1": (3.4, [(0.6, 1.8), (1.7, 0.7)], [(1.7, 0.7), (1.6, 5.2)]),
    "2": (3.4, [(0.4, 1.6), (1.5, 0.7), (2.4, 1.8), (1.4, 3.7), (0.3, 5.1)], [(0.3, 5.1), (2.7, 5.0)]),
    "3": (3.4, [(0.4, 1.1), (1.6, 0.7), (2.2, 1.8), (1.1, 2.7)], [(1.1, 2.7), (2.5, 3.8), (1.4, 5.2), (0.3, 4.7)]),
    "4": (3.4, [(1.3, 0.7), (0.3, 3.5)], [(0.3, 3.5), (2.8, 3.4)], [(2.1, 2.0), (2.0, 5.3)]),
    "5": (3.4, [(2.5, 0.8), (0.7, 0.8)], [(0.7, 0.8), (0.5, 2.6)], [(0.5, 2.6), (1.7, 2.4), (2.5, 3.8), (1.5, 5.2), (0.3, 4.8)]),
    "6": (3.4, [(2.1, 0.7), (0.7, 2.4), (0.6, 4.6), (1.7, 5.2), (2.5, 4.0), (1.6, 3.0), (0.6, 3.8)]),
    "7": (3.4, [(0.3, 0.9), (2.6, 0.8)], [(2.6, 0.8), (1.6, 2.8), (1.1, 5.3)]),
    "8": (3.4, [(2.2, 1.4), (1.2, 0.7), (0.6, 1.8), (2.0, 3.2), (2.4, 4.4), (1.3, 5.2), (0.4, 4.3), (1.7, 2.6), (2.2, 1.4)]),
    "9": (3.4, [(2.4, 1.6), (1.3, 0.8), (0.4, 2.0), (1.3, 3.0), (2.4, 1.6)], [(2.4, 1.6), (2.2, 3.6), (1.6, 5.3)]),
}
INKS = {"done": "#2f8f52", "commits": "#3a62b8", "waited": "#c8443c"}  # as main.js names a line
WRITTEN = {  # picture -> [what it says, its color]
    **{f"ink-{word}": [word, "#3a4252"] for word in INKS},
    **{f"ink-{line}-{c}": [c, color] for line, color in INKS.items() for c in "0123456789" + ("hm" if line == "waited" else "")},
}


def curve(points, steps=12):
    """Points along a smooth curve through these (Catmull-Rom)."""
    p = [points[0], *points, points[-1]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for t in (i / steps for i in range(steps)):
            out.append(tuple(0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t
                                    + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3) for i in (0, 1)))
    return out + [points[-1]]


def written(name, k):
    """A picture of WRITTEN with k image pixels per art pixel."""
    text, color = WRITTEN[name]
    fine = 8  # drawn this much larger, for smooth edges
    size = (math.ceil(sum(LETTERS[c][0] for c in text) + 0.4), 6)
    mask = Image.new("L", (size[0] * k * fine, size[1] * k * fine))
    pen, x, r = ImageDraw.Draw(mask), 0.5, 0.42
    for n, c in enumerate(text):
        width, *strokes = LETTERS[c]
        dy = (0, 0.15, -0.1)[n % 3] if len(text) > 1 else 0  # nobody writes quite level
        for stroke in strokes:
            line = [(x + px, py + dy) for px, py in curve(stroke)]
            for (ax, ay), (bx, by) in zip(line, line[1:]):
                for i in range(9):
                    cx, cy = ax + (bx - ax) * i / 8, ay + (by - ay) * i / 8
                    pen.ellipse([v * k * fine for v in (cx - r, cy - r, cx + r, cy + r)], fill=255)
        x += width
    im = Image.new("RGBA", (size[0] * k, size[1] * k), color)
    im.putalpha(mask.resize(im.size, Image.LANCZOS))
    return im


# A commit's paper on the desk, blank and then stamped, in step with the "stamp" pose; the
# parcel that is what was pushed.
def commit_paper(stamped):
    grid = ["wwwwwwwww", "wllllwwww", "wwwwwwwww", "wlllwwwww"]
    if stamped:
        grid = ["wwwwwrrrw", "wlllwrwrw", "wwwwwrrrw", "wlllwwwww"]
    return sprite(grid, {"w": "#ffffff", "l": "#b4bac6", "r": "#e0403a"})


def parcel():
    return sprite(["ccctttccc", "ccctttccc", "CCCtttCCC", "CwwtttCCC", "CwwtttCCC", "CCCtttCCC"],
                  {"c": "#dcae74", "C": "#c08e54", "t": "#f0dcae", "w": "#ffffff"})


# The cable between two desks whose agents work in the same folder: along the floor, up to a
# desk, and the knot.
def painted(w, h, rects):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(im)
    for x, y, rw, rh, color in rects:
        draw.rectangle((x, y, x + rw - 1, y + rh - 1), fill=rgba(color))
    return im


def cabinet(drawers):
    """The desks of who is idle when the office is short of room: a drawer of 8 each, with a
    frame for the photo of whose it is (at 3, 3 in the first; main.js puts it there)."""
    h = drawers * 8 + 3
    rects = [(0, 0, 18, h, "#3a2a26"), (1, 1, 16, 1, "#c3cad6")]
    for k in range(drawers):
        y = 2 + k * 8
        rects += [(1, y, 16, 7, "#9aa5b8"), (1, y, 16, 1, "#aeb8c9"), (1, y + 6, 16, 1, "#7f8a9e"),
                  (2, y, 10, 6, "#fffdf5"), (13, y + 3, 3, 1, "#3a2a26")]
    return painted(18, h, rects)


def dish():
    """A satellite dish in the garden, for the machines that are out of reach; its light is at 13, 2."""
    return sprite([
        ".kk...............",
        "kwwk.........kk...",
        "kwswk.......krrk..",
        "kwsswk......krrk..",
        "kwssswk....akkk...",
        "kwsssswk..a.......",
        ".kwsssswka........",
        ".kwssssswk........",
        "..kwsssssswk......",
        "...kwwssssswk.....",
        "....kkwwwwwwwk....",
        "......kkkkkkk.....",
        ".......kggk.......",
        ".......kggk.......",
        ".......kggk.......",
        "......kkggkk......",
        ".....kgggggGk.....",
        "....kkkkkkkkkk....",
    ], {"k": "#3a2a26", "w": "#f4f6fa", "s": "#c3cad6", "a": "#6b7488", "r": "#e5484d", "g": "#8a93a5", "G": "#6b7488"})


def bunks(high):
    """Beds above each other, 15 each, with a ladder; main.js puts sleepers and blankets in."""
    h = high * 15 + 2
    rects = [(0, 0, 34, h, "#3a2a26"), (1, 1, 32, h - 2, "#e9edf4")]
    for k in range(high):
        y = 1 + k * 15
        rects += [(2, y + 1, 30, 13, "#3a2a26"), (3, y + 2, 28, 12, "#39456a"), (3, y + 6, 10, 3, "#f4f6fa"), (27, y + 3, 2, 2, "#ffcf3a")]
    rects += [(34, 1, 1, h - 1, "#6b7488"), (40, 1, 1, h - 1, "#6b7488")]
    rects += [(35, y, 5, 1, "#8a93a5") for y in range(4, h - 1, 6)]
    return painted(41, h, rects)


def manager_desk():
    """The manager's: dark wood, closed to the front, with papers and a cup on it (8 above its top)."""
    w = 38
    grid = ["h" * w] + ["t" * w] * 3 + ["T" * w] + ["f" * w] * 4 + ["F" * w] + ["fF" + "f" * (w - 4) + "Ff"] * 3 + ["fF" + "F" * (w - 4) + "Ff"]
    desk = sprite(grid, {"h": "#b98357", "t": "#a06c44", "T": "#74492d", "f": "#8a5a38", "F": "#6d432a"})
    im = Image.new("RGBA", (desk.width, desk.height + 8), (0, 0, 0, 0))
    im.paste(desk, (0, 8))
    papers = sprite(["w" * 7, "W" * 7, "w" * 7], {"w": "#fffdf5", "W": "#d8d2c4"})
    cup = sprite(["www.", "wwww", "wwww"], {"w": "#f4f6fa"})
    im.paste(papers, (1, 5), papers)
    im.paste(cup, (32, 5), cup)
    return im


def manager_chair():
    grid = ["...aaaaaaaaaaaa...", "..aaaaaaaaaaaaaa..", ".aaaaaaaaaaaaaaaa."] + ["a" * 18] * 7 + ["A" * 18] * 6
    return sprite(grid, {"a": "#4f9a8f", "A": "#397a71"})


def done_sign():
    """What the manager holds up when a goal looks done: a check, and a question mark."""
    w = 15
    grid = ["w" * w, "wwwwwwwwwwqqqww", "wwwwwwggwwwwwqw", "wwwwwggwwwwwqww", "wggwggwwwwwqwww", "wwgggwwwwwwwwww", "wwwgwwwwwwwqwww", "w" * w] + [".......t......."] * 4
    return sprite(grid, {"w": "#ffffff", "g": "#3aa05a", "q": "#2f6fd6", "t": "#b07a48"})


def goal_star():
    """On the whiteboard, for each goal you finished today."""
    return sprite(["..y..", "yyyyy", ".yyy.", ".y.y."], {"y": "#ffcf3a"})


def cable(part):
    colors = {"r": "#e8743a", "R": "#b8502a", "k": OUTLINE, "g": "#c4cad4"}
    if part == "floor":
        return sprite(["rr....rr", ".rr..rr.", "..rrrr.."], colors, outline=False)
    if part == "up":
        return sprite(["g.g", "kkk", "krk", ".r.", ".r.", ".r."], colors, outline=False)
    return sprite(["..rrr..rrr..", ".rR.rrrr.Rr.", ".r..RrrR..r.", "rrrrrRRrrrrr", ".r..rRRr..r.", ".rr.rrrr.rr.", "..rrr..rrr.."], colors)


# When a model doesn't answer: an empty battery over who is out of quota; sparks, smoke
# and a "?!" when the laptop blows up; a rain cloud for the way to the waiting room.
def battery(lit):
    red = "r" if lit else "w"
    side, end = f"w{red}{red}" + "w" * 11 + "..", f"w{red}{red}" + "w" * 11 + "kk"
    return sprite(["w" * 14 + "..", side, end, end, side, "w" * 14 + ".."], {"w": "#ffffff", "r": "#e0403a", "k": "#3b2a2a"})


def puzzled():
    g = [list(r) for r in BUBBLE]
    for x, y in ((2, 1), (3, 1), (4, 2), (3, 3), (3, 5), (6, 1), (6, 2), (6, 3), (6, 5)):
        g[y][x] = "x"
    return sprite(["".join(r) for r in g], {"w": "#ffffff", "x": "#e0504a"})


def sparks(frame):
    """Sparks flying up out of the laptop, `frame` of 4, further each time."""
    im = Image.new("RGBA", (38, 16), (0, 0, 0, 0))
    # Mostly to the sides, so the face stays in view: from the laptop's edges outward.
    rays = ((-4, -3), (-3, -4), (-4, -1), (-2, -2), (4, -3), (3, -4), (4, -1), (2, -2))
    for i, (dx, dy) in enumerate(rays):
        t = (frame + 3 * i) % 4
        x, y = (12 if dx < 0 else 25) + dx * t, 14 + dy * t + (t * t) // 2
        color = ("#ffffff", "#fff07a", "#ffc030", "#f0702a")[t]
        for px, py in ((x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)) if t < 2 else ((x, y), (x + 1, y)):
            if 0 <= px < 38 and 0 <= py < 16:
                im.putpixel((px, py), rgba(color))
    return im


def smoke(frame):
    """Puffs rising and spreading, `frame` of 6."""
    im = Image.new("RGBA", (20, 24), (0, 0, 0, 0))
    for k in range(3):
        t = (frame + 2 * k) % 6
        r = 2 + t * 0.5
        cx, cy = 10 + (1.5 if (t + k) % 4 < 2 else -1.5) * (t / 3), 21 - t * 3.4
        for y in range(24):
            for x in range(20):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                    im.putpixel((x, y), rgba("#8a8a92" if (x - cx) + (y - cy) > r * 0.4 else "#a6a6ae"))
    return im


def rain_cloud(frame):
    """A small dark cloud, raining, `frame` of 3."""
    rows = [".....lll........", "...lllccc.lll...", "..llccccclcccc..", ".lccccccccccccc.",
            "lccccccccccccccc", "cccCcccccCccccCc", ".CCCCCCCCCCCCCC."]
    top = sprite(rows, {"l": "#a4acba", "c": "#8a92a2", "C": "#6c7484"})
    im = Image.new("RGBA", (18, 16), (0, 0, 0, 0))
    im.paste(top, (0, 0))
    for i, x in enumerate((3, 7, 11, 14)):
        y = 9 + (2 * frame + 3 * i) % 6
        for d in range(2):
            if y + d < 16:
                im.putpixel((x, y + d), rgba("#5aa0e8"))
    return im


def zzz():
    """Three Zs, growing as they rise: white with thick strokes and an outline, so they
    read on any wall and apart from the nook's blue curtains."""
    big = ["zzzzzzz", "zzzzzzz", "....zz.", "...zz..", "..zz...", "zzzzzzz", "zzzzzzz"]
    mid = ["zzzzz", "...zz", "..zz.", ".zz..", "zzzzz"]
    small = ["zzzz", "..z.", ".z..", "zzzz"]
    g = [["."] * 18 for _ in range(14)]
    for rows, ox, oy in ((big, 11, 0), (mid, 5, 5), (small, 0, 10)):
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch != ".":
                    g[oy + y][ox + x] = ch
    return sprite(["".join(r) for r in g], {"z": "#ffffff"})


def floor_wood():
    """A 48x16 tile of the rooms' wooden floor (no outline)."""
    w, h = 48, 16
    g = [["t"] * w for _ in range(h)]
    for n, y in enumerate((4, 9, 14)):
        g[y] = ["s"] * w
        off = 0 if n % 2 else 12
        for x in range(off, w, 24):
            for yy in range(y - 4, y):
                g[yy][x] = "s"
    return sprite(["".join(r) for r in g], {"t": "#dcb68c", "s": "#c9a173"}, outline=False)


def floor_corridor():
    """A 32x16 tile of the corridor's floor (no outline)."""
    w, h = 32, 16
    g = [["t"] * w for _ in range(h)]
    for x in range(0, w, 8):
        for y in range(h):
            g[y][x] = "s"
    g[8] = ["s"] * w
    return sprite(["".join(r) for r in g], {"t": "#ece6da", "s": "#ddd5c4"}, outline=False)

# ---------------------------------------------------------------- decorations


def picture(kind):
    """A small framed picture (18x13): hills, a sunset, shapes, a cat, a mountain, a
    planet, a flower, a wave, a heart or stripes."""
    w, h = 16, 11
    g = [["." for _ in range(w)] for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if kind == "hills":
                g[y][x] = "s" if y < 5 else "g" if (y - 5) * 3 > abs(x - 5) * 1 or y > 7 else "s"
                if y >= 6 and abs(x - 11) < y - 4:
                    g[y][x] = "G"
                if (x, y) in ((3, 1), (4, 1), (2, 2), (3, 2), (4, 2), (5, 2)):
                    g[y][x] = "c"
            elif kind == "sunset":
                g[y][x] = "o" if y < 3 else "p" if y < 6 else "w"
                if (x - 8) ** 2 + (y - 6) ** 2 < 7 and y < 7:
                    g[y][x] = "y"
                if y >= 7:
                    g[y][x] = "W" if (x + y) % 4 else "w"
            elif kind == "shapes":
                g[y][x] = "b"
                if (x - 5) ** 2 + (y - 5) ** 2 < 9:
                    g[y][x] = "y"
                if 9 <= x <= 13 and 2 <= y <= 8 and x - 9 <= (y - 2):
                    g[y][x] = "r"
            elif kind == "mountain":
                g[y][x] = "s"
                peak = 7 - abs(x - 7)  # height of the slope at x
                if y >= 9 - peak:
                    g[y][x] = "c" if y <= 9 - peak + 1 and peak > 4 else "m"
                if y >= 9:
                    g[y][x] = "g"
            elif kind == "planet":
                g[y][x] = "n"
                if (x * 7 + y * 3) % 17 == 0:
                    g[y][x] = "c"
                if (x - 8) ** 2 + (y - 5) ** 2 < 10:
                    g[y][x] = "o"
                if y == 5 and 2 <= x <= 14 and not (6 <= x <= 10):
                    g[y][x] = "y"
                if y == 6 and x in (3, 13):
                    g[y][x] = "y"
            elif kind == "flower":
                g[y][x] = "b"
                if x == 8 and y >= 5:
                    g[y][x] = "g"
                if (x, y) in ((9, 8), (10, 7)):
                    g[y][x] = "G"
                if (x - 8) ** 2 + (y - 3) ** 2 < 8:
                    g[y][x] = "p"
                if (x - 8) ** 2 + (y - 3) ** 2 < 2:
                    g[y][x] = "y"
            elif kind == "wave":
                g[y][x] = "s" if y < 4 else "w"
                crest = 4 + round(2 * __import__("math").sin(x / 2.5))
                if y == crest or (y == crest + 1 and x % 3 == 0):
                    g[y][x] = "c"
                if y > crest + 1:
                    g[y][x] = "W" if (x + y) % 5 == 0 else "w"
            elif kind == "heart":
                g[y][x] = "h"
                heart = ["................", "....rr....rr....", "...rrrr..rrrr...", "...rrrrrrrrrr...",
                         "...rrrrrrrrrr...", "....rrrrrrrr....", ".....rrrrrr.....", "......rrrr......",
                         ".......rr.......", "................", "................"]
                if heart[y][x] != ".":
                    g[y][x] = heart[y][x]
            elif kind == "stripes":
                g[y][x] = "oyrwg"[((x + y) // 3) % 5]
            else:  # a cat
                g[y][x] = "B"
                cat = ["................", "......k...k.....", "......kk.kk.....", "......kkkkk.....",
                       "......kwkwk.....", "......kkkkk.....", ".....kkkkkkk....", "....kkkkkkkkk...",
                       "....kkkkkkkkk.k.", "....kkkkkkkkkk..", "................"]
                if cat[y][x] != ".":
                    g[y][x] = cat[y][x]
    rows = ["F" * (w + 2)] + ["F" + "".join(r) + "F" for r in g] + ["F" * (w + 2)]
    return sprite(rows, {"F": "#8a6040", "s": "#bfe4f6", "g": "#7cc46e", "G": "#5a9a58", "c": "#ffffff",
                         "o": "#f6a05a", "p": "#e86a8a", "y": "#ffd36a", "w": "#4a6aa0", "W": "#6a8ac0",
                         "b": "#f4efe4", "r": "#e0504a", "B": "#f2dcc0", "k": "#4a4040",
                         "m": "#8a94a6", "n": "#22284a", "h": "#ffd6e2"})


def wall_deco(kind):
    """Things on the wall beside the pictures: a clock, a bookshelf, a calendar, a
    corkboard, a hanging plant or a rocket poster."""
    if kind == "clock":
        g = []
        for y in range(11):
            row = ""
            for x in range(11):
                d = (x - 5) ** 2 + (y - 5) ** 2
                row += "r" if 20 <= d <= 30 else "w" if d < 20 else "."
            g.append(row)
        g = [list(r) for r in g]
        for y in range(2, 6):
            g[y][5] = "k"
        for x in range(5, 8):
            g[5][x] = "k"
        return sprite(["".join(r) for r in g], {"r": "#5a6272", "w": "#fbfaf6", "k": "#2b2020"})
    if kind == "shelf":
        books = "abcdabdcab"
        heights = [6, 5, 6, 4, 6, 5, 6, 5, 4, 6]
        g = []
        for y in range(7):
            row = ""
            for x in range(20):
                i = x // 2
                row += books[i] if i < len(books) and x < 18 and y >= 7 - heights[i] else "."
            g.append(row)
        g += ["w" * 20, ".W................W."]
        return sprite(g, {"a": "#e0504a", "b": "#4a6cc0", "c": "#f2c84b", "d": "#5fb86a", "w": "#a8744a", "W": "#8f5f3a"})
    if kind == "calendar":
        g = ["rrrrrrrrrr", "rrrrrrrrrr"] + ["pppppppppp"] * 9
        g = [list(r) for r in g]
        for y in range(3, 10, 2):
            for x in range(1, 10, 2):
                g[y][x] = "d"
        g[5][5] = "x"
        return sprite(["".join(r) for r in g], {"r": "#e0504a", "p": "#fbfaf6", "d": "#9aa0ac", "x": "#e0504a"})
    if kind == "cork":
        g = [["c"] * 20 for _ in range(11)]
        for (x0, y0, col) in ((2, 1, "y"), (9, 2, "p"), (14, 1, "b"), (4, 6, "g"), (12, 6, "y")):
            for y in range(y0, y0 + 4):
                for x in range(x0, x0 + 4):
                    g[y][x] = col
            g[y0][x0 + 1] = "r"
        rows = ["F" * 22] + ["F" + "".join(r) + "F" for r in g] + ["F" * 22]
        return sprite(rows, {"F": "#8f5f3a", "c": "#c99a62", "y": "#fff3a0", "p": "#ffc4d6", "b": "#bfe4f6",
                             "g": "#c8f0c0", "r": "#e0504a"})
    if kind == "hanging":
        g = ["...kk...", "..k..k..", ".k....k.", "pppppppp", "pPPPPPPp", ".pppppp.",
             "gg.gg.gg", "g..g...g", "g..g...g", "...g....", "...g...."]
        return sprite(g, {"k": "#6a5a4a", "p": "#e08a68", "P": "#c46e50", "g": "#5fb86a"})
    # a rocket poster
    g = [["n"] * 12 for _ in range(15)]
    rocket = ["............", ".....ww.....", "....wwww....", "....wbbw....", "....wwww....", "....wwww....",
              "...rwwwwr...", "...r.oo.r...", ".....yy.....", "......y.....", "............"]
    for y, row in enumerate(rocket):
        for x, ch in enumerate(row):
            if ch != ".":
                g[y + 1][x] = ch
    g[2][2] = g[5][9] = g[12][3] = g[10][10] = "s"
    rows = ["F" * 14] + ["F" + "".join(r) + "F" for r in g] + ["F" * 14]
    return sprite(rows, {"F": "#f4efe4", "n": "#22284a", "w": "#e8ecf2", "b": "#7fc0f4", "r": "#e0504a",
                         "o": "#f6a05a", "y": "#ffd36a", "s": "#fff6c8"})


def pendant(lit):
    """A ceiling lamp's shade (12x5); its cord is drawn by the mod."""
    grid = ["....ssss....", "..ssssssss..", ".ssssssssss.", "ssssssssssss", "...bbbbbb..."]
    return sprite(grid, {"s": "#f2c84b" if lit else "#e0b040", "b": "#fff6c8" if lit else "#d8cfa8"})


def vase(kind):
    """A little vase of flowers for a desk (7x9)."""
    flower = {"pink": ("#f08aa8", "#d06c8c"), "yellow": ("#ffd36a", "#e0a838"), "blue": ("#7fa8f0", "#5a80d0")}[kind]
    grid = [".f.f.f.", "fFfFfFf", ".f.f.f.", "..lll..", "...l...", "..vvv..", ".vvvvv.", ".vVvvv.", "..vvv.."]
    return sprite(grid, {"f": flower[0], "F": flower[1], "l": "#5fb86a", "v": "#cfe8f4", "V": "#ffffff"})

# ---------------------------------------------------------------- waiting room stations


def coffee_machine():
    """An espresso machine on a little cabinet (24 wide)."""
    grid = [
        "...mmmmmmmmmmmmmmmm.....",
        "...mMMMMMMMMMMMMMMm.....",
        "...mmmmmmmmmmmmmmmm.....",
        "...mmglmmmmmmmmrmmm.....",
        "...mmmmmmmmmmmmmmmm.....",
        "...mmm.......mmmmmm.....",
        "...mmm..dd...mmmmmm.....",
        "...mmm..dd...mmmmmm.....",
        "...mmm.......mmmmmm.....",
        "...mmm.kkkk..mmmmmm.....",
        "...mmmmkKKkmmmmmmmm.....",
        "...MMMMMMMMMMMMMMMMM....",
        "wwwwwwwwwwwwwwwwwwwwwwww",
        "cccccccccccccccccccccccc",
        "cCCCCCCCCCcCCCCCCCCCCCCc",
        "cCccccccCCcCCccccccCCCCc",
        "cCCCCCCCCCcCCCCCCCCCCCCc",
        "cCCCCCCCCCcCCCCCCCCCCCCc",
        "cCCCCCCCCCcCCCCCCCCCCCCc",
        "cccccccccccccccccccccccc",
    ]
    return sprite(grid, {"m": "#5c6272", "M": "#454a58", "g": "#7fe08a", "l": "#ffd36a", "r": "#e0504a",
                         "d": "#3a2418", "k": "#f4f6fa", "K": "#6b4226",
                         "w": "#efe6d6", "c": "#b88a5a", "C": "#a07448"})


def vending_machine():
    """A snack machine: shelves of snacks behind glass (22 wide)."""
    rows = ["bbbbbbbbbbbbbbbbbbbbbb", "bRRRRRRRRRRRRRRRRRRRRb", "bbbbbbbbbbbbbbbbbbbbbb"]
    snacks = ["yyrrggyyrrbb", "oorryyggoobb", "ggyyoorrggyy", "rrbbyyoorrgg"]
    for line in snacks:
        rows.append("bGGGGGGGGGGGGGGbbbbbbb")
        rows.append("bG" + "".join(c + c if False else c for c in line) + "GGbkkkkb")
        rows.append("bG" + line + "GGbkPPkb")
        rows.append("bGssssssssssssGbkkkkb" + "b")
    rows += ["bGGGGGGGGGGGGGGbbbbbbb", "bddddddddddddddbbbbbbb", "bbbbbbbbbbbbbbbbbbbbbb", ".bb................bb."]
    return sprite(rows, {"b": "#d64a4a", "R": "#ffe9a0", "G": "#cfe8f4", "s": "#a9c4d4",
                         "y": "#f2c84b", "r": "#e0504a", "g": "#5fb86a", "o": "#e0904a", "k": "#3a3f4a",
                         "P": "#7fe08a", "d": "#2f3542"})


POD_W, POD_H = 36, 24
POD_WINDOW = (11, 5, 14, 10)  # x, y, w, h inside the pod


def pod(front):
    """A nap nook: a wooden box bed with curtains half drawn, a pillow inside and a
    moon over the opening. Back: the box with the pillow behind the opening.
    Front: the blanket, pulled up to the sleeper's chin, and the curtains' edges."""
    wx, wy, ww, wh = POD_WINDOW
    g = []
    for y in range(POD_H):
        row = []
        for x in range(POD_W):
            frame = x < 2 or x >= POD_W - 2 or y < 2 or POD_H - 4 <= y < POD_H - 2
            leg = y >= POD_H - 2
            opening = wx - 1 <= x < wx + ww + 1 and wy <= y < wy + wh + 2
            blanket = wx - 1 <= x < wx + ww + 1 and wy + 7 <= y < POD_H - 4
            curtain = not frame and not leg and not opening and not blanket
            if front:
                if blanket:
                    c = "B" if (x + y) % 4 == 0 else "b"
                elif opening and x in (wx - 1, wx + ww) and y >= wy:
                    c = "C"  # the curtains' edges, drawn in front of the head
                else:
                    c = "."
            elif leg:
                c = "W" if x in (2, 3, POD_W - 4, POD_W - 3) else "."
            elif frame:
                c = "w" if y in (0, POD_H - 4) or x in (0, POD_W - 1) else "W"
            elif curtain:
                # Gathered folds, a scalloped hem at the top.
                c = "C" if x % 3 == 0 else "c"
                if y == 2 and x % 3 == 1:
                    c = "C"
            elif blanket:
                c = "b"
            elif wy <= y < wy + 5:
                c = "p"  # the pillow, behind the head
            else:
                c = "i"
            row.append(c)
        g.append(row)
    if not front:
        # A little moon on the top board.
        for x, y in ((17, 0), (18, 0), (16, 1), (17, 1)):
            g[y][x] = "m"
    return sprite(["".join(r) for r in g],
                  {"W": "#b07a4a", "w": "#8f5f3a", "c": "#7fa8f0", "C": "#5a80d0", "p": "#fff3e0",
                   "i": "#5a4050", "b": "#f08aa8", "B": "#d06c8c", "m": "#ffd36a"}, outline=not front)


def door(opened):
    """The door to the free rooms (22x32), shut or swung open onto a dim hall."""
    w, h = 22, 32
    g = []
    for y in range(h):
        row = ""
        for x in range(w):
            frame = x < 2 or x >= w - 2 or y < 2
            if frame:
                row += "f"
            elif opened:
                # The open leaf, seen edge-on at the left; the hall beyond, a lit strip of floor.
                if x < 5:
                    row += "L" if x < 4 else "l"
                else:
                    row += "h" if y < h - 6 else "H"
            else:
                pane = 5 <= x < w - 5 and 5 <= y < 13
                knob = x == w - 5 and y in (17, 18)
                panel = (5 <= x < w - 5 and y in (16, 26)) or (x in (5, w - 6) and 16 <= y <= 26)
                row += "g" if pane else "k" if knob else "P" if panel else "d"
        g.append(row)
    return sprite(g, {"f": "#d9c6a4", "d": "#a8744a", "P": "#8f5f3a", "g": "#cfe8f4", "k": "#f2c84b",
                      "L": "#a8744a", "l": "#8f5f3a", "h": "#4a4458", "H": "#6a6478"})

# ---------------------------------------------------------------- the other building
# Spaces on other machines work in a building of their own across the street:
# a clad facade outside, concrete and metal inside, desktop computers instead of laptops.


def monitor(screen):
    """A desktop monitor on a stand; screen: "off", or "a"/"b" for two lit frames."""
    rows = ["mmmmmmmmmmmm"]
    lit = screen != "off"
    for y in range(6):
        if not lit:
            rows.append("m" + "o" * 10 + "m")
        else:
            line = (y + (0 if screen == "a" else 1)) % 3
            text = {0: "lllllll...", 1: "llll......", 2: "lllllllll."}[line] if y < 5 else ".........."
            rows.append("m" + "".join("L" if c == "l" else "s" for c in text) + "m")
    rows += ["mmmmmmmmmmmm", "....mmmm....", "...MMMMMM..."]
    return sprite(rows, {"m": "#4a5262", "M": "#3a4150", "o": "#5c6678", "s": "#1f3a4a", "L": "#7fe0c8"})


def floor_concrete():
    """A 32x16 tile of polished concrete (no outline)."""
    w, h = 32, 16
    g = [["t"] * w for _ in range(h)]
    for y in range(h):
        g[y][0] = "s"
    g[0] = ["s"] * w
    for x, y in ((7, 4), (20, 9), (13, 12), (26, 3)):
        g[y][x] = "d"
    return sprite(["".join(r) for r in g], {"t": "#c8ccd2", "s": "#b4b9c1", "d": "#bcc1c8"}, outline=False)


def desk_metal(width=32, palette="metal"):
    """A desk on thin legs: brushed metal, white or black with a neon edge."""
    colors = {
        "metal": {"h": "#e4e8ee", "t": "#cdd3dc", "T": "#9aa3b2", "f": "#7d8696", "F": "#626b7a"},
        "white": {"h": "#ffffff", "t": "#f2f4f7", "T": "#d4d9e0", "f": "#c4cad3", "F": "#a9b0bb"},
        "black": {"h": "#5a5f70", "t": "#3a3e4c", "T": "#7fe0ff", "f": "#2a2d38", "F": "#1f222b"},
    }[palette]
    grid = ["h" * width] + ["t" * width] * 3 + ["T" * width] + ["f" * width] * 4 + ["F" * width]
    for _ in range(4):
        grid.append(".f" + "." * (width - 4) + "f.")
    return sprite(grid, colors)


def brick():
    """A 16x8 tile of the brick wall at the end of the building (no outline)."""
    g = []
    for y in range(8):
        if y in (3, 7):
            g.append("m" * 16)
        elif y < 3:
            g.append("bbbbbbbmbbbbbbbm")
        else:
            g.append("bbbmbbbbbbbmbbbb")
    return sprite(g, {"b": "#b0614a", "m": "#d9c3a8"}, outline=False)


def floor_tiles(kind):
    """A 32x16 floor tile (no outline) for the other machines' offices."""
    w, h = 32, 16
    g = [["t"] * w for _ in range(h)]
    if kind == "checker":      # white and grey tiles
        for y in range(h):
            for x in range(w):
                g[y][x] = "t" if (x // 8 + y // 8) % 2 else "s"
        colors = {"t": "#eef0f3", "s": "#d9dde3"}
    elif kind == "dark-wood":  # long dark planks
        for n, y in enumerate((3, 7, 11, 15)):
            g[y] = ["s"] * w
            for yy in range(y - 3, y):
                g[yy][(n * 11) % w] = "s"
        colors = {"t": "#8a5a3c", "s": "#6e4630"}
    elif kind == "carpet":     # green carpet, a woven speckle
        for y in range(h):
            for x in range(w):
                if (x * 3 + y * 5) % 7 == 0:
                    g[y][x] = "s"
        colors = {"t": "#7fae7a", "s": "#6c9a68"}
    else:                      # "neon": dark tiles with glowing seams
        for y in range(h):
            g[y][0] = "s"
        g[0] = ["s"] * w
        g[0][0] = "c"
        colors = {"t": "#2c2a44", "s": "#3e3a5e", "c": "#7fe0ff"}
    return sprite(["".join(r) for r in g], colors, outline=False)


# ---------------------------------------------------------------- the garden


def tree():
    grid = [
        "....gggggg....", "..gggGggggg...", ".ggGggggGgggg.", "gggggGgggggGgg", "gGgggggggGgggg",
        "ggggGgggggggGg", ".gggggGggGggg.", "..ggggggggggg.", "....ggggggg...", "......tt......",
        "......tt......", "......tt......", "......tt......", "......tt......", ".....tTTt.....",
    ]
    return sprite(grid, {"g": "#6cbf6a", "G": "#4f9a50", "t": "#8a6040", "T": "#6e4a30"})


def tree_big():
    """A big round tree (26x30) that reaches above the fence."""
    w, h = 26, 30
    g = [["."] * w for _ in range(h)]
    for y in range(20):
        for x in range(w):
            d = ((x - 12.5) / 12.5) ** 2 + ((y - 9.5) / 10) ** 2
            if d < 1:
                g[y][x] = "G" if (d > 0.7 and (x + y) % 3 == 0) or (x * 3 + y * 5) % 11 == 0 else "g"
    for y in range(18, h):
        for x in (11, 12, 13, 14):
            if y < h - 1 or x in (10, 15) or True:
                g[y][x] = "t" if x < 14 else "T"
    for x in (9, 10, 15, 16):
        g[h - 1][x] = "T"
    return sprite(["".join(r) for r in g], {"g": "#6cbf6a", "G": "#4f9a50", "t": "#8a6040", "T": "#6e4a30"})


def bush(flowers):
    g = ["...gggggg...", ".gggGgggggg.", "ggGggggGgggg", "gggggGgggggg", ".gggggggGgg."]
    g = [list(r) for r in g]
    if flowers:
        for x, y in ((3, 1), (7, 2), (10, 3), (5, 3), (2, 3)):
            g[y][x] = "f"
    return sprite(["".join(r) for r in g], {"g": "#5fb86a", "G": "#3f8a4a", "f": flowers or "#ffffff"})


def fence():
    """A 16x9 piece of white picket fence (no outline: it tiles)."""
    g = []
    for y in range(9):
        row = ""
        for x in range(16):
            post = x % 4 in (1, 2) and (y > 0 or x % 4 == 1)
            rail = y in (3, 6)
            row += "w" if post or rail else "."
        g.append(row)
    g.append("".join("s" if x % 4 in (1, 2) else "." for x in range(16)))
    return sprite(g, {"w": "#fbfaf6", "s": "#c8c2b4"}, outline=False)


def grass_path():
    """A 16x16 tile of stepping stones in the grass, where the corridor would be."""
    g = [["g"] * 16 for _ in range(16)]
    for (x0, y0) in ((1, 2), (9, 9)):
        for y in range(y0, y0 + 5):
            for x in range(x0, x0 + 6):
                if not ((x in (x0, x0 + 5)) and (y in (y0, y0 + 4))):
                    g[y][x] = "s"
    for x, y in ((12, 3), (4, 12), (14, 14)):
        g[y][x] = "G"
    return sprite(["".join(r) for r in g], {"g": "#8fc47a", "G": "#76ad62", "s": "#cfcabd"}, outline=False)


def tulips(color):
    """A row of three tulips."""
    g = ["f.f..f.f..f.f", "fff..fff..fff", "fff..fff..fff", ".s....s....s.", "ls...ls.l..s.", ".sl...sl..ls.", ".s....s....s."]
    return sprite(g, {"f": color, "s": "#4f9a50", "l": "#6cbf6a"})


def sunflower():
    g = [".pppp.", "ppbbpp", "pbbbbp", "pbbbbp", "ppbbpp", ".pppp.", "..s...", "..s.l.", ".lsll.", "..s...",
         "..s...", "ll s..".replace(" ", "s"), "..s...", "..s...", "..s..."]
    return sprite(g, {"p": "#ffd030", "b": "#7a4a20", "s": "#4f9a50", "l": "#6cbf6a"})


def daisies():
    g = [".w...w....w.", "wyw.wyw..wyw", ".w...w....w.", ".s.l.s..l.s.", "lsllls.llls."]
    return sprite(g, {"w": "#ffffff", "y": "#ffd36a", "s": "#4f9a50", "l": "#6cbf6a"})


DOG = {"d": "#c8924a", "D": "#a0703a", "k": "#3b2a2a", "w": "#f2e2c8", "n": "#2b2020", "r": "#e05050"}


def dog(frame):
    """A dog sitting on the grass, wagging ("a"/"b"), or asleep ("sleep")."""
    if frame == "sleep":
        g = ["..........dd..", ".ddddddddDdkd.", "dddddddddddddn", "dDDddddddddww.", ".dd.dd..dd...."]
        return sprite(g, DOG)
    g = ["......dddd...", ".....dddkdd..", ".....Ddddddddn", ".....DD.dddww.", "......dddd...",
         "......dddd...", "....ddddddd..", "...dddddddd..", "...ddddddwd..", "...dd.dd.ww.."]
    g = [list(r.ljust(14, ".")) for r in g]
    for x, y in (((2, 5), (2, 6)) if frame == "a" else ((1, 4), (2, 5))):
        g[y][x] = "D"
    g[6][3] = "D"
    return sprite(["".join(r) for r in g], DOG)


def dog_walk(frame):
    """The dog walking, facing right, legs a or b."""
    g = ["..........Ddd.", ".........Dddkd.", "d........ddddn", ".d.......dddww", "..dddddddddd..",
         "..dddddddddd..", "..ddddddddwd.."]
    g += ["..d.d....d.d..", "..d.d....d.d.."] if frame == "a" else ["...dd....dd...", "..d..d..d..d.."]
    return sprite(g, DOG)


def doghouse(with_dog):
    g = ["......rr......", "....rrrrrr....", "..rrrrrrrrrr..", "rrrrrrrrrrrrrr", ".wwwwwwwwwwww.", ".wwwwkkkkwwww.",
         ".wwwkkkkkkwww.", ".wwwkkkkkkwww.", ".wwwkkkkkkwww.", ".wwwkkkkkkwww.", ".WWWkkkkkkWWW."]
    if with_dog:
        g[7] = ".wwwkddddkwww."
        g[8] = ".wwwdkddkdwww."
        g[9] = ".wwwddnnddwww."
    return sprite(g, {"r": "#c4504a", "w": "#d8b07a", "W": "#b89060", "k": "#3b2a2a", "d": "#c8924a", "n": "#2b2020"})


CAT = {"c": "#5a5a66", "C": "#44444e", "e": "#9be070", "p": "#f0a0b0", "k": "#2b2020"}


def cat(frame):
    """A cat sitting on the fence, its tail swinging ("a"/"b"), or curled up asleep."""
    if frame == "sleep":
        g = ["..cccccc..", ".cccccccc.", "cc.ccccccc", "cCCCCCCCcc"]
        return sprite(g, CAT)
    g = ["c...c.", "cccccc", "cekcek", ".cccc.", ".cccc.", "cccccc", "cccccc", ".c..c."]
    tail = [("c.", 4), (".c", 5), ("c.", 6)] if frame == "a" else [(".c", 4), ("c.", 5), (".c", 6)]
    g = [r + "." * 2 for r in g]
    for t, y in tail:
        g[y] = g[y][:6] + t
    return sprite(g, CAT)


def cat_walk(frame):
    """The cat walking along the fence, facing right, legs a or b."""
    g = ["........c.c.", "c.......cccc", ".c......cecc", ".cccccccccc.", "..ccccccccc."]
    g += ["..c.c...c.c."] if frame == "a" else ["...cc...cc.."]
    return sprite(g, CAT)


# The office cats, drawn like the people: a big head, dark eyes, a blush. This machine's is
# ginger with stripes; each style of the other machines' offices (STYLES in main.js) has
# another. c: the fur, C: its stripes, w: the muzzle, p: in the ears, k: the eyes, r: the
# blush, n: the nose; and what is like one of those unless a coat says otherwise, o: a patch
# over one eye, e: the ears, t: the tail, T: its tip, h: the hind paws, b: the belly,
# f: the front paws, x: shut eyes.
OFFICE_CATS = {
    "ginger": {"c": "#f6a656", "C": "#d9793a", "w": "#fff6e6", "p": "#f2a0a0", "k": "#3b2a2a", "r": "#f58a72", "n": "#d8606a"},
    "gray": {"c": "#a3adbd", "C": "#6c7789", "w": "#f4f6fa", "p": "#f0a8b0", "k": "#2b2f3a", "r": "#e79aa4", "n": "#d8707c"},
    "tuxedo": {"c": "#4a4658", "C": "#4a4658", "w": "#ffffff", "p": "#e08c9c", "k": "#ffd95a", "r": "#c97a8c", "n": "#e8808c", "T": "#ffffff", "h": "#ffffff", "x": "#1d1a26"},
    "siamese": {"c": "#f7e8cd", "C": "#ead3ae", "w": "#8a6552", "p": "#c98f80", "k": "#3f8fe0", "r": "#eeb39c", "n": "#4a3028",
                "e": "#6e4c3e", "t": "#6e4c3e", "h": "#6e4c3e", "f": "#6e4c3e", "b": "#fff6e6", "x": "#4a3028"},
    "calico": {"c": "#fffaf0", "C": "#5a4a48", "w": "#fffaf0", "p": "#f2a0a0", "k": "#3b2a2a", "r": "#f8a898", "n": "#e0707a", "o": "#f0984a", "t": "#f0984a", "T": "#5a4a48"},
    "white": {"c": "#ffffff", "C": "#e6e2f4", "w": "#ffffff", "p": "#ff9fc4", "k": "#22b4d8", "r": "#ffb0cc", "n": "#ff7fae", "x": "#5a5474"},
}
LIKE = {"o": "c", "e": "c", "t": "c", "T": "C", "h": "c", "b": "w", "f": "w", "x": "k"}
OFFICE_CAT_HEAD = [  # its eyes go in after the fourth row
    ".e......e.",
    "epe....epe",
    "epccCCoope",
    "ccccCCoooo",
    "crwwnnwwrc",
    ".cwwwwwwc.",
]
OFFICE_CAT_EYES = {"open": ["cckcccokoo"] * 2, "ahead": ["ccckcccoko"] * 2, "shut": ["cccccccooo", "ccxcccoxoo"]}


def office_cat(frame, coat="ginger"):
    """An office cat: sitting, its tail to one side ("a") or the other way up ("b"), or
    blinking ("blink"); running to the right ("run1", "run2"); curled up ("sleep")."""
    colors = OFFICE_CATS[coat]
    colors = {**{k: colors[like] for k, like in LIKE.items()}, **colors}

    def head(eyes):
        return OFFICE_CAT_HEAD[:4] + OFFICE_CAT_EYES[eyes] + OFFICE_CAT_HEAD[4:]
    if frame == "sleep":
        return sprite(["..e....e......", ".epe..epe.....", ".cccCCoooccc..", "ccxxcoxxcCcCc.", "crwnnwrcccCcCt", ".cwwwwcccccctt", "..tttfffTTttt."], colors)
    if frame.startswith("run"):
        g = [("." * 7) + r for r in head("ahead")] + [""] * 2
        back = {2: "tt.....", 3: "Tt.....", 4: ".tt....", 5: "..ccccc", 6: "..cCcCc", 7: "..cCcCcc"}
        for y, row in back.items():
            g[y] = row + g[y][len(row):]
        g[8] = "..ccccccbbbbbb..."
        g[9] = ".hh..hh..ff..ff.." if frame == "run1" else "...hhhh...ffff..."
        return sprite(g, colors)
    tail = ["..", "tt", ".t", "tt"] if frame != "b" else [".t", ".t", "tt", "t."]
    body = ["..cccccc..", "..cbbbbc..", ".ccbbbbcc.", ".ffccccff."]
    g = [r + ".." for r in head("shut" if frame == "blink" else "open")] + [b[:9] + ("t" if i == 3 else b[9]) + t for i, (b, t) in enumerate(zip(body, tail))]
    return sprite(g, colors)


def cat_bed(front=False):
    """The ginger cat's bed, a round one with a cushion; front: only the rim before the cat."""
    g = ["....bbbbbbbbbbbbbb....", "..bbBBBBBBBBBBBBBBbb..", ".bbBssssssssssssssBbb.", "bbBssssssssssssssssBbb", "bbBssssssssssssssssBbb",
         "bbbssssssssssssssssbbb", "bbbbbbbbbbbbbbbbbbbbbb", "bbbbbbbbblbblbbbbbbbbb", ".bbbbbbbbbllbbbbbbbbb."]
    colors = {"b": "#5fa3b3", "B": "#3f7c8e", "s": "#fdeccb", "l": "#fdeccb"}
    im = sprite(g, colors)
    if front:
        im.paste((0, 0, 0, 0), (0, 0, im.width, 7))
    return im


def written_sheet(n):
    """The sheet someone at a desk writes on, tilted so that it can be seen: n (0 to 9) of the
    last line written. The line starts at the right, as they sit on the other side."""
    line = "llwlllwll"[:n]
    g = ["..wwwwwwwwwwww..", ".wwllwlllwllwww.", ".wwwwwwwwwwwwww.", ".wwwllwlllwllww.", "wwwwwwwwwwwwwwww",
         "wwwww" + line[::-1].rjust(9, "w") + "ww", "wwwwwwwwwwwwwwww"]
    return sprite(g, {"w": "#fffdf5", "l": "#6f86c4"})


def rabbit(frame):
    g = ["w.w...", "w.w...", "wwww..", "wkww..", "wwwwww", ".wwwwW", ".wwwww", ".w..w."]
    if frame == "b":
        g = ["......", "w.w...", "wwww..", "wkww..", "wwwwww", ".wwwwW", ".wwwww", ".w..w."]
    return sprite(g, {"w": "#f4efe6", "W": "#ffffff", "k": "#2b2020"})


def hedgehog():
    g = ["..bBbBb..", ".BbBbBbB.", "bBbBbBbBff", "BbBbBbBfkf", ".f..f..fff"]
    return sprite(g, {"b": "#6a5040", "B": "#4a3628", "f": "#c8a080", "k": "#2b2020"})


def butterfly(frame, color):
    g = ["w.w", "wkw", "w.w"] if frame == "a" else [".k.", "wkw", "..."]
    return sprite(g, {"w": color, "k": "#3b2a2a"}, outline=False)


def bird(frame):
    """A little bird. "up"/"down": flying, seen head on, wings up or down (it looks
    the same either way it flies); "sit"/"peck": on the fence."""
    grids = {
        "up": ["k.....k", "kk...kk", ".kkbkk.", "...k..."],
        "down": [".......", "...b...", ".kkkkk.", "k.....k"],
        "sit": [".bb..", "bbbbo", "bbbb.", ".bb..", ".y.y."],
        "peck": [".....", ".bbb.", "bbbbb", ".bbbo", ".y.y."],
    }
    return sprite(grids[frame], {"k": "#4a4040", "b": "#6a7aa8", "o": "#f2a03a", "y": "#f2a03a"})


def street_lamp(lit):
    grid = [".yyyy.", "yyyyyy", ".pppp.", "..pp..", "..pp..", "..pp..", "..pp..", "..pp..",
            "..pp..", "..pp..", "..pp..", "..pp..", "..pp..", "..pp..", "..pp..", "..pp..", ".pppp."]
    return sprite(grid, {"y": "#ffe9a0" if lit else "#d8dde4", "p": "#4a5262"})


RACK_UNITS = 5


def rack(frame=None):
    """A server rack for a terminal (12 wide): five units, each with a drive bay, a
    power light and an activity light. frame None: idle, only the power lights on;
    else a frame of the activity lights blinking."""
    rows = ["CCCCCCCCCC", "CvCvCvCvCC", "CCCCCCCCCC"]
    for k in range(RACK_UNITS):
        if frame is None:
            act = "o"
        else:
            # Each unit blinks in its own rhythm; two in amber.
            on = (frame * 3 + k * 5 + (frame * k) % 3) % 4 < 2
            act = ("a" if k in (1, 4) else "g") if on else "o"
        rows += ["Cdddu" + act * 2 + "uPC", "CuuuuuuuuC", "CCCCCCCCCC"]
    rows += [".CC....CC."]
    return sprite(rows, {"C": "#3a3f4a", "v": "#2a2e36", "u": "#5c6678", "d": "#2f3542",
                         "P": "#4f9a5a", "o": "#2a2e36", "g": "#9bff8a", "a": "#ffb84a"})


def camera(led):
    """A security camera on a bracket, high on a wall, looking down into the room;
    led: its recording light, "off" or "on"."""
    grid = [
        "bb..............",
        "bbbwwwwwwwwwww..",
        "bb.wWWWWWWWWWwgg",
        "bb.wWrrWWWWWWwgG",
        "bb.wWrrWWWWWWwgg",
        "....wwwwwwwwww..",
    ]
    return sprite(grid, {"b": "#5a5f68", "w": "#e8eaee", "W": "#c8ccd4", "g": "#2a2e36", "G": "#6a7aa8",
                         "r": "#ff3a3a" if led == "on" else "#7a4a4a"})


GIT_LAMP = {"gray": "#c8ccd4", "green": "#6ee07a", "amber": "#ffc24a", "blue": "#6aa8ff", "red": "#ff5a4a"}


def git_lamp(color, lit=True):
    """A small lamp on a post, beside a desk: its color is the folder's git status."""
    c = GIT_LAMP[color] if lit else "#7a6a6a"
    grid = [".ggg.", "ghggg", "ggggg", ".ggg.", "..p..", "..p..", "..p..", "..p..", ".ppp."]
    return sprite(grid, {"g": c, "h": "#ffffff" if lit else c, "p": "#4a5262"})

# ---------------------------------------------------------------- output


def scaled(im, k):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


# Pictures that main.js repeats over an area: how often each is in its file, across and
# down. Every picture drawn costs time in every frame, so an area takes a few large ones.
SHEETS = {"cable": (8, 1), "grass-path": (8, 3), "fence": (8, 1), "brick": (1, 12), "rain": (8, 4), "snow": (8, 4),
          "floor-wood": (2, 1), "floor-corridor": (4, 1),
          **{f"grass-path-{s}": (8, 3) for s in festive.GRASS if s != "summer"}, "fence-snow": (8, 1),
          **{f"floor-{kind}": (4, 1) for kind in ("concrete", "checker", "dark-wood", "carpet", "neon")}}


def sheet(name, im):
    """The picture as its file has it: repeated, if it's one of SHEETS."""
    nx, ny = SHEETS.get(name, (1, 1))
    out = Image.new("RGBA", (im.width * nx, im.height * ny))
    for x in range(nx):
        for y in range(ny):
            out.paste(im, (x * im.width, y * im.height))
    return out if name in SHEETS else im


# What is animated, and what is shown along with it, has its frames in one file, a sheet, with
# each different frame there once. A person has several, by what main.js has ready at a time,
# since each loaded one costs memory; a thing not named here has one of its own.
PEOPLE_SHEETS = {
    "work": ("idle", "wave", "cheer", "walk", "run", "wait"),
    "weary": ("tired", "stretch", "yawn", "rub", "nod"),
    "break": ("sleep", "chat", "sip", "munch", "play"),
    "trouble": ("slump", "shock", "scratch", "trudge"),
    "events": ("watch", "bored", "glarel", "glarer", "stamp"),
    "doing": ("reading", "writing", "typing", "looking"),
}
CAT_DOES = ("r", "l", "walk-r", "walk-l", "sleep")
THING_SHEETS = {
    # What the office always has ready.
    "s-office": ("laptop-on", "laptop-off", "monitor-on", "monitor-off", "bubble-alert", "bubble-done", "zzz", "rack", "rack-busy",
                 *(f"git-{color}" for color in GIT_LAMP), "git-red-blink", "bin-0", "bin-1", "bin-2", "bin-3", "trash-bag",
                 "janitor-walk", "janitor-idle", "bubble-alert-old", "whiteboard", "today-done", "today-commits", "today-waited", *WRITTEN,
                 *(f"context-{n}" for n in range(1, 11)),
                 *(f"office-cat-ginger-{does}" for does in CAT_DOES), "cat-bed", "cat-bed-front", "written-sheet"),
    # The other machines' offices each have one of these.
    **{f"s-office-cat-{coat}": tuple(f"office-cat-{coat}-{does}" for does in CAT_DOES) for coat in OFFICE_CATS if coat != "ginger"},
    "s-post": ("courier-walk", "courier-idle", "parcel", "commit-paper"),
    # Only with Goals.
    "s-manager": (*(f"manager-{anim}" for anim in C.MANAGER_ANIMATIONS), "manager-desk", "manager-chair", "done-sign", "goal-star"),
    # Only when it's short of room.
    "s-squeeze": (*(f"cabinet-{n}" for n in range(1, 5)), "bunks-2", "bunks-3"),
    # Only with machines out of reach for long.
    "s-dish": ("dish",),
    "s-trouble": ("battery-empty", "smoke", "sparks", "bubble-puzzled", "rain-cloud"),
    "s-tv": ("tv-on", "tv-off"),
    "s-dog": ("dog-r", "dog-l", "dog-walk-r", "dog-walk-l", "dog-sleep"),
    "s-cat": ("cat-r", "cat-l", "cat-walk-r", "cat-walk-l", "cat-sleep"),
    "s-black-cat": ("black-cat-r", "black-cat-l", "black-cat-walk-r", "black-cat-walk-l", "black-cat-sleep"),
    "s-birds": ("bird-fly", "bird-sit", "bird-sleep", "butterfly-a", "butterfly-b"),
    "s-fireworks": tuple(f"f-burst-{color}-{step}" for color in range(1, 6) for step in range(4)),
    **{f"s-window-{weather}": tuple(f"window-{when}-{weather}" for when in ("day", "dusk", "night")) for weather in WEATHERS},
}
SHEET_OF = {name: s for sheets in (PEOPLE_SHEETS, THING_SHEETS) for s, names in sheets.items() for name in names}
SHEET_W = 224  # art pixels; a wider frame has a row of its own
SHEET_GAP = 2  # between two frames, so none shows at another's edge

ANIMS = {}  # what is animated -> [the order of its frames, ms each, how many different ones]
STRIPS = {}  # what is flipped by loops -> [its frames, ms for one round]
FRAMES = {}  # what is on a sheet -> [the sheet, [x, y] of each of its frames there]
SHEET_SIZE = {}  # sheet -> [width, height]
waiting = {}  # sheet -> {person, or "" for things: {pose or name: its frames}}, for save_sheets()


def on_sheet(name, frames):
    """Leaves the frames for save_sheets(). Returns the name they go by: a person's pose."""
    who, key = name.rsplit("-", 1) if name.startswith("c-") else ("", name)
    waiting.setdefault(SHEET_OF.get(key, key), {}).setdefault(who, {})[key] = frames
    return key


def save_still(name, im, sizes):
    sizes[name] = [im.width, im.height]
    im = sheet(name, im)
    if name in SHEET_OF:
        on_sheet(name, [im])
        return
    for k in SCALES:
        scaled(im, k).save(OUT / f"{name}@{k}x.png", optimize=True)


def save_anim(name, frames, ms, sizes):
    """An animation for frames.js, which shows one frame after the other."""
    sizes[name] = [frames[0].width, frames[0].height]
    ANIMS[on_sheet(name, [sheet(name, f) for f in frames])] = [None, ms, None]  # the rest: save_sheets()


def save_strip(name, frames, ms, sizes):
    """An animation for main.js's figure() to flip with native loops: those go on while
    the window isn't focused, animated pictures don't. A loop swings, so it plays 0 1 or
    0 1 2 1: two frames, or four with the second and fourth the same."""
    if len(frames) == 4:
        assert frames[1].tobytes() == frames[3].tobytes(), f"{name} doesn't read the same backwards"
    shown = frames[:3]
    sizes[name] = list(shown[0].size)
    STRIPS[on_sheet(name, shown)] = [len(shown), ms * len(frames)]


def save_sheets():
    """Writes the sheets. Everyone's have the same frames at the same places: two frames
    are only one if they look the same for every person."""
    for name, owners in waiting.items():
        assert not (OUT / f"{name}@{SCALES[0]}x.png").exists(), f"{name} is a picture and a sheet"
        everyone = list(owners.values())
        shape = lambda poses: {key: [f.size for f in frames] for key, frames in poses.items()}
        assert all(shape(o) == shape(everyone[0]) for o in everyone), f"not everyone has the same frames on {name}"
        found, which = {}, {}  # how a frame looks for each -> its number; pose or name -> its frames' numbers
        for key, frames in everyone[0].items():
            looks = [tuple((o[key][i].size, o[key][i].tobytes()) for o in everyone) for i in range(len(frames))]
            which[key] = [found.setdefault(look, len(found)) for look in looks]
        size = [look[0][0] for look in found]
        at, x, y, row, width = {}, 0, 0, 0, 0
        for n in sorted(range(len(size)), key=lambda n: -size[n][1]):
            w, h = size[n]
            if x and x + w > SHEET_W:
                x, y, row = 0, y + row + SHEET_GAP, 0
            at[n] = [x, y]
            x, row, width = x + w + SHEET_GAP, max(row, h), max(width, x + w)
        SHEET_SIZE[name] = [width, y + row]
        for who, poses in owners.items():
            im = Image.new("RGBA", (width, y + row))
            for key, frames in poses.items():
                for n, f in zip(which[key], frames):
                    im.paste(f, tuple(at[n]))
            for k in SCALES:
                large = scaled(im, k)
                for key in poses:
                    if key in WRITTEN:
                        large.paste(written(key, k), tuple(v * k for v in at[which[key][0]]))
                large.save(OUT / f"{f'{who}-' if who else ''}{name}@{k}x.png", optimize=True)
        for key, numbers in which.items():
            shown = numbers
            if key in ANIMS:  # each different frame once
                shown = list(dict.fromkeys(numbers))
                ANIMS[key] = [[shown.index(n) for n in numbers], ANIMS[key][1], len(shown)]
            FRAMES[key] = [name, [at[n] for n in shown]]


def nod():
    """How far down the head is in each different frame of a nod."""
    down = [p.get("head", (0, 0))[1] + p.get("bob", 0) for p in C.ANIMATIONS["nod"][1]]
    order, _, n = ANIMS["nod"]
    assert all(down[i] == down[order.index(j)] for i, j in enumerate(order)), "a frame of the nod has two heights"
    return [down[order.index(j)] for j in range(n)]


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    sizes = {}

    # People: six per outfit (two trios, each with distinct hairstyles), in every animation.
    cast, hats_fit = {}, {}
    for outfit_key, outfit in C.OUTFITS.items():
        cast[outfit_key], hats_fit[outfit_key] = [], []
        people = C.pick_trio(outfit_key) + C.pick_trio(outfit_key + "/2")
        for n, (style, hair, skin, extras) in enumerate(people[:PEOPLE_PER_OUTFIT]):
            ident = C.make_identity(style, hair, skin, extras)
            for anim in PEOPLE_ANIMS:
                ms, _ = C.ANIMATIONS[anim]
                frames = C.frames_for(ident, outfit, anim)
                if anim in PEOPLE_STRIPS:
                    # The wave is the same two frames twice.
                    save_strip(f"c-{outfit_key}-{n}-{anim}", frames[:2] if anim == "wave" else frames, ms, sizes)
                else:
                    save_anim(f"c-{outfit_key}-{n}-{anim}", frames, ms, sizes)
            cast[outfit_key].append(f"{style} {hair} hair, {skin} skin"
                                    + (", " + ", ".join(e for e, _ in extras) if extras else ""))
            hats_fit[outfit_key].append(festive.hats_that_fit(style, extras))

    # The janitor, who empties the bin: one person, in overalls.
    style, hair, skin, extras = C.pick_trio("janitor")[0]
    janitor = C.make_identity(style, hair, skin, extras)
    ms, _ = C.ANIMATIONS["walk"]
    save_strip("janitor-walk", C.frames_for(janitor, C.JANITOR, "walk"), ms, sizes)
    ms, _ = C.ANIMATIONS["idle"]
    save_anim("janitor-idle", C.frames_for(janitor, C.JANITOR, "idle"), ms, sizes)
    for level in range(4):
        save_still(f"bin-{level}", waste_bin(level), sizes)
    save_still("trash-bag", trash_bag(), sizes)

    # The courier, who fetches what was pushed.
    ident = C.make_identity("short", "brown", "tan", [])
    for y, line in C.COURIER_CAP["rows"].items():
        ident["rows"][y] = C.overlay_line(ident["rows"].get(y, "." * C.GRID_W), line)
    ident["colors"].update(C.COURIER_CAP["colors"])
    save_strip("courier-walk", C.frames_for(ident, C.COURIER, "walk"), C.ANIMATIONS["walk"][0], sizes)
    save_anim("courier-idle", C.frames_for(ident, C.COURIER, "idle"), C.ANIMATIONS["idle"][0], sizes)
    save_still("parcel", parcel(), sizes)

    for n in range(1, 5):
        save_still(f"cabinet-{n}", cabinet(n), sizes)
    for n in (2, 3):
        save_still(f"bunks-{n}", bunks(n), sizes)

    # The manager, who keeps an eye on your goals, and what is in his room.
    for anim, (ms, _) in C.MANAGER_ANIMATIONS.items():
        (save_strip if anim == "walk" else save_anim)(f"manager-{anim}", C.manager_frames(anim), ms, sizes)
    for name, im in (("manager-desk", manager_desk()), ("manager-chair", manager_chair()), ("done-sign", done_sign()), ("goal-star", goal_star())):
        save_still(name, im, sizes)
    # Blank until the stamp is down.
    down = [p.get("arm_r") for p in C.ANIMATIONS["stamp"][1]].index("stamp_down")
    save_anim("commit-paper", [commit_paper(i > down) for i in range(len(C.ANIMATIONS["stamp"][1]))], C.ANIMATIONS["stamp"][0], sizes)
    # What is written keeps up with the pencil.
    ms, frames = C.ANIMATIONS["writing"]
    save_still("cat-bed", cat_bed(), sizes)
    save_still("cat-bed-front", cat_bed(front=True), sizes)
    save_anim("written-sheet", [written_sheet(min(i, 9)) for i in range(len(frames))], ms, sizes)
    save_still("bubble-alert-old", old_alert(), sizes)
    save_still("whiteboard", whiteboard(), sizes)
    for name in WRITTEN:
        save_still(name, written(name, 1), sizes)  # its size and place; save_sheets() draws it finer
    for kind in ("done", "commits", "waited"):
        save_still(f"today-{kind}", today_icon(kind), sizes)
    for name, part in (("cable", "floor"), ("cable-up", "up"), ("cable-knot", "knot")):
        save_still(name, cable(part), sizes)

    # Furniture.
    save_still("desk", desk(), sizes)
    for kind in ("papers", "mug", "books", "phone", "folder", "stack", "ball", "mug2"):
        save_still(f"clutter-{kind}", clutter(kind), sizes)
    for n in range(1, 11):
        save_still(f"context-{n}", context_books(n), sizes)
    save_still("book-pile-low", book_pile(6), sizes)
    for part in "lmr":
        save_still(f"sign-{part}", sign_piece(part), sizes)
    save_still("chain", chain(), sizes)
    save_still("book-pile-high", book_pile(10), sizes)
    for key, color in MARK.items():
        save_still(f"chair-{key}", chair_back(color), sizes)
    save_still("laptop-off", laptop(False), sizes)
    save_anim("laptop-on", [laptop(True), laptop(False)], 240, sizes)
    for when in ("day", "dusk", "night"):
        for weather in WEATHERS:
            name = f"window-{when}-{weather}"
            n = WEATHER_FRAMES.get(weather)
            if n:
                save_anim(name, [window(when, weather, f) for f in range(n)], 150 if weather != "snow" else 260, sizes)
            else:
                save_still(name, window(when, weather), sizes)
    for kind in ("sun", "moon", "star", "cloud", "cloud-dark"):
        save_still(kind, sky_thing(kind), sizes)
    save_anim("rain", [falling("rain", f, 4) for f in range(4)], 90, sizes)
    save_anim("snow", [falling("snow", f, 8) for f in range(8)], 220, sizes)
    save_still("glow-cone", glow(40, 36, "cone"), sizes)
    save_still("glow-pool", glow(30, 8, "pool"), sizes)
    save_still("tree", tree(), sizes)
    save_still("tree-big", tree_big(), sizes)
    save_still("bush", bush(None), sizes)
    save_still("bush-pink", bush("#f08aa8"), sizes)
    save_still("bush-yellow", bush("#ffd36a"), sizes)
    save_still("fence", fence(), sizes)
    for name, color in (("red", "#e8504a"), ("yellow", "#ffd036"), ("purple", "#a070e0"), ("pink", "#f48ab8")):
        save_still(f"tulips-{name}", tulips(color), sizes)
    save_still("sunflower", sunflower(), sizes)
    save_still("daisies", daisies(), sizes)
    # Sitting and walking, facing right (-r) and left (-l). Sitting, the dog wags now
    # and then; the cat flicks its tail slowly.
    flip = lambda frames: [ImageOps.mirror(f) for f in frames]
    sit = [dog("a")] * 6 + [dog("b"), dog("a"), dog("b")]
    save_anim("dog-r", sit, 260, sizes)
    save_anim("dog-l", flip(sit), 260, sizes)
    walk = [dog_walk("a"), dog_walk("b")]
    save_strip("dog-walk-r", walk, 180, sizes)
    save_strip("dog-walk-l", flip(walk), 180, sizes)
    save_still("dog-sleep", dog("sleep"), sizes)
    save_still("dish", dish(), sizes)
    save_still("doghouse", doghouse(False), sizes)
    save_still("doghouse-dog", doghouse(True), sizes)
    for name, sit, walk, step, sleep in (
            ("cat", [cat("a")] * 4 + [cat("b")] * 4, [cat_walk("a"), cat_walk("b")], 200, cat("sleep")),
            *((f"office-cat-{coat}", [office_cat(f, coat) for f in ("a", "a", "a", "blink", "a", "b", "b", "b")],
               [office_cat("run1", coat), office_cat("run2", coat)], 120, office_cat("sleep", coat)) for coat in OFFICE_CATS)):
        save_anim(f"{name}-r", sit, 500, sizes)
        save_anim(f"{name}-l", flip(sit), 500, sizes)
        save_strip(f"{name}-walk-r", walk, step, sizes)
        save_strip(f"{name}-walk-l", flip(walk), step, sizes)
        save_still(f"{name}-sleep", sleep, sizes)
    save_anim("rabbit", [rabbit("a"), rabbit("a"), rabbit("a"), rabbit("b"), rabbit("a"), rabbit("b")], 260, sizes)
    save_still("hedgehog", hedgehog(), sizes)
    save_strip("butterfly-a", [butterfly("a", "#ffd036"), butterfly("b", "#ffd036")], 140, sizes)
    save_strip("butterfly-b", [butterfly("a", "#f48ab8"), butterfly("b", "#f48ab8")], 160, sizes)
    save_still("grass-path", grass_path(), sizes)
    save_strip("bird-fly", [bird("up"), bird("down")], 160, sizes)
    # Perched on a tree: mostly still, a look down now and then.
    save_anim("bird-sit", [bird("sit")] * 12 + [bird("peck"), bird("sit"), bird("sit"), bird("peck")], 300, sizes)
    save_still("bird-sleep", bird("sit"), sizes)
    save_still("street-lamp", street_lamp(False), sizes)
    save_still("street-lamp-on", street_lamp(True), sizes)
    save_still("rack", rack(), sizes)
    save_anim("rack-busy", [rack(f) for f in range(4)], 180, sizes)
    for color in GIT_LAMP:
        save_still(f"git-{color}", git_lamp(color), sizes)
    # On a room's right wall, looking left into it.
    save_anim("camera-rec", [ImageOps.mirror(camera("on")), ImageOps.mirror(camera("off"))], 600, sizes)
    save_anim("git-red-blink", [git_lamp("red"), git_lamp("red", False)], 500, sizes)
    save_still("plant", plant(), sizes)
    for kind in ("tall", "cactus", "flowers", "lamp"):
        save_still(f"pot-{kind}" if kind != "lamp" else "floor-lamp", floor_deco(kind), sizes)
    body, arms = couch()
    save_still("couch", body, sizes)
    save_still("couch-arms", arms, sizes)
    save_still("bubble-alert", bubble("alert"), sizes)
    save_still("bubble-done", bubble("done"), sizes)
    save_still("bubble-puzzled", puzzled(), sizes)
    save_anim("battery-empty", [battery(True), battery(False)], 600, sizes)
    save_anim("sparks", [sparks(f) for f in range(4)], 80, sizes)
    save_anim("smoke", [smoke(f) for f in range(6)], 140, sizes)
    save_anim("rain-cloud", [rain_cloud(f) for f in range(3)], 150, sizes)
    save_still("zzz", zzz(), sizes)
    save_still("floor-wood", floor_wood(), sizes)
    save_still("floor-corridor", floor_corridor(), sizes)
    save_still("coffee-machine", coffee_machine(), sizes)
    save_still("tv-off", tv("off"), sizes)
    save_anim("tv-on", [tv("a"), tv("b"), tv("c"), tv("b")], 260, sizes)
    save_still("beanbag-a", beanbag("#e86a6a", "#c44e4e"), sizes)
    save_still("beanbag-b", beanbag("#6a8ae8", "#4e6ac4"), sizes)
    save_still("vending-machine", vending_machine(), sizes)
    save_still("pod", pod(False), sizes)
    save_still("pod-glass", pod(True), sizes)
    for kind in ("hills", "sunset", "shapes", "cat", "mountain", "planet", "flower", "wave", "heart", "stripes"):
        save_still(f"picture-{kind}", picture(kind), sizes)
    for kind in ("clock", "shelf", "calendar", "cork", "hanging", "rocket"):
        save_still(f"deco-{kind}", wall_deco(kind), sizes)
    save_still("pendant", pendant(False), sizes)
    save_still("pendant-on", pendant(True), sizes)
    for kind in ("pink", "yellow", "blue"):
        save_still(f"vase-{kind}", vase(kind), sizes)
    save_still("door", door(False), sizes)
    save_still("door-open", door(True), sizes)
    save_still("desk-metal", desk_metal(), sizes)
    save_still("monitor-off", monitor("off"), sizes)
    save_anim("monitor-on", [monitor("a"), monitor("b")], 400, sizes)
    save_still("floor-concrete", floor_concrete(), sizes)
    save_still("desk-white", desk_metal(palette="white"), sizes)
    save_still("desk-black", desk_metal(palette="black"), sizes)
    save_still("brick", brick(), sizes)
    for kind in ("checker", "dark-wood", "carpet", "neon"):
        save_still(f"floor-{kind}", floor_tiles(kind), sizes)

    # The seasons and the festive days.
    festive.save_all(sys.modules[__name__], sizes)
    save_sheets()

    js = [
        "// Built by tools/build-assets.py: don't edit by hand.",
        "// Each picture's size in art pixels (one frame's). Files are assets/<name>@4x / @6x, or",
        "// for what is in FRAMES its sheet's, assets/<sheet>, a person's assets/<person>-<sheet>.",
        f"export const SIZE = {json.dumps(sizes, separators=(',', ':'))};",
        "// Flipped by loops, by name or, for people, by animation: [frames, ms for one round].",
        f"export const STRIPS = {json.dumps(STRIPS, separators=(',', ':'))};",
        "// Animated by frames.js, by name or, for people, by animation: [the order of its",
        "// frames, ms each, how many frames].",
        f"export const ANIMS = {json.dumps(ANIMS, separators=(',', ':'))};",
        "// On a sheet, by name or, for people, by animation: [the sheet, [x, y] of each frame].",
        f"export const FRAMES = {json.dumps(FRAMES, separators=(',', ':'))};",
        "// The sheets' sizes.",
        f"export const SHEET_SIZE = {json.dumps(SHEET_SIZE, separators=(',', ':'))};",
        "// How far down the head is in each frame of a nod, for the hat on it.",
        f"export const NOD = {json.dumps(nod())};",
        "// Repeated in its file: [times across, times down] (SIZE is one's). For main.js's tiles().",
        f"export const SHEETS = {json.dumps(SHEETS, separators=(',', ':'))};",
        f"export const OUTFITS = {json.dumps(list(C.OUTFITS))};",
        f"export const PEOPLE_PER_OUTFIT = {PEOPLE_PER_OUTFIT};",
        f"export const SCALES = {json.dumps(list(SCALES))};",
        "// The festive hats that fit each outfit's people, by their number (hats_that_fit in",
        "// tools/festive.py).",
        f"export const HATS_FIT = {json.dumps(hats_fit, separators=(',', ':'))};",
        "// Who each outfit's people are (for reading, not used by the mod).",
        f"export const CAST = {json.dumps(cast, indent=2)};",
        "",
    ]
    (ROOT / "assets.js").write_text("\n".join(js))
    files = list(OUT.iterdir())
    print(f"{len(files)} files, {sum(f.stat().st_size for f in files) // 1024} KB in {OUT}")


if __name__ == "__main__":
    main()
