import { test } from "node:test";
import { strict as assert } from "node:assert";
import { claudeTasks } from "../../ujell-core/claude.js";
import { changes, doing } from "../claude-hook.mjs";

const session_id = "11112222-3333-4444-5555-666677778888";
const key = (id) => `claude.task.11112222.${id}`;
const label = (kind, title) => JSON.stringify({ kind, title });
const event = (hook_event_name, more = {}) => ({ session_id, hook_event_name, ...more });

test("a subagent is labelled as it starts and unlabelled as it stops", () => {
  assert.deepEqual(changes(event("SubagentStart", { agent_id: "a1", agent_type: "Explore" }), {}), [`${key("a1")}=${label("subagent", "Explore")}`]);
  // Claude still lists the stopping subagent among the running ones.
  const background_tasks = [{ id: "a1", type: "subagent", status: "running", description: "Find it" }];
  assert.deepEqual(changes(event("SubagentStop", { agent_id: "a1", background_tasks }), { [key("a1")]: label("subagent", "Explore") }), [`${key("a1")}=`]);
  assert.deepEqual(changes(event("SubagentStop", { agent_id: "a1" }), {}), []);
});

test("the end of a turn leaves exactly what still runs, with its description", () => {
  const labels = { where: "x", [key("a1")]: label("subagent", "Explore"), [key("a2")]: label("subagent", "Explore"), [key("b1")]: label("shell", "Dev server") };
  const background_tasks = [
    { id: "a1", type: "subagent", status: "running", description: "Find\n the = tests", agent_type: "Explore" },
    { id: "b1", type: "shell", status: "running", description: "Dev server", command: "secret" },
    { id: "b2", type: "shell", status: "completed", description: "Build" },
  ];
  assert.deepEqual(changes(event("Stop", { background_tasks }), labels), [`${key("a2")}=`, `${key("a1")}=${label("subagent", "Find the = tests")}`]);
  assert.deepEqual(changes(event("Stop", { background_tasks: [] }), { [key("a1")]: "{}" }), [`${key("a1")}=`]);
  // Claude couldn't tell what runs.
  assert.deepEqual(changes(event("Stop"), { [key("a1")]: "{}" }), []);
});

test("a subagent that stops brings back the lost labels of the others", () => {
  const background_tasks = [
    { id: "a1", type: "subagent", status: "running", description: "Find it" },
    { id: "a2", type: "subagent", status: "pending", description: "Fix it" },
  ];
  assert.deepEqual(changes(event("SubagentStop", { agent_id: "a1", background_tasks }), {}), [`${key("a2")}=${label("subagent", "Fix it")}`]);
});

const call = (name, command, more = {}) => event(name, { tool_name: "Bash", tool_use_id: "toolu_1", tool_input: { command, description: "Review it", ...more } });
const RUN = "opencode run --agent reviewer 'secret prompt'";
const run = key("run-toolu_1");

test("an OpenCode run is a subagent from its start until its command is over", () => {
  assert.deepEqual(changes(call("PreToolUse", RUN), {}), [`${run}=${label("subagent", "Review it")}`]);
  assert.deepEqual(changes(call("PreToolUse", RUN, { description: undefined }), {}), [`${run}=${label("subagent", "OpenCode")}`]);
  const labels = { [run]: label("subagent", "Review it"), [key("a1")]: "{}" };
  assert.deepEqual(changes(call("PostToolUse", RUN), labels), [`${run}=`]);
  assert.deepEqual(changes(call("PostToolUseFailure", RUN), labels), [`${run}=`]);
});

