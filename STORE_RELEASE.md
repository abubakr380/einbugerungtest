# EinTest store handoff

## What this checkout contains

This checkout contains the nationwide app and both native projects. The Berlin beta build contains 310 questions and the nationwide build contains 460. Berlin remains the default. The release work reuses the existing GitHub Pages frontend and Cloudflare Worker. Capacitor bundles the learning engine and local question assets for both phones.

The permanent bundle and application ID proposed for both stores is `io.github.abubakr380.eintest`. Confirm that name when creating the store records.

## Verification on 26 November 2026

| Area | Result |
|---|---|
| Learning app | 24 Node tests passed. Browser checks cover old progress, strict exam resume and timeout, once-only scoring, state switching, study, JSON restore, and offline images. |
| Local cloud sync | Both API suites passed on local D1. A two-device profile merged after offline activity. Expired and reused codes, revoked devices, and stale writes after reset or deletion were rejected where applicable. The browser also created, paired, and deleted a disposable profile through the actual settings screen. |
| Catalogue | 460 question IDs mapped to the 7 May 2025 BAMF catalogue. Answer text was checked with the pinned BAMF Online-Testcenter dataset. Two consecutive builds produced identical files. |
| Packaged frontend | `npm run build:mobile` and `npm run mobile:sync` succeeded for both platforms. A clean checkout also passed the default build and sync. The Berlin beta frontend passed a browser mock. |
| iOS simulator | Xcode exited before compilation because its local license is unaccepted. Review the license in Terminal with `sudo xcodebuild -license`, then rerun the simulator build below. |
| Android | Temurin 21 ran Gradle 8.14.3 and configured both Android projects. Compilation stopped at “SDK location not found.” Install Android API 36 and set `ANDROID_HOME` or `sdk.dir`, then rerun the Gradle commands below. |
| Stores | Device tests, signing, TestFlight and Play testing, submissions, and production rollout are pending. |

Review the packaged frontend using the [Home preview](dist/release-preview/01-home.png), [mock preview](dist/release-preview/03-mock.png), and [results preview](dist/release-preview/04-results.png). These captures came from Chrome at phone dimensions. Capture store assets on the qualified native builds.

## Verify and build

Use Node 22 or newer and start the local static server and local Worker in separate terminals.

```sh
npm ci
npm run build:questions
npm run check
npm run db:local
npm run dev:api
```

```sh
npm run serve
npm run test:api
npm run test:browser
```

Build the Berlin beta with `npm run build:mobile -- --berlin-beta` followed by `npm run mobile:sync`. Build the nationwide version with `npm run build:mobile` and the same sync command. For connected beta tests, set `EINTEST_MOBILE_API` to an HTTPS Worker with the v3 migration applied. Each native installation starts with its own local storage.

### iOS

Open `ios/App/App.xcodeproj`. Use the `App` scheme and your Apple team for signing. The simulator check uses the command below.

