import { QUESTIONS } from "./questions.js";
import { LearningStore } from "./learning-store.js";
import { SYNC_API } from "./sync-config.js";
import { EXAM_DURATION, OPTION_KEYS, STATES, gradeExam, questionState, readQuizDraft, selectExam, shuffle, studyPool } from "./quiz-model.js";
import { dueQuestions, remainingDays, studyStreak } from "./learning-progress.js";
import { deviceCredentials, isNative, listenToDevice, readGerman, scheduleStudyReminder, stopSpeech } from "./platform.js";
import { bindProfile, renderProfile } from "./profile-ui.js";
import { GLOSSARY, dailyPlan, searchQuestions } from "./study-model.js";
import { bindLanguage, errorText, language, locale, plural, t } from "./i18n.js";

const CATEGORY_ORDER = [
  "History",
  "Geography",
  "Law",
  "State",
  "Democracy & Politics",
  "Rights & Freedoms",
  "Constitution",
  "Federal System",
  "Elections",
  "Education & Religion",
  "Economy & Employment",
  "Others"
];

const CATEGORY_ICONS = {
  History: "landmark",
  Geography: "globe",
  Law: "scale",
  State: "parliament",
  "Democracy & Politics": "parliament",
  "Rights & Freedoms": "shield",
  Constitution: "document",
  "Federal System": "network",
  Elections: "check-square",
  "Education & Religion": "book",
  "Economy & Employment": "briefcase",
  Others: "layers"
};

const ENGLISH_STATES = {
  BY: "Bavaria",
  HE: "Hesse",
  NI: "Lower Saxony",
  NW: "North Rhine-Westphalia",
  RP: "Rhineland-Palatinate",
  SN: "Saxony",
  ST: "Saxony-Anhalt",
  TH: "Thuringia"
};

const LEGACY_CATEGORY_GROUPS = {
  "History & Geography": ["History", "Geography"],
  "Law & Governance": ["Law", "State"]
};

const ICONS = {
  layers: '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
  landmark: '<path d="m3 9 9-5 9 5M5 10v8m5-8v8m4-8v8m5-8v8M3 21h18"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 4.2 6.2 4.2 9S15 17.8 12 21c-3-3.2-4.2-6.2-4.2-9S9 6.2 12 3Z"/>',
  scale: '<path d="M12 3v18M5 6h14M5 6l-3 7h6L5 6Zm14 0-3 7h6l-3-7ZM8 21h8"/>',
  parliament: '<path d="M4 21h16M6 18h12M7 18V9m5 9V9m5 9V9M4 9h16L12 3 4 9Z"/>',
  shield: '<path d="M12 3 4 6v5c0 5 3.2 8.6 8 10 4.8-1.4 8-5 8-10V6l-8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/>',
  document: '<path d="M6 3h9l4 4v14H6V3Z"/><path d="M14 3v5h5M9 12h6m-6 4h6"/>',
  network: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="18" r="2"/><path d="M12 7v4M5 16v-3h14v3"/>',
  "check-square": '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7 12 3 3 7-8"/>',
  book: '<use href="#icon-book"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2"/>',
  arrow: '<use href="#icon-chevron"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  x: '<use href="#icon-close"/>'
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const svgIcon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.layers}</svg>`;
const generalQuestions = QUESTIONS.filter(question => !questionState(question));
const regionalCategory = "regional";
const questionById = new Map(QUESTIONS.map(question => [question.num, question]));
const availableStates = new Set(QUESTIONS.map(questionState).filter(Boolean));
const selectedState = () => availableStates.has(state.progress.settings.state) ? state.progress.settings.state : "BE";
const currentPool = () => studyPool(QUESTIONS, selectedState());
const answerNumber = question => question.officialNumber ?? question.num;
const REMINDER_KEY = "eintest_reminder";
let reminderJob = Promise.resolve();

const state = {
  activeTab: "home",
  progress: null,
  quiz: null,
  translation: false,
  lastRun: null,
  result: null,
  dialogAction: null,
  deferredInstall: null,
  toastTimer: null,
  themeFilter: "all",
  catalogueLimit: 24,
  syncStatus: { status: "local", message: "" }
};

const progressStore = new LearningStore({
  storage: localStorage,
  api: SYNC_API,
  credentials: deviceCredentials,
  onChange: () => { state.progress = progressStore.summary(); renderAll(); },
  onStatus: (status, message) => {
    state.syncStatus = { status, message };
    renderSyncStatus();
  }
});
await progressStore.initialize();
state.progress = progressStore.summary();

function escapeHTML(value = "") {
  return String(value).replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  })[character]);
}

function percentage(part, total) {
  return total ? Math.round((part / total) * 100) : 0;
}

function regionLabel(code) {
  return (language === "en" && ENGLISH_STATES[code]) || STATES[code] || "";
}

function categoryLabel(category, region = selectedState()) {
  if ([regionalCategory, "Berlin (Bundesland)"].includes(category)) return regionLabel(region);
  if (Object.hasOwn(CATEGORY_ICONS, category) || Object.hasOwn(LEGACY_CATEGORY_GROUPS, category)) {
    return t(`category.${category}`);
  }
  return t("category.Others");
}

function orderedCategories() {
  const presentCategories = new Set(generalQuestions.map(question => question.category));
  return [...new Set([...CATEGORY_ORDER, ...presentCategories])].filter(category => presentCategories.has(category));
}

function questionsForCategory(category) {
  if ([regionalCategory, "Berlin (Bundesland)"].includes(category)) {
    return currentPool().filter(question => questionState(question));
  }
  const categories = new Set(LEGACY_CATEGORY_GROUPS[category] || [category]);
  return generalQuestions.filter(question => categories.has(question.category));
}

function getAccuracy() {
  return percentage(state.progress.totals.correct, state.progress.totals.answered);
}

function showToast(message) {
  const toast = $("#toast");
  clearTimeout(state.toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  state.toastTimer = setTimeout(() => { toast.hidden = true; }, 2800);
}

function showError(error) { showToast(errorText(error)); }

function switchTab(tab, updateHash = true) {
  if (!["home", "practice", "catalogue", "stats", "settings"].includes(tab)) tab = "home";
  state.activeTab = tab;
  $$(".tab-view").forEach((view) => {
    const active = view.dataset.view === tab;
    view.hidden = !active;
    view.classList.toggle("is-active", active);
  });
  $$(".tab-button").forEach((button) => {
    const active = button.dataset.tab === tab;
    button.classList.toggle("is-active", active);
    active ? button.setAttribute("aria-current", "page") : button.removeAttribute("aria-current");
  });
  if (tab === "settings") $("#open-settings").setAttribute("aria-current", "page");
  else $("#open-settings").removeAttribute("aria-current");
  if (updateHash && location.hash !== `#${tab}`) history.replaceState(null, "", `#${tab}`);
  if (tab === "practice") renderPractice();
  if (tab === "catalogue") renderCatalogue();
  if (tab === "stats") renderStats();
  window.scrollTo({ top: 0 });
}

