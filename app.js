import { QUESTIONS } from "./questions.js";
import { LearningStore } from "./learning-store.js";
import { SYNC_API } from "./sync-config.js";
import { EXAM_DURATION, OPTION_KEYS, STATES, gradeExam, questionState, readQuizDraft, selectExam, shuffle, studyPool } from "./quiz-model.js";
import { dueQuestions, remainingDays, studyStreak } from "./learning-progress.js";
import { deviceCredentials, isNative, listenToDevice, readGerman, scheduleStudyReminder, stopSpeech } from "./platform.js";
import { bindProfile, renderProfile } from "./profile-ui.js";
import { GLOSSARY, dailyPlan, searchQuestions } from "./study-model.js";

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

const CATEGORY_META = {
  "History": { label: "Geschichte", icon: "landmark", color: "#a980ff" },
  "Geography": { label: "Geografie", icon: "globe", color: "#5cb8ee" },
  "Law": { label: "Recht", icon: "scale", color: "#4ad9e8" },
  "State": { label: "Staat", icon: "parliament", color: "#68aaff" },
  "Democracy & Politics": { label: "Demokratie & Politik", icon: "parliament", color: "#68aaff" },
  "Rights & Freedoms": { label: "Rechte & Freiheiten", icon: "shield", color: "#45d79a" },
  "Constitution": { label: "Grundgesetz", icon: "document", color: "#ffad63" },
  "Federal System": { label: "Föderales System", icon: "network", color: "#8e9dff" },
  "Elections": { label: "Wahlen", icon: "check-square", color: "#59d5bd" },
  "Education & Religion": { label: "Bildung & Religion", icon: "book", color: "#dc8aff" },
  "Economy & Employment": { label: "Wirtschaft & Arbeit", icon: "briefcase", color: "#f1b45f" },
  "Others": { label: "Sonstiges", icon: "layers", color: "#94a3b8" },
  "General": { label: "Sonstiges", icon: "layers", color: "#94a3b8" },
  "History & Geography": { label: "Geschichte & Geografie", icon: "landmark", color: "#a980ff" },
  "Law & Governance": { label: "Recht & Staat", icon: "scale", color: "#4ad9e8" }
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
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11a3 3 0 0 1 3 3v14a3.5 3.5 0 0 0-3.5-3.5H4V5.5Z"/><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H14v17a3.5 3.5 0 0 1 3.5-3.5H20v-11Z"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2"/>',
  newspaper: '<path d="M5 4h14v16H5a2 2 0 0 1-2-2V6"/><path d="M8 8h7M8 12h8M8 16h5"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5"/>',
  arrow: '<path d="m9 5 7 7-7 7"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  clipboard: '<path d="M8 3h8v3H8zM6 5h12a2 2 0 0 1 2 2v14H4V7a2 2 0 0 1 2-2Z"/><path d="m8 13 3 3 5-6"/>'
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
  catalogueLimit: 24
};