```sh
xcodebuild -project ios/App/App.xcodeproj -scheme App \
  -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

For TestFlight, archive the signed build and use the App Store Connect distribution workflow. Supply the privacy information, support and privacy URLs, and EU trader status for German distribution. Recheck the accepted Xcode and SDK versions when submitting. [Apple SDK requirements](https://developer.apple.com/news/upcoming-requirements/) · [App Review guidelines](https://developer.apple.com/app-store/review/guidelines/) · [EU trader information](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements)

### Android

Set `JAVA_HOME` to a JDK 21 installation. This run used the temporary Temurin installation at `/private/tmp/eintest-jdk21/Contents/Home`. Install the Android SDK platform for API 36 and configure its path. The project targets API 36. Configure signing in Android Studio or through your local release configuration. [Android SDK setup](https://developer.android.com/studio/install)

```sh
cd android
./gradlew :app:assembleDebug
./gradlew :app:bundleRelease
```

Create the Play Console app record and use the closed track. A personal developer account opened after 13 November 2023 generally needs at least 12 testers opted in continuously for 14 days before applying for production access. Complete Data Safety, age/content rating, app access, and the independence statement for government information. [Google target API](https://support.google.com/googleplay/android-developer/answer/11926878) · [Closed testing](https://support.google.com/googleplay/android-developer/answer/14151465) · [Government information](https://support.google.com/googleplay/android-developer/answer/9514050)

## Device test script

1. Ask one Berlin learner and one learner from another state to install clean builds, enable airplane mode, and choose their state. Check that the selected state has exactly ten local questions, images open, and study uses the 310-question pool.
2. Start a mock, skip and flag a question, return and change a choice, then close and reopen the app. Check that the deadline stays fixed and the selected answers and flags return. Submit, repeat after a timeout, and inspect the distinct correct, wrong, and blank review sections.
3. Give one incorrect answer in practice. Check that it is due today and that the explanation helps the learner explain the choice. Try a keyboard or screen reader, large text, German audio, and permissions declined for notifications. Open a reminder and check that it leads to the daily session.
4. Export progress to the device’s share sheet and import it on the other platform. Pair both devices with a disposable private profile, answer different questions offline, then reconnect. Confirm both answer counts survive. Revoke a device and delete the test profile. Check that the revoked device cannot recreate the cloud data.
5. Capture the finished build on iOS and Android at the required store sizes. Use the exam, answer review, and daily-study views. Preview files captured from a browser are available for layout review.

## Listing copy

**German title**

EinTest Einbürgerungstest

**German subtitle and short description**

- Üben, wiederholen, prüfen
- Alle 16 Bundesländer, Probeprüfung und Lernplan. Kostenlos und offline.

**German full description**

Wähle dein Bundesland und übe die 310 Fragen, die für deinen Einbürgerungstest relevant sind. Du kannst deutsche Fragen mit englischen Übersetzungen und Erklärungen lernen, einzelne Fragen suchen und für später merken.

In der Probeprüfung hast du 60 Minuten für 33 Fragen. Überspringe Fragen, markiere sie und ändere deine Antworten vor der Abgabe. Danach siehst du die Lösungen und Erklärungen. Dein Lernplan zeigt dir, welche Fragen fällig sind.

Der Fragenkatalog und die Probeprüfung funktionieren offline. Ein Profil ist optional. Du kannst deinen Lernstand als Datei sichern oder mit einem privaten Profil auf mehreren Geräten nutzen.

EinTest ist eine unabhängige Lern-App. Sie ist kein Angebot einer Behörde. Fragenkatalog und Informationen zur Prüfung veröffentlicht das BAMF.

**English title**

EinTest Citizenship Test

**English subtitle and short description**

- German citizenship practice
- Practice for all 16 states, take timed mocks, and review offline.

**English full description**

Choose a German state to study its 310 relevant citizenship test questions. Read the original German with optional English study help. Search for a term or question number and bookmark questions you want to revisit.

Simulate the exam with 33 questions and a 60-minute deadline. Skip, flag, and revise answers. See your score and explanations after submission. The daily plan brings questions back for review.

The catalogue and mock exams work offline. Export and restore a backup, or enable optional private sync to move your progress between devices.

EinTest is an independent study app. The official question catalogue and exam information are available from the Federal Office for Migration and Refugees.

For both store descriptions, include the [official BAMF catalogue](https://oet.bamf.de/ords/oetut/f?p=514:1) and the [official test overview](https://www.bamf.de/DE/Themen/Integration/ZugewanderteTeilnehmende/Einbuergerung/einbuergerung-node.html).

## Review notes and disclosures

- Reviewers can launch, study, and complete a mock in airplane mode with guest access. Select **Probeprüfung** from Home. The **Statistik** tab contains backup restore, optional pairing, and deletion. German audio requires an installed German voice.
- The app uses optional Cloudflare storage for learning progress, preferences, a display label when supplied, and random profile/device identifiers. It uses no advertising or analytics. Check that the published policy identifies the responsible publisher and verified support details. Publish the [support](support.html) and [privacy and deletion](privacy.html) pages before submitting their public URLs. For the deletion URL, use the public privacy page and test recovery-code deletion through the web app. Answer the platform age-rating forms from the actual catalogue. It includes historical facts about Nazism and civic and social topics.
- The runtime build and the pre-existing Wrangler toolchain are separate. For the worktree based on `d018bbe`, `npm audit --omit=dev` reported zero advisories. The full audit reported four high-severity findings on the development dependency path `wrangler@4.131.1 → miniflare@5.20260911.0-alpha → sharp@0.35.4 / undici@7.29.0`. The working `package-lock.json` has SHA-256 `551b8aa5436cdeff813952c669df8c9ee697cfc45c7c9bd979eb8a68392b0850`. npm lists Wrangler 4.168.0 as the parent upgrade. [sharp advisory](https://github.com/advisories/GHSA-wq5f-xc86-pv6w) · [undici advisory](https://github.com/advisories/GHSA-4w7w-5xrc-9h26)

## Release order

Deploy the additive D1 migration and compatible Worker first, then verify both old nickname sync and new private sync against staging. Publish the tested web revision and build the signed clients after the device tests and beta feedback are clear. Keep the legacy endpoint active for earlier clients during rollout. Activate the store listings after reviewing crash, grading, and migration feedback from the beta.
