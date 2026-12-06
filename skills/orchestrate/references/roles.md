# Roles

The shipped roles are a starting set, not a closed list. A project gets every role its work needs, including roles nobody has written yet.

## When a role earns its own agent

Create a role when the work meets at least one test:

1. **Independence.** It judges someone else's work, and sharing the author's reasoning would weaken that judgement. Examples: legal review, accessibility audit, security review, domain-expert check.
2. **Different tools or permissions.** It needs tools others must not have, or must be denied tools others have. Examples: a data role with database access; a read-only auditor; the `web-researcher`, which reads the web and nothing of this machine.
3. **Its own deliverable with its own quality bar.** It owns a file or an output, and that output has a standard of its own. Examples: copy master document, translations, SEO metadata, release notes, data migrations.

If none applies, do not create a role. Load the relevant skill into the builder, or, when a norm is what is missing, propose it for the project's documents (`references/where-things-live.md`, "Where do I write this?").

A finding that recurs across reviews also signals a missing role.

## Examples by signal

These are examples, not a list to pick from. Read the project and decide.

| Signal in the project | Possible role |
|---|---|
| Legal pages, contracts, privacy, regulated data | `legal-reviewer` |
| Public UI with accessibility obligations | `accessibility-auditor` |
| Auth, payments, personal data, file uploads | `security-reviewer` |
| Database schema, migrations, analytics | `data-engineer` |
| Several UI languages | `translator` |
| Search traffic matters | `seo-reviewer` |
| A specialised domain (medical, finance, education) | `<domain>-expert` |
| Infrastructure, deploys, CI | `ops` |

## Creating a role

1. Write `.claude/agents/<role>.md` in the project from `role-template.md` (next to this file), and exclude it on this machine (`/.claude/agents/<role>.md` in `.git/info/exclude`): it is yours, like the rest of the method. A role the whole team wants is a different thing: it goes in through a pull request another person approves.
2. Fill every field. A role is a contract: purpose, inputs, output file, tools, model, turn limit, escalation rule, report shape.
3. Read-only roles get `Write` only to write their report under `.orchestrator/work/`. They get no `Edit`. Only roles that own a deliverable edit project files, and only their deliverable: list its paths in `.orchestrator.json` → `roles.<role>.paths`. The guard holds the role to them when it edits and again on the diff when it stops. A role without paths there is read-only for the guard, whatever its name, and a role named for judging (`-reviewer`, `-researcher`, `-auditor`, `-designer`) stays read-only even with them. No role commits.
4. **A role reads the web or this machine, never both.** `WebSearch` and `WebFetch` go only to a role with none of `Read`, `Grep`, `Glob`, `Bash`, `PowerShell` or an MCP server that reads the project: a page with hidden instructions would otherwise find files to take and a way to send them. A role that needs the web says so in its report, and you brief a `web-researcher`. The guard's web gate watches the shells of the rest (`references/gates.md`).
5. State in the role's `description` which test it meets.
6. Record the addition in `.orchestrator/state.md` as a ruling, and list it in the close report.

Proposing to create, change or retire a role is the orchestrator's call. `.claude/agents/` is a shared folder: never commit your roles to it.

## Retiring a role

Retire a role when it stops producing findings or deliverables, or when its work moves elsewhere. Delete its file and record the ruling.

## Naming

A role name is a lowercase noun or noun phrase with hyphens: `legal-reviewer`, `data-engineer`. An instance adds the scope: `legal-reviewer-ALT-001`. A role means the same thing in every project that has it.
