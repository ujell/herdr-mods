import { test } from "node:test";
import { strict as assert } from "node:assert";
import { apply, askChanges, askFinished, plainChanges, dayCount, due, forOthers, format, gitDid, goalsOf, issueOf, learn, linkIn, lookBack, marksOf, newlySaid, open, parse, parseGoal, parseToken, formatGoal, readChanges, readSuggestion, readVerdicts, same, spaceOf, tidy, today, undoOf } from "../model.js";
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

test("a goal no longer wanted goes, and the model's question isn't one", () => {
  const doc = parse(FILE), c = { goal: null, title: null, list: null, project: null, at: null };
  const { changes, answer } = readChanges({ changes: [{ ...c, do: "remove", goal: 2 }, { ...c, do: "add", title: "Test what?" }], answer: "Test what?" }, doc, [], NOW);
  assert.deepEqual([changes, answer], [[{ do: "remove", title: "Fix a · b" }], "Test what?"]);
  apply(doc, changes[0], NOW);
  assert.deepEqual([titles(doc, "today"), titles(doc, "done")], [["Merge the export branch"], ["Old one"]]);
});

test("a correction changes the lines it names, and the others stay", () => {
  const c = { line: null, goal: null, title: null, list: "today", project: null, at: null, do: "add" }, before = plainChanges("One\nTwo\nThree");
  const after = (dropped, ...changes) => readChanges({ dropped, changes }, parse(FILE), [], NOW, before).changes.map((x) => x.title);
  assert.deepEqual(after([], { ...c, line: 2, title: "Second" }, { ...c, title: "Four" }), ["One", "Second", "Three", "Four"]);
  assert.deepEqual(after([]), ["One", "Two", "Three"]);
  // Also when the model gives them again, or takes an open goal for the line.
  assert.deepEqual(after([2], { ...c, title: "One" }, { ...c, title: "Two" }, { ...c, line: 2, title: "Two" }, { ...c, do: "remove", goal: 1 }), ["One", "Three"]);
  assert.deepEqual(after([9]), ["One", "Two", "Three"]);
  assert.deepEqual(after([], { ...c, line: 1, do: "remove" }), ["Two", "Three"]);
  const timed = readChanges({ dropped: [], changes: [{ ...c, line: 1, do: "time", list: null, at: "2026-06-11 10:00" }] }, parse(FILE), [], NOW, before).changes[0];
  assert.deepEqual(timed, { do: "add", title: "One", list: "today", project: null, at: "2026-06-11 10:00" });
});

test("what is so already is no change", () => {
  const c = { line: null, title: null, list: null, project: null, at: null };
  const { changes } = readChanges({ changes: [{ ...c, do: "today", goal: 1 }, { ...c, do: "whenever", goal: 3 }, { ...c, do: "time", goal: 3 }, { ...c, do: "whenever", goal: 2 }] }, parse(FILE), [], NOW);
  assert.deepEqual(changes, [{ do: "whenever", title: "Fix a · b" }]);
});

const STEPS = "# Goals\n\n## Today\n\n- [ ] Shop on phones · @api\n  - [x] Try the cart\n  - [ ] Try the checkout\n- [ ] Two\n\n## Whenever\n\n## Done\n";