const progressStore = new LearningStore({
  storage: localStorage,
  api: SYNC_API,
  credentials: deviceCredentials,
  onChange: () => { state.progress = progressStore.summary(); renderAll(); },
  onStatus: (status, message) => renderSyncStatus(status, message)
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

function categoryLabel(category) {
  if (category === regionalCategory) return STATES[selectedState()];
  return CATEGORY_META[category]?.label || category || "Sonstiges";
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

function switchTab(tab, updateHash = true) {
  if (!["home", "practice", "catalogue", "stats"].includes(tab)) tab = "home";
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
  if (updateHash && location.hash !== `#${tab}`) history.replaceState(null, "", `#${tab}`);
  if (tab === "practice") renderPractice();
  if (tab === "catalogue") renderCatalogue();
  if (tab === "stats") renderStats();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderHome() {
  const pool = currentPool();
  const mastered = pool.filter(question => state.progress.mastered.has(question.num)).length;
  const remaining = pool.length - mastered;
  const accuracy = getAccuracy();
  const weakCount = pool.filter(question => state.progress.weak.has(question.num)).length;
  $("#home-mastered").textContent = mastered;
  $("#home-remaining").textContent = remaining;
  $("#home-accuracy").textContent = `${accuracy}%`;
  $("#header-mastered").textContent = mastered;
  $("#weak-count").textContent = weakCount;
  $("#unmastered-count").textContent = remaining;
  $("#all-progress-fill").style.width = `${percentage(mastered, pool.length)}%`;
  $("#mini-ring-fill").parentElement.style.setProperty("--ring-angle", `${percentage(mastered, pool.length) * 3.6}deg`);
  $("#brand-state").textContent = STATES[selectedState()];
  $("#exam-region").textContent = STATES[selectedState()];
  $("#state-select").value = selectedState();
}

function renderPractice() {
  const pool = currentPool();
  const mastered = pool.filter(question => state.progress.mastered.has(question.num)).length;
  $("#theme-summary").textContent = `${mastered} von ${pool.length} Fragen gemeistert · ${percentage(mastered, pool.length)}%`;
  const regional = questionsForCategory(regionalCategory);
  const regionalMastered = regional.filter(question => state.progress.mastered.has(question.num)).length;
  $("#regional-name").textContent = STATES[selectedState()];
  $("#berlin-category-count").textContent = `${regionalMastered} / ${regional.length}`;
  $("#berlin-category-fill").style.width = `${percentage(regionalMastered, regional.length)}%`;
  $("#berlin-category-fill").style.setProperty("--progress-color", "#ff6f7b");
  $("#berlin-category-card").disabled = state.themeFilter === "unmastered" && regionalMastered === regional.length;

  $("#category-list").innerHTML = orderedCategories().map((category) => {
    const meta = CATEGORY_META[category] || CATEGORY_META.Others;
    const questions = questionsForCategory(category);
    const mastered = questions.filter((question) => state.progress.mastered.has(question.num)).length;
    const progress = percentage(mastered, questions.length);
    return `
      <button class="category-card" type="button" data-category="${escapeHTML(category)}" ${state.themeFilter === "unmastered" && mastered === questions.length ? "disabled" : ""}>
        <span class="mode-icon" style="--category-color:${meta.color};color:${meta.color};background:color-mix(in srgb, ${meta.color} 13%, transparent);border-color:color-mix(in srgb, ${meta.color} 19%, transparent)">${svgIcon(meta.icon)}</span>
        <span>
          <span class="category-line"><strong>${escapeHTML(meta.label || category)}</strong><small>${progress}%</small></span>
          <small class="theme-detail">${mastered} / ${questions.length} gemeistert · ${questions.length - mastered} offen</small>
          <em style="--progress-color:${meta.color}"><i style="width:${progress}%"></i></em>
        </span>
        <span class="mode-arrow">${svgIcon("arrow")}</span>
      </button>`;
  }).join("");
}

function renderStats() {
  const { totals, streaks, settings } = state.progress;
  const examHistory = state.progress.examHistory.filter(exam => exam.state === selectedState());
  const accuracy = getAccuracy();
  $("#stats-accuracy").textContent = `${accuracy}%`;
  $("#stats-ring-value").style.strokeDashoffset = String(100 - accuracy);
  $("#stats-answered").textContent = totals.answered;
  $("#stats-correct").textContent = totals.correct;
  $("#stats-wrong").textContent = totals.wrong;
  $("#stats-mastered").textContent = $("#home-mastered").textContent;
  $("#current-streak").textContent = streaks.current;
  $("#best-streak").textContent = streaks.best;
  $("#history-count").textContent = `${examHistory.length} ${examHistory.length === 1 ? "Versuch" : "Versuche"}`;

  let message = "Beantworte deine erste Frage, um deine Statistik zu starten.";
  if (totals.answered && accuracy < 60) message = "Deine Fehler zeigen dir genau, was du als Nächstes üben solltest.";
  if (accuracy >= 60) message = "Gute Basis — wiederhole jetzt gezielt deine Schwachstellen.";
  if (accuracy >= 80) message = "Sehr solide. Mit regelmäßigen Probeprüfungen hältst du dein Niveau.";
  $("#accuracy-message").textContent = message;
  $("#study-streak").textContent = studyStreak(progressStore.doc.days);
  if (document.activeElement !== $("#exam-date")) $("#exam-date").value = settings.examDate;
  if (document.activeElement !== $("#daily-goal")) $("#daily-goal").value = settings.goal;
  renderThemeStats();

  const history = $("#exam-history");
  if (!examHistory.length) {
    history.innerHTML = '<div class="history-empty">Noch keine Probeprüfung abgeschlossen.</div>';
    return;
  }
  history.innerHTML = examHistory.slice(0, 8).map((exam) => {
    const date = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(exam.date));
    return `
      <div class="history-item">
        <span class="history-icon">${svgIcon("clipboard")}</span>
        <span><strong>${exam.score} / ${exam.total} richtig</strong><small>${escapeHTML(date)} · ${exam.type === "strict" ? "Prüfungsmodus" : "Geführte Übung"}</small></span>
        <span class="status-badge${exam.passed ? "" : " failed"}">${exam.passed ? "BESTANDEN" : "NICHT BESTANDEN"}</span>
      </div>`;
  }).join("");
}

function renderAll() {
  renderHome();
  renderPractice();
  renderStats();
  renderDaily();
  renderCatalogue();
  renderProfile(progressStore);
}

function dailyQuestions(pool) { return dailyPlan(pool, state.progress).questions; }

function renderDaily() {
  const { questions, due, studied, remaining } = dailyPlan(currentPool(), state.progress);
  const days = remainingDays(state.progress.settings.examDate);
  const calendar = days === null ? "" : days < 0 ? " · Prüfungstermin vergangen" : days === 0 ? " · Prüfung heute" : ` · ${days} Tage bis zur Prüfung`;
  const progress = remaining === 0 ? "Tagesziel erreicht" : `${studied} von ${state.progress.settings.goal} Fragen für heute`;
  $("#daily-description").textContent = `${progress} · ${due} fällig${calendar}`;
  $("#start-daily").disabled = questions.length === 0;
}

function renderCatalogue() {
  if (state.activeTab !== "catalogue") return;
  const topic = $("#catalogue-topic");
  const previous = topic.value;
  topic.replaceChildren(new Option("Alle Themen", ""), new Option(STATES[selectedState()], regionalCategory),
    ...orderedCategories().map(category => new Option(categoryLabel(category), category)));
  topic.value = [...topic.options].some(option => option.value === previous) ? previous : "";
  const found = searchQuestions(currentPool(), state.progress, {
    query: $("#catalogue-query").value, topic: topic.value, status: $("#catalogue-status").value
  });
  $("#catalogue-count").textContent = `${found.length} ${found.length === 1 ? "Frage" : "Fragen"}`;
  $("#catalogue-more").hidden = found.length <= state.catalogueLimit;
  $("#catalogue-list").innerHTML = found.slice(0, state.catalogueLimit).map(question => {
    const id = question.num;
    const saved = state.progress.bookmarks.has(id);
    return `<article class="catalogue-item glass-card">
      <button type="button" class="catalogue-open" data-question="${id}">
        <small>${escapeHTML(answerNumber(question))} · ${escapeHTML(STATES[questionState(question)] || categoryLabel(question.category))}</small>
        <strong>${escapeHTML(question.question)}</strong>
      </button>
      <button type="button" class="secondary-button" data-bookmark="${id}" aria-pressed="${saved}"
        aria-label="Frage ${escapeHTML(answerNumber(question))} merken">${saved ? "Gemerkt" : "Merken"}</button>
    </article>`;
  }).join("");
}

function questionReport(question) {
  const subject = encodeURIComponent(`Fragenhinweis · ${answerNumber(question)}`);
  const body = encodeURIComponent(`App-ID: ${question.num}\nBAMF-Nummer: ${answerNumber(question)}\nKatalog: ${question.catalogueVersion ?? "07.05.2025"}\n\nHinweis:\n`);
  return `https://github.com/abubakr380/einbugerungtest/issues/new?title=${subject}&body=${body}`;
}

function glossaryLinks(text) {
  const terms = Object.entries(GLOSSARY).filter(([term]) => text.toLowerCase().includes(term.toLowerCase())).slice(0, 3);
  return terms.map(([term, definition]) => `<details class="word-help"><summary>${escapeHTML(term)}</summary><p>${escapeHTML(definition)}</p></details>`).join("");
}

async function speakQuestion(question) {
  if (!question) return;
  try {
    if (!await readGerman([question.question, question.imageAlt, ...OPTION_KEYS.map(key => question[key])].filter(Boolean).join(" "))) {
      showToast("Auf diesem Gerät ist keine deutsche Vorlesestimme verfügbar.");
    }
  } catch { showToast("Vorlesen ist auf diesem Gerät gerade nicht verfügbar."); }
}

function bindStudy() {
  $("#state-select").addEventListener("change", async event => {
    try { await progressStore.preferences({ state: event.target.value }); }
    catch (error) { showToast(error.message); renderHome(); }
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
      catch (error) { showToast(error.message); }
      ($(`[data-bookmark="${id}"]`) ?? $("#catalogue-status")).focus();
    }
  });
  $("#glossary-list").innerHTML = Object.entries(GLOSSARY)
    .map(([term, definition]) => `<dt>${escapeHTML(term)}</dt><dd>${escapeHTML(definition)}</dd>`).join("");
  $("#quiz-bookmark").addEventListener("click", async () => {
    const quiz = state.quiz;
    if (!quiz || quiz.mode === "strict") return;
    const question = quiz.questions[quiz.index];
    try {
      await progressStore.bookmark(question.num);
      const saved = state.progress.bookmarks.has(question.num);
      $("#quiz-bookmark").setAttribute("aria-pressed", String(saved));
      $("#quiz-bookmark").textContent = saved ? "Gemerkt" : "Merken";
    } catch (error) { showToast(error.message); }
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
      showToast("Lernplan gespeichert.");
    } catch (error) { showToast(error.message); }
  });
  if (!isNative) return;
  $("#reminder-form").hidden = false;
  try { $("#reminder-time").value = localStorage.getItem("eintest_reminder") || ""; }
  catch { /* Reminders remain optional. */ }
  const setReminder = async time => {
    try {
      const available = await scheduleStudyReminder(time);
      if (!available) { showToast("Benachrichtigungen sind in den Geräteeinstellungen deaktiviert."); return; }
      localStorage.setItem("eintest_reminder", time);
      $("#reminder-time").value = time;
      showToast(time ? "Erinnerung gespeichert." : "Erinnerung ausgeschaltet.");
    } catch (error) { showToast(error.message); }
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

function modeLabel(mode, category) {
  if (mode === "strict") return "Probeprüfung";
  if (mode === "mock") return "Geführte Probeprüfung";
  if (mode === "daily") return "Tagesplan";
  if (mode === "single") return "Fragenkatalog";
  if (mode === "weak") return "Schwachstellen";
  if (mode === "unmastered") return "Nicht gemeistert";
  if (mode === "category") return categoryLabel(category);
  return "Alle Fragen";
}

function startQuiz(mode, category = null, restored = null) {
  const questions = restored?.questions ?? selectQuestions(mode, category);
  if (!questions.length) {
    const message = mode === "weak"
      ? "Noch keine Schwachstellen — falsch beantwortete Fragen erscheinen hier."
      : "Großartig: In diesem Modus gibt es aktuell keine offenen Fragen.";
    showToast(message);
    return;
  }

  stopTimer();
  try { state.translation = localStorage.getItem("eintest_translation") === "true"; } catch { state.translation = false; }
  state.lastRun = { mode: mode === "mock" ? "strict" : mode, category };
  const startedAt = restored?.startedAt ?? Date.now();
  const exam = mode === "mock" || mode === "strict";
  state.quiz = {
    mode,
    category,
    label: modeLabel(mode, category),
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
  $("#translation-toggle").setAttribute("aria-pressed", String(state.translation));
  $("#quiz-overlay").classList.toggle("translation-visible", state.translation && mode !== "strict");
  $("#translation-toggle").hidden = mode === "strict";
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
    showToast("Die Prüfungszeit ist abgelaufen.");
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

function renderQuestion() {
  const quiz = state.quiz;
  if (!quiz) return;
  const question = quiz.questions[quiz.index];
  const current = quiz.index + 1;
  const progress = percentage(current, quiz.questions.length);
  const strict = quiz.mode === "strict";
  quiz.locked = false;
  quiz.selected = null;

  $("#quiz-progress-text").textContent = `${current} / ${quiz.questions.length}`;
  $("#quiz-mode-badge").textContent = quiz.label;
  $("#quiz-progress-fill").style.width = `${progress}%`;
  $("#question-number").textContent = `FRAGE ${answerNumber(question)}`;
  $("#question-category").textContent = STATES[questionState(question)] || categoryLabel(question.category);
  $("#quiz-question").textContent = question.question;
  $("#question-translation").hidden = strict;
  $("#question-translation p").textContent = strict ? "" : question.en.question;

  const image = $("#question-image");
  const credit = $("#question-image-credit");
  credit.hidden = !question.imageCredit;
  credit.textContent = question.imageCredit || "";
  if (question.image) {
    image.src = question.image;
    image.alt = question.imageAlt || "Abbildung mit nummerierten Antwortmöglichkeiten.";
    image.hidden = false;
  } else {
    image.hidden = true;
    image.removeAttribute("src");
  }

  $("#quiz-options").innerHTML = OPTION_KEYS.map((key) => `
    <button class="option-button" type="button" data-option="${key}">
      <span class="option-letter">${key.toUpperCase()}</span>
      <span class="option-text"><span>${escapeHTML(question[key])}</span>${strict ? "" :
        `<small class="option-translation" lang="en">${escapeHTML(question.en[key])}</small>`}</span>
      <span class="option-status" aria-hidden="true"></span>
    </button>`).join("");
  $("#feedback-panel").hidden = true;
  $("#feedback-panel").classList.remove("is-correct", "is-wrong");
  $("#previous-question").disabled = quiz.index === 0;
  $("#next-question").disabled = !strict || (quiz.submittedAt && quiz.finishing);
  $("#next-question").firstChild.textContent = quiz.index === quiz.questions.length - 1 ? (strict ? "Abgeben" : "Auswertung") : "Weiter";
  $("#quiz-bookmark").setAttribute("aria-pressed", String(state.progress.bookmarks.has(question.num)));
  $("#quiz-bookmark").textContent = state.progress.bookmarks.has(question.num) ? "Gemerkt" : "Merken";
  const previous = strict ? null : quiz.answers[quiz.index];
  if (previous) {
    quiz.locked = true;
    quiz.selected = previous.selected;
    renderAnswer(previous.question, previous.selected, previous.correct, false);
  }
  if (strict) renderExamControls(quiz);
  $(".quiz-main")?.scrollTo?.({ top: 0 });
  $("#quiz-overlay").scrollTo({ top: 0, behavior: "smooth" });
}

function renderExamControls(quiz) {
  const id = quiz.questions[quiz.index].num;
  const flagged = quiz.flags.has(id);
  $("#exam-flag").setAttribute("aria-pressed", String(flagged));
  $("#exam-flag").textContent = flagged ? "Markierung entfernen" : "Frage markieren";
  $("#exam-flag").disabled = Boolean(quiz.submittedAt);
  $("#exam-submit").textContent = quiz.submittedAt ? "Ergebnis speichern" : "Prüfung abgeben";
  $$("#quiz-options button").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.option === quiz.choices[id]));
    button.disabled = Boolean(quiz.submittedAt);
  });
  $$("#exam-grid button").forEach((button, index) => {
    const number = quiz.questions[index].num;
    const answered = Boolean(quiz.choices[number]);
    const marked = quiz.flags.has(number);
    button.setAttribute("aria-label", `Frage ${index + 1}, ${answered ? "beantwortet" : "offen"}${marked ? ", markiert" : ""}`);
    button.setAttribute("aria-current", index === quiz.index ? "step" : "false");
    button.classList.toggle("answered", answered);
    button.classList.toggle("marked", marked);
  });
  $("#exam-overview-label").textContent = `Übersicht · ${Object.keys(quiz.choices).length} von 33 beantwortet`;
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
  catch (error) { showToast(error.message); }
}

function renderAnswer(question, selected, correct, scroll = true) {
  $$(".option-button", $("#quiz-options")).forEach((button) => {
    const option = button.dataset.option;
    button.disabled = true;
    if (option === question.solution) {
      button.classList.add("is-correct");
      $(".option-status", button).innerHTML = svgIcon("check");
    } else if (option === selected) {
      button.classList.add("is-wrong");
      $(".option-status", button).innerHTML = svgIcon("x");
    }
  });

  const feedback = $("#feedback-panel");
  feedback.hidden = false;
  feedback.classList.add(correct ? "is-correct" : "is-wrong");
  $("#feedback-icon").innerHTML = svgIcon(correct ? "check" : "x");
  $("#feedback-title").textContent = correct ? "Richtig beantwortet" : "Leider nicht richtig";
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
  openConfirm({ title: "Prüfung abgeben?", message: `${open} unbeantwortet · ${quiz.flags.size} markiert. Danach siehst du die Auswertung.`,
    confirmLabel: "Abgeben", action: () => finishQuiz() });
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
      showToast(error.message);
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
  const scorePercent = percentage(result.correct, result.total);
  $("#result-percent").textContent = `${scorePercent}%`;
  $("#result-score").textContent = `${result.correct} von ${result.total}`;
  $("#result-ring-value").style.strokeDashoffset = "100";
  window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
    $("#result-ring-value").style.strokeDashoffset = String(100 - scorePercent);
  }));

  let title = "Weiter üben — du schaffst das!";
  if (scorePercent >= 50) title = "Guter Fortschritt!";
  if (scorePercent >= 75) title = "Stark gemacht!";
  if (scorePercent >= 90) title = "Hervorragend!";
  if (result.passed !== null) title = result.passed ? "Probeprüfung bestanden" : "Probeprüfung nicht bestanden";
  $("#results-title").textContent = title;

  const badge = $("#result-badge");
  if (result.passed !== null) {
    badge.hidden = false;
    badge.textContent = result.passed ? "BESTANDEN" : "NICHT BESTANDEN";
    badge.classList.toggle("failed", !result.passed);
  } else {
    badge.hidden = true;
  }

  const groups = new Map();
  result.answers.forEach((answer) => {
    const key = STATES[questionState(answer.question)] || answer.question.category;
    if (!groups.has(key)) groups.set(key, { correct: 0, total: 0 });
    const group = groups.get(key);
    group.total += 1;
    if (answer.correct) group.correct += 1;
  });
  $("#category-breakdown").innerHTML = [...groups.entries()].map(([category, values]) => {
    const progress = percentage(values.correct, values.total);
    const color = progress >= 70 ? "#45d79a" : progress >= 45 ? "#68aaff" : "#ff6f7b";
    return `<div class="breakdown-item"><div><strong>${escapeHTML(categoryLabel(category))}</strong><span>${values.correct} / ${values.total}</span></div><em style="--progress-color:${color}"><i style="width:${progress}%"></i></em></div>`;
  }).join("");

  const wrong = result.answers.filter(answer => !answer.correct && !answer.unanswered);
  const unanswered = result.answers.filter(answer => answer.unanswered);
  $("#wrong-review-count").textContent = String(wrong.length);
  $("#wrong-review-list").innerHTML = wrong.length ? wrong.map(reviewCard).join("") :
    '<div class="review-empty">Keine falschen Antworten.</div>';
  $("#unanswered-review").hidden = !unanswered.length;
  $("#unanswered-count").textContent = String(unanswered.length);
  $("#unanswered-list").innerHTML = unanswered.map(reviewCard).join("");
  $("#correct-review").hidden = result.passed === null || !result.correct;
  $("#correct-list").innerHTML = result.passed === null ? "" : result.answers.filter(answer => answer.correct).map(reviewCard).join("");
}

