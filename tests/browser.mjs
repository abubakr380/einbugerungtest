import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { QUESTIONS } from "../questions.js";
import { EXAM_DURATION } from "../quiz-model.js";
import { oldDocument } from "./fixtures/legacy.mjs";

const base = process.env.EINTEST_TEST_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({
  executablePath: process.env.EINTEST_CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true
});
const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const context = await browser.newContext(mobile);
const page = await context.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const doc = () => page.evaluate(() => JSON.parse(localStorage.getItem("eintest_progress_v3:guest")));
const draft = () => page.evaluate(() => JSON.parse(localStorage.getItem("eintest_quiz_v2:guest")));

try {
  await context.addInitScript(progress => {
    if (!localStorage.getItem("eintest_progress_v2:guest")) localStorage.setItem("eintest_progress_v2:guest", JSON.stringify(progress));
    if (sessionStorage.getItem("hold-submitted-draft")) {
      const remove = Storage.prototype.removeItem;
      Storage.prototype.removeItem = function(key) {
        if (key === "eintest_quiz_v2:guest") throw new Error("simulate restart between progress write and draft removal");
        return remove.call(this, key);
      };
    }
  }, oldDocument);
  await page.goto(base);
  await page.waitForFunction(() => document.getElementById("daily-description").textContent.length > 0);
  await page.getByRole("button", { name: /Probeprüfung/ }).click();
  assert.equal(await page.locator("#translation-toggle").isVisible(), false);
  assert.equal(await page.locator(".option-translation").count(), 0);
  await page.locator("#next-question").click();
  await page.locator("#exam-flag").click();
  await page.locator("#previous-question").click();
  const saved = await draft();
  const first = QUESTIONS.find(question => question.num === saved.ids[0]);
  const wrong = ["a", "b", "c", "d"].find(key => key !== first.solution);
  await page.locator(`[data-option="${wrong}"]`).click();
  await page.locator(`[data-option="${first.solution}"]`).click();
  assert.equal(await page.locator("#feedback-panel").isVisible(), false);
  assert.equal(Object.keys((await doc()).exams).length, 0);
  await page.evaluate(() => sessionStorage.setItem("hold-submitted-draft", "1"));
  await page.reload();
  await page.locator(`[data-option="${first.solution}"][aria-pressed="true"]`).waitFor();
  await page.locator("#exam-overview summary").click();
  assert.match(await page.locator('[data-exam-index="1"]').getAttribute("aria-label"), /offen, markiert/);
  await page.locator("#exam-submit").click();
  assert.match(await page.locator("#dialog-message").innerText(), /32 unbeantwortet.*1 markiert/);
  await page.locator("#dialog-confirm").click();
  await page.locator("#results-title").waitFor();
  assert.equal(await page.locator("#result-score").innerText(), "1 von 33");
  assert.equal(await page.locator("#unanswered-count").innerText(), "32");
  assert.equal(await page.locator("#wrong-review-count").innerText(), "0");
  assert.ok((await draft()).submittedAt);
  assert.equal(Object.keys((await doc()).exams).length, 1);
  await page.evaluate(() => sessionStorage.removeItem("hold-submitted-draft"));
  await page.reload();
  await page.locator("#results-title").waitFor();
  assert.equal(Object.keys((await doc()).exams).length, 1);
  assert.equal(await draft(), null);
  await page.locator("#back-home").click();

  await page.clock.install();
  await page.getByRole("button", { name: /Probeprüfung/ }).click();
  await page.clock.fastForward(EXAM_DURATION + 2000);
  await page.locator("#results-title").waitFor();
  assert.equal(await page.locator("#result-score").innerText(), "0 von 33");
  assert.equal(Object.keys((await doc()).exams).length, 2);
  await page.locator("#back-home").click();

  await page.getByRole("button", { name: "Fragen", exact: true }).click();
  await page.locator("#catalogue-query").fill("world war");
  assert.match(await page.locator("#catalogue-count").innerText(), /^\d+ Fragen?$/);
  await page.locator('[data-question="1"]').click();
  await page.locator(`[data-option="${QUESTIONS[0].solution}"]`).click();
  await page.locator("#feedback-panel").waitFor();
  await page.locator("#quiz-bookmark").click();
  await page.locator("#quiz-bookmark[aria-pressed='true']").waitFor();
  await page.locator("#next-question").click();
  await page.locator("#back-home").click();

  if (QUESTIONS.length === 460) {
    await page.locator("#open-state").click();
    await page.locator("#state-select").selectOption("BY");
    await page.waitForFunction(() => document.getElementById("brand-state").textContent === "Bayern");
    await page.getByRole("button", { name: "Heute", exact: true }).click();
    await page.getByRole("button", { name: /Probeprüfung/ }).click();
    assert.equal((await draft()).ids.filter(id => id.startsWith("BY-")).length, 3);
    await page.locator("#exit-quiz").click();
    await page.locator("#dialog-confirm").click();
    await page.locator("#open-state").click();
    await page.locator("#state-select").selectOption("BE");
    await page.waitForFunction(() => document.getElementById("brand-state").textContent === "Berlin");
  }
  await page.getByRole("button", { name: "Fortschritt", exact: true }).click();
  await page.locator("#open-profile").click();
  const [backup] = await Promise.all([page.waitForEvent("download"), page.locator("#export-progress").click()]);
  const backupPath = await backup.path();
  const fresh = await browser.newContext(mobile);
  const restore = await fresh.newPage();
  restore.on("pageerror", error => errors.push(error.message));
  await restore.goto(`${base}/#settings`);
  await restore.locator("#restore-progress").waitFor();
  for (let count = 0; count < 2; count++) {
    await restore.locator("#restore-file").setInputFiles(backupPath);
    await restore.locator("#dialog-confirm").click();
    await restore.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem("eintest_progress_v3:guest")).exams).length === 2);
  }
  await fresh.close();

  await page.locator("#language-select").selectOption("en");
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(await page.locator("#settings-title").innerText(), "Settings");
  assert.equal(await page.getByLabel("Questions per day").inputValue(), "15");
  await page.locator("#restore-file").setInputFiles({
    name: "invalid.json", mimeType: "application/json", buffer: Buffer.from("invalid")
  });
  await page.getByText("The file doesn't contain a valid JSON backup.", { exact: true }).waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "Settings", exact: true }).waitFor();
  assert.equal(await page.locator("#language-select").inputValue(), "en");
  await page.getByRole("link", { name: "EinTest help" }).click();
  await page.getByRole("heading", { name: "Practice and mock exams" }).waitFor();
  await page.getByRole("link", { name: "Privacy and data deletion" }).click();
  await page.getByRole("heading", { name: "Privacy and data deletion" }).waitFor();
  await page.getByRole("link", { name: "Open Settings in the web app" }).click();
  await page.getByRole("heading", { name: "Settings", exact: true }).waitFor();
  await page.getByRole("button", { name: "Switch to German" }).click();
  await page.getByRole("heading", { name: "Einstellungen", exact: true }).waitFor();
  await page.getByRole("button", { name: "Auf Englisch umstellen" }).click();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await page.getByRole("button", { name: /Mock exam/ }).click();
  assert.equal(await page.locator("#quiz-mode-badge").innerText(), "Mock exam");
  assert.equal(await page.locator("#quiz-question").getAttribute("lang"), "de");
  assert.equal(await page.locator("#translation-toggle").isVisible(), false);
  assert.equal(await page.locator(".option-translation").count(), 0);
  await page.getByRole("button", { name: "Submit exam", exact: true }).click();
  assert.equal(await page.locator("#dialog-title").innerText(), "Submit exam?");
  await page.locator("#dialog-cancel").click();
  await page.locator("#exit-quiz").click();
  await page.locator("#dialog-confirm").click();
  await page.getByRole("button", { name: "Questions", exact: true }).click();
  await page.locator("#catalogue-query").fill("world war");
  await page.locator('[data-question="1"]').click();
  assert.equal(await page.locator("#quiz-question").innerText(), QUESTIONS[0].question);
  await page.getByRole("button", { name: "Hide English" }).waitFor();
  await page.locator("#question-translation").waitFor();
  await page.locator(`[data-option="${QUESTIONS[0].solution}"]`).click();
  assert.equal(await page.locator("#feedback-title").innerText(), "Correct answer");
  await page.locator("#next-question").click();
  assert.equal(await page.locator("#result-score").innerText(), "1 of 1");
  await page.locator("#back-home").click();

  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), { timeout: 10000 });
  await context.setOffline(true);
  await page.goto(`${base}/#catalogue`);
  await page.getByRole("heading", { name: "Question bank" }).waitFor();
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  await page.locator("#catalogue-status").selectOption("bookmarked");
  await page.locator('[data-question="1"]').waitFor();
  await page.evaluate(async images => Promise.all(images.map(async source => {
    const image = new Image();
    image.src = source;
    await image.decode();
    if (!image.naturalWidth) throw new Error(`Invalid offline image ${source}`);
  })), QUESTIONS.map(question => question.image).filter(Boolean));
  assert.deepEqual(errors, []);
  console.log("Browser flows passed: legacy migration, German exam questions, flagging, duplicate-submit recovery, timeout, practice, bilingual UI, backup restore, and offline bookmarks.");
  if (process.env.EINTEST_TEST_PRIVATE === "1") {
    const first = await browser.newPage(mobile);
    const second = await browser.newPage(mobile);
    first.on("pageerror", error => errors.push(error.message));
    second.on("pageerror", error => errors.push(error.message));
    await first.goto(`${base}/#settings`);
    await first.getByText("Privates Cloud-Profil erstellen", { exact: true }).click();
    await first.locator("#username").fill("Browser fixture");
    await first.getByRole("button", { name: "Cloud-Profil erstellen" }).click();
    await first.locator("#pairing-dialog[open]").waitFor();
    await first.getByRole("button", { name: "Schließen", exact: true }).click();
    await first.locator("#pair-device").click();
    await first.locator("#pairing-dialog[open]").waitFor();
    const pair = await first.locator("#pairing-code").inputValue();
    assert.equal(pair.length, 24);
    await first.getByRole("button", { name: "Schließen", exact: true }).click();
    await second.goto(`${base}/#settings`);
    await second.getByText("Mit einem Profil verbinden", { exact: true }).click();
    await second.locator("#pairing-input").fill(pair);
    await second.getByRole("button", { name: "Gerät verbinden", exact: true }).click();
    await second.locator("#profile-paired").waitFor();
    assert.equal(await second.locator("#profile-current").innerText(), "Browser fixture");
    await first.locator("#list-devices").click();
    await first.locator("#connected-devices li").nth(1).waitFor();
    assert.equal(await first.locator("#connected-devices li").count(), 2);
    await first.locator("#delete-profile").click();
    await first.locator("#dialog-confirm").click();
    await first.locator("#profile-guest").waitFor();
    await second.locator("#sync-now").click();
    await second.locator('#sync-status[data-status="disconnected"]').waitFor();
    assert.deepEqual(errors, []);
    console.log("Browser private-profile flows passed: create, pair, list devices, delete, and reject stale sync.");
  }
} finally {
  await browser.close();
}
