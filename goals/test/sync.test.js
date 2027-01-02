import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { apply, format, goalsOf, parse } from "../model.js";
import { isRepo, mergeHints, mergeText, sayTrouble, shareable, sync, withFolders } from "../sync.js";

const NOW = new Date(2026, 5, 10, 9, 30).getTime();
const BASE = shareable("# Goals\n\n## Today\n\n- [ ] A · @api\n  - [ ] one\n  - [ ] two\n- [ ] B\n\n## Whenever\n\n- [ ] C\n\n## Done\n");
const change = (text, ...changes) => { const doc = parse(text); for (const c of changes) apply(doc, c, NOW); return format(doc); };
const titles = (text) => Object.fromEntries(["today", "whenever", "done"].map((l) => [l, goalsOf(parse(text), l).map((g) => g.title)]));
const add = (title, list = "today") => ({ do: "add", title, list });

test("when one side changed, it is taken as it is", () => {
  const other = BASE.replace("- [ ] A", "- [ ] Z\n- [ ] A");
  assert.equal(mergeText(BASE, BASE, other), other);
  assert.equal(mergeText(BASE, other, BASE), other);
  assert.equal(mergeText(null, null, other), other);
  assert.equal(mergeText(null, other, null), other);
  assert.equal(mergeText(BASE, null, other), other); // a lost file doesn't empty the list
});

test("changes on both sides are all kept", () => {
  const here = change(BASE, { do: "done", title: "B" }, add("Here"), { do: "step", title: "A", step: "one" });
  const there = change(BASE, add("There"), { do: "today", title: "C" }, { do: "steps", title: "A", steps: ["three"] }, { do: "time", title: "A", list: "today", at: "2026-06-10 15:00" });
  for (const [a, b] of [[here, there], [there, here]]) {
    const merged = mergeText(BASE, a, b), t = titles(merged), [goal] = goalsOf(parse(merged), "today").filter((g) => g.title === "A");
    assert.deepEqual([t.today.toSorted(), t.whenever, t.done], [["A", "C", "Here", "There"], [], ["B"]]);
    assert.deepEqual([goal.at, goal.project, goal.steps], ["2026-06-10 15:00", "api", [{ title: "one", ticked: true }, { title: "two", ticked: false }, { title: "three", ticked: false }]]);
  }
});

test("another order is kept, whatever the other side changed", () => {
  const move = (title, before, step = null, from = "today", list = "today") => ({ do: "move", title, step, from, list, before });
  const here = change(BASE, move("B", "A"), move("A", "one", "two")), there = change(BASE, add("There"), { do: "step", title: "A", step: "one" }, { do: "steps", title: "A", steps: ["three"] });
  for (const [a, b] of [[here, there], [there, here]]) {
    const merged = mergeText(BASE, a, b);
    assert.deepEqual(titles(merged).today, ["B", "A", "There"]);
    assert.deepEqual(goalsOf(parse(merged), "today")[1].steps, [{ title: "two", ticked: false }, { title: "one", ticked: true }, { title: "three", ticked: false }]);
  }
  // One dragged to the other list keeps its place there, and what only they have stays third.
  assert.deepEqual(titles(mergeText(BASE, change(BASE, move("C", "A", null, "whenever")), there)).today, ["C", "A", "There", "B"]);
  // Ticking off or removing is no order of its own: theirs stays.
  assert.deepEqual(titles(mergeText(BASE, change(BASE, { do: "remove", title: "C" }, add("Here")), here)).today, ["B", "A", "Here"]);
  // Both gave one: the later to come wins.
  const three = change(BASE, add("D")), mine = change(three, move("D", "A")), theirs = change(three, move("B", "A"));
  assert.deepEqual(titles(mergeText(three, mine, theirs)).today, ["D", "A", "B"]);
});

test("removed stays removed, done stays done, and both ticking it is once", () => {
  const removed = change(BASE, { do: "remove", title: "A" }, { do: "unstep", title: "A", step: "x" }), edited = change(BASE, { do: "step", title: "A", step: "one" }, { do: "done", title: "B" });
  for (const [a, b] of [[removed, edited], [edited, removed]]) assert.deepEqual(titles(mergeText(BASE, a, b)), { today: [], whenever: ["C"], done: ["B"] });
  const mine = change(BASE, { do: "done", title: "B" }, add("X")), theirs = change(BASE, { do: "done", title: "B" }, add("Y"));
  assert.deepEqual(titles(mergeText(BASE, mine, theirs)).done, ["B"]);
  const step = (text) => goalsOf(parse(text), "today")[0].steps.map((s) => s.title);
  assert.deepEqual(step(mergeText(BASE, change(BASE, { do: "unstep", title: "A", step: "one" }), change(BASE, add("Y")))), ["two"]);
});

