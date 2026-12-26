## Testing policy

Before writing tests, classify the change as:

1. Behavioural
2. Refactor
3. Cosmetic

Only behavioural changes require new UI tests. Cosmetic changes must not generate Playwright/Cypress/RTL tests unless explicitly requested.

For UI tests, assert user-visible behaviour and semantic contracts rather than
styling implementation details. Avoid expectations against Tailwind/CSS utility
classes, pixel values, percentages, spacing tokens, or other tweakable visual
choices unless that styling value is itself the contract under test. For layout
issues such as truncation, overflow, responsive sizing, or visual alignment,
prefer browser verification or a higher-level observable outcome over unit tests
that lock in specific classes.

Unit tests run in jsdom, which has no layout, scrolling or working `<dialog>`. Test
scroll position, focus and Escape handling in the app's Playwright suite.

Backend behavior changes need targeted unit or integration tests around the
changed contract. For bot gateway work, cover auth, provider parsing, storage
state, and privacy-sensitive edges such as rejecting non-private Telegram chats.

When a Convex change alters what the iOS or Android app reads or writes, run both live contract
suites: `apps/ios/scripts/test-live.sh` and `apps/android/scripts/test-live.sh`. They need `pnpm convex`,
and Android needs a running emulator. The gate and CI skip them, so a passing PR says nothing about them.

Name the commit or build each result ran on, in the PR and the tracker. A later
change to that code path reopens the result, so re-run it or mark it as run
on an earlier build.

For iOS lock or privacy changes, verify on an iPhone and an iPad simulator with
`check-lock-return.sh` from the [iOS app guide](../../apps/ios/README.md). Their
transitions differ, and a brief leak shows in no screenshot.
