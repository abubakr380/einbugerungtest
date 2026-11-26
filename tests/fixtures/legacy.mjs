import { QUESTIONS } from "../../questions.js";
import { EXAM_DURATION, selectExam } from "../../quiz-model.js";

export const oldDevice = "f1b3d586-473a-404b-9042-271b003c1d9e";
export const oldProgress = {
  mastered: ["1", "25", "BE-1"],
  incorrect: { 25: 2, "BE-4": 1 },
  totals: { answered: 8, correct: 5, wrong: 3 },
  streaks: { current: 2, best: 4 },
  examHistory: [{ date: "2026-10-25T10:00:00Z", score: 19, total: 33, passed: true }]
};
export const oldDocument = { version: 2, generation: 0, legacy: oldProgress, devices: {} };
export const oldBackup = {
  exportedAt: "2026-10-27T10:00:00Z",
  username: "berlin-fixture",
  progress: oldDocument,
  originalLocalBackup: oldProgress
};
const mock = selectExam(QUESTIONS, "BE", () => 0.99);
export const oldDraft = {
  mode: "mock", category: null, generation: 0,
  ids: mock.map(question => question.num), index: 1,
  answers: [{ num: mock[0].num, selected: "a" }],
  startedAt: Date.parse("2026-10-25T10:00:00Z"),
  deadline: Date.parse("2026-10-25T10:00:00Z") + EXAM_DURATION
};

export function memoryStorage(entries = {}) {
  const values = new Map(Object.entries(entries));
  return {
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
}
