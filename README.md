# Margin & Mustard

*From pasture to profit. Keep four departments moving, and your conscience off the balance sheet.*

A dry corporate satire and supply-chain management game for Android. You run four divisions that share one bank
account: **The Land** grows feed and cattle, **The Factory** turns them into patties, **The Counter** sells them,
and **The Boardroom** asks why there were not more. Red policies buy time at a price. The price is written down in
a second ledger, which you are shown at the end.

| | | | |
|---|---|---|---|
| ![Title](docs/screenshots/title.jpg) | ![The Land](docs/screenshots/land.jpg) | ![The Factory](docs/screenshots/factory.jpg) | ![The Counter](docs/screenshots/counter.jpg) |
| ![The Boardroom](docs/screenshots/boardroom.jpg) | ![A dilemma](docs/screenshots/dilemma.jpg) | ![Quarterly review](docs/screenshots/review.jpg) | ![The second ledger](docs/screenshots/second-ledger.jpg) |

## Download

Get the signed APK from the [latest release](../../releases/latest), or directly from
[`release/`](release/) in this repository, and open it on your phone. Android will ask you to allow installs from
your browser or file manager the first time.

## What is in it

- Real-time simulation with pause and 1×, 2× and 4× speed. You can still sign orders while paused.
- Four animated scenes drawn in code. They show the real herd, crops, line speed, queue, morale and profit history.
- 18 day orders, 12 capital works tracks of five levels, and 8 red policies.
- A quarterly board review with a grade, then a choice of one from three of 24 permanent resolutions.
- 35 dilemmas and 10 ambient incidents, triggered by how you run the place.
- Career (12 quarters, then a flotation) and Endless, under three charters: Family Concern, Limited Company and
  Hostile Takeover.
- 13 endings and 26 commendations. Records survive founding a new company.
- Tap trust, scrutiny or board pressure to see exactly what is moving it, and what moved it this quarter.
- Generated music and sound effects, haptics, a reduced-motion setting, a field guide and a first-quarter checklist.
- Fully offline. The only permission is `VIBRATE`. No ads, no accounts, no analytics.

Requires Android 7.0 (API 24) or newer with a reasonably current Android System WebView.

## iPhone and iPad

The same game runs on iOS 16 and newer from `ios/`: a small Swift app around the web files the Android app bundles.
It is not on the App Store. Install the `.ipa` with [SideStore](https://sidestore.io), AltStore or Sideloadly, which
sign it with your own Apple ID. With a free Apple ID the signature lasts 7 days, and SideStore and AltStore renew it.

The `iOS` workflow builds the `.ipa` on a GitHub Mac (artifact `margin-and-mustard-ipa`), checks it and plays the game in an iPhone
simulator. It has not been tried on a physical iPhone yet.

## Build

You need JDK 17 or newer (21 is what it is built with) and an Android SDK with `platforms;android-36` and
`build-tools;36.0.0`.

```sh
export ANDROID_HOME=/path/to/android-sdk
./gradlew assembleRelease      # app/build/outputs/apk/release/app-release.apk
./gradlew lintRelease
```

### Signing

The release key is never stored in this repository. Point the build at a properties file kept elsewhere:

```properties
# storeFile is relative to this file
storeFile=my-release.jks
storePassword=...
keyAlias=...
keyPassword=...
```

```sh
MM_SIGNING_PROPERTIES=/safe/place/signing.properties ./gradlew assembleRelease
# or: ./gradlew assembleRelease -PmmSigningProperties=/safe/place/signing.properties
# or: put an (ignored) signing.properties at the repository root
```

With none of these, the build says so and signs with the local debug key. Do not publish that APK.

### Releasing

Releases are signed offline. Copy the signed APK to `release/margin-and-mustard-<version>.apk`, write
`release/NOTES-<version>.md`, set `release/VERSION`, and push. The `Release` workflow attaches the file to a GitHub
release when that push lands on `main`, when a `v<version>` tag is pushed, when the repository is made public, or
when it is run by hand from the Actions tab.

## Test

```sh
npm test                       # simulation, save files and balance; plain Node 22, no packages to install
node tools/balance.mjs 12      # how the scripted players fare under each charter
node tools/smoke.mjs           # every screen in Chromium at five viewports; screenshots go to build/screenshots
node tools/apk-check.mjs path/to.apk   # plays the web layer extracted from a built APK
node tools/serve.mjs 8080      # play in a desktop browser; add ?debug=1 for window.__mm
```

The last browser tools need [Playwright](https://playwright.dev). Set `PLAYWRIGHT=/path/to/node_modules/playwright`
if it is not resolvable from here.

## Layout

```
app/src/main/java/…/        The Android shell: MainActivity, AssetServer (https origin), Bridge (haptics, save mirror, exit)
app/src/main/assets/www/    The game
  js/sim/                   Pure simulation: no DOM, seeded generator, state in and state out
  js/data/                  Balance numbers, orders, policies, resolutions, dilemmas, endings, copy
  js/render/                Canvas scenes and line icons
  js/ui/                    Head-up display, division pages, sheets, toasts
  js/audio.js               Generative score and effects
  js/persistence.js         Versioned saves, records and settings, mirrored to app storage by the shell
tests/                      node --test suites
tools/                      Bots, balance table, static server, browser checks, launcher icon export
```

There is no build step for the web layer: what is in `assets/www` is what ships.

## Originality and licences

Margin & Mustard is an original game by VeigaPunk, expanded from the author's own earlier browser version. All
illustrations are drawn in code and all audio is synthesised in code for this project. It is not affiliated with,
and does not depict, any real company, product or person. The code is under the [MIT licence](LICENSE).

It bundles two typefaces under the SIL Open Font License 1.1, with their licence texts in
`app/src/main/assets/www/fonts/`: Libre Caslon Text and Libre Franklin. The launcher ampersand is taken from Libre
Caslon Text Italic.