test("two lists that never met are put together, and nothing is lost", () => {
  const one = shareable("## Today\n\n- [ ] A\n  Link: https://example.com\n- [ ] B\n"), two = shareable("## Today\n\n- [ ] A · @api\n  - [x] s\n\n## Whenever\n\n- [ ] D\n");
  const merged = mergeText(null, one, two), [a] = goalsOf(parse(merged), "today");
  assert.deepEqual(titles(merged), { today: ["A", "B"], whenever: ["D"], done: [] });
  assert.deepEqual([a.link, a.project, a.steps.length], ["https://example.com", "api", 1]);
});

test("notes on both sides stay, and folders stay on their computer", () => {
  const base = shareable("# Goals\n\n## Today\n\n- [ ] A\nold note\n");
  const merged = mergeText(base, base.replace("old note", "my note"), change(base, add("Y")));
  assert.ok(merged.includes("my note") && !merged.includes("old note") && merged.includes("Y"));
  const local = "## Today\n\n- [ ] A\n  Folder: /home/user/a\n";
  assert.ok(!shareable(local).includes("/home/user"));
  assert.match(withFolders(change(shareable(local), add("Y")), local), /- \[ \] A\n  Folder: \/home\/user\/a\n- \[ \] Y/);
});

test("of what looks done, the last word counts, for open goals only", () => {
  const a = { A: { finished: true, why: "Merged", at: 1, by: "one" }, Gone: { finished: true, at: 9 } }, b = { A: { finished: true, why: "Merged", no: true, at: 2, by: "two" }, B: { finished: "yes", why: 3 } };
  const merged = mergeHints(a, b, BASE);
  assert.deepEqual(merged, { A: { finished: true, why: "Merged", no: true, issue: null, at: 2, by: "two" }, B: { finished: false, why: "", no: false, issue: null, at: 0, by: null } });
  assert.deepEqual(mergeHints(b, a, BASE), merged);
});

test("only an address for git, and trouble in plain words", () => {
  assert.ok(["git@git.example.com:alice/goals.git", "https://git.example.com/alice/goals", "ssh://git@git.example.com:2222/a/b"].every(isRepo));
  assert.ok(!["https://alice:pw@git.example.com/a/b", "--upload-pack=x", "ext::sh -c x", "ssh://-oProxyCommand=x", "/tmp/x", "", undefined].some(isRepo));
  assert.match(sayTrouble("fatal: could not read Username for 'https://git.example.com'"), /log in/);
  assert.match(sayTrouble("ssh: Could not resolve hostname git.example.com"), /reached/);
});

// ---- With real repositories --------------------------------------------------------------------

async function world(run) {
  const root = await mkdtemp(join(tmpdir(), "goals-sync-")), url = join(root, "remote.git");
  const git = (args) => new Promise((done) => execFile("git", args, (e, stdout, stderr) => done({ code: e ? e.code ?? 1 : 0, stdout, stderr })));
  const read = (path) => readFile(path, "utf8").catch(() => null);
  const computer = (name) => {
    const c = { hints: {}, file: join(root, `${name}.md`), dir: join(root, `${name}-sync`), git, onWrite: null };
    c.get = () => read(c.file);
    c.set = (text) => writeFile(c.file, text);
    c.edit = async (...changes) => c.set(change(await c.get(), ...changes));
    c.sync = async () => {
      const r = await sync({ url, dir: c.dir, io: { git: (args) => c.git(args), read, write: (path, text) => writeFile(path, text) }, mine: {
        read: async () => ({ text: await c.get(), hints: c.hints }),
        write: async (text, expected) => { if (c.onWrite) await c.onWrite(); if ((await c.get()) !== expected) throw new Error("stale"); await c.set(text); },
      } });
      c.hints = r.hints;
      return r;
    };
    return c;
  };
  try {
    await git(["init", "-q", "--bare", url]);
    await run({ root, url, git, computer, commits: async () => Number((await git(["-C", url, "rev-list", "--count", "main"])).stdout) });
  } finally { await rm(root, { recursive: true, force: true }); }
}

