// A tab's right-click menu: the one of Herdr's `menu` mod, plus "Merge with", which lists the
// space's other tabs. A picked one moves in, and the list stays open for more.
import { div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { run, props, closeOverlay, theme, keys, window, spaces, panes, terminals, notify } from "herdr";
import { label, leadOf, mergeable, movesOf, nextStep } from "./model.js";

// Terminals on their way to another tab, one after the other. The tab bar moves them, as this
// menu may be closed by then.
const moving = [];

export function moveOn() {
  const move = moving[0];
  if (!move) return;
  const shown = spaces().find((s) => s.active)?.tabs.find((t) => t.active)?.id;
  const { commands, done, failed } = nextStep(move, panes(), shown, Date.now());
  if (done) moving.shift();
  // It may have ended on the way.
  if (failed && !terminals().some((t) => t.address === move.terminal)) return;
  for (const [name, args] of commands) run(name, args);
  if (failed) notify({ title: "Couldn't merge a terminal", body: "It stays in a tab of its own.", level: "warning" });
}

// From here to shortcut(): Herdr's own `menu` mod.
function formatShortcut(keys, mac) {
  const labels = mac
    ? { control: "⌃", alt: "⌥", shift: "⇧", platform: "⌘", function: "Fn" }
    : { control: "Ctrl", alt: "Alt", shift: "⇧", platform: "Super", function: "Fn" };
  const modifier = new Map([
    ["ctrl", "control"], ["alt", "alt"], ["shift", "shift"], ["fn", "function"],
    ["cmd", "platform"], ["super", "platform"], ["win", "platform"],
    ["secondary", mac ? "platform" : "control"],
  ]);
  const keyLabels = new Map([...Object.entries(labels), ["escape", "Esc"], ["pageup", "Page Up"], ["pagedown", "Page Down"]]);
  const lowerAscii = text => text.replace(/[A-Z]/g, letter => letter.toLowerCase());

  return (keys ?? "").split(/\p{White_Space}+/u).filter(Boolean).map(stroke => {
    const parts = stroke.split("-");
    const held = new Set();
    let key;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const lower = lowerAscii(part);
      const mod = modifier.get(lower);
      if (mod) {
        held.add(mod);
      } else if (i === parts.length - 1) {
        if (/^[A-Z]$/.test(part)) held.add("shift");
        key = lower;
      } else if (parts[i + 1] === "" && stroke.endsWith("-")) {
        key = "-";
        break;
      } else if (parts[i + 1].length > 1 && parts[i + 1].startsWith(">")) {
        key = part;
        i++;
      } else {
        return stroke;
      }
    }
    // A modifier-only stroke presses the first held key in GPUI's priority order.
    if (key === undefined) {
      key = ["shift", "control", "alt", "platform", "function"].find(mod => held.has(mod));
      if (key === undefined) return stroke;
      held.delete(key);
    }
    const first = [...key][0] ?? "";
    const label = keyLabels.get(key) ?? first.toUpperCase() + key.slice(first.length);
    return [...Object.keys(labels).filter(mod => held.has(mod)).map(mod => labels[mod]), label].join(mac ? "" : " ");
  }).join(", ");
}

// The key bound to a command, for the hint on the right.
const shortcut = (name) => formatShortcut(keys().find((b) => b.section === "global" && b.action === name)?.keys, window()?.platform === "macos");

export class TabMenu {
  constructor(cx) {
    this.at = 0;
    this.merging = false;
    this.handle = cx.focus_handle();
    this.handle.focus();
    // A moved terminal takes the keyboard: back to the list for the next one.
    let busy = false;
    cx.timer.every(100, () => {
      if (busy && !moving.length) this.handle.focus();
      busy = moving.length > 0;
    });
  }

  close() { closeOverlay(props().overlay); }

  items() {
    const { id, space } = props().target;
    const tabs = spaces().find((s) => s.id === space)?.tabs ?? [];
    const leaving = new Set(moving.map((m) => m.terminal));
    const others = mergeable(tabs, panes(), id).filter((tab) => !panes().some((p) => p.tab === tab.id && leaving.has(p.terminal)));
    if (this.merging) return others.map((tab) => {
      const lead = leadOf(tab, panes());
      return {
        key: tab.id, name: label(tab, lead), hint: String(tabs.indexOf(tab) + 1), program: lead?.program,
        action: () => {
          moving.push(...movesOf(id, tab, panes()));
          if (others.length < 2) return this.close();
          this.at = Math.min(this.at, others.length - 2);
        },
      };
    });
    const command = (name, icon, action, args) => ({ key: action, name, icon, hint: shortcut(action), action: () => { this.close(); run(action, args); } });
    return [
      command("Rename", "square-pen", "tab.rename", { id }),
      command("New tab", "plus", "tab.new", { space }),
      ...(others.length ? [{ key: "merge", name: "Merge with", icon: "panel-right", hint: "›", action: () => { this.merging = true; this.at = 0; } }] : []),
      { ...command("Close", "x", "tab.close", { id }), apart: true },
    ];
  }

  render() {
    const t = theme(), list = this.items();
    const choose = (i, cx) => { list[i]?.action(); cx.notify(); };
    const icon = ({ icon, program }) => (icon ? svg(`mods/workspace-chrome/${icon}.svg`).text_color(t.muted)
      : !program?.icon ? svg("icons/shell.svg").text_color(t.muted)
      : program.tint ? svg(program.icon).text_color(t.muted) : image(program.icon)).size(14).flex_none();
    return v_flex().id("tab-menu").track_focus(this.handle).w_full().min_h(0).max_h(420).overflow_y_scroll().p(5).bg(t.popover).text_size(12.8)
      .on_key_down((e, cx) => {
        if (e.key === "down") this.at = (this.at + 1) % list.length;
        else if (e.key === "up") this.at = (this.at + list.length - 1) % list.length;
        else if (e.key === "enter") return choose(this.at, cx);
        else if (e.key === "escape") return this.close();
        else return;
        cx.notify();
      })
      .when(this.merging, (el) => el.child(div().flex_none().px(8).py(5).text_size(11.5).text_color(t.dim).child("Merge with")))
      .children(list.map((it, i) => v_flex().flex_none()
        .when(Boolean(it.apart), (el) => el.child(div().mx(7).my(4).h(1).bg(t.border)))
        .child(h_flex().id(`tm-${it.key}`).h(31).px(8).gap(9).rounded(7).items_center().text_color(t.foreground)
          .when(i === this.at, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => choose(i, cx))
          .child(icon(it))
          .child(div().flex_1().min_w(0).truncate().child(it.name))
          .child(div().flex_none().text_size(11).text_color(t.dim).child(it.hint)))));
  }
}