function reviewCard({ question, selected }) {
  return `<article class="review-item">
    <span>FRAGE ${escapeHTML(answerNumber(question))}</span>
    <h3>${escapeHTML(question.question)}</h3>
    ${question.image ? `<img loading="lazy" src="${escapeHTML(question.image)}" alt="${escapeHTML(question.imageAlt)}">` : ""}
    ${question.imageCredit ? `<small class="image-credit">${escapeHTML(question.imageCredit)}</small>` : ""}
    <div class="review-answer"><small>Deine Antwort</small><strong>${escapeHTML(selected ? question[selected] : "Nicht beantwortet")}</strong></div>
    <div class="review-answer correct"><small>Richtig</small><strong>${escapeHTML(question[question.solution])}</strong></div>
    <p>${escapeHTML(question.context)}</p>
    <details lang="en"><summary>English</summary><p>${escapeHTML(question.en.question)}</p>
      <p>${escapeHTML(question.en.context)}</p></details>
    <div class="inline-actions"><button type="button" class="secondary-button" data-speak="${question.num}">Vorlesen</button>
      ${glossaryLinks(question.context)} <a href="${escapeHTML(question.source ?? "https://oet.bamf.de/ords/oetut/f?p=514:1")}" target="_blank" rel="noopener noreferrer">Quelle</a>
      <a href="${escapeHTML(questionReport(question))}">Fehler melden</a></div>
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

function toggleTranslation() {
  if (state.quiz?.mode === "strict") return;
  state.translation = !state.translation;
  $("#translation-toggle").setAttribute("aria-pressed", String(state.translation));
  $("#quiz-overlay").classList.toggle("translation-visible", state.translation);
  try { localStorage.setItem("eintest_translation", String(state.translation)); } catch { /* Translation still works without storage. */ }
}

function openConfirm({ title, message, confirmLabel, action, reset = false }) {
  state.dialogAction = action;
  $("#dialog-title").textContent = title;
  $("#dialog-message").textContent = message;
  $("#dialog-confirm").textContent = confirmLabel;
  $("#dialog-icon").innerHTML = reset
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m-9 0 1 14h10l1-14M10 11v6m4-6v6"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5m0 3h.01"/></svg>';
  $("#confirm-dialog").showModal();
}

async function resetProgress() {
  await progressStore.reset();
  clearQuizSession();
  showToast("Fortschritt zurückgesetzt. Ein vorhandenes Migrationsbackup bleibt erhalten.");
}

function bindEvents() {
  bindProfile(progressStore, { showToast, openConfirm });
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
  $("#open-themes").addEventListener("click", () => switchTab("practice"));
  $("#open-profile").addEventListener("click", () => {
    switchTab("stats");
    $("#profile-title").scrollIntoView({ behavior: "smooth", block: "start" });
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
    title: "Quiz verlassen?",
    message: state.quiz?.mode === "strict" ? "Diese Probeprüfung wird verworfen." : "Deine Übungsantworten bleiben im Lernfortschritt.",
    confirmLabel: "Verlassen",
    action: () => closeOverlays(false)
  }));
  $("#close-results").addEventListener("click", () => closeOverlays(false));
  $("#back-home").addEventListener("click", () => closeOverlays(true));
  $("#try-again").addEventListener("click", retryLastRun);
  $("#reset-progress").addEventListener("click", () => openConfirm({
    title: "Fortschritt zurücksetzen?",
    message: "Lernfortschritt, Lesezeichen und Prüfungsergebnisse werden zurückgesetzt. Ein verbundenes Cloud-Profil übernimmt die Änderung.",
    confirmLabel: "Zurücksetzen",
    action: resetProgress,
    reset: true
  }));
  $("#dialog-cancel").addEventListener("click", () => $("#confirm-dialog").close());
  $("#dialog-confirm").addEventListener("click", () => {
    const action = state.dialogAction;
    state.dialogAction = null;
    $("#confirm-dialog").close();
    Promise.resolve().then(() => action?.()).catch(error => showToast(error.message));
  });
  $("#confirm-dialog").addEventListener("cancel", () => { state.dialogAction = null; });
  window.addEventListener("hashchange", () => {
    if (!state.quiz && !state.result) switchTab(location.hash.slice(1), false);
  });
  if (isNative) return;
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
    showToast("EinTest wurde installiert.");
  });
}

function renderThemeStats() {
  const themes = [...orderedCategories(), regionalCategory];
  $("#theme-stats").innerHTML = themes.map(category => {
    const pool = questionsForCategory(category);
    const mastered = pool.filter(q => state.progress.mastered.has(q.num)).length;
    const value = percentage(mastered, pool.length);
    return `<button type="button" class="breakdown-item theme-stat" data-category="${escapeHTML(category)}"><span class="theme-stat-line"><strong>${escapeHTML(category === "Berlin (Bundesland)" ? "Berlin" : categoryLabel(category))}</strong><span>${mastered} / ${pool.length} · ${value}%</span></span><em><i style="width:${value}%"></i></em></button>`;
  }).join("");
}

function renderSyncStatus(status, message = '') {
  const labels = { local: "Nur auf diesem Gerät gespeichert", pending: "Änderungen warten auf Synchronisierung", syncing: "Wird synchronisiert …",
    synced: "Mit der Cloud synchronisiert", error: "Offline · Änderungen bleiben lokal gespeichert", disconnected: "Dieses Gerät ist nicht mehr mit der Cloud verbunden." };
  $("#sync-status").textContent = message || labels[status];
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
      if (!draft.submittedAt) showToast("Deine letzte Runde wurde wiederhergestellt.");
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
  const states = Object.entries(STATES).filter(([code]) => availableStates.has(code));
  $("#state-select").replaceChildren(...states.map(([code, label]) => new Option(label, code)));
  bindEvents();
  renderAll();
  const initialTab = location.hash.slice(1);
  switchTab(initialTab, false);
  registerServiceWorker();
  setupDeviceSupport();
  renderSyncStatus(progressStore.storageError ? 'error' : 'local', progressStore.storageError);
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
  })).catch(error => showToast(error.message));
}

init();
