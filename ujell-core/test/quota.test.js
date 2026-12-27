import { test } from "node:test";
import { strict as assert } from "node:assert";
import { CLAUDE_FILE, claudeQuota, codexQuota, copilotQuota, quotaOwner, readQuotas } from "../quota.js";

const RESET = "2027-01-05T10:00:00.000Z", AT = Date.parse(RESET);
const claude = (more) => JSON.stringify({ fiveHour: 26, fiveHourResets: AT, sevenDay: 70, sevenDayResets: RESET, ...more });
const week = (q) => q.windows.find((w) => w.name === "week").used;

test("reads Claude's two windows, and the week's peak over an idle session's reading", () => {
  assert.deepEqual(claudeQuota(claude()), { windows: [{ name: "5 hours", used: 26, resets: AT }, { name: "week", used: 70, resets: AT }] });
  assert.equal(week(claudeQuota(claude({ week: { resets: RESET, peak: 73 } }))), 73);
  assert.equal(week(claudeQuota(claude({ week: { resets: RESET, peak: 60 } }))), 70);
  assert.equal(week(claudeQuota(claude({ week: { resets: RESET, peak: 60, seen: {} } }))), 60);
  assert.equal(week(claudeQuota(claude({ week: { resets: "2026-12-29T10:00:00.000Z", peak: 99 } }))), 70); // last week's
  for (const bad of [null, "", "{", "null", "{}", '{"sevenDay":"9"}']) assert.equal(claudeQuota(bad), null, String(bad));
});

const line = (limits) => JSON.stringify({ payload: { rate_limits: limits } });
const five = { used_percent: 40, window_minutes: 300, resets_at: AT / 1000 };

test("reads Codex's last limits of the account, not a model's own", () => {
  const text = [line({ primary: { ...five, used_percent: 10 } }), line({ primary: five, secondary: { used_percent: 5, window_minutes: 10080, resets_at: AT / 1000 } }),
    line({ limit_name: "Spark", primary: { ...five, used_percent: 99 } }), '{"cut'].join("\n");
  assert.deepEqual(codexQuota(text), { windows: [{ name: "5 hours", used: 40, resets: AT }, { name: "week", used: 5, resets: AT }] });
  for (const none of [null, "", line({}), line(null)]) assert.equal(codexQuota(none), null);
});

test("takes Copilot's newer reading, and none when it has no limit", () => {
  const old = { at: 1, pct: 20, resets: AT }, now = { at: 2, pct: 30, resets: AT };
  assert.deepEqual(copilotQuota(old, now), { windows: [{ name: "month", used: 30, resets: AT }] });
  assert.equal(copilotQuota(old, { at: 3, unlimited: true, pct: 0 }), null);
  assert.equal(copilotQuota({ at: "2027-01-01T00:00:00Z", pct: 1 }, { at: "2027-01-02T00:00:00Z", pct: 2 }).windows[0].used, 2);
  assert.equal(copilotQuota(null, undefined), null);
});

test("reads only what is wanted, and leaves out what can't be read", async () => {
  const asked = [];
  const sources = { home: "/home/user", shared: () => null, readTextFile: async (p) => { asked.push(p); return claude(); }, exec: async () => { throw new Error("no sh"); } };
  assert.deepEqual(Object.keys(await readQuotas(["claude", "codex", "copilot"], sources)), ["claude"]);
  assert.deepEqual(asked, [`/home/user/${CLAUDE_FILE}`]);
  assert.deepEqual(await readQuotas([], sources), {});
  assert.equal(asked.length, 1);
});

test("asks Codex's files the way each system can", async () => {
  const ran = [];
  const exec = async (command, args) => { ran.push(command); assert.ok(!args.at(-1).includes("undefined")); return { stdout: line({ primary: five }) }; };
  for (const home of ["/home/user", "C:\\Users\\alice", "//server/share/alice"]) assert.equal((await readQuotas(["codex"], { exec, home, shared: () => null })).codex.windows[0].used, 40);
  assert.deepEqual(ran, ["sh", "powershell", "powershell"]);
});

test("knows whose quota an agent uses, and doesn't guess", () => {
  assert.equal(quotaOwner({ app: "claude-code", address: "t1" }), "claude");
  assert.equal(quotaOwner({ app: "codex", address: "t1" }), "codex");
  assert.equal(quotaOwner({ app: "opencode", address: "t1" }, { providerID: "github-copilot", id: "gpt-6.1" }), "copilot");
  assert.equal(quotaOwner({ app: "opencode", address: "t1" }, { providerID: "openai", id: "gpt-6.1-sol" }), null);
  assert.equal(quotaOwner({ app: "opencode", address: "t1" }, null), null);
  assert.equal(quotaOwner({ app: "claude-code", address: "box/t1" }), null);
});