function renderRegions() {
  const options = Object.keys(STATES).filter(code => availableStates.has(code));
  const select = $("#state-select");
  select.replaceChildren(...options.map(code => new Option(regionLabel(code), code)));
  select.value = selectedState();
}

function renderHome() {
  const pool = currentPool();
  const mastered = pool.filter(question => state.progress.mastered.has(question.num)).length;
  const remaining = pool.length - mastered;
  const weakCount = pool.filter(question => state.progress.weak.has(question.num)).length;
  for (const prefix of ["home", "stats"]) {
    $(`#${prefix}-mastered`).textContent = mastered;
    $(`#${prefix}-mastery-total`).textContent = `/ ${pool.length}`;
    const meter = $(`#${prefix}-mastery-bar`);
    meter.max = pool.length;
    meter.value = mastered;
  }
  $("#weak-count").textContent = plural("questions", weakCount);
  $("#unmastered-count").textContent = plural("home.questionsLeft", remaining);
  const region = regionLabel(selectedState());
  $("#brand-state").textContent = region;
  $("#open-state").setAttribute("aria-label", `${t("settings.chooseState")} · ${region}`);
  $("#exam-region").textContent = t("home.examRegion", { state: region });
  $("#state-select").value = selectedState();

  const latest = state.progress.examHistory.find(exam => exam.state === selectedState());
  $("#home-last-exam").textContent = latest ? t("progress.examScore", { correct: latest.score, total: latest.total }) : t("home.noExam");
  const badge = $("#home-exam-status");
  badge.hidden = !latest;
  if (latest) {
    badge.textContent = t(latest.passed ? "progress.passed" : "progress.failed");
    badge.classList.toggle("failed", !latest.passed);
  }
}

function renderPractice() {
  const pool = currentPool();
  const mastered = pool.filter(question => state.progress.mastered.has(question.num)).length;
  $("#theme-summary").textContent = t("topics.mastered", { mastered, total: pool.length, percent: percentage(mastered, pool.length) });
  const regional = questionsForCategory(regionalCategory);
  const regionalMastered = regional.filter(question => state.progress.mastered.has(question.num)).length;
  $("#regional-name").textContent = regionLabel(selectedState());
  $("#berlin-category-count").textContent = `${regionalMastered} / ${regional.length}`;
  $("#berlin-category-fill").style.width = `${percentage(regionalMastered, regional.length)}%`;
  $("#berlin-category-card").disabled = state.themeFilter === "unmastered" && regionalMastered === regional.length;

  $("#category-list").innerHTML = orderedCategories().map((category) => {
    const questions = questionsForCategory(category);
    const mastered = questions.filter((question) => state.progress.mastered.has(question.num)).length;
    const progress = percentage(mastered, questions.length);
    return `
      <button class="category-card" type="button" data-category="${escapeHTML(category)}" ${state.themeFilter === "unmastered" && mastered === questions.length ? "disabled" : ""}>
        <span class="mode-icon">${svgIcon(CATEGORY_ICONS[category])}</span>
        <span class="category-copy">
          <span class="category-line"><strong>${escapeHTML(categoryLabel(category))}</strong><small>${progress}%</small></span>
          <small class="theme-detail">${t("topics.detail", { mastered, total: questions.length })}</small>
          <span class="meter" aria-hidden="true"><i style="width:${progress}%"></i></span>
        </span>
        <span class="row-arrow">${svgIcon("arrow")}</span>
      </button>`;
  }).join("");
}

function renderStats() {
  const { totals, streaks } = state.progress;
  const examHistory = state.progress.examHistory.filter(exam => exam.state === selectedState());
  $("#stats-accuracy").textContent = `${getAccuracy()}%`;
  $("#stats-answered").textContent = totals.answered;
  $("#stats-correct").textContent = totals.correct;
  $("#stats-wrong").textContent = totals.wrong;
  $("#current-streak").textContent = streaks.current;
  $("#best-streak").textContent = streaks.best;
  $("#history-count").textContent = plural("progress.attempts", examHistory.length);
  $("#study-streak").textContent = plural("progress.studyDays", studyStreak(progressStore.doc.days));
  renderThemeStats();

  const history = $("#exam-history");
  if (!examHistory.length) {
    history.innerHTML = `<p class="empty-message">${t("progress.noHistory")}</p>`;
    return;
  }
  const formatDate = new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", year: "numeric" });
  history.innerHTML = examHistory.slice(0, 8).map((exam) => {
    const date = formatDate.format(new Date(exam.date));
    return `
      <div class="history-item">
        <span><strong>${t("progress.examScore", { correct: exam.score, total: exam.total })}</strong><small>${escapeHTML(date)} · ${t(exam.type === "strict" ? "progress.examMode" : "progress.guidedMode")}</small></span>
        <span class="status-badge${exam.passed ? "" : " failed"}">${t(exam.passed ? "progress.passed" : "progress.failed")}</span>
      </div>`;
  }).join("");
}

function renderAll({ updatePlan = true } = {}) {
  renderHome();
  renderPractice();
  renderStats();
  renderDaily();
  renderCatalogue();
  if (updatePlan) {
    const { settings } = state.progress;
    if (document.activeElement !== $("#exam-date")) $("#exam-date").value = settings.examDate;
    if (document.activeElement !== $("#daily-goal")) $("#daily-goal").value = settings.goal;
  }
  renderProfile(progressStore);
  renderSyncStatus();
}

function dailyQuestions(pool) { return dailyPlan(pool, state.progress).questions; }

