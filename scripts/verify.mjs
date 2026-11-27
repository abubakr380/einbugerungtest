import { existsSync, readFileSync } from "node:fs";
import { QUESTIONS } from "../questions.js";
import { questionState, selectExam, STATES, studyPool, validQuestionId } from "../quiz-model.js";
import { t } from "../i18n.js";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const serviceWorker = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const catalogueAssets = readFileSync(new URL("../catalogue-assets.js", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
const root = new URL("../", import.meta.url);
const failures = [];

for (const name of ["index.html", "support.html", "privacy.html"]) {
  const markup = readFileSync(new URL(name, root), "utf8");
  const keys = [...markup.matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g)].map(([, key]) => key);
  const missing = keys.filter(key => t(key) === key);
  if (missing.length) failures.push(`Missing translations in ${name}: ${missing.join(", ")}`);
}

const ids = [...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]);
const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
if (duplicateIds.length) failures.push(`Duplicate HTML ids: ${[...new Set(duplicateIds)].join(", ")}`);

const appIdReferences = [...app.matchAll(/\$\("#([A-Za-z0-9_-]+)/g)].map((match) => match[1]);
const missingIds = [...new Set(appIdReferences.filter((id) => !ids.includes(id)))];
if (missingIds.length) failures.push(`Missing HTML ids referenced by app.js: ${missingIds.join(", ")}`);

const requiredQuestionKeys = ["num", "officialNumber", "source", "state", "question", "a", "b", "c", "d", "solution", "image", "category", "context", "en"];
const general = QUESTIONS.filter(question => !questionState(question));
const regional = QUESTIONS.filter(questionState);
const themeCounts = general.reduce((counts, question) => counts.set(question.category, (counts.get(question.category) || 0) + 1), new Map());
if (QUESTIONS.length !== 460 || general.length !== 300 || regional.length !== 160) failures.push("Question split is not 300 general + 160 regional.");
if (new Set(QUESTIONS.map(question => question.num)).size !== 460 || QUESTIONS.some(question => !validQuestionId(question.num))) failures.push("Question IDs are invalid or duplicated.");
if (QUESTIONS.some((question) => requiredQuestionKeys.some((key) => !(key in question)))) failures.push("At least one question is missing a required key.");
if (QUESTIONS.some((question) => !["a", "b", "c", "d"].includes(question.solution))) failures.push("At least one solution key is invalid.");
const undersizedThemes = [...themeCounts].filter(([, count]) => count < 5);
if (undersizedThemes.length) failures.push(`Themes with fewer than five questions: ${undersizedThemes.map(([theme, count]) => `${theme} (${count})`).join(', ')}`);
const retiredThemes = ['General', 'History & Geography', 'Law & Governance', 'Press Freedom', 'Assembly & Protests'];
if (retiredThemes.some(theme => themeCounts.has(theme))) failures.push("At least one retired combined or undersized theme remains.");
for (const question of QUESTIONS) {
  for (const key of ['question', 'a', 'b', 'c', 'd', 'context']) {
    const en = question.en?.[key]?.trim();
    if (!en) failures.push(`Missing English ${key} for ${question.num}`);
    else if (en === question[key].trim() && ["question", "context"].includes(key)) failures.push(`German copied into English ${key} for ${question.num}`);
  }
  if (!/^[A-Za-z &]+$/.test(question.category)) failures.push(`Invalid theme: ${question.num} ${question.category}`);
}
if (QUESTIONS.some((question) => question.image && !existsSync(new URL(`../${question.image}`, import.meta.url)))) failures.push("At least one local question image is missing.");

for (const state of Object.keys(STATES)) {
  const pool = studyPool(QUESTIONS, state);
  if (pool.length !== 310 || pool.filter(question => questionState(question) === state).length !== 10) {
    failures.push(`Unexpected study pool for ${state}.`);
  }
  for (let run = 0; run < 32; run++) {
    const mock = selectExam(QUESTIONS, state);
    if (new Set(mock.map(question => question.num)).size !== 33 ||
      mock.filter(question => questionState(question) === state).length !== 3 ||
      mock.filter(question => !questionState(question)).length !== 30) {
      failures.push(`Mock exam selection invariant failed for ${state}.`);
      break;
    }
  }
}

const cachedPaths = [...new Set([...(serviceWorker + catalogueAssets).matchAll(/"\.\/(.*?)"/g)]
  .map(match => match[1]).filter(Boolean))];
const missingCachedFiles = cachedPaths.filter((path) => !existsSync(new URL(`../${path}`, import.meta.url)));
if (missingCachedFiles.length) failures.push(`Missing service-worker assets: ${missingCachedFiles.join(", ")}`);
if (!manifest.icons?.length || manifest.display !== "standalone" || manifest.start_url !== "./") failures.push("Manifest installability fields are incomplete.");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({
    questions: QUESTIONS.length,
    general: general.length,
    regional: regional.length,
    states: Object.keys(STATES).length,
    themes: Object.fromEntries(themeCounts),
    localQuestionImages: QUESTIONS.filter((question) => question.image).length,
    htmlIds: ids.length,
    appIdReferences: new Set(appIdReferences).size,
    cachedAssets: cachedPaths.length,
    manifestIcons: manifest.icons.length
  }, null, 2));
}
