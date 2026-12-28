// How full Claude's context is, from its status line to the office.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { claudeContext, claudeDoing } from "../claude.js";
import { changes, line } from "../claude-statusline.mjs";

const state = (used, size = 200000) => ({ context_window: { used_percentage: used, context_window_size: size } });
const label = '{"used":62,"size":200000}';

test("labels the terminal when the context is another percent full, and only then", () => {
  assert.deepEqual(changes(state(62.4), {}), [`claude.context=${label}`]);
  assert.deepEqual(changes(state(62), { "claude.context": label }), []);
  assert.deepEqual(changes(state(130), {}), ['claude.context={"used":100,"size":200000}']);
});

test("a session that can't tell yet has no label", () => {
  assert.deepEqual(changes(state(null), { "claude.context": label }), ["claude.context="]);
  assert.deepEqual(changes({}, {}), []);
  assert.deepEqual(changes(null, {}), []);
});

test("the core reads what the status line writes, and nothing else", () => {
  const [change] = changes(state(62), {});
  assert.deepEqual(claudeContext({ "claude.context": change.slice(change.indexOf("=") + 1) }), { used: 62, size: 200000 });
  for (const labels of [undefined, {}, { "claude.context": "x" }, { "claude.context": "{}" }]) assert.equal(claudeContext(labels), null);
  assert.equal(claudeDoing({ "claude.doing": "edit" }), "edit");
  assert.equal(claudeDoing({ "claude.doing": "rm -rf" }), null);
  assert.equal(claudeDoing(undefined), null);
});

test("shows the context and the limits that are known", () => {
  assert.equal(line({ ...state(62), rate_limits: { five_hour: { used_percentage: 12.6 }, seven_day: { used_percentage: 40 } } }), "context 62% · 5h 13% · week 40%");
  assert.equal(line(null), "");
});

test("hands Claude's state on to your own status line, and shows what that shows", () => {
  const script = fileURLToPath(new URL("../claude-statusline.mjs", import.meta.url));
  const env = { ...process.env };
  delete env.HC_TERMINAL_ID; // no Herdr to tell
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { input: JSON.stringify(state(62)), encoding: "utf8", env });
  const own = "let t='';process.stdin.on('data',(d)=>t+=d).on('end',()=>{console.log('own '+JSON.parse(t).context_window.used_percentage);process.exitCode=3})";
  assert.deepEqual([run().stdout, run().status], ["context 62%\n", 0]);
  const r = run("--", process.execPath, "-e", own);
  assert.deepEqual([r.stdout, r.status], ["own 62\n", 3]);
});
