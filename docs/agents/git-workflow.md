# Git Workflow

A change confined to `apps/ios/` runs the iOS checks instead: the tests with strict warnings from
[the iOS app guide](../../apps/ios/README.md#running-the-tests), the check scripts in
`.github/workflows/ios.yml`, and `pnpm exec prettier --check` on any changed Markdown.

Otherwise, before committing, run all four code checks:

```bash
pnpm format        # writes Prettier formatting (CI runs format:check, which only verifies)
pnpm lint          # ESLint
pnpm check-types   # tsc
pnpm test
```

The pre-commit hook (`scripts/git-hooks/pre-commit`) checks formatting and lint on staged files only; it does not replace these four.

These are four separate tools, not one. In particular `lint` (ESLint) does **not** check Prettier formatting — code can pass `pnpm lint` while `pnpm format:check` fails. Always run `pnpm format` (or at least `pnpm format:check`) as part of the gate; do not treat a passing `lint` as covering formatting. When defining a task's "full gate" anywhere (e.g. an implementation plan), include all four commands.

`pnpm ci:checks` runs the full CI gate: these checks plus builds, browser tests (guide and Lists) and a check that verification leaves tracked files unchanged from the starting diff. Use `pnpm ci:local` to install dependencies and Chromium before the full gate. The four individual checks alone do not establish a passing CI run.

Before the final commit or publication, run the [Docs Audit](pre-pr-doc-audit.md), then confirm it is current before opening or updating a PR. Update impacted docs in the same PR, or mention in the PR notes that no docs changed because the audit found nothing stale.

Do not commit generated or local-only files unless the task explicitly requires them. Use `.gitignore` for files that contain private spreadsheet details.
