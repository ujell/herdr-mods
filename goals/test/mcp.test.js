import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, readdir, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readSuggestion } from "../model.js";

const SERVER = fileURLToPath(new URL("../mcp.mjs", import.meta.url));

// Sends all messages, ends the input and gives the answers.
const talk = (app, cwd, messages) => new Promise((done, fail) => {
  const child = spawn(process.execPath, [SERVER], { cwd, env: { ...process.env, HERDR_APP_HOME: app } });
  let out = "";
  child.stdout.on("data", (d) => { out += d; });
  child.on("error", fail);
  child.on("close", () => done(out.split("\n").filter(Boolean).map((l) => JSON.parse(l))));
  child.stdin.end(messages.map((m) => (typeof m === "string" ? m : JSON.stringify({ jsonrpc: "2.0", ...m }))).join("\n"));
});
const call = (id, args, name = "suggest_goals") => ({ id, method: "tools/call", params: { name, arguments: args } });

test("an agent's goals land in the inbox, and nothing else is touched", async () => {
  const app = await realpath(await mkdtemp(join(tmpdir(), "goals-")));
  try {
    const answers = await talk(app, app, [
      { id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", clientInfo: { name: "claude-code" } } },
      { method: "notifications/initialized" },
      { id: 2, method: "tools/list" },
      call(3, { goals: [{ title: "Fix the login in Safari", steps: ["Find it", "Fix it"], link: "https://gitea.example.com/team/shop/issues/12", done_when: "Merged" }] }),
      call(4, { goals: [{ title: " " }] }),
      call(5, { goals: [{ title: "A", at: "at 3" }] }),
      call(6, { goals: [{ title: "A", folder: "src" }] }),
      call(7, {}, "read_goals"),
      { id: 8, method: "resources/list" },
      "not json",
    ]);
    const by = (id) => answers.find((a) => a.id === id);
    assert.equal(answers.length, 9);
    assert.equal(by(1).result.protocolVersion, "2025-06-18");
    assert.deepEqual(by(2).result.tools.map((t) => t.name), ["suggest_goals"]);
    assert.ok(!by(3).result.isError && by(3).result.content[0].text.includes("Nothing is on the list yet"));
    assert.deepEqual([4, 5, 6].map((id) => by(id).result.isError), [true, true, true]);
    assert.deepEqual([by(7).error.code, by(8).error.code, by(null).error.code], [-32602, -32601, -32700]);
    assert.deepEqual(await readdir(app), ["goals-inbox"]);
    const files = await readdir(join(app, "goals-inbox"));
    assert.equal(files.length, 1);
    assert.match(files[0], /^\d+-[0-9a-f]{8}\.json$/);
    const { from, changes } = readSuggestion(await readFile(join(app, "goals-inbox", files[0]), "utf8"), [{ name: "shop", folder: app, machine: null }]);
    assert.equal(from, "Claude Code");
    assert.deepEqual(changes, [{ do: "add", title: "Fix the login in Safari", list: "today", project: "shop", at: null, steps: ["Find it", "Fix it"], link: "https://gitea.example.com/team/shop/issues/12", folder: app, check: "Merged", from: "Claude Code" }]);
  } finally { await rm(app, { recursive: true }); }
});