function renderDaily() {
  const { questions, due, studied, remaining } = dailyPlan(currentPool(), state.progress);
  const count = questions.length;
  const reviewCount = Math.min(due, count);
  const newCount = count - reviewCount;
  const days = remainingDays(state.progress.settings.examDate);
  const calendar = days === null ? "" : days < 0 ? t("daily.examPast") : days === 0 ? t("daily.examToday") : plural("daily.daysToExam", days);
  const details = [reviewCount && t("daily.review", { count: reviewCount }), newCount && plural("daily.new", newCount)].filter(Boolean);
  $("#daily-title").textContent = remaining === 0 ? t("daily.roundDone") : plural("questions", count);
  $("#daily-description").textContent = details.join(" · ") || (remaining === 0 ? t("daily.goal", { studied, goal: state.progress.settings.goal }) : t("daily.nothingDue"));
  $("#daily-plan-note").textContent = [
    remaining > 0 && t("daily.goal", { studied, goal: state.progress.settings.goal }), calendar
  ].filter(Boolean).join(" · ");
  $("#start-daily").disabled = questions.length === 0;
}

function renderCatalogue() {
  if (state.activeTab !== "catalogue") return;
  const topic = $("#catalogue-topic");
  const previous = topic.value;
  topic.replaceChildren(new Option(t("catalogue.allTopics"), ""), new Option(regionLabel(selectedState()), regionalCategory),
    ...orderedCategories().map(category => new Option(categoryLabel(category), category)));
  topic.value = [...topic.options].some(option => option.value === previous) ? previous : "";
  const found = searchQuestions(currentPool(), state.progress, {
    query: $("#catalogue-query").value, topic: topic.value, status: $("#catalogue-status").value
  });
  $("#catalogue-count").textContent = found.length ? plural("questions", found.length) : t("catalogue.empty");
  $("#catalogue-list").hidden = !found.length;
  $("#catalogue-more").hidden = found.length <= state.catalogueLimit;
  $("#catalogue-list").innerHTML = found.slice(0, state.catalogueLimit).map(question => {
    const id = question.num;
    const saved = state.progress.bookmarks.has(id);
    return `<article class="catalogue-item">
      <button type="button" class="catalogue-open" data-question="${id}">
        <small>${escapeHTML(answerNumber(question))} · ${escapeHTML(regionLabel(questionState(question)) || categoryLabel(question.category))}</small>
        <strong lang="de">${escapeHTML(question.question)}</strong>
        ${language === "en" ? `<small lang="en">${escapeHTML(question.en.question)}</small>` : ""}
      </button>
      <button type="button" class="secondary-button" data-bookmark="${id}" aria-pressed="${saved}"
        aria-label="${escapeHTML(t("study.bookmarkLabel", { number: answerNumber(question) }))}">${t(saved ? "study.saved" : "study.bookmark")}</button>
    </article>`;
  }).join("");
}

function questionReport(question) {
  const subject = encodeURIComponent(t("study.reportSubject", { number: answerNumber(question) }));
  const body = encodeURIComponent(t("study.reportBody", {
    id: question.num, number: answerNumber(question), version: question.catalogueVersion ?? "07.05.2025"
  }));
  return `https://github.com/abubakr380/einbugerungtest/issues/new?title=${subject}&body=${body}`;
}

function glossaryLinks(text = "") {
  const terms = Object.entries(GLOSSARY).filter(([term]) => text.toLowerCase().includes(term.toLowerCase())).slice(0, 3);
  return terms.map(([term, definitions]) =>
    `<details class="word-help"><summary lang="de">${escapeHTML(term)}</summary><p>${escapeHTML(definitions[language])}</p></details>`).join("");
}

function renderGlossary() {
  $("#glossary-list").innerHTML = Object.entries(GLOSSARY)
    .map(([term, definitions]) => `<dt lang="de">${escapeHTML(term)}</dt><dd>${escapeHTML(definitions[language])}</dd>`).join("");
}

async function speakQuestion(question) {
  if (!question) return;
  try {
    if (!await readGerman([question.question, question.imageAlt, ...OPTION_KEYS.map(key => question[key])].filter(Boolean).join(" "))) {
      showToast(t("study.noVoice"));
    }
  } catch { showToast(t("study.voiceFailed")); }
}

function updateStudyReminder(time) {
  const pending = reminderJob.then(async () => {
    const userChange = time !== undefined;
    const scheduledTime = userChange ? time : localStorage.getItem(REMINDER_KEY);
    if (!userChange && !scheduledTime) return false;
    const updated = await scheduleStudyReminder(scheduledTime, {
      title: t("settings.reminderTitle"), body: t("settings.reminderBody")
    }, userChange);
    if (updated && userChange) localStorage.setItem(REMINDER_KEY, time);
    return updated;
  });
  reminderJob = pending.catch(() => {});
  return pending;
}

function bindStudy() {
  $("#state-select").addEventListener("change", async event => {
    try { await progressStore.preferences({ state: event.target.value }); }
    catch (error) { showError(error); renderHome(); }
  });
  const refreshCatalogue = () => { state.catalogueLimit = 24; renderCatalogue(); };
  $("#catalogue-query").addEventListener("input", refreshCatalogue);
  $("#catalogue-topic").addEventListener("change", refreshCatalogue);
  $("#catalogue-status").addEventListener("change", refreshCatalogue);
  $("#catalogue-more").addEventListener("click", () => { state.catalogueLimit += 24; renderCatalogue(); });
  $("#catalogue-list").addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (button?.dataset.question) startQuiz("single", button.dataset.question);
    if (button?.dataset.bookmark) {
      const id = button.dataset.bookmark;
      try { await progressStore.bookmark(id); }
      catch (error) { showError(error); }
      ($(`[data-bookmark="${id}"]`) ?? $("#catalogue-status")).focus();
    }
  });
  $("#quiz-bookmark").addEventListener("click", async () => {
    const quiz = state.quiz;
    if (!quiz || quiz.mode === "strict") return;
    const question = quiz.questions[quiz.index];
    try {
      await progressStore.bookmark(question.num);
      const saved = state.progress.bookmarks.has(question.num);
      $("#quiz-bookmark").setAttribute("aria-pressed", String(saved));
      $("#quiz-bookmark").textContent = t(saved ? "study.saved" : "study.bookmark");
    } catch (error) { showError(error); }
  });
  $("#quiz-speak").addEventListener("click", () => {
    if (state.quiz && state.quiz.mode !== "strict") void speakQuestion(state.quiz.questions[state.quiz.index]);
  });
  $("#results-overlay").addEventListener("click", event => {
    const button = event.target.closest("[data-speak]");
    if (button) void speakQuestion(questionById.get(button.dataset.speak));
  });
  $("#study-form").addEventListener("submit", async event => {
    event.preventDefault();
    try {
      await progressStore.preferences({ examDate: $("#exam-date").value, goal: Number($("#daily-goal").value) });
      showToast(t("settings.planSaved"));
    } catch (error) { showError(error); }
  });
  if (!isNative) return;
  $("#reminder-form").hidden = false;
  try { $("#reminder-time").value = localStorage.getItem(REMINDER_KEY) || ""; }
  catch { /* Reminders remain optional. */ }
  const setReminder = async time => {
    try {
      const available = await updateStudyReminder(time);
      if (!available) { showToast(t("settings.notificationsOff")); return; }
      $("#reminder-time").value = time;
      showToast(t(time ? "settings.reminderSaved" : "settings.reminderOff"));
    } catch (error) { showError(error); }
  };
  $("#reminder-form").addEventListener("submit", event => {
    event.preventDefault();
    if ($("#reminder-time").value) void setReminder($("#reminder-time").value);
  });
  $("#reminder-off").addEventListener("click", () => void setReminder(""));
}