test("steps are an indented list under their goal, and stay with it", () => {
  const doc = parse(STEPS), step = (change) => apply(doc, { title: "Shop on phones", ...change }, NOW);
  assert.equal(format(doc), STEPS);
  assert.deepEqual([titles(doc, "today"), open(doc)[0].steps], [["Shop on phones", "Two"], [{ title: "Try the cart", ticked: true }, { title: "Try the checkout", ticked: false }]]);
  // Also written with a tab, or after a note.
  assert.equal(open(parse(STEPS.replace("  - [ ] Try the checkout", "  a note\n\t- [ ] Try the checkout")))[0].steps.length, 2);
  step({ do: "step", step: "Try the checkout" });
  step({ do: "step", step: "Try the cart", ticked: false });
  step({ do: "steps", steps: ["Try the search", "Try the cart", "Try  the search"] });
  step({ do: "unstep", step: "Try the checkout" });
  assert.deepEqual(open(doc)[0].steps, [{ title: "Try the cart", ticked: false }, { title: "Try the search", ticked: false }]);
  assert.deepEqual(titles(doc, "today"), ["Shop on phones", "Two"]);
  step({ do: "done" });
  assert.match(format(doc), /## Done\n\n- \[x\] Shop on phones[^\n]*\n  - \[ \] Try the cart\n  - \[ \] Try the search\n$/);
});

test("goals and steps move to another place, with their notes", () => {
  const doc = parse(FILE), move = (change) => apply(doc, { do: "move", step: null, ...change }, NOW), merge = "Merge the export branch", paper = "Read https://example.com/paper";
  move({ title: merge, from: "today", list: "today", before: null });
  assert.match(format(doc), /## Today\n\n- \[ \] Fix a · b\n- \[ \] Merge[^\n]*\n  remember the changelog\n\n## Whenever/);
  move({ title: merge, from: "today", list: "today", before: "Fix a · b" });
  assert.equal(format(doc), FILE);
  // To the other list and back; what can wait has no time any more.
  move({ title: paper, from: "whenever", list: "today", before: "Fix a · b" });
  assert.deepEqual(titles(doc, "today"), [merge, paper, "Fix a · b"]);
  move({ title: merge, from: "today", list: "whenever", before: null });
  assert.deepEqual([titles(doc, "today"), titles(doc, "whenever"), goalsOf(doc, "whenever")[0].at], [[paper, "Fix a · b"], [merge], null]);
  // Neither onto itself, nor one that is gone; before one that is gone is the end.
  const before = format(doc);
  move({ title: paper, from: "today", list: "today", before: paper });
  move({ title: merge, from: "today", list: "today", before: null });
  assert.equal(format(doc), before);
  move({ title: paper, from: "today", list: "today", before: "gone" });
  assert.deepEqual(titles(doc, "today"), ["Fix a · b", paper]);
  const shop = parse(STEPS), steps = (step, to) => { apply(shop, { do: "move", title: "Shop on phones", from: "today", list: "today", step, before: to }, NOW); return open(shop)[0].steps; };
  assert.deepEqual(steps("Try the checkout", "Try the cart"), [{ title: "Try the checkout", ticked: false }, { title: "Try the cart", ticked: true }]);
  assert.deepEqual(steps("Try the checkout", null).map((s) => s.title), ["Try the cart", "Try the checkout"]);
});

test("the model gives goals steps, ticks them and corrects them", () => {
  const c = { line: null, goal: null, step: null, title: null, steps: [], list: "today", project: null, at: null, do: "add" };
  const read = (changes, before) => readChanges({ dropped: [], changes }, parse(STEPS), [], NOW, before).changes;
  const [added] = read([{ ...c, title: "New", steps: ["a", " a ", "", "b"] }]);
  assert.deepEqual(added.steps, ["a", "b"]);
  assert.deepEqual(read([{ ...c, do: "done", goal: 1, step: 2 }, { ...c, do: "done", goal: 1, step: 1 }, { ...c, do: "remove", goal: 1, step: 1 }, { ...c, do: "done", goal: 1, step: 7 }, { ...c, do: "steps", goal: 2, steps: ["x"] }, { ...c, do: "steps", goal: 1, steps: ["Try the cart"] }]), [
    { do: "step", title: "Shop on phones", step: "Try the checkout" }, { do: "unstep", title: "Shop on phones", step: "Try the cart" }, { do: "steps", title: "Two", steps: ["x"] }]);
  // A correction that doesn't speak of the steps keeps them.
  assert.deepEqual(read([{ ...c, line: 1, title: "Newer" }], [added])[0].steps, ["a", "b"]);
  assert.deepEqual(read([{ ...c, line: 1, steps: ["b"] }], [added])[0], { ...added, steps: ["b"] });
  assert.deepEqual(plainChanges("One\n  - a\n  - b\nTwo").map((x) => [x.title, x.steps]), [["One", ["a", "b"]], ["Two", undefined]]);
});

test("a removed goal or step comes back where it was", () => {
  for (const [gone, ...of] of [[{ do: "remove", title: "Shop on phones", from: "today" }, "Shop on phones"], [{ do: "remove", title: "Two", from: "today" }, "Two"], [{ do: "unstep", title: "Shop on phones", step: "Try the cart" }, "Shop on phones", "Try the cart"]]) {
    const doc = parse(STEPS), undo = undoOf(doc, "today", ...of);
    apply(doc, gone, NOW);
    assert.notEqual(format(doc), STEPS);
    apply(doc, undo, NOW);
    apply(doc, undo, NOW); // only once
    assert.equal(format(doc), STEPS);
  }
  assert.equal(undoOf(parse(STEPS), "done", "Two"), null);
  // Removing a finished one leaves an open one with the same name.
  const both = parse("## Today\n\n- [ ] A\n\n## Done\n\n- [x] A\n");
  apply(both, { do: "remove", title: "A", from: "done" }, NOW);
  assert.deepEqual([titles(both, "today"), titles(both, "done")], [["A"], []]);
});

test("after Not yet only what is new counts, and the answer stays", () => {
  const said = [{ title: "a", text: "It works with the app\nweek 65%" }, { title: "b", text: "Ready" }], marks = marksOf(said);
  assert.deepEqual(newlySaid(said, marks), []);
  assert.deepEqual(newlySaid([{ title: "a", text: "It works with the app\n  week 66%\nFixed the login" }, said[1]], marks), [{ title: "a", text: "Fixed the login" }]);
  const no = { finished: true, why: "It works", no: true, issue: null, at: 1, by: "x" }, stamp = { at: 2, by: "y" };
  assert.equal(learn(no, { finished: false, why: "Nothing new", no: false }, stamp), no);
  assert.equal(learn(no, undefined, stamp), no);
  assert.deepEqual(learn(no, { finished: true, why: "Merged", no: false }, stamp), { ...no, why: "Merged", no: false, ...stamp });
  assert.deepEqual(learn({ finished: true, why: "x", no: false }, { no: true }, stamp), { finished: true, why: "x", no: true, ...stamp });
  assert.deepEqual(learn({ finished: true, why: "x", no: false }, { finished: false, why: "", no: false }, stamp).finished, false);
  const open_ = { finished: false, why: "a", no: false };
  assert.equal(learn(open_, { finished: false, why: "b", no: false }, stamp), open_);
  assert.match(askFinished([{ title: "A" }], { name: "p", git: [], said: [], refused: { A: "It works" } })[1].content, /1\. A\n   Not yet: [^\n]*"It works"/);
});

test("other mods read the goals of today, what looks done and what waits", () => {
  const day = today(NOW), doc = parse(`${STEPS.replace("## Whenever\n", "## Whenever\n\n- [ ] Read\n")}\n- [x] Old · done 2020-01-01\n- [x] New · done ${day}\n`);
  const told = forOthers(doc, { "Shop on phones": { finished: true, why: "Merged" }, Two: { finished: true, why: "x", no: true }, New: { finished: true, why: "x" } }, NOW);
  assert.equal(told.day, day);
  assert.deepEqual(told.goals.map((g) => [g.title, g.list, g.done, g.looksDone]), [["Shop on phones", "today", false, "Merged"], ["Two", "today", false, null], ["New", "today", true, null], ["Read", "whenever", false, null]]);
  assert.deepEqual(told.goals[0], { title: "Shop on phones", project: "api", list: "today", at: null, link: null, done: false, looksDone: "Merged", steps: [{ title: "Try the cart", done: true }, { title: "Try the checkout", done: false }] });
  // Told again only when it says something new, also when the keys come back in another order.
  assert.ok(same(told, { goals: told.goals.map((g) => Object.fromEntries(Object.entries(g).reverse())), suggested: [], day }));
  assert.ok(!same(told, forOthers(doc, {}, NOW)) && !same(told, undefined) && !same([], {}));
});

test("a goal keeps its link, folder and what shows that it is done", () => {
  const text = "## Today\n\n- [ ] Login\n  Link: https://gitea.example.com/team/shop/issues/12\n  Folder: /home/user/shop\n  Done when: The tests pass\n  From: Claude Code\n  - [ ] Find it\n  a note\n\n## Whenever\n\n## Done\n";
  const doc = parse(text), [goal] = open(doc);
  assert.equal(format(doc), text);
  assert.deepEqual([goal.link, goal.folder, goal.check, goal.from, goal.steps.length], ["https://gitea.example.com/team/shop/issues/12", "/home/user/shop", "The tests pass", "Claude Code", 1]);
  apply(doc, { do: "add", title: "New", list: "whenever", link: "https://example.com", from: "Codex" }, NOW);
  apply(doc, { do: "done", title: "Login" }, NOW);
  assert.match(format(doc), /- \[ \] New · since [\d-]+\n  Link: https:\/\/example\.com\n  From: Codex\n/);
  assert.match(format(doc), /- \[x\] Login[^\n]*\n  Link: [^\n]*\n  Folder: [^\n]*\n  Done when: The tests pass\n/);
  const asked = askFinished([goal], { name: "shop", git: [], said: [], own: { Login: ["commit: Fix"] } })[1].content;
  assert.match(asked, /1\. Login\n   Done when: The tests pass\n   Git: commit: Fix\n   \[ \] Find it/);
});

test("nothing an agent suggests is taken as it is", () => {
  const spaces = [{ name: "shop", folder: "/home/user/shop", machine: null }, { name: "api", folder: "/home/user/shop/api/", machine: null }, { name: "far", folder: "/srv", machine: "box" }];
  const read = (goal) => readSuggestion(JSON.stringify({ from: "x", goals: [goal] }), spaces)?.changes[0];
  assert.deepEqual([spaceOf("/home/user/shop/api/src", spaces)?.name, spaceOf("/home/user/shopping", spaces), spaceOf("/srv/a", spaces), spaceOf(null, spaces)], ["api", null, null, null]);
  assert.equal(spaceOf("C:\\dev\\shop\\src", [{ name: "win", folder: "C:\\dev\\shop", machine: null }]).name, "win");
  // Neither a line of its own nor what marks a project, a date or a tick.
  assert.equal(read({ title: "A\n- [x] B · @api · done 2020-01-01" }).title, "A - [x] B - @api - done 2020-01-01");
  const odd = read({ do: "remove", title: "A", link: "javascript:alert(1)", at: "soon", list: "done", steps: [1, "s"], project: "nowhere", ticked: true });
  assert.deepEqual(odd, { do: "add", title: "A", list: "today", project: null, at: null, steps: ["s"], from: "x" });
  for (const text of ["", "[]", "null", "{\"goals\":{}}", "{\"goals\":[{}]}", "{\"goals\":[null]}"]) assert.equal(readSuggestion(text, spaces), null);
  assert.deepEqual(forOthers(parse(STEPS), {}, NOW, [readSuggestion("{\"goals\":[{\"title\":\"A\"}]}", spaces)]).suggested, [{ title: "A", project: null, from: "An agent" }]);
});

test("a link to an issue is recognised, and nothing that only looks like one", () => {
  assert.deepEqual(issueOf({ title: "x", link: "https://Gitea.example.com:3000/team/shop/issues/12#issuecomment-3" }), { host: "gitea.example.com:3000", path: "/repos/team/shop/issues/12", number: 12 });
  assert.equal(issueOf({ title: "Fix https://gitea.example.com/a/b/issues/3" }).number, 3);
  for (const link of ["http://gitea.example.com/a/b/issues/3", "https://gitea.example.com@evil.example/a/b/issues/3", "https://gitea.example.com/a/../issues/3", "https://gitea.example.com/a/b/pulls/3", undefined]) assert.equal(issueOf({ title: "x", link }), null);
  assert.deepEqual(["export GITEA_TOKEN=\"abc\"", "A=1\nGITEA_TOKEN=abc", "GITEA_TOKEN=", ""].map(parseToken), ["abc", "abc", null, null]);
});

test("what the model asks isn't a goal", () => {
  const add = (title) => ({ line: null, do: "add", goal: null, step: null, title, steps: [], list: "today", project: null, at: null });
  assert.deepEqual(readChanges({ changes: [add("Test what?"), add("Read the paper")], answer: "Test what? The export?" }, parse(STEPS), [], NOW).changes.map((c) => c.title), ["Read the paper"]);
});

test("naming an open goal again changes nothing, and says so", () => {
  assert.deepEqual(readChanges({ changes: [{ do: "known", goal: 1 }], answer: null }, parse(STEPS), [], NOW), { changes: [], answer: "On your list already: Shop on phones." });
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

test("without a model each line is a goal; with one, a correction comes with what was said", () => {
  assert.deepEqual(plainChanges("- One\n\n2. Two\nThree - four").map((c) => c.title), ["One", "Two", "Three - four"]);
  assert.equal(askChanges("b", parse(FILE), ["api"], NOW)[1].content, "b");
  const [system, user] = askChanges("b", parse(FILE), ["api"], NOW, { talk: [{ role: "user", content: "a" }, { role: "assistant", content: "What?" }], changes: plainChanges("One\nTwo"), here: "api" });
  assert.match(user.content, /They: a\nYou: What\?[^]*1\. add: One \(Today\)\n2\. add: Two \(Today\)[^]*They: b$/);
  assert.match(system.content, /"this project", they mean api/);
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
