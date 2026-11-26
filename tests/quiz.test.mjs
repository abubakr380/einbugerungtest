import test from "node:test";
import assert from "node:assert/strict";
import { QUESTIONS } from "../questions.js";
import { DEFAULT_STATE, gradeExam, questionState, readQuizDraft, selectExam } from "../quiz-model.js";
import { cleanDocument, summarize } from "../progress-model.js";
import { migrateLocalStorage } from "../scripts/migrate-localstorage.js";
import { memoryStorage, oldBackup, oldDocument, oldDraft, oldProgress } from "./fixtures/legacy.mjs";

test("the production mock selector draws 30 general and three distinct state questions", () => {
  for (let run = 0; run < 150; run++) {
    const exam = selectExam(QUESTIONS, DEFAULT_STATE);
    assert.equal(new Set(exam.map(question => question.num)).size, 33);
    assert.equal(exam.filter(question => !questionState(question)).length, 30);
    assert.equal(exam.filter(question => questionState(question) === "BE").length, 3);
  }
});

test("legacy guest, named export, and guided draft fixtures are readable", () => {
  const storage = memoryStorage({ eintest_progress: JSON.stringify(oldProgress) });
  assert.deepEqual(summarize(migrateLocalStorage(storage)).totals, oldProgress.totals);
  assert.deepEqual(cleanDocument(oldBackup.progress), cleanDocument(oldDocument));
  assert.equal(readQuizDraft(oldDraft, QUESTIONS, 0).mode, "mock");
  assert.equal(readQuizDraft(oldDraft, QUESTIONS, 1), null);
});

test("the imported BAMF numbers leave existing question IDs and bilingual answer slots stable", () => {
  const first = QUESTIONS.find(question => question.num === "1");
  assert.equal(first.solution, "a");
  assert.equal(first.a, "Ende des Zweiten Weltkriegs in Europa");
  assert.equal(first.en.a, "End of World War II in Europe");
  assert.notEqual(first.officialNumber, first.num);
  const berlinMap = QUESTIONS.find(question => question.num === "BE-10");
  assert.equal(berlinMap.officialNumber, "BE-08");
  assert.equal(berlinMap.state, "BE");
});

test("strict exam grades only final selections and distinguishes unanswered items", () => {
  const exam = selectExam(QUESTIONS, "BE");
  const choices = Object.fromEntries(exam.slice(0, 16).map(question => [question.num, question.solution]));
  assert.equal(gradeExam(exam, choices).passed, false);
  assert.equal(gradeExam(exam, choices).correct, 16);
  choices[exam[16].num] = exam[16].solution;
  assert.equal(gradeExam(exam, choices).passed, true);
  assert.equal(gradeExam(exam, {}).answers.filter(answer => answer.unanswered).length, 33);
});