function selectQuestions(mode, category) {
  if (mode === "mock" || mode === "strict") return selectExam(QUESTIONS, selectedState());
  const pool = currentPool();
  if (mode === "daily") return dailyQuestions(pool);
  if (mode === "single") return pool.filter(question => question.num === category);
  if (mode === "weak") return shuffle(pool.filter(question => state.progress.weak.has(question.num)));
  if (mode === "unmastered") {
    return shuffle(pool.filter((question) => !state.progress.mastered.has(question.num)));
  }
  if (mode === "category") {
    const pool = questionsForCategory(category);
    return shuffle(state.themeFilter === "unmastered" ? pool.filter(question => !state.progress.mastered.has(question.num)) : pool);
  }
  return shuffle(pool);
}

function modeLabel({ mode, category, state: region }) {
  if (mode === "category") return categoryLabel(category, region);
  const keys = {
    strict: "mode.exam", mock: "mode.guided", daily: "mode.daily", single: "catalogue.title",
    weak: "mode.mistakes", unmastered: "mode.unmastered", all: "mode.all"
  };
  return t(keys[mode] ?? "mode.all");
}

function startQuiz(mode, category = null, restored = null) {
  const questions = restored?.questions ?? selectQuestions(mode, category);
  if (!questions.length) {
    showToast(t(mode === "weak" ? "mode.noMistakes" : "mode.noOpen"));
    return;
  }

  stopTimer();
  try {
    const preference = localStorage.getItem("eintest_translation");
    state.translation = preference === null ? language === "en" : preference === "true";
  } catch { state.translation = language === "en"; }
  state.lastRun = { mode: mode === "mock" ? "strict" : mode, category };
  const startedAt = restored?.startedAt ?? Date.now();
  const exam = mode === "mock" || mode === "strict";
  state.quiz = {
    mode,
    category,
    state: restored?.state ?? selectedState(),
    scope: progressStore.scope,
    generation: progressStore.doc.generation,
    attemptId: restored?.attemptId ?? (exam ? progressStore.uuid() : null),
    questions,
    index: restored?.index || 0,
    answers: (restored?.answers ?? []).map(answer => {
      const question = questionById.get(answer.num);
      return { question, selected: answer.selected, correct: answer.selected === question.solution };
    }),
    choices: restored?.choices ?? {},
    flags: new Set(restored?.flags ?? []),
    submittedAt: restored?.submittedAt ?? null,
    timedOut: restored?.timedOut ?? false,
    locked: false,
    selected: null,
    startedAt,
    deadline: exam ? restored?.deadline ?? startedAt + EXAM_DURATION : null,
    remainingSeconds: exam ? 60 * 60 : null,
    timerId: null
  };

  $("#quiz-overlay").hidden = false;
  $("#results-overlay").hidden = true;
  document.body.classList.add("overlay-open");
  $("#app").inert = true;
  renderTranslation();
  $("#exam-tools").hidden = mode !== "strict";
  $("#study-actions").hidden = mode === "strict";
  $("#exam-overview").open = false;
  $("#exam-grid").innerHTML = mode === "strict" ? questions.map((_, index) =>
    `<button type="button" data-exam-index="${index}">${index + 1}</button>`).join("") : "";
  if (exam) {
    $("#quiz-timer").classList.remove("is-hidden");
    state.quiz.timerId = window.setInterval(tickTimer, 1000);
    updateTimerDisplay();
  } else {
    $("#quiz-timer").classList.add("is-hidden");
  }
  renderQuestion();
  saveQuizSession();
  if (state.quiz.submittedAt) void finishQuiz(state.quiz.timedOut);
  else if (exam) tickTimer();
  $("#quiz-overlay").scrollTop = 0;
  $("#exit-quiz").focus({ preventScroll: true });
}

function tickTimer() {
  if (!state.quiz?.deadline || state.quiz.submittedAt) return;
  state.quiz.remainingSeconds = Math.max(0, Math.ceil((state.quiz.deadline - Date.now()) / 1000));
  updateTimerDisplay();
  if (state.quiz.remainingSeconds === 0) {
    stopTimer();
    showToast(t("exam.timedOut"));
    if ($("#confirm-dialog").open) $("#confirm-dialog").close();
    void finishQuiz(true);
  }
}

function updateTimerDisplay() {
  if (!state.quiz || state.quiz.remainingSeconds === null) return;
  const minutes = Math.floor(state.quiz.remainingSeconds / 60);
  const seconds = state.quiz.remainingSeconds % 60;
  $("#quiz-timer b").textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  $("#quiz-timer").classList.toggle("is-urgent", state.quiz.remainingSeconds <= 300);
}

function stopTimer() {
  if (state.quiz?.timerId) window.clearInterval(state.quiz.timerId);
  if (state.quiz) state.quiz.timerId = null;
}

