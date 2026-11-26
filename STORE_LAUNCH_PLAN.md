# EinTest agent implementation plan

## Execution brief

Implement the unchecked tasks in this repository, starting with task 01. Work through each task’s normal user entry point, run its acceptance checks, fix regressions, and mark the task complete with the command or device result that proves it. Resume from the first unfinished dependency on subsequent runs. If an external account, device, or source blocks one check, record precisely what is outstanding and continue independent work. Preserve existing user changes in the working tree.

**Target.** Deliver a Berlin beta, then a free German–English release candidate for all 16 states on web, iOS, and Android. Use the current frontend, Cloudflare Worker, and D1. Use Capacitor to package the same learning engine on phones. Prepare store submissions for the owner. Production migrations, publishing, and store uploads are separate release actions requiring authorization.

## Task order

| Done | Task | Depends on |
|---|---|---|
| [x] | 01. Capture compatibility fixtures and exercise the production question selector | Start here |
| [x] | 02. Version progress and draft storage | 01 |
| [x] | 03. Deliver a strict Berlin exam from start to post-exam review | 02 |
| [x] | 04. Replace permanent mastery with scheduled recall | 02, 03 |
| [x] | 05. Implement backup restore and private device pairing | 02, 04 |
| [x] | 06. Rebuild and edit the Berlin catalogue reproducibly | 01 |
| [x] | 07. Expand all study flows to 16 states | 04, 06 |
| Device QA pending | 08. Add search, bookmarks, audio, glossary, and daily study | 04, 07 |
| Native compilation and device QA pending | 09. Package the app for iOS and Android and test device transfer | 05, 08 |
| Signed builds and beta pending | 10. Qualify release candidates and prepare the store handoff | 01–09 |

## Execution record

- **01–04.** `npm run check` passes with the legacy v1/v2 fixtures, production question draws, exam grading, one-time submission, and scheduled recall. The browser test submits a resumed exam, simulates a restart after recording it, and confirms that the result is counted once.
- **05.** The local Worker and disposable D1 pass `npm run test:api` with both API versions. The test verifies two-device merge, recovery codes, replay and expiry, revocation, deletion, and a 72,898-byte profile. Browser backup import is repeatable.
- **06–07.** Two runs of `npm run build:questions` produce identical files. The 460 answer keys were reconciled by answer text with the pinned BAMF Online-Testcenter dataset. The 310 previous IDs and correct-answer positions were preserved. All 43 illustrations are bundled and the browser suite decodes them offline. The browser also verifies Berlin → Bavaria → Berlin and the correct regional exam draw.
- **08–09.** Browser study flows and both Capacitor sync jobs pass. The Berlin beta and nationwide frontend packages were built locally. iOS compilation still requires accepting the local Xcode license. Gradle configured the Android project with a temporary JDK 21 and stopped because the Android API 36 SDK path is missing. Native voice, notification, and file-transfer checks are pending on devices.
- **10.** Listing copy, developer commands, preview captures, privacy and support pages, and the tester script are recorded in [the store handoff](STORE_RELEASE.md). Signed builds, store-account actions, and the production rollout depend on native verification and the owner’s accounts.

## 01. Establish the baseline

Run `npm run check` on Node 22 or newer. Inspect `app.js`, `progress-model.js`, `progress-store.js`, and the existing tests. The verified starting point on 26 November 2026 is 13 passing unit tests, 300 general questions, ten Berlin questions, and 13 question illustrations.

Use synthetic examples in `tests/` for the v1 localStorage payload, a v2 guest and named profile, the actual JSON export envelope, and a partially answered legacy mock. Extract the production question selector into a testable module used by both `app.js` and the verifier. Replace the independent random draw in `scripts/verify.mjs`. Include new frontend modules in the web offline cache and version that cache when its contents change.

**Pass when** repeated production draws contain 33 distinct questions in the 30+3 split, all existing checks pass, and the historical fixtures are readable before the migration. [Existing integrity checks](scripts/verify.mjs) · [Existing migration tests](tests/progress.test.mjs)

## 02. Make persistence safe to extend

Introduce versioned readers and writers for progress and quiz sessions in `progress-model.js`, `progress-store.js`, the localStorage migration, and `worker/index.js`. Preserve the original document before converting it. Carry forward IDs, lifetime totals, profile boundaries, reset generations, and history. Label older mock scores as guided. Restore in-progress legacy mocks under their original guided rules. Preserve old-client compatibility with a versioned API/storage boundary so a v2 cleaner cannot discard newer fields. Add D1 migrations if the schema changes.

**Pass when** migrating or importing the same fixture twice gives identical totals, a shared legacy snapshot imported from two devices counts once, and a stale offline client cannot resurrect a reset profile or remove newer data. Run the local D1 suite as well as the unit suite. [Progress model](progress-model.js) · [Migration entry point](scripts/migrate-localstorage.js) · [Worker](worker/index.js)

## 03. Build the first learner-visible change