test("an OpenCode run in the background stays, and goes by its task from the turn's end", () => {
  const labels = { [run]: label("subagent", "Review it") };
  assert.deepEqual(changes(call("PostToolUse", RUN, { run_in_background: true }), labels), []);
  assert.deepEqual(changes({ ...call("PostToolUse", RUN), tool_response: { backgroundTaskId: "b1" } }, labels), []);
  const background_tasks = [{ id: "b1", type: "shell", status: "running", description: "Review it", command: RUN }];
  const moved = [`${run}=`, `${key("b1")}=${label("subagent", "Review it")}`];
  assert.deepEqual(changes(event("Stop", { background_tasks }), labels), moved);
  assert.deepEqual(changes(event("SubagentStop", { agent_id: "a1", background_tasks }), labels), moved);
  // One that Claude waits for isn't among its background tasks.
  assert.deepEqual(changes(event("SubagentStop", { agent_id: "a1", background_tasks: [] }), labels), []);
});

test("only a command that runs OpenCode counts as a run", () => {
  const seen = (command) => changes(call("PreToolUse", command), {}).length > 0;
  for (const c of ["opencode run", "cd /a && opencode run x", "A=1 opencode run x", "/opt/bin/opencode run x", "\"C:\\bin\\opencode.exe\" run x", "echo hi\nopencode run x"]) assert.ok(seen(c), c);
  for (const c of ["opencode serve", "opencode running", "echo opencode run", "grep 'opencode run' a", "myopencode run", undefined]) assert.ok(!seen(c), c);
});

test("a compaction keeps the labels: the subagents still run", () => {
  assert.deepEqual(changes(event("SessionStart", { source: "compact" }), { [key("a1")]: "{}" }), []);
});

test("a new session clears leftovers; an ending one only its own", () => {
  const labels = { where: "x", [key("a1")]: "{}", "claude.task.99999999.z": "{}" };
  assert.deepEqual(changes(event("SessionStart"), labels), [`${key("a1")}=`, "claude.task.99999999.z="]);
  assert.deepEqual(changes(event("SessionEnd"), labels), [`${key("a1")}=`]);
});

test("a tool call tells only what kind of thing Claude does, and only when that changes", () => {
  const use = (tool_name, more = {}) => event("PreToolUse", { tool_name, tool_input: { command: "secret", file_path: "/secret" }, ...more });
  for (const [tool, kind] of [["Read", "read"], ["Grep", "read"], ["Edit", "edit"], ["Bash", "run"], ["WebFetch", "web"]]) assert.deepEqual(doing(use(tool), {}), [`claude.doing=${kind}`]);
  assert.deepEqual(doing(use("Write"), { "claude.doing": "edit" }), []);
  // Another tool, such as a subagent it waits for: nothing to show.
  assert.deepEqual(doing(use("Agent"), { "claude.doing": "edit" }), ["claude.doing="]);
  assert.deepEqual(doing(use("Agent"), {}), []);
  // A subagent's own call.
  assert.deepEqual(doing(use("Read", { agent_id: "a1" }), {}), []);
});

test("when the turn or the session is over, Claude does nothing", () => {
  const labels = { "claude.doing": "run" };
  for (const e of [event("Stop"), event("SessionEnd"), event("SessionStart", { source: "startup" })]) assert.deepEqual(changes(e, labels), ["claude.doing="]);
  assert.deepEqual(changes(event("SessionStart", { source: "compact" }), labels), []); // it goes on
  assert.deepEqual(changes(event("SubagentStart", { agent_id: "a1", agent_type: "Explore" }), labels).length, 1);
});

test("titles are cut without splitting a character", () => {
  const [change] = changes(event("SubagentStart", { agent_id: "a", agent_type: "🙂".repeat(200) }), {});
  assert.equal(JSON.parse(change.slice(change.indexOf("=") + 1)).title, "🙂".repeat(80));
});

test("ujell core reads what the hook writes", () => {
  const [change] = changes(event("SubagentStart", { agent_id: "a1", agent_type: "Explore" }), {});
  const at = change.indexOf("=");
  assert.deepEqual(claudeTasks({ [change.slice(0, at)]: change.slice(at + 1) }).map((t) => [t.kind, t.title]), [["subagent", "Explore"]]);
});
