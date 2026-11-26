import { cleanDocument, cleanProgress, emptyDocument, mergeDocuments, summarize } from "./progress-model.js";
import { DEFAULT_STATE, STATES, validQuestionId } from "./quiz-model.js";

export const MAX_PROFILE_BYTES = 256 * 1024;
const DAY = 86_400_000;
const INTERVALS = [1, 3, 7, 14];
const object = value => Boolean(value && typeof value === "object" && !Array.isArray(value));
const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
const validTime = value => integer(value, 0, 8_640_000_000_000_000);
const validDay = value => integer(value, 0, 100_000_000);
const validId = value => typeof value === "string" && /^[a-f0-9-]{36}$/.test(value);
const validCount = value => integer(value, 0, 1_000_000_000);
const fields = { state: value => Object.hasOwn(STATES, value), goal: value => integer(value, 1, 100),
  examDate: value => value === "" || (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value) };

export function localDay(timestamp = Date.now()) {
  const date = new Date(timestamp);
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY);
}

export function emptyLearning(generation = 0, legacy = emptyDocument()) {
  return { version: 3, generation, legacy, devices: {}, reviews: {}, exams: {}, bookmarks: {}, settings: {}, days: [] };
}

function dictionary(value, keyIsValid, clean) {
  if (!object(value)) throw new Error("Ungültiges Fortschrittsformat.");
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, entry]) => {
    if (!keyIsValid(key) || !object(entry)) throw new Error("Ungültiger Fortschrittseintrag.");
    return [key, clean(entry, key)];
  }));
}

function check(condition) {
  if (!condition) throw new Error("Ungültiger Fortschrittseintrag.");
}

export function cleanLearning(value) {
  if (value?.version === 2) {
    const legacy = cleanDocument(value);
    return emptyLearning(legacy.generation, legacy);
  }
  check(value?.version === 3 && integer(value.generation, 0, 1e9));
  const devices = dictionary(value.devices, validId, ({ correct, wrong, current, best, at }) => {
    check([correct, wrong, current, best].every(validCount) && current <= best && validTime(at));
    return { correct, wrong, current, best, at };
  });
  check(Object.keys(devices).length <= 100);
  const reviews = dictionary(value.reviews, validQuestionId, ({ stage, due, at, wrong }) => {
    check(integer(stage, 0, 4) && validDay(due) && validTime(at) && typeof wrong === "boolean" && (!wrong || stage === 0));
    return { stage, due, at, wrong };
  });
  const exams = dictionary(value.exams, validId, ({ at, type, state, score, answered }) => {
    check(validTime(at) && Object.hasOwn(STATES, state) && ["guided", "strict"].includes(type) &&
      integer(answered, 0, 33) && integer(score, 0, answered));
    return { at, type, state, score, answered };
  });
  const bookmarks = dictionary(value.bookmarks, validQuestionId, ({ at, saved }) => {
    check(validTime(at) && typeof saved === "boolean");
    return { at, saved };
  });
  const settings = dictionary(value.settings, key => Object.hasOwn(fields, key), ({ at, value }, key) => {
    check(validTime(at) && fields[key](value));
    return { at, value };
  });
  check(Array.isArray(value.days) && value.days.every(validDay));
  return { version: 3, generation: value.generation, legacy: cleanDocument(value.legacy), devices, reviews,
    exams, bookmarks, settings, days: [...new Set(value.days)].sort((a, b) => a - b) };
}

// Each field has a stable tie break so merging offline writes in any order
// gives the same document. For simultaneous review outcomes a mistake wins.
function latest(a, b) {
  if (a.at !== b.at) return a.at > b.at ? a : b;
  if (a.wrong === true && b.wrong === false) return a;
  if (b.wrong === true && a.wrong === false) return b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}

function mergeFields(a, b, combine = latest) {
  return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(key => [
    key, a[key] && b[key] ? combine(a[key], b[key]) : a[key] || b[key]
  ]));
}