test("two computers come to the same list, then leave it alone", () => world(async ({ computer, commits }) => {
  const one = computer("one"), two = computer("two");
  assert.equal((await two.sync()).text, null); // nothing anywhere
  await one.set(BASE.replace("- [ ] B", "- [ ] B\n  Folder: /home/user/b"));
  one.hints = { A: { finished: true, why: "Merged", at: 5, by: "one" } };
  await one.sync();
  await two.sync();
  assert.equal(await two.get(), BASE);
  assert.equal(two.hints.A.why, "Merged");
  // Both change something before they meet again.
  await one.edit(add("From one"), { do: "done", title: "B" });
  await two.edit(add("From two"), { do: "remove", title: "C" });
  two.hints = { A: { ...two.hints.A, no: true, at: 6 } };
  await one.sync(); await two.sync(); await one.sync();
  assert.deepEqual(titles(await one.get()), { today: ["A", "From one", "From two"], whenever: [], done: ["B"] });
  assert.equal(shareable(await one.get()), shareable(await two.get()));
  assert.equal(one.hints.A.no, true);
  assert.ok((await one.get()).includes("Folder: /home/user/b") && !(await two.get()).includes("/home/user"));
  const before = await commits();
  for (const c of [one, two, one, two]) await c.sync();
  assert.equal(await commits(), before);
}));

test("a computer with goals of its own joins, and loses none", () => world(async ({ computer }) => {
  const one = computer("one"), two = computer("two");
  await one.set(BASE); await one.sync();
  await two.set("## Today\n\n- [ ] Own\n"); await two.sync(); await one.sync();
  for (const c of [one, two]) assert.deepEqual(titles(await c.get()), { today: ["A", "B", "Own"], whenever: ["C"], done: [] });
}));

test("no goal is lost when the other is faster, the net fails or the file changes meanwhile", () => world(async ({ computer, git }) => {
  const one = computer("one"), two = computer("two");
  await one.set(BASE); await one.sync(); await two.sync();
  // The other pushes between our look and our push.
  await one.edit(add("One")); await two.edit(add("Two"));
  let raced = false;
  one.git = async (args) => { if (args.includes("push") && !raced) { raced = true; await two.sync(); } return git(args); };
  await one.sync();
  assert.ok(raced);
  assert.deepEqual(titles(await one.get()).today, ["A", "B", "Two", "One"]);
  // The push fails after their changes came in; nothing counts as removed later.
  one.git = git; await two.sync(); await two.edit(add("Two more")); await two.sync(); await one.edit(add("One more"));
  one.git = async (args) => (args.includes("push") ? { code: 1, stdout: "", stderr: "fatal: unable to access" } : git(args));
  await assert.rejects(one.sync(), /reached/);
  one.git = git; await one.sync(); await two.sync();
  assert.deepEqual(titles(await two.get()).today.toSorted(), ["A", "B", "One", "One more", "Two", "Two more"]);
  // You add something in the moment the merged list is written.
  await two.edit(add("Three")); await two.sync();
  let once = false;
  one.onWrite = async () => { if (!once) { once = true; await one.edit(add("In between")); } };
  await one.sync(); await two.sync();
  assert.ok(once);
  for (const c of [one, two]) {
    const now = titles(await c.get()).today;
    assert.ok(["Three", "In between"].every((t) => now.includes(t)));
  }
}));

test("it keeps to its files, and goes on without what it remembers", () => world(async ({ root, url, git, computer }) => {
  // A repository that has something already.
  const seed = join(root, "seed");
  await git(["init", "-q", "-b", "trunk", seed]);
  await writeFile(join(seed, "README.md"), "Mine\n");
  await git(["-C", seed, "add", "."]); await git(["-C", seed, "-c", "user.name=a", "-c", "user.email=a@example.com", "commit", "-qm", "Start"]);
  await git(["-C", seed, "push", "-q", url, "trunk"]); await git(["-C", url, "symbolic-ref", "HEAD", "refs/heads/trunk"]);
  const one = computer("one");
  await one.set(BASE); await one.sync();
  assert.deepEqual((await git(["-C", url, "ls-tree", "--name-only", "trunk"])).stdout.trim().split("\n"), ["README.md", "goals.json", "goals.md"]);
  assert.equal((await git(["-C", url, "log", "-1", "--format=%an <%ae>", "trunk"])).stdout.trim(), "Goals <goals@localhost>");
  await writeFile(`${one.dir}.json`, "broken"); await one.edit(add("Later")); await one.sync();
  assert.deepEqual(titles(await one.get()).today, ["A", "B", "Later"]);
}));
