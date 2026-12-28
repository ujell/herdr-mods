// Herdr lists a shared layout as a folder with its own copy of the mods it needs. This keeps the
// copies in ujell/mods the same as the mods here: only what a mod needs to run, so no tests, tools
// or READMEs. Run it after changing one of them.
//   node docs/tools/layout.mjs           copies them anew
//   node docs/tools/layout.mjs --check   only says what differs; exit code 1 if anything does
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const REPO = resolve(import.meta.dirname, "../.."), LAYOUT = join(REPO, "ujell"), MODS = join(LAYOUT, "mods");
const LEAVE_OUT = /^[^/]+\/(?:test\/|tools\/|README\.md$|jsconfig\.json$)/;

// The mods of this repository that the layout shows.
const names = new Set();
(function walk(node) {
  if (existsSync(join(REPO, node.content?.mod ?? "-", "mod.json"))) names.add(node.content.mod);
  for (const child of node.children ?? []) walk(child);
})(JSON.parse(readFileSync(join(LAYOUT, "layouts", "ujell.json"), "utf8")));

// New files count too, before they are committed; ignored ones don't.
const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ...names], { cwd: REPO, encoding: "utf8", maxBuffer: 1 << 26 })
  .split("\0").filter((f) => f && !LEAVE_OUT.test(f) && existsSync(join(REPO, f)));

if (process.argv.includes("--check")) {
  const wanted = new Set(files);
  const there = existsSync(MODS) ? readdirSync(MODS, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && e.name !== ".DS_Store")
    .map((e) => join(e.parentPath, e.name).slice(MODS.length + 1).replaceAll("\\", "/")) : [];
  const wrong = [...there.filter((f) => !wanted.has(f)),
    ...files.filter((f) => !existsSync(join(MODS, f)) || !readFileSync(join(REPO, f)).equals(readFileSync(join(MODS, f))))];
  for (const f of wrong) console.log(`differs: ${f}`);
  if (wrong.length) process.exitCode = 1; else console.log(`${names.size} mods, all the same`);
} else {
  rmSync(MODS, { recursive: true, force: true });
  for (const f of files) {
    mkdirSync(dirname(join(MODS, f)), { recursive: true });
    cpSync(join(REPO, f), join(MODS, f));
  }
  console.log(`${names.size} mods, ${files.length} files`);
}
