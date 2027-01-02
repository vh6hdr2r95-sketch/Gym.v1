// Safety checks for every change. Run: node tools/check.mjs [branch-to-compare-with]
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
const bad = [], base = process.argv[2];
const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1e8 });
const files = git("ls-files", "--cached", "--others", "--exclude-standard").split("\n").filter(f => f && existsSync(f));
const read = f => readFileSync(f, "utf8");

for (const f of files.filter(f => /\.m?js$/.test(f)))
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); } catch (e) { bad.push(`${f}: ${String(e.stderr).trim()}`); }
for (const f of files.filter(f => /\.(json|webmanifest)$/.test(f)))
  try { JSON.parse(read(f)); } catch (e) { bad.push(`${f}: ${e.message}`); }

const html = read("index.html"), sw = read("sw.js");
for (const m of html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="(?!text\/javascript))[^>]*>([\s\S]*?)<\/script>/g))
  try { new Function(m[1]); } catch (e) { bad.push(`index.html script: ${e.message}`); }

// everything the page loads must also work offline
const core = [...sw.split("];")[0].matchAll(/"\.\/([^"]+)"/g)].map(m => m[1]);
for (const f of core) if (!existsSync(f)) bad.push(`sw.js lists ${f}, which doesn't exist`);
for (const m of html.matchAll(/<script[^>]+src="(?!https?:)(?:\.\/)?([^"?]+)/g)) if (!core.includes(m[1])) bad.push(`${m[1]} is missing from the offline list in sw.js`);

// where people's data lives on their phones: renaming a key would hide their history
const code = files.filter(f => /^[^/]+\.(js|html)$/.test(f) && f !== "zxing.min.js").map(read).join("\n");
for (const k of ["h8-v1", "h8-ui", "h8-timer", "h12-health", "h12-health-pending", "h12-cloud", "h8-lastbackup", "h12-photos"]) if (!code.includes(`"${k}"`)) bad.push(`storage key ${k} has gone`);

const SECRET = /github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|(?<![A-Za-z0-9])sk-(?:ant-|proj-)?[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY/;
for (const f of files.filter(f => !/\.(png|jpg|ico)$/.test(f))) if (SECRET.test(read(f))) bad.push(`${f} looks like it contains a secret key`);
for (const f of files) if (/(^|\/)(export\.(xml|zip)|h12-.*\.txt)$|backup.*\.json$/i.test(f)) bad.push(`${f} looks like personal data`);

if (base) {
  const changed = git("diff", "--name-only", `${base}...HEAD`).split("\n"), ver = s => (s.match(/VERSION = "([^"]+)"/) || [])[1];
  const app = changed.filter(f => f === "index.html" || (core.includes(f) && !f.endsWith(".json")));
  if (app.length && ver(git("show", `${base}:sw.js`)) === ver(sw)) bad.push(`App files changed (${app.join(", ")}) but VERSION in sw.js didn't`);
}
if (bad.length) { console.error("Problems found:\n- " + bad.join("\n- ")); process.exit(1); }
console.log(`All checks passed (${files.length} files).`);
