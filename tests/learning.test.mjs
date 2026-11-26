import assert from "node:assert/strict";
import test from "node:test";
import {
  cleanLearning, commitExam, emptyLearning, learningSummary, localDay, mergeLearning, parseBackup,
  recordPractice, remainingDays, setBookmark, setLearningPreferences, studyStreak
} from "../learning-progress.js";
import { LearningStore } from "../learning-store.js";
import { dailyPlan, searchQuestions } from "../study-model.js";
import { DEFAULT_STATE, gradeExam, selectExam, studyPool } from "../quiz-model.js";
import { QUESTIONS } from "../questions.js";
import { memoryStorage, oldBackup, oldDevice, oldDocument, oldProgress } from "./fixtures/legacy.mjs";

const otherDevice = "cf92c802-cd9c-4813-8069-5bdfedffeef7";
const examId = "b52639af-1078-4448-842e-8dab5bd8d202";
const time = (day = 1, hour = 12) => new Date(2026, 9, day, hour).getTime();

test("v3 migration preserves legacy counters, guided scores, and the original guest and named data", async () => {
  const raw = JSON.stringify(oldDocument);
  const storage = memoryStorage({
    eintest_username: "berlin-fixture",
    ["eintest_progress_v2:user:berlin-fixture"]: raw,
    ["eintest_progress_v2:guest"]: JSON.stringify({ ...oldDocument, generation: 1 })
  });
  const store = new LearningStore({ storage });
  await store.initialize();
  assert.equal(store.scope, "legacy:berlin-fixture");
  assert.equal(storage.getItem("eintest_progress_v2:user:berlin-fixture"), raw);
  assert.deepEqual(store.summary().totals, oldProgress.totals);
  assert.equal(store.summary().examHistory[0].type, "guided");
  assert.equal(store.summary().mastered.size, 0);
  assert.equal(store.summary().seen.has("BE-1"), true);
  assert.deepEqual(mergeLearning(store.doc, cleanLearning(oldDocument)), store.doc);
});

test("separately stored legacy profiles remain accessible without mixing answers", async () => {
  const storage = memoryStorage({
    eintest_username: "berlin-fixture",
    ["eintest_progress_v2:user:berlin-fixture"]: JSON.stringify(oldDocument),
    ["eintest_progress_v2:user:other-learner"]: JSON.stringify({ ...oldDocument, legacy: {
      ...oldProgress, totals: { answered: 19, correct: 16, wrong: 3 }
    } })
  });
  const store = new LearningStore({ storage });
  await store.initialize();
  assert.deepEqual(store.localProfiles(), ["berlin-fixture", "other-learner"]);
  await store.useLocalProfile("other-learner");
  assert.equal(store.summary().totals.answered, 19);
  await store.useLocalProfile("");
  assert.equal(store.summary().totals.answered, 0);
  await store.useLocalProfile("berlin-fixture");
  assert.equal(store.summary().totals.answered, 8);
  await assert.rejects(store.useLocalProfile("unavailable"), /nicht verfügbar/);
});

test("three different due days produce mastery, a lapse revokes it, and repeats do not advance it", () => {
  let doc = emptyLearning();
  const answer = (day, correct, hour) => { doc = recordPractice(doc, oldDevice, "1", correct, time(day, hour)); };
  answer(1, true, 10);
  answer(1, true, 11);
  assert.equal(doc.reviews["1"].stage, 1);
  answer(2, true);
  answer(5, true);
  answer(12, true);
  assert.equal(learningSummary(doc).mastered.has("1"), true);
  assert.equal(doc.reviews["1"].due, localDay(time(26)));
  answer(13, false, 10);
  assert.equal(learningSummary(doc).mastered.has("1"), false);
  assert.equal(learningSummary(doc).weak.has("1"), true);
  assert.equal(doc.reviews["1"].due, localDay(time(13)));
  answer(13, true, 11);
  assert.equal(doc.reviews["1"].stage, 1);
  assert.equal(learningSummary(doc).weak.has("1"), false);
  assert.equal(learningSummary(doc).totals.answered, 7);
});

