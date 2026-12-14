## Project

A mobile-first golf app (Android PWA) that records carry and total per club and swing length. Requirements for the first release: `docs/REQUIREMENTS.md`.

**Current phase: building the first release.** The spec is issue #3, and its `ready-for-agent` sub-issues are the slices to implement.

## Guardrails

These are fixed project decisions. Keep every change inside them. If a task seems to need an exception, stop and ask the user instead of loosening a rule.

- Plain JavaScript, HTML5 and CSS3. No UI frameworks, no runtime dependencies, no build step (ADR-0001).
- No backend. Data lives on the device, and JSON import/export is the only way in or out (ADR-0002).
- Android PWA, mobile first, works offline (ADR-0003).
- Every change to the data model, the calculations or import/export comes with tests.
- Let names and structure explain the code. Write a comment only when it records something the code can't show, such as a non-obvious reason or a workaround for a platform bug. This applies to code, markup, CSS, config and tests. Don't write comments that repeat what the code says, summarize a section or record a change.

## Workflow

Every ticket is implemented on its own feature branch and ends in a pull request:

1. Before changing any file for a ticket, create a branch `feature/<issue-number>-<short-name>` from an up-to-date `main`. This applies even where a skill says to commit to the current branch.
2. As the last step, push the branch and open a pull request against `main` that says `Closes #<issue-number>`.

Ticket work reaches `main` only through its pull request.

## Agent skills

### Issue tracker

GitHub Issues in `hopfi-org/wedge-length`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
