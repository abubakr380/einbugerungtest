import { dueQuestions, localDay } from "./learning-progress.js";
import { questionState } from "./quiz-model.js";

export const GLOSSARY = {
  Bundestag: "Das von den Bürgerinnen und Bürgern gewählte Parlament des Bundes. Es beschließt Bundesgesetze und kontrolliert die Bundesregierung.",
  Bundesrat: "Die Vertretung der Landesregierungen auf Bundesebene. Er wirkt an der Gesetzgebung des Bundes mit.",
  Bundesversammlung: "Das Gremium, das die Bundespräsidentin oder den Bundespräsidenten wählt. Es besteht aus den Mitgliedern des Bundestages und gleich vielen von den Landesparlamenten gewählten Personen.",
  Grundgesetz: "Die Verfassung Deutschlands. Sie legt Grundrechte und die Organisation des Staates fest.",
  Rechtsstaat: "Ein Staat, in dem Behörden und andere staatliche Organe an Recht und Gesetz gebunden sind. Unabhängige Gerichte können staatliche Entscheidungen prüfen.",
  Koalition: "Ein Bündnis von Parteien, die gemeinsam regieren wollen.",
  Opposition: "Die Parteien und Abgeordneten, die die Regierung nicht tragen. Sie kontrollieren sie und schlagen politische Alternativen vor.",
  Wahlrecht: "Das aktive Wahlrecht ist das Recht zu wählen. Das passive Wahlrecht ist das Recht, selbst gewählt zu werden.",
  Gewaltenteilung: "Gesetzgebung, vollziehende Gewalt und Rechtsprechung haben unterschiedliche Aufgaben und begrenzen einander.",
  Landtag: "Das gewählte Parlament eines Bundeslandes. In Berlin heißt es Abgeordnetenhaus, in Hamburg und Bremen Bürgerschaft.",
  Abgeordnete: "Gewählte Mitglieder eines Parlaments. Sie arbeiten unter anderem an Gesetzen und vertreten die Bevölkerung.",
  Föderalismus: "Bund und Länder teilen sich staatliche Aufgaben. Die Länder entscheiden zum Beispiel über viele Fragen der Bildung."
};

function normalize(text) {
  return String(text).toLocaleLowerCase("de").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ß", "ss");
}

export function searchQuestions(pool, progress, { query = "", topic = "", status = "" } = {}, today = localDay()) {
  const phrase = normalize(query.trim());
  const questionNo = phrase.replace(/^(?:frage|question|#)\s*/, "");
  const idQuery = /^(?:[a-z]{2}-)?\d+$/.test(questionNo);
  const normalizeNumber = number => normalize(number).replace(/(^|-)0+(?=[0-9])/, "$1");
  const due = status === "due" ? new Set(dueQuestions(pool, progress, today).map(question => question.num)) : null;
  return pool.filter(question => {
    const id = question.num;
    if (topic === "regional" && !questionState(question)) return false;
    if (topic && topic !== "regional" && (questionState(question) || question.category !== topic)) return false;
    if (status === "due" && !due.has(id)) return false;
    if (status === "bookmarked" && !progress.bookmarks.has(id)) return false;
    if (status === "new" && progress.seen.has(id)) return false;
    if (status === "mastered" && !progress.mastered.has(id)) return false;
    if (status === "weak" && !progress.weak.has(id)) return false;
    if (!phrase) return true;
    if (idQuery) {
      const official = question.officialNumber ?? id;
      return [official, questionState(question) ? official.split("-")[1] : ""]
        .some(number => normalizeNumber(number) === normalizeNumber(questionNo));
    }
    const terms = phrase.split(/\s+/);
    const text = normalize([question.question, question.a, question.b, question.c, question.d,
      question.en.question, question.en.a, question.en.b, question.en.c, question.en.d].join(" "));
    return terms.every(term => text.includes(term));
  });
}

export function dailyPlan(pool, progress, today = localDay()) {
  const due = dueQuestions(pool, progress, today);
  const studied = pool.filter(question => {
    const review = progress.reviews[question.num];
    return review && localDay(review.at) === today;
  }).length;
  const remaining = Math.max(0, progress.settings.goal - studied);
  const questions = [...due, ...pool.filter(question => !progress.seen.has(question.num))].slice(0, remaining);
  return { questions, due: due.length, studied, remaining };
}