function renderQuestion({ scroll = true } = {}) {
  const quiz = state.quiz;
  if (!quiz) return;
  const question = quiz.questions[quiz.index];
  const current = quiz.index + 1;
  const progress = percentage(current, quiz.questions.length);
  const strict = quiz.mode === "strict";
  quiz.locked = false;
  quiz.selected = null;

  $("#quiz-progress-text").textContent = t("common.score", { correct: current, total: quiz.questions.length });
  $("#quiz-mode-badge").textContent = modeLabel(quiz);
  $("#quiz-progress-fill").style.width = `${progress}%`;
  $("#question-number").textContent = t("quiz.question", { number: answerNumber(question) });
  $("#question-category").textContent = regionLabel(questionState(question)) || categoryLabel(question.category);
  $("#quiz-question").textContent = question.question;
  $("#question-translation").hidden = strict;
  $("#question-translation p").textContent = strict ? "" : question.en.question;

  const image = $("#question-image");
  const credit = $("#question-image-credit");
  credit.hidden = !question.imageCredit;
  credit.textContent = question.imageCredit || "";
  if (question.image) {
    image.src = question.image;
    image.alt = question.imageAlt || t("quiz.imageAlt");
    image.lang = question.imageAlt ? "de" : language;
    image.hidden = false;
  } else {
    image.hidden = true;
    image.removeAttribute("src");
  }

  $("#quiz-options").innerHTML = OPTION_KEYS.map((key) => `
    <button class="option-button" type="button" data-option="${key}">
      <span class="option-letter">${key.toUpperCase()}</span>
      <span class="option-text"><span lang="de">${escapeHTML(question[key])}</span>${strict ? "" :
        `<small class="option-translation" lang="en">${escapeHTML(question.en[key])}</small>`}</span>
      <span class="option-status"></span>
    </button>`).join("");
  $("#feedback-panel").hidden = true;
  $("#feedback-panel").classList.remove("is-correct", "is-wrong");
  $("#previous-question").disabled = quiz.index === 0;
  $("#next-question").disabled = !strict || (quiz.submittedAt && quiz.finishing);
  $("#next-question span").textContent = t(quiz.index === quiz.questions.length - 1 ? (strict ? "exam.submitAction" : "results.show") : "quiz.next");
  const saved = state.progress.bookmarks.has(question.num);
  $("#quiz-bookmark").setAttribute("aria-pressed", String(saved));
  $("#quiz-bookmark").textContent = t(saved ? "study.saved" : "study.bookmark");
  const previous = strict ? null : quiz.answers[quiz.index];
  if (previous) {
    quiz.locked = true;
    quiz.selected = previous.selected;
    renderAnswer(previous.question, previous.selected, previous.correct, false);
  }
  if (strict) renderExamControls(quiz);
  if (scroll) $(".quiz-main").scrollTop = 0;
}

function renderExamControls(quiz) {
  const id = quiz.questions[quiz.index].num;
  const flagged = quiz.flags.has(id);
  $("#exam-flag").setAttribute("aria-pressed", String(flagged));
  $("#exam-flag").textContent = t(flagged ? "exam.unflag" : "exam.flag");
  $("#exam-flag").disabled = Boolean(quiz.submittedAt);
  $("#exam-submit").textContent = t(quiz.submittedAt ? "exam.saveResult" : "exam.submit");
  $$("#quiz-options button").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.option === quiz.choices[id]));
    button.disabled = Boolean(quiz.submittedAt);
  });
  $$("#exam-grid button").forEach((button, index) => {
    const number = quiz.questions[index].num;
    const answered = Boolean(quiz.choices[number]);
    const marked = quiz.flags.has(number);
    button.setAttribute("aria-label", t("exam.item", {
      number: index + 1, status: t(answered ? "exam.answered" : "exam.open"), marked: marked ? t("exam.marked") : ""
    }));
    button.setAttribute("aria-current", index === quiz.index ? "step" : "false");
    button.classList.toggle("answered", answered);
    button.classList.toggle("marked", marked);
  });
  $("#exam-overview-label").textContent = t("exam.overviewCount", {
    answered: Object.keys(quiz.choices).length, total: quiz.questions.length
  });
}

async function answerQuestion(selected) {
  const quiz = state.quiz;
  if (!quiz || quiz.locked || quiz.finishing || quiz.submittedAt || !OPTION_KEYS.includes(selected)) return;
  if (quiz.deadline && Date.now() >= quiz.deadline) { tickTimer(); return; }
  const question = quiz.questions[quiz.index];
  if (quiz.mode === "strict") {
    quiz.choices[question.num] = selected;
    saveQuizSession();
    renderExamControls(quiz);
    return;
  }
  const correct = selected === question.solution;
  quiz.locked = true;
  quiz.selected = selected;
  quiz.answers.push({ question, selected, correct });

  saveQuizSession();
  renderAnswer(question, selected, correct);
  try { await progressStore.answer(question.num, correct, quiz); }
  catch (error) { showError(error); }
}

