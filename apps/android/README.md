# Doma Android app

This is an independent Kotlin/Gradle Android project. It intentionally is not a
pnpm workspace package or a Vercel deployment zone.

The app (`com.doma.app`, Jetpack Compose) has two tabs, Home and Lists, and opens on Home.
[Home](#home-noticeboard) is the household noticeboard. Lists shows the signed-in person's lists live:
choose Shared or Personal, open a list, and add, tick off, edit, reorder and
delete items. Items can be grouped by a property, such as Section, and sorted into it with AI. Commas and line breaks make separate items. Completed items stay
below, crossed out, and can be put back or cleared. Lists can be created,
renamed, reordered, deleted, and set as the default or Groceries list. Lists
reopens the last list used, and choosing its tab again returns to all lists. The launcher widgets and the shared sign-in, storage and Convex code live in
`com.doma.widget`.

## Local configuration

Copy `config.example.properties` to `local.properties` and supply the Doma
Convex deployment URL, Clerk publishable key, and the production web
Budget page that Open Spending opens (for example, `https://doma.example.com/budget`). Without
that page, Open Spending is left out. Do not commit
`local.properties`, `google-services.json`, signing keys, or service-account
credentials. Firebase configuration is also local: application ID, project ID,
Web API key, and sender ID. These are public client identifiers, unlike the
Firebase service account used by Convex.

The app requires JDK 17, Android SDK platform 37, and Android API 26 or
newer. Use the checked-in Gradle wrapper from this directory:

```sh
./gradlew :app:assembleDebug
./gradlew :app:assembleRelease
```

`assembleRelease` is unsigned unless `local.properties` names a release key. With
one, build through `scripts/release-apk.sh`, which supplies the key's password.
See [Signed release](#signed-release).

The application ID is `com.doma.app`. Builds from before December 2026 used
`com.doma.widget`: uninstall that app and place the widget again.

### Local backend

`scripts/local-gradle.sh` runs Gradle against the local Convex backend and the
Clerk development instance in the repository's `.env.local`, and refuses
anything else. It installs as `com.doma.app.local`, beside any other build, and
forwards the backend's port with `adb reverse`:

```sh
pnpm convex                                  # from the repository root, in its own terminal
scripts/local-gradle.sh :app:installDebug
scripts/test-live.sh                         # live contract tests, on an emulator
```

An emulator signs in without Google by opening
`doma-debug://sign-in?ticket=<ticket>` in a debug build.
`../ios/scripts/mint-test-sign-in-ticket.sh` prints a one-use ticket for the
development user; do not log it.

To check screens there by hand with `agent-device`, source `scripts/emulator-helpers.sh`. It gives
`open_app`, `see`, `tap`, `scroll_tap`, `go_home` and `kill_app`; its header shows how.

For a list with properties, values and AI categorisation set up, run
`../ios/scripts/seed-simulator-list.sh`. It seeds the shared local backend, so the list shows here too.
Delete the list when you finish.

## Home noticeboard

Home shows the same live board as the iOS app and the web: the morning briefing, meals,
shared notes, and email, spending and posted notices. A card opens a sheet with the rest of
it. Notes can be added and edited, and any card can be archived for the household after a
confirmation. The app cannot bring an archived card back. A card kind this version does not know is left
out.

The server works out today, overdue and later today when the query runs, so `HomeViewModel`
asks again each minute and on return to the app.

A spending card's **Open Spending** opens the web Budget in a Custom Tab of the phone's
default browser, which uses the sign-in already there. Android has no native Spending screen.

Widgets open the app with a `DomaLink`: `doma://home`, `doma://home/<board item id>` or
`doma://lists/<id>`. A widget can be ahead of the app's own board, so a card that is not there
yet gets 10 seconds to arrive, counted afresh after an open note closes, before Home says it is
gone, or that the phone is offline. The server sends the widgets no signal when a note or card
changes, so saving one and leaving the app each refresh them. The links are explicit intents to
`MainActivity`, not registered with Android, so other apps and `adb shell am start` need the
component name.

`packages/convex/fixtures/noticeTextCases.json` holds the posted-notice formatting cases that
the server and both apps are tested against.

## Lists

Screens follow Convex queries through `followLiveQuery`, which subscribes again
after a failure. A subscription outlives the hourly device token: the Convex
client asks for a new one when it expires or the connection drops. Once a list
has loaded, a lost connection leaves it on screen with an offline line.

`Saves` sends changes one at a time, in the order they were made, and
reports each failure. `HeldCompletions` shows a tick at once and holds it until
the live list confirms it, and `HeldOrder` does the same for a dragged order.
A dragged order of items also outlives its screen.
Press and hold a row to drag it; TalkBack offers **Move up** and **Move down**
instead. Dragging uses the `sh.calvin.reorderable` library.

**Group by**, in the list's settings, groups active items by any property set up on the web and is
saved for that person, as on iOS and the web. `groupedBy` is a port of the web's `grouping.ts`, with
its cases in `ListItemGroupingTest`. Items are dragged only in manual order. `HeldGrouping` shows a
choice until the live query confirms it. **Auto categorise** has the server sort Unassigned items,
then groups by that property. It outlives the list's screen and does not go through `Saves`: the AI
can take several seconds, and a tick must not wait behind it. An item's property values cannot be changed here yet.

The server cannot bring back a deleted item, so `HeldDeletions` hides the item at
once and sends the deletion only when its Undo ends: the message times out, the
person ticks, moves, deletes, clears or categorises something else, or they leave the list or
the app. Rotating the phone keeps the offer. A failure message waits for the offer on
screen, though it can come before the next one. If Android ends the app before the deletion is sent, the
item stays.

The theme maps the generated `DomaColors` to Material 3. The fonts are the iOS
app's DM Sans and Merriweather, under the Open Font License in
`app/src/main/assets/fonts-OFL.txt`.

## Widget setup

Add the **Doma list** widget from the Android launcher. Its configuration flow
uses the native Google account prompt once, then presents only the Lists visible
to that Doma account. A signed-out widget, or one whose list has gone, opens the
same flow when tapped. Each widget instance stores an independent list selection and
an encrypted last successful snapshot. The rendered widget shows the list name,
active count, ordered active titles, and a compact freshness label; it is
resizable and scrollable. Tapping it opens the selected list in the app.

Add the **Doma Home** widget for the same board as the iOS Home widget: the next
event with its countdown, this week, a grocery list and the latest note. It
follows the Doma account signed in to the app and needs no configuration. Small
and medium layouts follow the widget's size; text scales with the phone's font
size and follows light and dark mode. Tapping a tile opens the calendar at that
time, or the list, note or noticeboard in the app.

The board redraws itself when the next event starts or ends. With **Alarms &
reminders** allowed for Doma (**Home widget timing** in the app's menu explains it and opens the setting), those
redraws land on time even when the phone is idle. Without it Android may delay
them by a couple of minutes; the countdown itself keeps ticking either way.

The native Google prompt requires the Android application's Google client to be
registered in the Clerk Dashboard before the first real-device sign-in. Keep
Clerk restricted to approved accounts; the app calls the non-transferable
sign-in flow and does not offer sign-up.

## Refresh

After the first configured list widget, or a placed Home widget, the app registers its encrypted
installation ID and current FCM token with Convex. An opaque FCM invalidation
refreshes all configured snapshots and the Home board; a 15-minute WorkManager job is the fallback
when delivery is delayed. Neither message contains list content or an
identifier. A refresh requested while one is running queues one more refresh, so
the widget always ends on the latest state. The last successful encrypted
snapshot remains visible, with its age, while an ordinary refresh fails.

## Authentication

Clerk is used only to sign in. `DomaAccount` then links a
[device login](../../docs/auth.md#device-login) with a Clerk `convex` token and
ends the Clerk session, so the widget keeps refreshing past Clerk's 7-day limit.
`DomaDeviceLogin` (a port of the iOS `DomaDeviceLogin`) swaps the stored secret
for an hour-long Convex token, one exchange at a time, and forgets the login only
when the server rejects it. `DomaDeviceConvexAuthProvider` hands those tokens to
the Convex client. Only an ended login clears that client: being offline when a
token runs out leaves it alone, so it recovers with the connection. The secret lives in an app-private file encrypted with an
Android Keystore key, excluded from backups and device transfers, and never
reaches a log or an error.

Sign out from the Doma app. It clears the device login, the widgets' lists and
the Firebase token at once, even offline, then revokes the device login and
unregisters the widget device on the server as far as the network allows. A
rejected device login clears the phone the same way. A refresh already running
when the login ends saves nothing. If the phone cannot read its stored login, it
keeps the last list rather than signing out; Sign out resets it.

## Signed release

Updates install over the previous build only when signed with the same key.
Create the key once:

```sh
scripts/create-release-key.sh
```

It copies a generated password to the clipboard and waits while you save it as
`ANDROID_RELEASE_PASSWORD` in [1Password](../../docs/agents/commands.md#local-secrets).
Then it writes the key outside the repository, adds its path and alias to
`local.properties`, and prints the SHA-1 and SHA-256 fingerprints. Keep a copy of the key
in 1Password too: without both, no later build installs over the app. Register
the fingerprints as in [Android widget Firebase delivery](../../docs/deployment.md#android-widget-firebase-delivery),
then build:

```sh
scripts/release-apk.sh
```

The script runs the unit tests and uses minutes since 2026-01-01 UTC as the
version code, so each build installs over the last and keeps the sign-in and the
widgets. It uses the backend in `local.properties`, normally production, so a change in `packages/convex` reaches
the phone when it is merged, without a new build. If `domaBudgetUrl` is set, it must end in `/budget` and load, or the script stops.

### Install over Wi-Fi

On the phone, turn on **Developer options → Wireless debugging**, then:

```sh
scripts/install-phone.sh
```

It finds the phone, installs over the current app and prints the installed version.
A computer needs pairing once. Open **Pair device with pairing code** on the phone,
ask the owner for the code and run `adb pair <pairing address> <code>`. The phone
shows the address. If `adb` says "No route to host" while the phone answers a ping,
macOS is blocking the running adb server: start your own with
`ANDROID_ADB_SERVER_PORT=5038`, as the script does.

## Shared List roles

The active-item title color and marker-to-title gap use committed Kotlin output from `packages/tokens/generated/android`, included by the Gradle Kotlin source sets. Gradle does not run Node or regenerate tokens. Use `pnpm --filter @repo/tokens generate` from the repository root after changing canonical token sources, and commit the outputs together. The Home widget takes its light and dark colors from the generated `DomaColors` pairs, the same values iOS uses.

## Widget development gotchas

- Use `SizeMode.Exact` when a layout depends on the widget's real size: under `SizeMode.Responsive`, `LocalSize` reports the nominal size bucket.
- Glance unit tests need `setContext(RuntimeEnvironment.getApplication())`, or rendering fails with "No default context".
- Match short numbers with `hasTextEqualTo`; `hasText("8")` also matches clock times such as `8:30`.
- After a Gradle build, check the APK's timestamp before installing it on an emulator, so a filtered build log cannot hide a stale install.
- Run adb scripts under `bash`: zsh does not split a variable such as `ADB="adb -s emulator-5554"` into words.
- To test with the app closed, use `kill_app` from `scripts/emulator-helpers.sh`. `am kill` spares an app with a placed widget.
- `agent-device` swaps in an invisible keyboard. To see a form above the real one, set `show_ime_with_hard_keyboard` to 1 and `ime set` Gboard, then restore both.

## Checks

Run what CI runs, from anywhere in the repository; `pnpm gate` skips Android:

```sh
pnpm -w gate:android
```

`ScreenRendersTest` draws each screen to `app/build/renders/*.png`, with the open list and the
noticeboard also in dark and large text, and the open list in landscape. Look at them after changing a screen, and add new screens
to it. They leave out the status bar and the keyboard, and show no motion. A sheet or dialog
is drawn without the screen behind it, so judge its width on the emulator.

Glance tests cover saved/unavailable content, continuation and the Home board's layouts and links; board tests cover tile choice and redraw times; repository/state tests distinguish transient failure from unavailable access. Debug builds add a **Doma Home demo** widget that draws the real board from placeholder events, for checking layouts on an emulator. These tests do not establish launcher/TalkBack behavior or encrypted keystore persistence on a device.

## Matching iOS

The two apps stay in step. Before building or restyling a screen, read its view in `apps/ios/Doma` along with
`DomaFont.swift` and `DomaHeaderedSheet.swift`, and take from them:

- which content and states show, such as completed items
- text sizes, row heights and padding, reading 1 pt as 1 dp or 1 sp
- wording
- what a control shows before it is tapped: its current choice, and that it opens more choices

Controls and motion follow Material 3 instead: system back, snackbars and dialogs. A form
that is a sheet on iOS is a `DomaSheet` here, which slides away before it leaves the screen;
dialogs are for confirmations and a single field. Where a Material default size
differs from iOS, as `LargeTopAppBar`'s fixed height does, use the iOS size.

## Review standards

- Compare each changed screen with its iOS view and its render, under
  [Matching iOS](#matching-ios). Report a difference the change does not explain.
- Screens under the dark header use `DomaScreen`. Colours come from `MaterialTheme` or
  `DomaColors`, and text styles from `DomaTheme`.
- A link that leaves the app has a test that taps it and checks the address it opens.
- Live queries go through `followLiveQuery`. Changes go through `Saves`, so they land in
  order and a failure is reported.
- An optimistic value stays until the live query confirms it or a short timeout ends, not just until the save returns.
- Only an ended login passes `null` to the Convex client's `onIdToken`: it signs the client
  out for good.
- State that must survive a rotation, such as an undo offer or an unread failure, lives in
  a view model or the application, not in the screen.
- Work that can finish after its screen closes, such as an AI run, is held by the application. It
  checks that the same person is signed in before it sends or reports anything.
- A test whose result depends on the time of day uses a fixed instant and time zone. CI runs at any hour.
- Messages share one snackbar. A new one waits for an unread failure or a deletion's undo, and may
  replace a tick's undo or a report.
