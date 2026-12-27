// A folder's git state in short. No imports from "herdr" here: test/ runs this file with node.

// `git status --porcelain=v2 --branch` -> { commit, branch, upstream, ahead, behind, changes, conflicts }.
export function parseGit(text) {
  const g = { commit: null, branch: null, upstream: false, ahead: 0, behind: 0, changes: 0, conflicts: 0 };
  for (const line of String(text).split(/\r?\n/)) {
    if (line.startsWith("# branch.oid ")) g.commit = line.slice(13) === "(initial)" ? null : line.slice(13);
    else if (line.startsWith("# branch.head ")) g.branch = line.slice(14);
    else if (line.startsWith("# branch.upstream ")) g.upstream = true;
    else if (line.startsWith("# branch.ab ")) {
      const m = /\+(\d+) -(\d+)/.exec(line);
      if (m) { g.ahead = Number(m[1]); g.behind = Number(m[2]); }
    } else if (line.startsWith("u ")) g.conflicts++;
    else if (/^[12?] /.test(line)) g.changes++;
  }
  return g;
}

// The same of a folder, on this computer or another machine, without taking git's locks. Null
// where there is no repository, no git, or the machine is away.
export async function readGit(exec, folder, on = null) {
  try {
    const r = await exec("git", ["--no-optional-locks", "status", "--porcelain=v2", "--branch"], { cwd: folder, on, timeout: 10000 });
    return r.code === 0 ? parseGit(r.stdout) : null;
  } catch { return null; }
}

// The commits made in a checkout since then (ms), newest first, out of git's own log of what its
// HEAD did: not those that came with a pull, nor a last one that was only amended.
export function parseCommits(text, since) {
  return String(text).split(/\r?\n/).flatMap((line) => {
    const m = /^HEAD@\{(\d+)\}\t(\w+)\tcommit(?: \((?:initial|merge)\))?:/.exec(line);
    return m && Number(m[1]) * 1000 >= since ? [m[2].slice(0, 12)] : [];
  });
}
export async function readCommits(exec, folder, since, on = null) {
  try {
    const r = await exec("git", ["log", "-g", "-n", "500", "--no-show-signature", "--date=unix", "--format=%gd%x09%H%x09%gs", "HEAD"], { cwd: folder, on, timeout: 10000 });
    return r.code === 0 ? parseCommits(r.stdout, since) : null;
  } catch { return null; }
}

// The top folder of the checkout a folder is in, or null.
export async function readRoot(exec, folder, on = null) {
  try {
    const r = await exec("git", ["rev-parse", "--show-toplevel"], { cwd: folder, on, timeout: 10000 });
    return (r.code === 0 && r.stdout.trim()) || null;
  } catch { return null; }
}
