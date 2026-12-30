import { test } from "node:test";
import { strict as assert } from "node:assert";
import { apply, dayCount, due, format, gitDid, goalsOf, linkIn, lookBack, open, parse, parseGoal, formatGoal, readChanges, readVerdicts, tidy, today } from "../model.js";
import { ollama } from "../ollama.js";

const NOW = new Date(2026, 5, 10, 12).getTime();
const FILE = `# Goals

My own note.

## Today

- [ ] Merge the export branch · @api · 2026-06-10 15:00 · since 2026-06-09
  remember the changelog
- [ ] Fix a · b

## Whenever

- [ ] Read https://example.com/paper

## Done

- [x] Old one · done 2026-06-09
`;
const titles = (doc, list) => goalsOf(doc, list).map((g) => g.title);

test("the file comes back as it was, notes included", () => {
  assert.equal(format(parse(FILE)), FILE);
  assert.equal(format(parse(FILE.replace(/\n/g, "\r\n"))), FILE);
  const line = "- [ ] Merge · @api · 2026-06-10 15:00 · since 2026-06-09";
  assert.deepEqual(parseGoal(line), { title: "Merge", project: "api", at: "2026-06-10 15:00", since: "2026-06-09", done: null, ticked: false });
  assert.equal(formatGoal(parseGoal(line)), line);
  assert.equal(parseGoal("- [ ] Fix a · b").title, "Fix a · b");
});

test("a new file gets its three lists", () => {
  const doc = parse(null);
  apply(doc, { do: "add", title: "One", list: "today" }, NOW);
  assert.equal(format(doc), "# Goals\n\n## Today\n\n- [ ] One · since 2026-06-10\n\n## Whenever\n\n## Done\n");
  assert.equal(format(parse(format(doc))), format(doc));
});

test("goals are added once, moved, ticked and brought back", () => {
  const doc = parse(FILE);
  for (let i = 0; i < 2; i++) apply(doc, { do: "add", title: "New", list: "today" }, NOW);
  assert.deepEqual(titles(doc, "today"), ["Merge the export branch", "Fix a · b", "New"]);
  apply(doc, { do: "whenever", title: "New" }, NOW);
  apply(doc, { do: "done", title: "Fix a · b" }, NOW);
  assert.deepEqual([titles(doc, "today").length, titles(doc, "whenever").at(-1), goalsOf(doc, "done").at(-1).done], [1, "New", "2026-06-10"]);
  apply(doc, { do: "today", title: "Fix a · b" }, NOW);
  assert.deepEqual([goalsOf(doc, "today").at(-1).ticked, goalsOf(doc, "today").at(-1).done], [false, null]);
  apply(doc, { do: "done", title: "not there" }, NOW);
  assert.match(format(doc), /remember the changelog/);
});

test("one ticked in an editor moves to Done", () => {
  const doc = parse(FILE.replace("- [ ] Merge", "- [x] Merge"));
  assert.equal(tidy(doc, NOW), true);
  assert.deepEqual(titles(doc, "done"), ["Old one", "Merge the export branch"]);
  assert.equal(tidy(doc, NOW), false);
});

test("a day starts at four, and the last one is looked back on", () => {
  assert.equal(today(new Date(2026, 5, 11, 3, 59).getTime()), "2026-06-10");
  assert.equal(dayCount("2026-06-08", NOW), 3);
  const back = lookBack(parse(FILE), NOW);
  assert.deepEqual([back.day, back.done.length, back.left.map((g) => g.title)], ["2026-06-09", 1, ["Merge the export branch"]]);
  assert.equal(lookBack(parse(null), NOW), null);
});

test("a time rings once, also when it was missed", () => {
  const doc = parse(FILE), at = new Date(2026, 5, 10, 15).getTime();
  assert.equal(due(doc, {}, at - 1).length, 0);
  assert.equal(due(doc, {}, at + 3600000).length, 1);
  assert.equal(due(doc, { "Merge the export branch": "2026-06-10 15:00" }, at).length, 0);
});

test("what the model says is checked before it is shown", () => {
  const doc = parse(FILE);
  const c = (more) => ({ do: "add", goal: null, title: null, list: null, project: null, at: null, ...more });
  const { changes } = readChanges({ changes: [c({ title: "X", project: "API", at: "3pm" }), c({ title: " " }), c({ do: "done", goal: 9 }), c({ do: "whenever", goal: 1 }), c({ do: "time", goal: 3, at: "2026-06-11 09:00" }), c({ do: "delete", goal: 1 })] }, doc, ["api"], NOW);
  const time = (at) => readChanges({ changes: [c({ title: "X", at })] }, doc, [], NOW).changes[0].at;
  assert.deepEqual(["2026-06-10 03:00", "2026-06-10 11:00", "2026-06-10 15:00", "2026-06-11 03:00"].map(time), ["2026-06-10 15:00", "2026-06-10 23:00", "2026-06-10 15:00", "2026-06-11 03:00"]);
  assert.deepEqual(changes, [{ do: "add", title: "X", list: "today", project: "api", at: null }, { do: "whenever", title: "Merge the export branch" }, { do: "time", title: "Read https://example.com/paper", at: "2026-06-11 09:00", list: "whenever" }]);
  assert.deepEqual(readChanges(null, doc, []), { changes: [], answer: "" });
  assert.deepEqual(readVerdicts({ goals: [{ goal: 1, finished: true, why: "Merged" }, { goal: 7, finished: true, why: "" }] }, open(doc)), [{ title: "Merge the export branch", finished: true, why: "Merged" }]);
});

test("git's log keeps what was done, not where HEAD went", () => {
  const log = "HEAD@{2000}\tmerge export: Fast-forward\nHEAD@{1900}\tcheckout: moving from a to b\nHEAD@{1800}\tcommit: Fix it\nHEAD@{10}\tcommit: old";
  assert.deepEqual(gitDid(log, 1000000), ["merge export: Fast-forward", "commit: Fix it"]);
  assert.equal(linkIn("Read https://example.com/a?b=1 now"), "https://example.com/a?b=1");
});

test("Ollama: cloud models are left out, and errors are said plainly", async () => {
  const answer = (data, ok = true) => async () => ({ ok, status: ok ? 200 : 500, json: async () => data });
  assert.deepEqual(await ollama(undefined, answer({ models: [{ name: "big:cloud" }, { name: "far", remote_host: "https://example.com" }, { name: "small" }] })).models(), ["small"]);
  assert.deepEqual(await ollama(undefined, answer({ message: { content: '{"a":1}' } })).ask("m", [], {}), { a: 1 });
  await assert.rejects(ollama(undefined, answer({ message: { content: "hm" } })).ask("m", [], {}), /made no sense/);
  await assert.rejects(ollama(undefined, answer({ error: "no such model" }, false)).ask("m", [], {}), /no such model/);
  await assert.rejects(ollama(undefined, async () => { throw new Error("refused"); }).models(), /isn't running/);
});