test("independent offline changes converge in both orders, and generations reject stale writes", () => {
  const a = recordPractice(emptyLearning(), oldDevice, "1", true, time());
  const b = recordPractice(emptyLearning(), otherDevice, "1", false, time());
  const merged = mergeLearning(a, b);
  assert.deepEqual(merged, mergeLearning(b, a));
  assert.deepEqual(learningSummary(merged).totals, { answered: 2, correct: 1, wrong: 1 });
  assert.equal(learningSummary(merged).weak.has("1"), true);
  assert.deepEqual(mergeLearning(emptyLearning(1), merged), emptyLearning(1));
});

test("submitting, retrying after a reload, and merging the same exam apply final choices once", async () => {
  const storage = memoryStorage();
  const createStore = async () => {
    const store = new LearningStore({ storage });
    await store.initialize();
    return store;
  };
  const initial = await createStore();
  const questions = selectExam(QUESTIONS, DEFAULT_STATE, () => 0.9);
  const { answers } = gradeExam(questions, { [questions[0].num]: questions[0].solution });
  const request = { id: examId, state: "BE", type: "strict", answers, at: time() };
  await initial.exam(request, { scope: "guest", generation: 0 });
  const restarted = await createStore();
  await restarted.exam(request, { scope: "guest", generation: 0 });
  const copy = commitExam(emptyLearning(), otherDevice, request);
  const merged = learningSummary(mergeLearning(copy, restarted.doc));
  assert.deepEqual(merged.totals, { answered: 1, correct: 1, wrong: 0 });
  assert.equal(merged.examHistory.length, 1);
  assert.equal(merged.seen.size, 1);
  await restarted.reset();
  await assert.rejects(restarted.exam(request, { scope: "guest", generation: 0 }), /zurückgesetzt/);
});

test("backup preview and repeat import preserve provenance without exposing credentials", async () => {
  const storage = memoryStorage();
  const store = new LearningStore({ storage });
  await store.initialize();
  await store.restore(JSON.stringify(oldBackup));
  await store.restore(JSON.stringify(oldBackup));
  assert.equal(store.summary().totals.answered, 8);
  assert.equal(JSON.parse(storage.getItem("eintest_progress_v3:guest:before-restore")).version, 3);
  const previously = store.exportData();
  await assert.rejects(store.restore(JSON.stringify({ ...oldBackup, progress: { ...oldDocument, legacy: { ...oldProgress, mastered: ["INVALID"] } } })));
  assert.equal(store.exportData().includes("berlin-fixture"), false);
  assert.deepEqual(parseBackup(store.exportData()), parseBackup(previously));
  const fresh = new LearningStore({ storage: memoryStorage() });
  await fresh.initialize();
  await fresh.restore(store.exportData());
  assert.deepEqual(fresh.doc, store.doc);
});

test("the daily goal is per local day and the search matches translations and bookmarks", () => {
  const pool = studyPool(QUESTIONS, "BE");
  let doc = setLearningPreferences(emptyLearning(), { goal: 1, examDate: "2026-10-04" }, time());
  const first = dailyPlan(pool, learningSummary(doc), localDay(time())).questions[0];
  assert.ok(first);
  doc = recordPractice(doc, oldDevice, first.num, false, time());
  assert.equal(dailyPlan(pool, learningSummary(doc), localDay(time())).questions.length, 0);
  assert.equal(dailyPlan(pool, learningSummary(doc), localDay(time(2))).questions[0].num, first.num);
  doc = setBookmark(doc, "1", true, time());
  assert.equal(searchQuestions(pool, learningSummary(doc), { query: "world war", status: "bookmarked" })[0].num, "1");
  assert.equal(studyStreak(doc.days, localDay(time(2))), 1);
  assert.equal(studyStreak(doc.days, localDay(time(3))), 0);
  assert.equal(remainingDays("2026-10-04", localDay(time(5))), -1);
  const daylightChange = new Date(2026, 9, 25, 0, 0).getTime();
  const followingDay = new Date(2026, 9, 26, 0, 0).getTime();
  assert.equal(localDay(followingDay) - localDay(daylightChange), 1);
});