function renderAnswer(question, selected, correct, scroll = true) {
  $$(".option-button", $("#quiz-options")).forEach((button) => {
    const option = button.dataset.option;
    button.disabled = true;
    if (option === question.solution) {
      button.classList.add("is-correct");
      $(".option-status", button).innerHTML = `${svgIcon("check")}<span class="sr-only">${t("study.correct")}</span>`;
    } else if (option === selected) {
      button.classList.add("is-wrong");
      $(".option-status", button).innerHTML = `${svgIcon("x")}<span class="sr-only">${t("study.incorrect")}</span>`;
    }
  });

  const feedback = $("#feedback-panel");
  feedback.hidden = false;
  feedback.classList.add(correct ? "is-correct" : "is-wrong");
  $("#feedback-icon").innerHTML = svgIcon(correct ? "check" : "x");
  $("#feedback-title").textContent = t(correct ? "study.feedbackCorrect" : "study.feedbackWrong");
  $("#feedback-context").textContent = question.context;
  $("#feedback-translation p").textContent = question.en.context;
  $("#feedback-source").href = question.source ?? "https://oet.bamf.de/ords/oetut/f?p=514:1";
  $("#feedback-report").href = questionReport(question);
  $("#feedback-glossary").innerHTML = glossaryLinks(question.context);
  $("#next-question").disabled = false;
  if (scroll) window.setTimeout(() => {
    if (state.quiz?.questions[state.quiz.index] === question) $("#feedback-panel").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, 120);
}

function previousQuestion() {
  const quiz = state.quiz;
  if (!quiz || quiz.index === 0 || quiz.finishing) return;
  goToQuestion(quiz.index - 1);
}

function nextQuestion() {
  const quiz = state.quiz;
  if (!quiz || quiz.finishing || (quiz.mode !== "strict" && !quiz.locked)) return;
  if (quiz.index >= quiz.questions.length - 1) {
    if (quiz.mode === "strict") confirmSubmit();
    else void finishQuiz();
    return;
  }
  goToQuestion(quiz.index + 1);
}

function goToQuestion(index) {
  const quiz = state.quiz;
  if (!quiz || quiz.finishing || !Number.isInteger(index) || index < 0 || index >= quiz.questions.length) return;
  quiz.index = index;
  void stopSpeech();
  renderQuestion();
  saveQuizSession();
  $("#quiz-question").focus({ preventScroll: true });
}

function confirmSubmit() {
  const quiz = state.quiz;
  if (!quiz || quiz.finishing) return;
  if (quiz.submittedAt) { void finishQuiz(quiz.timedOut); return; }
  if (Date.now() >= quiz.deadline) { tickTimer(); return; }
  const open = quiz.questions.length - Object.keys(quiz.choices).length;
  openConfirm({
    title: t("exam.confirmSubmit"),
    message: t("exam.submitDetail", { open, marked: quiz.flags.size }),
    confirmLabel: t("exam.submitAction"),
    action: () => finishQuiz()
  });
}

async function finishQuiz(timedOut = false) {
  const quiz = state.quiz;
  if (!quiz || quiz.finishing) return;
  const strict = quiz.mode === "strict";
  const exam = strict || quiz.mode === "mock";
  if (exam) {
    quiz.timedOut = quiz.submittedAt ? quiz.timedOut : timedOut || Date.now() >= quiz.deadline;
    quiz.submittedAt ??= quiz.timedOut ? quiz.deadline : Date.now();
    const saved = saveQuizSession();
    if (saved?.submittedAt && saved.attemptId === quiz.attemptId) {
      quiz.choices = saved.choices ?? quiz.choices;
      quiz.submittedAt = saved.submittedAt;
      quiz.timedOut = saved.timedOut;
    }
  }
  quiz.finishing = true;
  stopTimer();
  void stopSpeech();
  if (!strict && quiz.timedOut) {
    for (let index = quiz.answers.length; index < quiz.questions.length; index += 1) {
      quiz.answers.push({ question: quiz.questions[index], selected: null, correct: false, unanswered: true });
    }
  }

  const correct = quiz.answers.filter(answer => answer.correct).length;
  const score = strict ? gradeExam(quiz.questions, quiz.choices) : {
    answers: [...quiz.answers], correct, total: quiz.questions.length, passed: exam ? correct >= 17 : null
  };
  if (exam) {
    try {
      await progressStore.exam({ id: quiz.attemptId, state: quiz.state, type: strict ? "strict" : "guided",
        answers: score.answers, at: quiz.submittedAt }, quiz);
    } catch (error) {
      quiz.finishing = false;
      if (quiz.generation !== progressStore.doc.generation) closeOverlays();
      else if (strict) renderExamControls(quiz);
      showError(error);
      return;
    }
  }

  state.result = { ...score, mode: quiz.mode, timedOut: quiz.timedOut };
  state.quiz = null;
  clearQuizSession(quiz);
  $("#quiz-overlay").hidden = true;
  renderResults();
  $("#results-overlay").hidden = false;
  $(".results-main").scrollTop = 0;
  $("#results-title").focus();
}

function renderResults() {
  const result = state.result;
  if (!result) return;
  $("#result-score").textContent = t("common.score", { correct: result.correct, total: result.total });
  $("#results-title").textContent = t(result.passed === null ? "results.practice" : result.passed ? "progress.passed" : "progress.failed");
  $(".score-hero").classList.toggle("failed", result.passed === false);
  $("#result-pass-note").hidden = result.passed === null;

  const groups = new Map();
  result.answers.forEach((answer) => {
    const key = questionState(answer.question) || answer.question.category;
    if (!groups.has(key)) groups.set(key, { correct: 0, total: 0 });
    const group = groups.get(key);
    group.total += 1;
    if (answer.correct) group.correct += 1;
  });
  $("#category-breakdown").innerHTML = [...groups.entries()].map(([category, values]) => {
    const progress = percentage(values.correct, values.total);
    const title = regionLabel(category) || categoryLabel(category);
    return `<div class="breakdown-item">
      <div class="breakdown-line"><strong>${escapeHTML(title)}</strong><small>${values.correct} / ${values.total}</small></div>
      <span class="meter" aria-hidden="true"><i style="width:${progress}%"></i></span>
    </div>`;
  }).join("");

  const wrong = result.answers.filter(answer => !answer.correct && !answer.unanswered);
  const unanswered = result.answers.filter(answer => answer.unanswered);
  $("#wrong-review-count").textContent = String(wrong.length);
  $("#wrong-review-list").innerHTML = wrong.length ? wrong.map(reviewCard).join("") :
    `<p class="empty-message">${t("results.noWrong")}</p>`;
  $("#unanswered-review").hidden = !unanswered.length;
  $("#unanswered-count").textContent = String(unanswered.length);
  $("#unanswered-list").innerHTML = unanswered.map(reviewCard).join("");
  $("#correct-review").hidden = result.passed === null || !result.correct;
  $("#correct-list").innerHTML = result.passed === null ? "" : result.answers.filter(answer => answer.correct).map(reviewCard).join("");
}

function reviewCard({ question, selected }) {
  return `<article class="review-item">
    <small>${escapeHTML(t("quiz.question", { number: answerNumber(question) }))}</small>
    <h3 lang="de">${escapeHTML(question.question)}</h3>
    ${question.image ? `<img loading="lazy" src="${escapeHTML(question.image)}" lang="${question.imageAlt ? "de" : language}" alt="${escapeHTML(question.imageAlt || t("quiz.imageAlt"))}">` : ""}
    ${question.imageCredit ? `<small class="image-credit" lang="de">${escapeHTML(question.imageCredit)}</small>` : ""}
    <dl>
      <div class="review-answer"><dt>${t("results.yourAnswer")}</dt><dd${selected ? ' lang="de"' : ""}>${escapeHTML(selected ? question[selected] : t("results.noAnswer"))}</dd></div>
      <div class="review-answer correct"><dt>${t("results.correctAnswer")}</dt><dd lang="de">${escapeHTML(question[question.solution])}</dd></div>
    </dl>
    <p lang="de">${escapeHTML(question.context)}</p>
    <details><summary>${t("study.englishTranslation")}</summary><p lang="en">${escapeHTML(question.en.question)}</p>
      <p lang="en">${escapeHTML(question.en.context)}</p></details>
    <div class="inline-actions"><button type="button" class="text-button" data-speak="${question.num}">${t("study.listen")}</button>
      ${glossaryLinks(question.context)} <a href="${escapeHTML(question.source ?? "https://oet.bamf.de/ords/oetut/f?p=514:1")}" target="_blank" rel="noopener noreferrer">${t("study.source")}</a>
      <a href="${escapeHTML(questionReport(question))}">${t("study.report")}</a></div>
  </article>`;
}

function closeOverlays(goHome = true) {
  stopTimer();
  void stopSpeech();
  clearQuizSession(state.quiz);
  state.quiz = null;
  state.result = null;
  $("#quiz-overlay").hidden = true;
  $("#results-overlay").hidden = true;
  document.body.classList.remove("overlay-open");
  $("#app").inert = false;
  renderAll();
  if (goHome) switchTab("home");
}

function retryLastRun() {
  const lastRun = state.lastRun;
  closeOverlays(false);
  if (lastRun) startQuiz(lastRun.mode, lastRun.category);
}

function renderTranslation() {
  const visible = state.translation && state.quiz?.mode !== "strict";
  $("#translation-toggle").setAttribute("aria-pressed", String(visible));
  $("#translation-toggle span").textContent = t(visible ? "study.hideEnglish" : "study.showEnglish");
  $("#quiz-overlay").classList.toggle("translation-visible", visible);
}

function toggleTranslation() {
  if (state.quiz?.mode === "strict") return;
  state.translation = !state.translation;
  renderTranslation();
  try { localStorage.setItem("eintest_translation", String(state.translation)); } catch { /* Translation still works without storage. */ }
}

function openConfirm({ title, message, confirmLabel, action, destructive = false }) {
  state.dialogAction = action;
  $("#dialog-title").textContent = title;
  $("#dialog-message").textContent = message;
  $("#dialog-confirm").textContent = confirmLabel;
  $("#dialog-confirm").className = destructive ? "danger-button filled" : "primary-button";
  $("#confirm-dialog").showModal();
}

async function resetProgress() {
  await progressStore.reset();
  clearQuizSession();
  showToast(t("settings.resetDone"));
}

function bindEvents() {
  const renderConnectedDevices = bindProfile(progressStore, { showToast, openConfirm });
  bindStudy();
  $$(".tab-button").forEach((button) => button.addEventListener("click", () => switchTab(button.dataset.tab)));
  $(".brand").addEventListener("click", (event) => { event.preventDefault(); switchTab("home"); });
  $$('[data-start-mode]').forEach((button) => button.addEventListener("click", () => startQuiz(button.dataset.startMode)));
  $("#practice-title").closest("section").addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (button) startQuiz("category", button.dataset.category);
  });
  $("#theme-filter").addEventListener("click", event => {
    const button = event.target.closest('[data-theme-filter]');
    if (!button) return;
    state.themeFilter = button.dataset.themeFilter;
    $$("[data-theme-filter]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    renderPractice();
  });
  $("#open-progress").addEventListener("click", () => switchTab("stats"));
  $("#open-settings").addEventListener("click", () => switchTab("settings"));
  $("#open-state").addEventListener("click", () => {
    switchTab("settings");
    $("#state-select").focus();
  });
  $("#open-profile").addEventListener("click", () => {
    switchTab("settings");
    $("#profile-title").focus();
    $("#profile-title").scrollIntoView({ block: "start" });
  });
  $("#theme-stats").addEventListener("click", event => {
    const button = event.target.closest('[data-category]');
    if (button) startQuiz("category", button.dataset.category);
  });
  $("#ios-help-close").addEventListener("click", () => {
    $("#ios-help").hidden = true;
    try { localStorage.setItem("eintest_ios_tip_dismissed", "true"); } catch { /* Optional preference. */ }
  });
  $("#quiz-options").addEventListener("click", (event) => {
    const button = event.target.closest("[data-option]");
    if (button) answerQuestion(button.dataset.option);
  });
  $("#previous-question").addEventListener("click", previousQuestion);
  $("#next-question").addEventListener("click", nextQuestion);
  $("#translation-toggle").addEventListener("click", toggleTranslation);
  $("#exam-grid").addEventListener("click", event => {
    const button = event.target.closest("[data-exam-index]");
    if (button) {
      $("#exam-overview").open = false;
      goToQuestion(Number(button.dataset.examIndex));
    }
  });
  $("#exam-flag").addEventListener("click", () => {
    const quiz = state.quiz;
    if (!quiz || quiz.mode !== "strict" || quiz.submittedAt) return;
    const id = quiz.questions[quiz.index].num;
    if (!quiz.flags.delete(id)) quiz.flags.add(id);
    saveQuizSession();
    renderExamControls(quiz);
  });
  $("#exam-submit").addEventListener("click", confirmSubmit);
  $("#exit-quiz").addEventListener("click", () => openConfirm({
    title: t("quiz.confirmExit"),
    message: t(state.quiz?.mode === "strict" ? "quiz.leaveExam" : "quiz.leavePractice"),
    confirmLabel: t("quiz.leaveAction"),
    action: () => closeOverlays(false),
    destructive: state.quiz?.mode === "strict"
  }));
  $("#close-results").addEventListener("click", () => closeOverlays(false));
  $("#back-home").addEventListener("click", () => closeOverlays(true));
  $("#try-again").addEventListener("click", retryLastRun);
  $("#reset-progress").addEventListener("click", () => openConfirm({
    title: t("settings.confirmReset"),
    message: t("settings.resetDetail"),
    confirmLabel: t("settings.resetAction"),
    action: resetProgress,
    destructive: true
  }));
  $("#dialog-cancel").addEventListener("click", () => $("#confirm-dialog").close());
  $("#dialog-confirm").addEventListener("click", () => {
    const action = state.dialogAction;
    state.dialogAction = null;
    $("#confirm-dialog").close();
    Promise.resolve().then(() => action?.()).catch(showError);
  });
  $("#confirm-dialog").addEventListener("cancel", () => { state.dialogAction = null; });
  window.addEventListener("hashchange", () => {
    if (!state.quiz && !state.result) switchTab(location.hash.slice(1), false);
  });
  if (isNative) return renderConnectedDevices;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.deferredInstall = event;
    $("#install-button").classList.remove("is-hidden");
  });
  $("#install-button").addEventListener("click", async () => {
    if (!state.deferredInstall) return;
    state.deferredInstall.prompt();
    await state.deferredInstall.userChoice;
    state.deferredInstall = null;
    $("#install-button").classList.add("is-hidden");
  });
  window.addEventListener("appinstalled", () => {
    state.deferredInstall = null;
    $("#install-button").classList.add("is-hidden");
    showToast(t("app.installed"));
  });
  return renderConnectedDevices;
}

