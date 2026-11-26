# EinTest

EinTest prepares learners for the German naturalisation test. Choose one of 16 states to study 300 general and ten state questions. Practice includes optional English translations, explanations, bookmarks, search, a glossary, and a daily review queue. The German-only mock scores 33 questions after submission or the 60-minute deadline. Guest study works offline.

The current public deployment is [EinTest on GitHub Pages](https://abubakr380.github.io/einbugerungtest/). The release candidate and its verification state are recorded in [the store handoff](STORE_RELEASE.md).

## Run locally

Use Node 22 or newer and Python 3.

```sh
npm ci
npm run serve
```

Open [the local app](http://127.0.0.1:4173). For private sync, run `npm run db:local`, then `npm run dev:api` in a separate terminal. Both commands use local D1. The browser on localhost talks to the local Worker on port 8787.

## Verify the app

```sh
npm run check
npm run test:api
npm run test:browser
```

The first command verifies the generated catalogue, precache files, real exam selection for all 16 states, and unit tests. Run the API suite with the local Worker running. Run the browser suite with the local web server running. Set `EINTEST_CHROME` to a Chromium executable if Chrome is installed somewhere other than the macOS default path.

Run `EINTEST_TEST_PRIVATE=1 npm run test:browser` with both local servers running to exercise creating, pairing, and deleting a disposable private profile in the browser.

## Progress and compatibility

The active frontend stores v3 learning progress under `eintest_progress_v3` keys. It reads legacy v1 and v2 progress and leaves those keys available. Earlier lifetime totals and exam results carry forward. Old exams are labelled as guided. Previously seen questions are due for reassessment because earlier profiles did not record review dates. A wrong answer sends the question back to review. After the first success, three correctly answered reviews on their due days or later earn mastery.

Guest progress stays local. A v3 private profile uses device credentials and an optional label. It can copy the local progress the learner selects. Existing nickname profiles stay separately accessible on the original device, with a manual read of their old cloud snapshot. The Worker’s legacy endpoint continues serving v2 clients. A new private profile uses separate tables and a separate API.

JSON backups include learning progress, settings, and bookmarks. They can be merged into a compatible local or private profile. Import keeps a pre-import copy. The app excludes credentials and unfinished quizzes from backups. A new native install uses its own storage. Transfer existing browser progress by importing its backup or joining its private profile with a pairing or recovery code. [Support](support.html) · [Privacy and deletion](privacy.html)

## Rebuild the question bank

```sh
npm run build:questions
```

This offline command generates `questions.js` and `catalogue-assets.js` from the pinned [question snapshot](scripts/question-source.json), [editorial changes](scripts/question-edits.json), and [image descriptions](scripts/question-image-alt.json). The generated items retain the app IDs used by saved progress and include official numbers and source pages. The checked answer is compared by text after reordering the choices.

To inspect a source update, extract the recorded upstream revision to a temporary directory, download the pinned independent OET answer data, and run the importer with an output outside the working snapshot.

```sh
python3 scripts/import-question-source.py --upstream /path/to/extracted-upstream \
  --oet /path/to/questions.json --output /tmp/eintest-question-candidate.json
```

Compare changes before replacing the snapshot. Update the official number mapping and source pins when the catalogue changes. Copy any new illustrations, check their credits, verify the bilingual questions and answer alignment, then regenerate, run `npm run check`, and increment the service-worker cache version. [BAMF catalogue](https://oet.bamf.de/ords/oetut/f?p=514:1) · [Data and image attribution](ATTRIBUTION.txt)

## Build mobile packages

```sh
npm run build:mobile
npm run mobile:sync
```

Run `npm run build:mobile -- --berlin-beta` before syncing to package only the Berlin study pool. The default package covers all 16 states. The build bundles the catalogue, assets, and native plugin bridge in `dist/mobile`. Set `EINTEST_MOBILE_API` to an HTTPS Worker origin for a staging build. Otherwise it uses the public Worker configured in `sync-config.js`. The PWA and its cache remain separate from the native projects.

Open the iOS project at `ios/App/App.xcodeproj` and use the `App` scheme. The Android Gradle project is under `android/`. Build and sign with your Apple and Google developer identities. Update the bundle identifier before creating either listing if you want to use a different permanent ID. [Build and launch steps](STORE_RELEASE.md)
