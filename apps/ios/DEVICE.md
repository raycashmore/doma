# Installing on a device and signing

Part of the [Doma iOS app guide](README.md).

## Install on an iPhone or iPad

Device builds use the production Convex deployment and the production Clerk
instance. Doma is signed by the paid Apple Developer Program team. Household
phones install it through [TestFlight](#testflight); a cable install from Xcode
is for development. A free Apple ID (personal team) can still sign a cable
install without notice alerts, and that install expires after 7 days.

1. Copy `Config/Device.example.xcconfig` to `Config/Device.xcconfig`. Fill in the
   production Convex URL, the production Clerk publishable key (`pk_live_`), the
   team ID and the bundle identifier registered to that team in `DOMA_BUNDLE_ID`. The Convex and Clerk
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
6. With a free personal team only: on the first install, open Settings > General >
   VPN & Device Management and trust your developer certificate, and repeat step 5
   within 7 days to keep the app working.

A branch that calls new Convex functions fails on a device until they reach production, and shows
the save-failure alert. Check each new call with `pnpm prod:status <module>.js:<function>` before
installing.

The widget extension needs a second App ID (`<DOMA_BUNDLE_ID>.widget`) under the same team,
which Xcode registers on the first device build. A build from before device login links the device
from its Clerk session on the first launch after the update, with no new sign-in if that session
is still active. Until the app has opened once, the widgets show "Signed out".

A branch that adds device login fails on a device until production Convex has the device login
keys (`docs/auth.md#device-login-keys`) and the functions are deployed.

Notice alerts on a device need the push entitlement, which only the paid team can sign. Set
`DOMA_APNS_ENVIRONMENT` in `Device.xcconfig` as `Device.example.xcconfig` shows: `development` for
Debug cable installs and `production` for Release archives, which TestFlight builds are. With a
free personal team, leave it unset. Production Convex sends through the matching Apple environment
for each registered device ([notice alerts](../../docs/deployment.md#ios-notice-alerts-apns)).

## TestFlight

To ship an update, merge to `main`, pull, then run `scripts/release-testflight.sh` from a clean
checkout. It runs `scripts/check.sh`, archives the `Doma` scheme as a Release build using
`Device.xcconfig` and uploads it to App Store Connect, signing with the Apple ID signed in to
Xcode. The build number is a UTC timestamp passed on the command line, because App Store Connect
rejects a build number it has already seen; pass one as an argument to override it. Raise
`MARKETING_VERSION` in Xcode only when the user-facing version should change. Processing takes
5 to 15 minutes, then internal testers get the build in TestFlight. The app declares in its
Info.plist that it uses only the encryption built into iOS (HTTPS), so builds skip the export
compliance question. Revisit that if the app ever ships its own cryptography.

Internal testers are added in App Store Connect. A TestFlight build expires 90 days after upload,
so upload a new one before then. Deploy any Convex functions the build calls to production first.

## Signing checks

`scripts/check-project-signing.sh` fails if Xcode has written a team, entitlements file
or literal bundle ID into `project.pbxproj`; iOS CI runs it. To learn whether the free
personal team can sign a capability, run `scripts/probe-entitlement.sh` (for example
`app-group group.<bundle id>`) rather than relying on Xcode's capability screen.