function renderThemeStats() {
  const themes = [...orderedCategories(), regionalCategory];
  $("#theme-stats").innerHTML = themes.map(category => {
    const pool = questionsForCategory(category);
    const mastered = pool.filter(q => state.progress.mastered.has(q.num)).length;
    const value = percentage(mastered, pool.length);
    return `<button type="button" class="breakdown-item theme-stat" data-category="${escapeHTML(category)}">
      <span class="breakdown-line"><strong>${escapeHTML(categoryLabel(category))}</strong><small>${mastered} / ${pool.length}</small></span>
      <span class="meter" aria-hidden="true"><i style="width:${value}%"></i></span>
    </button>`;
  }).join("");
}

function renderSyncStatus() {
  const { status, message } = state.syncStatus;
  const key = `sync.${status}`;
  $("#sync-status").textContent = message ? errorText(message, key) : t(key);
  $("#sync-status").dataset.status = status;
}

function quizSessionKey(scope = progressStore.scope) { return `eintest_quiz_v2:${scope}`; }

function legacyQuizKey(scope = progressStore.scope) {
  if (scope === "guest") return "eintest_quiz:guest";
  if (scope.startsWith("legacy:")) return `eintest_quiz:user:${scope.slice(7)}`;
  return null;
}

function clearQuizSession(quiz) {
  try {
    const key = quizSessionKey(quiz?.scope);
    const current = JSON.parse(localStorage.getItem(key));
    if (!quiz || current?.startedAt === quiz.startedAt) localStorage.removeItem(key);
    const legacy = legacyQuizKey(quiz?.scope);
    if (legacy && (!quiz || JSON.parse(localStorage.getItem(legacy))?.startedAt === quiz.startedAt)) localStorage.removeItem(legacy);
  } catch { /* A missing saved session does not block navigation. */ }
}

