import { test } from "node:test";
import { strict as assert } from "node:assert";
import { parseCommits, parseGit, readCommits, readGit, readRoot } from "../git.js";

test("reads a folder's branch, changes and commits to push or pull", () => {
  const text = ["# branch.oid 1", "# branch.head main", "# branch.upstream origin/main", "# branch.ab +1 -12",
    "1 .M N... 1 1 1 1 1 src/a b.js", "2 R. N... 1 1 1 1 1 R100 b.js\tc.js", "? d.js", "u UU N... 1 1 1 1 1 1 1 e.js", ""].join("\r\n");
  assert.deepEqual(parseGit(text), { commit: "1", branch: "main", upstream: true, ahead: 1, behind: 12, changes: 3, conflicts: 1, files: ["src/a b.js", "b.js", "d.js", "e.js"] });
  assert.deepEqual(parseGit("# branch.oid (initial)\n# branch.head (detached)\n"),
    { commit: null, branch: "(detached)", upstream: false, ahead: 0, behind: 0, changes: 0, conflicts: 0, files: [] });
});

test("counts all changed files but names only the first few", () => {
  const g = parseGit(Array.from({ length: 50 }, (_, i) => `? ${i}.js`).join("\n"));
  assert.equal(g.changes, 50);
  assert.deepEqual(g.files, ["0.js", "1.js", "2.js", "3.js", "4.js", "5.js"]);
});

test("counts the commits made there since then, not what was pulled, amended or older", () => {
  const long = (c) => c.repeat(40);
  const text = [`HEAD@{300}\t${long("a")}\tcommit: Fix it`, `HEAD@{290}\t${long("b")}\tcommit (amend): Fix it`, `HEAD@{280}\t${long("c")}\tpull: Fast-forward`,
    `HEAD@{270}\t${long("d")}\tcommit (merge): Merge x`, `HEAD@{260}\t${long("e")}\tcheckout: moving from commit: to main`, `HEAD@{100}\t${long("f")}\tcommit (initial): Start`, ""].join("\r\n");
  assert.deepEqual(parseCommits(text, 200000), ["a".repeat(12), "d".repeat(12)]);
  assert.equal(parseCommits(text, 0).length, 3);
});

test("reads a checkout's commits and top folder; null when git can't tell", async () => {
  const ok = (stdout) => async () => ({ code: 0, stdout }), no = async () => ({ code: 128, stdout: "" });
  assert.deepEqual(await readCommits(ok("HEAD@{5}\tabc\tcommit: x\n"), "/work", 0), ["abc"]);
  assert.equal(await readCommits(no, "/work", 0), null);
  assert.equal(await readRoot(ok("/work\n"), "/work/src"), "/work");
  assert.equal(await readRoot(no, "/work/src"), null);
});

test("asks the machine the folder is on; without a repository or git there is nothing", async () => {
  const seen = [];
  const exec = async (command, args, options) => { seen.push([command, args[0], options.cwd, options.on]); return { code: 0, stdout: "# branch.head fix/it\n" }; };
  assert.equal((await readGit(exec, "/work", "box")).branch, "fix/it");
  assert.deepEqual(seen, [["git", "--no-optional-locks", "/work", "box"]]);
  assert.equal(await readGit(async () => ({ code: 128, stdout: "", stderr: "" }), "/work"), null);
  assert.equal(await readGit(async () => { throw new Error("no such folder"); }, "/gone"), null);
});