export function mergeLearning(left, right) {
  const a = cleanLearning(left), b = cleanLearning(right);
  if (a.generation !== b.generation) return a.generation > b.generation ? a : b;
  return cleanLearning({
    version: 3, generation: a.generation, legacy: mergeDocuments(a.legacy, b.legacy),
    devices: mergeFields(a.devices, b.devices, (x, y) => ({
      correct: Math.max(x.correct, y.correct), wrong: Math.max(x.wrong, y.wrong),
      current: latest(x, y).current, best: Math.max(x.best, y.best), at: Math.max(x.at, y.at)
    })),
    reviews: mergeFields(a.reviews, b.reviews), exams: mergeFields(a.exams, b.exams),
    bookmarks: mergeFields(a.bookmarks, b.bookmarks), settings: mergeFields(a.settings, b.settings),
    days: [...a.days, ...b.days]
  });
}

function examHistory(doc, legacy) {
  const history = Object.entries(doc.exams).map(([id, exam]) => ({
    id, date: new Date(exam.at).toISOString(), score: exam.score, total: 33,
    passed: exam.score >= 17, type: exam.type, state: exam.state
  }));
  return [...history, ...legacy.examHistory.map(exam => ({ ...exam, type: "guided", state: DEFAULT_STATE }))]
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

export function learningSummary(doc) {
  const legacy = summarize(doc.legacy);
  const seen = new Set([...legacy.mastered, ...Object.keys(legacy.incorrect), ...Object.keys(doc.reviews)]);
  const mastered = new Set(Object.keys(doc.reviews).filter(id => doc.reviews[id].stage === 4));
  const weak = new Set([...seen].filter(id => doc.reviews[id]?.wrong ?? Boolean(legacy.incorrect[id])));
  const devices = Object.values(doc.devices);
  const practice = devices.reduce((totals, device) => ({
    correct: totals.correct + device.correct, wrong: totals.wrong + device.wrong
  }), legacy.totals);
  const strict = Object.values(doc.exams).filter(exam => exam.type === "strict");
  const correct = practice.correct + strict.reduce((sum, exam) => sum + exam.score, 0);
  const wrong = practice.wrong + strict.reduce((sum, exam) => sum + exam.answered - exam.score, 0);
  const newest = devices.reduce((prior, device) => latest(prior, device), {
    at: legacy.updatedAt, current: legacy.streaks.current, best: legacy.streaks.best
  });
  return {
    totals: { correct, wrong, answered: correct + wrong + Math.max(0, legacy.totals.answered - legacy.totals.correct - legacy.totals.wrong) },
    seen, mastered, weak, reviews: doc.reviews,
    streaks: { current: newest.current, best: Math.max(legacy.streaks.best, ...devices.map(device => device.best)) },
    examHistory: examHistory(doc, legacy),
    bookmarks: new Set(Object.keys(doc.bookmarks).filter(id => doc.bookmarks[id].saved)),
    settings: { state: DEFAULT_STATE, goal: 15, examDate: "", ...Object.fromEntries(
      Object.entries(doc.settings).map(([key, entry]) => [key, entry.value])
    ) }
  };
}

function updateAnswers(doc, device, answers, now, countPractice) {
  if (!answers.length) return;
  const stats = learningSummary(doc);
  const contribution = doc.devices[device] ?? { correct: 0, wrong: 0, current: 0, best: 0, at: 0 };
  const day = localDay(now);
  let current = stats.streaks.current;
  for (const { id, correct } of answers) {
    check(validQuestionId(id) && typeof correct === "boolean");
    const previous = doc.reviews[id];
    if (previous && previous.at > now) continue;
    if (!correct) doc.reviews[id] = { stage: 0, due: day, at: now, wrong: true };
    else if (!previous || day >= previous.due) {
      const stage = Math.min(4, (previous?.stage ?? 0) + 1);
      doc.reviews[id] = { stage, due: day + INTERVALS[stage - 1], at: now, wrong: false };
    }
  }
  for (const { correct } of answers) {
    if (countPractice) contribution[correct ? "correct" : "wrong"]++;
    current = correct ? current + 1 : 0;
    contribution.best = Math.max(contribution.best, current);
  }
  contribution.current = current;
  contribution.at = Math.max(now, contribution.at + 1, ...Object.values(doc.devices).map(entry => entry.at + 1), summarize(doc.legacy).updatedAt + 1);
  doc.devices[device] = contribution;
  doc.days.push(day);
}

export function recordPractice(document, device, id, correct, now = Date.now()) {
  const doc = cleanLearning(document);
  updateAnswers(doc, device, [{ id, correct }], now, true);
  return cleanLearning(doc);
}

export function commitExam(document, device, { id, state, type, answers, at }) {
  const doc = cleanLearning(document);
  if (Object.hasOwn(doc.exams, id)) return doc;
  const attempted = answers.filter(answer => !answer.unanswered);
  if (type === "strict") updateAnswers(doc, device,
    attempted.map(answer => ({ id: answer.question.num, correct: answer.correct })), at, false);
  doc.exams[id] = { at, type, state, answered: attempted.length, score: attempted.filter(answer => answer.correct).length };
  return cleanLearning(doc);
}

export function setLearningPreferences(document, values, now = Date.now()) {
  const doc = cleanLearning(document);
  for (const [key, value] of Object.entries(values)) {
    if (doc.settings[key]?.value !== value) doc.settings[key] = { at: Math.max(now, (doc.settings[key]?.at ?? 0) + 1), value };
  }
  return cleanLearning(doc);
}

export function setBookmark(document, id, saved, now = Date.now()) {
  const doc = cleanLearning(document);
  doc.bookmarks[id] = { at: Math.max(now, (doc.bookmarks[id]?.at ?? 0) + 1), saved };
  return cleanLearning(doc);
}

export function dueQuestions(questions, progress, day = localDay()) {
  return questions.filter(question => {
    const review = progress.reviews[question.num];
    return review ? review.due <= day : progress.seen.has(question.num);
  }).sort((a, b) => (progress.reviews[a.num]?.due ?? 0) - (progress.reviews[b.num]?.due ?? 0));
}

export function studyStreak(days, today = localDay()) {
  const seen = new Set(days);
  let cursor = seen.has(today) ? today : today - 1;
  const start = cursor;
  while (seen.has(cursor)) cursor--;
  return start - cursor;
}

export function remainingDays(examDate, today = localDay()) {
  return examDate ? Math.floor(Date.parse(examDate) / DAY) - today : null;
}

export function parseBackup(text) {
  if (new TextEncoder().encode(text).length > MAX_PROFILE_BYTES * 2) throw new Error("Die Sicherungsdatei ist zu groß.");
  let payload;
  try { payload = JSON.parse(text); }
  catch { throw new Error("Die Datei enthält keine gültige JSON-Sicherung."); }
  check(object(payload));
  const progress = payload.progress ?? payload;
  if (progress?.version === 2) {
    check(object(progress.legacy) && object(progress.devices));
    for (const entry of [progress.legacy, ...Object.values(progress.devices)]) {
      check(object(entry) && Array.isArray(entry.mastered) && object(entry.incorrect) &&
        entry.mastered.every(validQuestionId) && Object.keys(entry.incorrect).every(validQuestionId));
    }
  }
  if (progress?.version === 3) check(payload === progress || payload.format === "eintest-backup");
  if (progress?.version == null) {
    check(Array.isArray(progress.mastered) && object(progress.incorrect) && object(progress.totals) &&
      progress.mastered.every(validQuestionId) && Object.keys(progress.incorrect).every(validQuestionId));
    return { progress: emptyLearning(0, { ...emptyDocument(), legacy: cleanProgress(progress) }) };
  }
  const profile = payload.profile ?? null;
  check(profile === null || validId(profile));
  return { profile, progress: cleanLearning(progress) };
}
