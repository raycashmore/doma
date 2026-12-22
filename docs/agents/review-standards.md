# Review standards

For anyone reviewing a Doma diff. Report real problems; formatting and lint have their own checks.

- **Privacy:** apply [privacy](privacy.md). The repo is public.
- **TypeScript:** apply [TypeScript conventions](typescript.md).
- **`packages/convex`:** apply the conventions in [Convex backend](../convex-backend.md).
- **`apps/ios`:** apply "Review standards" in the [iOS app guide](../../apps/ios/README.md#review-standards).
- **`apps/android`:** apply "Review standards" in the [Android app guide](../../apps/android/README.md#review-standards).
- **Scheduled jobs:** flag any job that removes or rewrites real data unless it ships disabled behind a
  named owner gate.
- **Claims:** check the commit message, PR body, docs and comments against the code. Trace statements
  such as "as the app does" to the code they describe.
