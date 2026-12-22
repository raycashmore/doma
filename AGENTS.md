# Doma

Personal finance dashboard built as a Turborepo monorepo with Vercel Multi-Zones, Convex, and Clerk.

Use `pnpm` via the version declared in `package.json` (`packageManager`).

## Essential Rules

- Protect private finance data: use generic account and institution labels in anything checked into git. See [Privacy](docs/agents/privacy.md).
- Use the repo scripts for build, lint, typecheck, tests, and Convex work. See [Commands](docs/agents/commands.md).
- Before opening or updating a PR, run the docs/agent instruction audit. See [Pre-PR Docs Audit](docs/agents/pre-pr-doc-audit.md).
- Before committing, follow [Git Workflow](docs/agents/git-workflow.md).
- Follow the [TypeScript & Code Conventions](docs/agents/typescript.md) when writing or editing code.

## Planning source

Linear is the planning source of truth. Start or resume work from the **Doma — now, next and later** document in the `Doma` Linear project (see [planning records](docs/agents/issue-tracker.md#planning-records)). Do not substitute GitHub Projects or infer a roadmap from commit history.

## Operating workflow

- **Resume or checkpoint:** read [tracker ownership and feedback](docs/agents/issue-tracker.md).
- **Groom the backlog, select, expand or accept a capability:** read [product oversight](docs/agents/product-oversight.md).
- **Prepare, implement, verify or publish:** read [delivery workflow](docs/agents/delivery-workflow.md).
- **Report progress or close out:** read [progress reporting](docs/agents/progress-reporting.md).

Shared defaults, review roles and skills stay in their personal locations. These documents adapt them to Doma; they grant no additional authority.

## Design guidance

Before designing a UI feature or adopting a shared pattern, read [the local pattern catalog](packages/design-system/generated/catalog.md), then its linked contract and guide. [Package usage](packages/design-system/README.md) explains validation and browsing. Check proposed status and evidence gaps before reuse.

## Task-Specific Instructions

- [Testing policy](docs/agents/testing-policy.md)
- [Browser Verification](docs/agents/browser-verification.md)
- [Repository Map](docs/agents/repo-map.md)
- [iOS app](apps/ios/README.md): read all of it before iOS design or mock-ups, builds, simulator checks or review.
- [Android app](apps/android/README.md): read all of it before Android design, builds, emulator or phone checks, or review.

## Who does what

Claude Code only: delegate to the subagents in `~/.claude/agents/` instead of doing this work in the main session. Other agents can ignore this section.

- **Explore** (haiku): finding where code lives or what uses it. Use it before reading several files yourself. It returns paths, line numbers and one sentence each.
- **test-runner** (haiku): running builds, browser tests and `pnpm ci:checks`. It returns PASS/FAIL and the failures only. Run `pnpm gate` in the main session; it is already quiet. While fixing compile errors, build in the main session instead (`xcodebuild build-for-testing ... | grep -E "error:|warning:"` for iOS).
- **reviewer** (sonnet by default; **opus** for a slice's Standards and Spec reviews): reviewing the diff against the [review standards](docs/agents/review-standards.md). Use it once a change is finished and before committing or opening a PR. Pass `model: opus` explicitly for slice reviews, since the agent file defaults to sonnet.
- **architect** (opus): checking a plan or a large, risky change before implementing it. Use it for multi-package work, data model, auth or shared pattern changes. Skip it for small tweaks.

The main session keeps the editing and the decisions.

## Agent skills

### Issue tracker

Issues and PRDs for this repo live in Linear in the `Doma` project on the `Ray` team. See `docs/agents/issue-tracker.md`.

### Planning workflow

For new product work, prefer the `/ray-next-feature` workflow: inspect Linear first, then create or update Linear PRDs and implementation issues before coding. Do not commit `docs/superpowers/` specs for this repo; they are local planning scratch and are redundant once work is represented in Linear.

### Triage labels

This repo uses the five canonical triage labels in Linear: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, and `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

This repo is treated as a single-context repo. Skills should look for one root `CONTEXT.md` and one root `docs/adr/` when those files exist. See `docs/agents/domain.md`.
