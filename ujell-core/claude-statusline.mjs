// A Claude Code status line: labels the Herdr terminal Claude runs in with how full its context
// is, as only the status line is told (claude.js reads it):
//   claude.context = {"used":62,"size":200000}
// `used` is in percent of what the context may hold before Claude compacts it. Claude runs this
// with its state as JSON on stdin; see the README for the setup. It shows the context and the
// limits, or, with -- PROGRAM [ARGS ...] after it, what your own status line shows.

import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const KEY = "claude.context";
const percent = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(100, Math.round(x))) : null);

// The changes ("key=value", "key=" removes) to a terminal's labels.
export function changes(state, labels) {
  const c = state?.context_window, used = percent(c?.used_percentage);
  // Not known yet: a new session, or one that was just cleared or compacted.
  if (used === null) return KEY in labels ? [`${KEY}=`] : [];
  const value = JSON.stringify({ used, size: Number.isFinite(c.context_window_size) ? c.context_window_size : null });
  return labels[KEY] === value ? [] : [`${KEY}=${value}`];
}

export function line(state) {
  const limits = state?.rate_limits;
  return [["context", state?.context_window?.used_percentage], ["5h", limits?.five_hour?.used_percentage], ["week", limits?.seven_day?.used_percentage]]
    .map(([name, used]) => [name, percent(used)]).filter(([, used]) => used !== null).map(([name, used]) => `${name} ${used}%`).join(" · ");
}

function main() {
  const input = readFileSync(0);
  let state = null;
  try { state = JSON.parse(input); } catch { /* The status line below may still know what to do. */ }
  // What is shown comes first: Claude stops this when there's something newer to show.
  const [dashes, program, ...args] = process.argv.slice(2);
  if (dashes === "--" && program) {
    const r = spawnSync(program, args, { input, stdio: ["pipe", "inherit", "inherit"], windowsHide: true });
    if (r.error) console.error("Unable to run the status line:", r.error.code);
    process.exitCode = r.status ?? 1;
  } else console.log(line(state));
  const terminal = process.env.HC_TERMINAL_ID;
  if (!terminal || !state) return; // Claude outside Herdr
  const hc = (...a) => execFileSync("hc", a, { encoding: "utf8", timeout: 4000, windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
  try {
    const todo = changes(state, JSON.parse(hc("get", terminal, "--json")).labels ?? {});
    if (todo.length) hc("label", terminal, ...todo);
  } catch { /* No Herdr to tell. */ }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
