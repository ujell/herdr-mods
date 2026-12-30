#!/usr/bin/env node
// The MCP server that lets agents suggest goals: `node mcp.mjs`, talking over stdin and stdout.
// It only leaves a file in the inbox. The person sees it in the Goals panel and adds it, or not;
// the list itself is never read or written here. Needs Node, and nothing else.
import { mkdir, readdir, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join, parse, resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";

const APP = process.env.HERDR_APP_HOME || join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "herdr-app");
const INBOX = join(APP, "goals-inbox");
const MOST_WAITING = 50;
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const text = (description) => ({ type: "string", description });
const TOOL = {
  name: "suggest_goals",
  title: "Suggest goals",
  description: "Suggests goals (to-dos) for the person's own list in Herdr. Use it only when they ask you to put something on their goals, list or to-dos. They see each suggestion and add it or not; you can't read or change the list. Put everything they asked for into one call.",
  inputSchema: {
    type: "object", required: ["goals"], additionalProperties: false,
    properties: { goals: { type: "array", minItems: 1, maxItems: 20, items: {
      type: "object", required: ["title"], additionalProperties: false,
      properties: {
        title: text("What is to be done, in their language. It is read alone, days later, so it names what it is about: \"Fix the login in Safari\", never \"Fix it\"."),
        steps: { type: "array", maxItems: 12, items: { type: "string" }, description: "For work with several parts: the concrete things to do and tick off, each clear on its own. Leave out for a single action." },
        link: text("The https address of the issue, pull request, paper or page it is about. Always give it if you know it: an issue that is closed shows that the goal is finished."),
        folder: text("The absolute path of the folder where the work happens. Leave out if it is the one you work in; give it for another repository or worktree."),
        done_when: text("How to see that it is finished, as something that git's log or an agent's output can show: \"The fix is merged into main and the Safari tests pass\"."),
        project: text("The name of the space in Herdr, only if they name one. It is found by the folder otherwise."),
        list: { type: "string", enum: ["today", "whenever"], description: "today (default), or whenever for what has no day." },
        at: text("\"YYYY-MM-DD HH:MM\" in their local time, only if they want to be reminded then."),
      },
    } } },
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
};

let client = "";

// The agent's own folder, unless it was started in none in particular.
const here = () => { const dir = process.cwd(); return dir === homedir() || dir === parse(dir).root ? null : dir; };

async function suggest(args) {
  const goals = Array.isArray(args?.goals) ? args.goals : [];
  if (!goals.length || goals.length > 20) throw new Error("goals must be a list of 1 to 20 goals.");
  const bad = goals.findIndex((g) => typeof g?.title !== "string" || !g.title.trim());
  if (bad >= 0) throw new Error(`Goal ${bad + 1} has no title.`);
  for (const g of goals) {
    if (g.at && !/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(g.at)) throw new Error(`"${g.at}" isn't a time like 2026-06-10 15:00.`);
    if (g.link && !/^https?:\/\/\S+$/.test(g.link)) throw new Error(`"${g.link}" isn't a web address.`);
    if (g.folder && !isAbsolute(g.folder)) throw new Error(`"${g.folder}" isn't an absolute path.`);
  }
  await mkdir(INBOX, { recursive: true, mode: 0o700 });
  if ((await readdir(INBOX)).filter((f) => f.endsWith(".json")).length >= MOST_WAITING) throw new Error("Too many suggestions are waiting already. The person has to look at those first.");
  const name = `${Date.now()}-${randomBytes(4).toString("hex")}`, said = {
    from: client, goals: goals.map((g) => ({ ...g, folder: g.folder ? resolve(g.folder) : here() })),
  };
  // Under another name until it is whole, so that nobody reads half of it.
  await writeFile(join(INBOX, `${name}.tmp`), JSON.stringify(said, null, 2), { mode: 0o600 });
  await rename(join(INBOX, `${name}.tmp`), join(INBOX, `${name}.json`));
  return `${goals.length === 1 ? "The goal waits" : `${goals.length} goals wait`} in the Goals panel in Herdr, where the person adds or discards ${goals.length === 1 ? "it" : "them"}. Nothing is on the list yet.`;
}

async function answer({ method, params }) {
  if (method === "initialize") {
    client = String(params?.clientInfo?.title || params?.clientInfo?.name || "").slice(0, 40);
    const version = VERSIONS.includes(params?.protocolVersion) ? params.protocolVersion : VERSIONS[0];
    return { protocolVersion: version, capabilities: { tools: {} }, serverInfo: { name: "goals", title: "Goals in Herdr", version: "1.0.0" } };
  }
  if (method === "ping") return {};
  if (method === "tools/list") return { tools: [TOOL] };
  if (method === "tools/call") {
    if (params?.name !== TOOL.name) throw Object.assign(new Error(`Unknown tool: ${params?.name}`), { code: -32602 });
    try { return { content: [{ type: "text", text: await suggest(params.arguments) }] }; } catch (e) {
      return { content: [{ type: "text", text: e.message }], isError: true };
    }
  }
  throw Object.assign(new Error(`Unknown method: ${method}`), { code: -32601 });
}

const send = (message) => process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);

for await (const line of createInterface({ input: process.stdin })) {
  if (!line.trim()) continue;
  let message;
  try { message = JSON.parse(line); } catch { send({ id: null, error: { code: -32700, message: "Not JSON" } }); continue; }
  if (message?.id === undefined || !message.method) continue; // a notification needs no answer
  try { send({ id: message.id, result: await answer(message) }); } catch (e) {
    send({ id: message.id, error: { code: e.code ?? -32603, message: e.message } });
  }
}