Wire **Probeprüfung** on Home to a dedicated strict-exam flow in `app.js`, `index.html`, and `style.css`. Keep immediate bilingual feedback in regular practice. Give a new strict attempt a stable ID, selected state, ordered question IDs, editable choices, flags, current position, and an absolute 60-minute deadline. Allow skip, jump, flag, revisit, and answer changes. During the attempt show German questions and choices only, including to screen readers. Before early submission, show unanswered and flagged counts.

At submit or timeout, score the final choices once. Count blanks as zero in the exam and list them separately from answered mistakes. In one idempotent progress operation, store the attempt result and apply its final answered items. Reuse the attempt ID across crashes and retries. Show the learner’s answers, correct answers, and optional English explanations after grading.

**Pass when** an integration or browser test opens the real Home button, flags an unanswered question, revises an answer, reloads, and submits. Verify 16/33 fails, 17/33 passes, blank submissions score zero, elapsed time survives suspension, and restart during submission yields one history entry and one set of counters. Verify regular practice still reveals immediate feedback. [Current quiz implementation](app.js) · [Official exam format](https://www.gesetze-im-internet.de/einbtestv/__1.html)

## 04. Implement review that reacts to mistakes

Replace the “ever correct” mastery check in progress, weak-area selection, and Statistics. Store per-question review state, due date, and recent outcome separately from lifetime accuracy. Start with intervals of 1, 3, 7, and 14 days. A first success schedules the next day. Three successful *due* reviews on distinct days earn mastery. A mistake revokes mastery immediately, returns the item to today’s queue, and restarts the schedule. Treat previously seen legacy items as needing reassessment. Apply each final answered exam item once, and schedule no review for a blank.

**Pass when** a controlled-clock test covers an early replay, the three scheduled successes, a later lapse, and recovery. Show the resulting state in Home, weak areas, topic totals, and Statistics. Verify two devices merging offline answers in opposite delivery orders give the same recall state. Preserve the existing consecutive-correct-answer statistic.

## 05. Give learners a way to recover and transfer progress

Implement a restore action beside export. Read both the existing export envelope and the new version. Validate size, version, IDs, and profile boundaries before writing. Preview affected progress, save a local rollback copy, and make imports repeatable. Keep credentials out of exported learning data.

Add optional private device pairing to the Worker and settings. Use a high-entropy recovery credential, short-lived single-use pairing, and revocable device credentials. Implement profile deletion and keep guest study available offline. Treat the legacy nickname as a display label. Offer a deliberate transfer of progress held locally into a new private profile. Knowledge of an existing nickname must never grant control of the new profile.

**Pass when** a guest web export restores on a fresh installation, repeat import leaves counts stable, malformed input leaves the current profile intact, and two paired clients converge after offline practice. Cover invalid, expired, reused, and revoked credentials on local test data. Verify deletion survives stale sync. Exercise a plausible full profile against the Worker’s 256 KiB limit. [Progress store](progress-store.js) · [Local API tests](tests/api-integration.mjs)

## 06. Correct the content and make it reproducible

Add an `npm run build:questions` command that regenerates `questions.js` from pinned, attributable source data and versioned German and English edits. Inspect the current jq importer and override script. They expect external data and currently insert generic catalogue explanations. Record the source revision, catalogue date, official number, app ID, and image attribution. Preserve the existing 310 app IDs. Cross-check the correct **answer text** with BAMF’s online answer display because option order and question numbering differ. [Importer](scripts/build-questions.jq) · [Current overrides](scripts/apply-translations.mjs) · [BAMF online catalogue](https://oet.bamf.de/ords/oetut/f?p=514:1)

Start from upstream revision `27e16473b38c90d297eb9e0c06492a8080dec873`. Join `src/web/data/questions-core.json` with `src/web/public/data/translations/en.json` and the German and English files under `src/web/public/data/context/` by upstream question number. Use `src/catalogue/data/bamf-catalogue.json` for official cross-references. The seed has 460 records and 43 WebP image references. Preserve or explicitly map local image paths and answer positions. For example, the correct answer to local question 1 is A and the same text is D upstream. Add a regression test for that mapping, including the English choices. Make the ordinary build offline and deterministic. Fetch refreshed data separately, validate its checksum and changes, and retain the last reviewed snapshot if the refresh fails. [Pinned question data](https://github.com/leben-in-deutschland/leben-in-deutschland-app/tree/27e16473b38c90d297eb9e0c06492a8080dec873/src/web/data) · [Pinned catalogue metadata](https://github.com/leben-in-deutschland/leben-in-deutschland-app/tree/27e16473b38c90d297eb9e0c06492a8080dec873/src/catalogue)

Edit the question, choices, and explanation together. Fix the ten boilerplate explanations, Q178’s translation of parliamentary scrutiny, Q210’s self-answering English prompt, and BE-1’s explanation of how to recognise the Berlin bear. Review the remaining items for the same issues. Give image questions neutral, meaningful accessible descriptions. Add a source and a question-specific error-report action. The agent owns the edits and source checks. Record genuinely unresolved items by ID for editorial review.

**Pass when** two consecutive builds from the pinned inputs produce byte-identical output, all 310 existing items have reviewed bilingual fields, every image resolves offline, every keyed answer has a checked source, and the verifier rejects boilerplate and orphaned overrides.

## 07. Add the other 150 state questions

Extend the importer, progress ID validation, state selector, quiz pools, themes, statistics, sessions, backups, offline images, and integrity checks. Replace the Berlin-only startup assertion in `app.js` and ID filter in `progress-model.js`. Derive every learning flow from the selected state’s pool. Existing users start in Berlin. Preserve general progress when switching states and state progress when switching back. Run the same content checks from 06 on the new material.

**Pass when** the full bank has 460 distinct items. For each of the 16 states, verify exactly 300 general and ten relevant state questions, mocks with 30+3, and no questions from another state in practice, search, due reviews, or filtered bookmarks. Exercise Berlin → another state → Berlin, including history, restore, and offline resume.

## 08. Add the daily study tools

Implement bilingual catalogue search by text and official question number, bookmarks independent of answer correctness, topic and review-status filters, and a **Due today** entry point. Let learners set an exam date and a daily question goal. Build each session from due items and unseen items within the selected state. Display recent strict-mock results and a day-based study streak separately from consecutive correct answers.

Add German read-aloud to practice and post-exam review, a reviewed glossary linked from explanations, and opt-in local reminders in the phone apps. Opening a reminder should open today’s queue. Persist personal preferences and bookmarks across restarts and include portable learning data in backup/restore.

**Pass when** a learner can find a question in English, bookmark a correct guess, retrieve it offline, hear the German text where a device voice is available, and finish a daily queue. Test zero due items, an expired study date, timezone/daylight-saving changes, denied notification permission, and unavailable speech voices. Run keyboard and accessibility checks on the core flows.

## 09. Package the same app for both stores

Add Capacitor, an allowlisted frontend build directory, locked dependencies, and the two native projects. Add `npm run build:mobile` and `npm run mobile:sync`. Bundle frontend code, catalogues, fonts if used, and images for a fresh offline launch. Configure the API per build and allow the verified app origins in the Worker. The current hostname rule can send a native webview running on localhost to the development server. Run service-worker registration and browser installation prompts only in the PWA. Connect native file sharing and import, audio, and reminders to the existing learner flows. [API configuration](sync-config.js) · [Allowed origins](wrangler.jsonc) · [Capacitor setup](https://capacitorjs.com/docs/getting-started)

**Pass when** both new npm scripts work from a clean install, Android produces a debug build, and the generated iOS project builds for a simulator using the installed Xcode toolchain. Use the platform project’s actual Gradle wrapper and Xcode workspace or project and scheme. Verify a fresh offline exam with images, app backgrounding, large text, Android Back, and web-export-to-phone restore. Identify simulator results and physical-device results separately.

## 10. Prepare the release handoff

Build release candidates from the tested revision. Prepare German and English store descriptions, screenshots from the actual builds, app icons, support and privacy pages, an accurate description of optional cloud data and deletion, content ratings, and reviewer instructions for the offline exam and recovery flows. Identify the app as an independent learning tool and link to BAMF. Check store requirements at execution time. For a qualifying personal Play account, account for 12 continuously opted-in testers for 14 days before applying for production access. [Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/) · [Apple SDK requirements](https://developer.apple.com/news/upcoming-requirements/) · [Google target API](https://support.google.com/googleplay/android-developer/answer/11926878) · [Play testing rule](https://support.google.com/googleplay/android-developer/answer/14151465) · [Government information policy](https://support.google.com/googleplay/android-developer/answer/9514050)

**Pass when** the handoff records the tested revision, build commands and artifacts, catalogue version, test results, and any outstanding signing, physical-device, tester, or account steps. Give testers from Berlin and another state a script covering one strict mock, a missed answer, its scheduled return, and recovery on a second device. For rollout, ship the compatible backend first, check old-client sync, then release the clients and monitor scoring and migration failures.

## Commands for the executing agent

Run these from the repository root using Node 22 or newer. Install locked dependencies with `npm ci` when setting up a clean checkout.

| Check | Command |
|---|---|
| Existing integrity and regression suite | `npm run check` |
| Browser flow | `npm run serve`, then exercise the app at `http://localhost:4173` |
| Local D1 setup | `npm run db:local` |
| Local Worker | In a separate terminal, `npm run dev:api` |
| Worker integration with the local Worker running | `node tests/api-integration.mjs http://127.0.0.1:8787` |
| Catalogue reproducibility after 06 adds the script | Run `npm run build:questions` twice and compare the generated outputs |
| Native build and sync after 09 adds the scripts | `npm run build:mobile`, then `npm run mobile:sync` |

Keep each finished task usable through the app and include its regression tests in the normal suite. Record the exact remaining check if a task is only partly verified. Personal vocabulary decks, additional translation languages, and appointment availability are follow-ups after the first public release.