function saveQuizSession() {
  const quiz = state.quiz;
  if (!quiz || quiz.finishing) return;
  try {
    const key = quizSessionKey(quiz.scope);
    const saved = JSON.parse(localStorage.getItem(key));
    if (quiz.attemptId && saved?.attemptId === quiz.attemptId && saved.submittedAt) return saved;
    const draft = {
      version: 2, mode: quiz.mode, category: quiz.category, state: quiz.state, generation: quiz.generation,
      ids: quiz.questions.map(q => q.num), index: quiz.index,
      answers: quiz.answers.map(a => ({ num: a.question.num, selected: a.selected })),
      attemptId: quiz.attemptId, choices: quiz.choices, flags: [...quiz.flags],
      startedAt: quiz.startedAt, deadline: quiz.deadline, submittedAt: quiz.submittedAt, timedOut: quiz.timedOut
    };
    localStorage.setItem(key, JSON.stringify(draft));
    return draft;
  } catch { /* Progress has its own durable storage and sync status. */ }
}
function restoreQuizSession() {
  try {
    const legacy = legacyQuizKey();
    const saved = JSON.parse(localStorage.getItem(quizSessionKey()) ?? (legacy ? localStorage.getItem(legacy) : null));
    const draft = readQuizDraft(saved, QUESTIONS, progressStore.doc.generation);
    if (draft) {
      startQuiz(draft.mode, draft.category, draft);
      if (!draft.submittedAt) showToast(t("quiz.restored"));
    }
  } catch { /* Ignore invalid session data, preserve learning progress. */ }
}

function registerServiceWorker() {
  if (isNative || !("serviceWorker" in navigator) || location.protocol === "file:") return;
  let wasControlled = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!wasControlled) { wasControlled = true; return; }
    if (refreshing) return;
    refreshing = true; saveQuizSession(); location.reload();
  });
  navigator.serviceWorker.register("./sw.js").then(registration => {
    const offer = () => { if (registration.waiting) $("#update-banner").hidden = false; };
    offer();
    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      installing?.addEventListener('statechange', () => { if (installing.state === 'installed' && navigator.serviceWorker.controller) offer(); });
    });
    $("#apply-update").addEventListener('click', () => { saveQuizSession(); registration.waiting?.postMessage({ type: 'SKIP_WAITING' }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) registration.update().catch(() => {}); });
  }).catch(() => {});
}

function setupDeviceSupport() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  try { $("#ios-help").hidden = isNative || !ios || standalone || localStorage.getItem('eintest_ios_tip_dismissed') === 'true'; } catch { /* Nonessential tip. */ }
  if (standalone) navigator.storage?.persist?.().catch(() => {});
  window.addEventListener('online', () => progressStore.sync());
  window.addEventListener('pagehide', saveQuizSession);
  window.addEventListener('storage', event => { if (event.key === progressStore.key()) progressStore.refreshLocal(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { saveQuizSession(); void progressStore.sync(); }
    else { tickTimer(); void progressStore.refreshLocal(); void progressStore.sync(); }
  });
}

function init() {
  const renderConnectedDevices = bindEvents();
  bindLanguage(() => {
    renderRegions();
    renderGlossary();
    renderAll({ updatePlan: false });
    renderConnectedDevices();
    if (state.quiz) {
      renderTranslation();
      renderQuestion({ scroll: false });
    }
    if (state.result) renderResults();
    $("#toast").hidden = true;
    if (isNative) void updateStudyReminder().catch(showError);
  });
  renderRegions();
  renderGlossary();
  if (progressStore.storageError) state.syncStatus = { status: "error", message: progressStore.storageError };
  renderAll();
  const initialTab = location.hash.slice(1);
  switchTab(initialTab, false);
  registerServiceWorker();
  setupDeviceSupport();
  restoreQuizSession();
  void progressStore.sync();
  Promise.resolve(listenToDevice({
    resume: () => { tickTimer(); void progressStore.refreshLocal(); void progressStore.sync(); },
    today: () => { if (!state.quiz && !state.result) { switchTab("home"); startQuiz("daily"); } },
    back: () => {
      const modal = $("dialog[open]");
      if (modal) modal.close();
      else if (state.quiz) $("#exit-quiz").click();
      else if (state.result) closeOverlays();
      else if (state.activeTab !== "home") switchTab("home");
      else return false;
    }
  })).catch(showError);
}

init();
