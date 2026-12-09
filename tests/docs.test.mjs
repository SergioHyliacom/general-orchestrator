// The text agents read agrees with the code: every plugin file it names exists, every flag it writes after a script
// is one that script takes, every .orchestrator.json key it names is read by a script or defined in the config
// reference (setup.md, git.md), and every agent and skill is named as its file or folder.
// Run with: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHECK = path.resolve(HERE, "..", "scripts", "check-docs.mjs");

const run = (...args) => spawnSync(process.execPath, [CHECK, ...args], { encoding: "utf8" });

function plugin(files) {
  const root = mkdtempSync(path.join(tmpdir(), "check-docs-"));
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), text);
  }
  return root;
}

const BASE = {
  "scripts/tool.mjs": 'if (args.includes("--known")) {}\nconst v = config.verify?.knownKey;\n',
  "skills/orchestrate/SKILL.md": "---\nname: orchestrate\ndescription: x\n---\n",
  "skills/orchestrate/references/setup.md": "| `modelKey` | read only by the model |\n",
  "agents/builder.md": "---\nname: builder\ndescription: x\n---\n",
};

test("this plugin's own text agrees with its code", () => {
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /docs ok/);
});

test("what agrees passes: an existing file, a known flag, a key code reads, a key the reference defines", () => {
  const root = plugin({
    ...BASE,
    "skills/orchestrate/references/good.md": [
      "Read `references/setup.md` and run `tool.mjs --known`.",
      "`.orchestrator.json` → `verify.knownKey`, `ui.modelKey` and `gates.log` (a file, not a key).",
    ].join("\n"),
  });
  const r = run(root);
  assert.equal(r.status, 0, r.stderr);
});

test("each kind of drift is reported with its file and line", () => {
  const root = plugin({
    ...BASE,
    "skills/orchestrate/references/bad.md": [
      "Read `references/gone.md`.",
      "Run `tool.mjs --renamed`.",
      "Set `.orchestrator.json` → `verify.oldName`, and `ui.nobodyReads`.",
      "Then run `ghost.mjs`.",
    ].join("\n"),
    "agents/reviewer.md": "---\nname: critic\ndescription: x\n---\n",
  });
  const r = run(root);
  assert.equal(r.status, 1);
  const lines = r.stderr.split("\n");
  for (const want of [
    /bad\.md:1: names `references\/gone\.md`, which does not exist/,
    /bad\.md:2: `tool\.mjs --renamed`: the script has no such flag/,
    /bad\.md:3: config key `verify\.oldName`/,
    /bad\.md:3: config key `ui\.nobodyReads`/,
    /bad\.md:4: names `ghost\.mjs`, which no plugin script is/,
    /reviewer\.md:1: name "critic" differs from the file name/,
  ]) assert.ok(lines.some((l) => want.test(l)), `missing ${want} in:\n${r.stderr}`);
  assert.match(r.stderr, /6 problem\(s\)/);
});
