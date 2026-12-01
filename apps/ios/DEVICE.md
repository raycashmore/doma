# Installing on a device and signing

Part of the [Doma iOS app guide](README.md).

## Install on an iPhone or iPad (free provisioning)

Device builds use the production Convex deployment and the production Clerk
instance. A free Apple ID (personal team) is enough; apps it signs expire after
7 days and must be reinstalled from the Mac.

1. Copy `Config/Device.example.xcconfig` to `Config/Device.xcconfig`. Fill in the
   production Convex URL, the production Clerk publishable key (`pk_live_`), your
   personal team ID and a bundle identifier you own in `DOMA_BUNDLE_ID`
   (`com.doma.app` is not available to a personal team). The Convex and Clerk
   values apply to device builds only; simulator builds keep using `Local.xcconfig`.
   Change these here rather than in Xcode's Signing & Capabilities screen, which
   writes them into the committed project file.
2. Before the first production sign-in, check the production Clerk instance. It
   must allowlist `com.doma.app://callback`; the app always uses this redirect,
   even if `DOMA_BUNDLE_ID` is overridden. Its `convex` JWT template must match the
   production Convex `CLERK_JWT_ISSUER_DOMAIN`, and native applications must be
   enabled for it.
3. In Xcode, add your Apple ID under Settings > Apple Accounts.
4. Connect the device by cable, unlock it and choose Trust This Computer. Turn on
   Settings > Privacy & Security > Developer Mode and restart when asked.
5. Select the device as the run destination and run the `Doma` scheme.
6. On the first install, open Settings > General > VPN & Device Management and
   trust your developer certificate.
7. Repeat step 5 within 7 days to keep the app working.

A branch that calls new Convex functions fails on a device until they reach production, and shows
the save-failure alert. Check each new call with `pnpm prod:status <module>.js:<function>` before
installing.

The widget extension needs a second App ID (`<DOMA_BUNDLE_ID>.widget`) under the personal team,
which Xcode registers on the first device build. A build from before device login links the device
from its Clerk session on the first launch after the update, with no new sign-in if that session
is still active. Until the app has opened once, the widgets show "Signed out".

A branch that adds device login fails on a device until production Convex has the device login
keys (`docs/auth.md#device-login-keys`) and the functions are deployed.

Device builds leave notice alerts out, because a free team cannot sign the push entitlement. Leave
`DOMA_APNS_ENVIRONMENT` unset in `Device.xcconfig` until the paid team.

## Signing checks

`scripts/check-project-signing.sh` fails if Xcode has written a team, entitlements file
or literal bundle ID into `project.pbxproj`; iOS CI runs it. To learn whether the free
personal team can sign a capability, run `scripts/probe-entitlement.sh` (for example
`app-group group.<bundle id>`) rather than relying on Xcode's capability screen.
