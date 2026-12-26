# Git Workflow

A change confined to `apps/ios/` runs the iOS checks instead: `apps/ios/scripts/check.sh` and the
tests with strict warnings from [the iOS app guide](../../apps/ios/README.md#running-the-tests), plus
`pnpm exec prettier --check` on any changed Markdown.

A change that touches `apps/android/` also runs `pnpm gate:android`, which the gate skips.

For anything outside `apps/ios/`, run the gate before committing:

```bash
pnpm gate
```

It runs the Prettier check, then ESLint, type checks and tests. It prints only failures and exits non-zero when
any check fails, as `gate:android` does, so run each unpiped: a filter such as `| grep` replaces that exit code with its own. `pnpm format`
fixes formatting. After `eslint --fix`, run Prettier on the same files: sorting imports leaves them unformatted. When a plan names a task's "full gate", it means this command.

The pre-commit hook (`scripts/git-hooks/pre-commit`) checks formatting and lint on staged files only; it does not replace the gate.

`pnpm ci:checks` runs the full CI gate: these checks plus builds, browser tests (guide and Lists) and a check that verification leaves tracked files unchanged from the starting diff. Use `pnpm ci:local` to install dependencies and Chromium before it. A passing `pnpm gate` alone does not establish a passing CI run.

When amending a commit, reread its message against the new diff; `--no-edit` keeps claims the change made false.

Before the final commit or publication, run the [Docs Audit](pre-pr-doc-audit.md), then confirm it is current before opening or updating a PR. Update impacted docs in the same PR, or mention in the PR notes that no docs changed because the audit found nothing stale.

Do not commit generated or local-only files unless the task explicitly requires them. Use `.gitignore` for files that contain private spreadsheet details.
