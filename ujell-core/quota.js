// How much of a subscription is used, from what is on this computer already: nothing is asked
// online, and only percentages and reset times are kept.
//   claude   the file Herdr's status line for Claude Code writes
//   codex    the last limits in Codex's newest session file
//   copilot  what Herdr's usage widget shares
// Each is { windows: [{ name, used, resets }] }: `used` in percent, `resets` in ms or null.
// No imports from "herdr" here: test/ runs this file with node.

export const CLAUDE_FILE = ".claude/statusline/.usage-cache.json"; // in the home folder
const HOUR = 3600000, WEEK = 7 * 24 * HOUR;

const time = (x) => {
  const t = typeof x === "number" ? x : Date.parse(x ?? "");
  return Number.isFinite(t) ? t : null;
};
const some = (windows) => (windows.length ? { windows } : null);

export function claudeQuota(text) {
  let c;
  try { c = JSON.parse(text); } catch { return null; }
  if (!c || typeof c !== "object") return null;
  const windows = [];
  if (Number.isFinite(c.fiveHour)) windows.push({ name: "5 hours", used: c.fiveHour, resets: time(c.fiveHourResets) });
  if (Number.isFinite(c.sevenDay)) {
    // Each session writes what it last heard, so an idle one's may be old: the week's peak knows better.
    const resets = time(c.sevenDayResets), week = c.week;
    const peak = week && time(week.resets) === resets && Number.isFinite(week.peak) ? week.peak : null;
    windows.push({ name: "week", used: peak === null ? c.sevenDay : week.seen ? peak : Math.max(peak, c.sevenDay), resets });
  }
  return some(windows);
}

function windowName(minutes) {
  const ms = minutes * 60000;
  if (ms === WEEK) return "week";
  return ms % (24 * HOUR) === 0 ? `${ms / (24 * HOUR)} days` : `${Math.round(ms / HOUR)} hours`;
}

// The last lines with limits of a session file. A model's own limits aren't the account's.
export function codexQuota(text) {
  for (const line of String(text ?? "").split("\n").reverse()) {
    let limits;
    try { limits = JSON.parse(line)?.payload?.rate_limits; } catch { continue; }
    if (!limits || limits.limit_name || (limits.limit_id && limits.limit_id !== "codex")) continue;
    const found = some([limits.primary, limits.secondary]
      .filter((w) => Number.isFinite(w?.used_percent) && w.window_minutes > 0)
      .map((w) => ({ name: windowName(w.window_minutes), used: w.used_percent, resets: Number.isFinite(w.resets_at) ? w.resets_at * 1000 : null })));
    if (found) return found;
  }
  return null;
}

// `sources`: what the widget and its dialog last shared; the newer one counts.
export function copilotQuota(...sources) {
  const [c] = sources.filter((s) => s && time(s.at) !== null).sort((a, b) => time(b.at) - time(a.at));
  return !c || c.unlimited || !Number.isFinite(c.pct) ? null : some([{ name: "month", used: c.pct, resets: time(c.resets) }]);
}

// Prints only the lines with limits, of the newest file in the last two days with any.
const CODEX_SH = `cd "$1" 2>/dev/null || exit 0
set --
for d in $(ls -d [0-9]*/[0-9]*/[0-9]* 2>/dev/null | sort | tail -n 2); do
  for f in "$d"/*.jsonl; do [ -f "$f" ] && set -- "$@" "$f"; done
done
[ $# -gt 0 ] || exit 0
ls -1t "$@" | head -n 5 | while IFS= read -r f; do
  found=$(tail -c 524288 "$f" | grep '"rate_limits":{' | tail -n 8)
  [ -n "$found" ] && printf '%s\\n' "$found" && break
done
exit 0`;
// The same for Windows, from the home folder. No double quotes: they'd need escaping there.
const CODEX_PS = "$files=Get-ChildItem -LiteralPath '.codex\\sessions' -Recurse -Filter '*.jsonl' -ErrorAction SilentlyContinue "
  + "| Sort-Object LastWriteTime -Descending | Select-Object -First 5; foreach ($f in $files) { "
  + "$found=@(Get-Content -LiteralPath $f.FullName -Tail 400 -Encoding UTF8 | Where-Object { $_.Contains('rate_limits') } | Select-Object -Last 8); "
  + "if ($found.Count) { $found; break } }";

export async function readCodex(exec, home) {
  const windows = /^(?:[a-z]:[/\\]|\\\\|\/\/[^/]+\/[^/]+)/i.test(home);
  const r = windows ? await exec("powershell", ["-NoProfile", "-NonInteractive", "-Command", CODEX_PS], { cwd: home, timeout: 15000 })
    : await exec("sh", ["-c", CODEX_SH, "sh", `${home}/.codex/sessions`], { timeout: 5000 });
  return codexQuota(r.stdout);
}

// Those of `wanted` ("claude", "codex", "copilot") that are known. One that can't be read is left out.
export async function readQuotas(wanted, { exec, home, readTextFile, shared }) {
  const readers = {
    claude: async () => claudeQuota(await readTextFile(`${home}/${CLAUDE_FILE}`)),
    codex: () => readCodex(exec, home),
    copilot: async () => copilotQuota(shared("agent-usage.pollSources")?.copilot, shared("agent-usage.limits")?.copilot),
  };
  const found = await Promise.all(wanted.map(async (id) => [id, await readers[id]().catch(() => null)]));
  return Object.fromEntries(found.filter(([, q]) => q));
}

// Whose subscription an agent uses, or null when that can't be told: a provider's own key, or an
// agent on another computer, which may have another account. `model`: its OpenCode session's.
export function quotaOwner({ app, address }, model) {
  if (String(address).includes("/")) return null;
  if (app === "claude-code") return "claude";
  if (app === "codex") return "codex";
  return model?.providerID === "github-copilot" ? "copilot" : null;
}
