# Claude agent skills for software engineering

Research date: 2026-12-04. Based on web search summaries only; full pages not read.

## What a skill is

A folder with a `SKILL.md` (instructions, optional scripts and reference files) that the agent loads on demand when a task matches its description. Project skills: `.claude/skills/`. Personal skills: `~/.claude/skills/`.

## Commonly recommended

- Superpowers
- Anthropic official skills repo (incl. frontend-design)
- Addy Osmani agent-skills (code-review-and-quality, five-axis review)
- Karpathy-inspired skill (curbs silent assumptions and over-engineering)
- Snyk Fix (vulnerability remediation)
- GitHub PR review skill (gh CLI)

Already available in this Claude Code setup: `code-review`, `simplify`, `security-review`, `init`, `run`, `claude-api`.

## Critique

- Most "best skills" lists are vendor or blog content; star and install counts are self-reported.
- No independent evaluations found.
- Findings come from search summaries, not full-page reads.

## Issues

- Third-party skills run bundled scripts: review `SKILL.md` and scripts before installing.
- One source says the `SKILL.md` convention may not be official; verify in the Claude Code docs.
- Not checked against furniture-builder's actual needs.

## Sources

- https://snyk.io/articles/top-claude-skills-developers/
- https://composio.dev/content/top-claude-skills
- https://firecrawl.dev/blog/best-claude-code-skills
- https://www.taskade.com/blog/claude-code-skills.md
- https://github.com/kodustech/awesome-agent-skills
