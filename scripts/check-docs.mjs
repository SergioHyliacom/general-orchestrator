// Lints the plugin's agent-facing text against its code: node scripts/check-docs.mjs [plugin folder]
// Prose that names a file, a script flag or a config key drifts when the code changes; a check does not.
// Taken from Sydney's Orchestrator (0.20.0), adapted: no changelog, and a config key may be one only the model reads.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
const rel = (p) => path.relative(root, p).replaceAll("\\", "/");
const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = path.join(d, n);
  if (n === ".git" || n === "node_modules") return [];
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const all = walk(root);
const files = all.map(rel);
const read = (p) => readFileSync(p, "utf8");
const docs = all.filter((p) => p.endsWith(".md"));
const scripts = new Map(); // base name → source, for the flag checks
for (const p of all.filter((p) => p.endsWith(".mjs") && !p.endsWith(".test.mjs"))) {
  const b = path.basename(p);
  scripts.set(b, (scripts.get(b) ?? "") + read(p));
}
const code = [...scripts.values()].join("\n");
// The config reference: the key tables of setup.md and git.md. A key only the model reads is defined there.
const reference = all.filter((p) => /references[\\/](setup|git)\.md$/.test(p)).map(read).join("\n");
const errors = [];
const err = (file, line, msg) => errors.push(`${rel(file)}:${line}: ${msg}`);

// `.orchestrator.json` keys: after the arrow, or written as a dotted path under one of its objects.
const CONFIG_KEY = /`\.orchestrator\.json` → `([^`]+)`|`((?:git|verify|roles|gates|ui|audit)\.[\w.<>-]+)`/g;
const FILE_NAME = /\.(log|md|json|mjs|txt|ya?ml)$/;

for (const doc of docs) {
  read(doc).split(/\r?\n/).forEach((line, i) => {
    const n = i + 1;
    // 1. Every plugin path in backticks exists. The target project's paths (.orchestrator/, .claude/) are not checked.
    for (const [, p] of line.matchAll(/`((?:references|scripts|hooks|templates|agents|skills)\/[\w./-]+\.(?:md|mjs|json|yml))`/g)) {
      if (!files.some((f) => f === p || f.endsWith("/" + p))) err(doc, n, `names \`${p}\`, which does not exist`);
    }
    // 1b. In the text agents read (skills, agents), a bare script name in backticks is a script of this plugin.
    if (/^(skills|agents)\//.test(rel(doc))) for (const [, b] of line.matchAll(/`([\w-]+\.mjs)`/g)) {
      if (!scripts.has(b) && !b.startsWith("check-")) err(doc, n, `names \`${b}\`, which no plugin script is`);
    }
    // 2. Every --flag written right after a plugin script exists in that script.
    for (const m of line.matchAll(/([\w-]+\.mjs)((?:\s+(?:--[\w-]+|<[^>]+>|"[^"]*"|\[[^\]]*\]|[\w./<>-]+))*)/g)) {
      const src = scripts.get(m[1]);
      if (!src) continue;
      for (const [, f] of m[2].matchAll(/(--[\w-]+)/g)) {
        if (!src.includes(f)) err(doc, n, `\`${m[1]} ${f}\`: the script has no such flag`);
      }
    }
    // 3. Every config key is read by a script or defined in the config reference.
    for (const m of line.matchAll(CONFIG_KEY)) {
      const key = m[1] ?? m[2];
      if (FILE_NAME.test(key)) continue;
      const last = key.split(".").filter((s) => !/^<.*>$/.test(s)).pop();
      if (!last) continue;
      const readByCode = new RegExp(`\\b${last}\\b`).test(code);
      const defined = reference.includes(`\`${last}\``) || reference.includes(`"${last}"`) || reference.includes(`\`${key}\``);
      if (!readByCode && !defined) err(doc, n, `config key \`${key}\` is read by no script and defined in neither setup.md nor git.md`);
    }
  });
}

// 4. Agent and skill frontmatter: a name and a description; an agent is named as its file, a skill as its folder.
const front = (p) => {
  const m = read(p).match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return m ? Object.fromEntries(m[1].split(/\r?\n/).map((l) => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map((x) => [x[1], x[2]])) : null;
};
for (const p of all.filter((p) => /[\\/]agents[\\/][^\\/]+\.md$/.test(p) || /[\\/]SKILL\.md$/.test(p))) {
  const fm = front(p);
  if (!fm) { err(p, 1, "no frontmatter"); continue; }
  if (!fm.name) err(p, 1, "frontmatter has no name");
  if (!fm.description) err(p, 1, "frontmatter has no description");
  if (/[\\/]agents[\\/]/.test(p) && fm.name !== path.basename(p, ".md")) err(p, 1, `name "${fm.name}" differs from the file name`);
  const folder = path.basename(path.dirname(p));
  if (p.endsWith("SKILL.md") && fm.name !== folder) err(p, 1, `name "${fm.name}" differs from the folder "${folder}"`);
}

if (errors.length) {
  console.error(errors.join("\n"));
  console.error(`${errors.length} problem(s)`);
  process.exit(1);
}
console.log(`docs ok: ${docs.length} files`);
