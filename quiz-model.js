export const STATES = {
  BW: "Baden-Württemberg", BY: "Bayern", BE: "Berlin", BB: "Brandenburg",
  HB: "Bremen", HH: "Hamburg", HE: "Hessen", MV: "Mecklenburg-Vorpommern",
  NI: "Niedersachsen", NW: "Nordrhein-Westfalen", RP: "Rheinland-Pfalz",
  SL: "Saarland", SN: "Sachsen", ST: "Sachsen-Anhalt", SH: "Schleswig-Holstein",
  TH: "Thüringen"
};
export const DEFAULT_STATE = "BE";
export const OPTION_KEYS = ["a", "b", "c", "d"];
export const EXAM_DURATION = 60 * 60 * 1000;

export function validQuestionId(id) {
  if (typeof id !== "string") return false;
  const state = /^([A-Z]{2})-([1-9]|10)$/.exec(id);
  return state ? Object.hasOwn(STATES, state[1]) : /^(?:[1-9][0-9]{0,2})$/.test(id) && Number(id) <= 300;
}

export function questionState(question) {
  return question.state || (/^[A-Z]{2}-/.test(question.num) ? question.num.slice(0, 2) : null);
}

export function studyPool(questions, state) {
  return questions.filter(question => !questionState(question) || questionState(question) === state);
}

export function shuffle(items, random = Math.random) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

export function selectExam(questions, state = DEFAULT_STATE, random = Math.random) {
  const general = questions.filter(question => !questionState(question));
  const regional = questions.filter(question => questionState(question) === state);
  if (general.length < 30 || regional.length < 3) throw new Error("Der Fragenpool ist unvollständig.");
  return [...shuffle(general, random).slice(0, 30), ...shuffle(regional, random).slice(0, 3)];
}

export function gradeExam(questions, choices) {
  const answers = questions.map(question => {
    const selected = Object.hasOwn(choices, question.num) ? choices[question.num] : null;
    return { question, selected, correct: selected === question.solution, unanswered: selected === null };
  });
  const correct = answers.filter(answer => answer.correct).length;
  const answered = answers.filter(answer => !answer.unanswered).length;
  return { answers, correct, answered, total: questions.length, passed: correct >= 17 };
}

export function readQuizDraft(draft, allQuestions, generation) {
  if (!draft || ![undefined, 1, 2].includes(draft.version) || draft.generation !== generation) return null;
  const { mode, ids, index, answers, deadline, startedAt } = draft;
  if (!["all", "mock", "strict", "weak", "unmastered", "category", "daily", "single"].includes(mode)) return null;
  const lookup = new Map(allQuestions.map(question => [question.num, question]));
  if (!Array.isArray(ids) || !ids.length || ids.length > 310 || new Set(ids).size !== ids.length || ids.some(id => !lookup.has(id))) return null;
  if (!Number.isInteger(index) || index < 0 || index >= ids.length || !Number.isFinite(startedAt)) return null;
  const questions = ids.map(id => lookup.get(id));
  const state = draft.state ?? DEFAULT_STATE;
  if (!Object.hasOwn(STATES, state) || questions.some(question => questionState(question) && questionState(question) !== state)) return null;
  if (mode === "mock" || mode === "strict") {
    if (!Number.isFinite(deadline) || deadline !== startedAt + EXAM_DURATION ||
      questions.length !== 33 || questions.filter(question => questionState(question)).length !== 3) return null;
  }
  if (mode === "strict") {
    const { choices, flags, attemptId, submittedAt } = draft;
    if (draft.version !== 2 || typeof attemptId !== "string" || !/^[a-f0-9-]{36}$/.test(attemptId)) return null;
    if (!choices || typeof choices !== "object" || Array.isArray(choices) ||
      Object.entries(choices).some(([id, choice]) => !ids.includes(id) || !OPTION_KEYS.includes(choice))) return null;
    if (!Array.isArray(flags) || flags.some(id => !ids.includes(id))) return null;
    if (submittedAt != null && (!Number.isFinite(submittedAt) || submittedAt < startedAt)) return null;
    return { ...draft, state, questions };
  }
  if (!Array.isArray(answers) || answers.length > ids.length || index > answers.length ||
    answers.some((answer, position) => answer?.num !== ids[position] || !OPTION_KEYS.includes(answer.selected))) return null;
  return { ...draft, state, questions };
}
