import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { LearningStore } from "../learning-store.js";
import { emptyLearning, learningSummary, localDay, MAX_PROFILE_BYTES } from "../learning-progress.js";
import { QUESTIONS } from "../questions.js";
import { memoryStorage } from "./fixtures/legacy.mjs";

const api = process.argv[2] || "http://127.0.0.1:8787";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(api)) throw new Error("Run only against a local disposable D1 database.");
const request = (path, { method = "POST", data, token, origin } = {}) => fetch(api + path, {
  method, headers: {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(origin ? { Origin: origin } : {}),
    ...(data ? { "Content-Type": "application/json" } : {})
  }, body: data ? JSON.stringify(data) : undefined
});
const first = new LearningStore({ storage: memoryStorage(), api });
const second = new LearningStore({ storage: memoryStorage(), api });
await Promise.all([first.initialize(), second.initialize()]);
await first.answer("1", true);
const recovery = await first.create("Local integration fixture", true);
const profile = first.auth.profile;
assert.equal(first.summary().totals.answered, 1);
assert.match(recovery, /^[a-f0-9]{64}$/);
assert.equal(first.exportData().includes(first.auth.token), false);

try {
  assert.equal((await request("/api/v3/join", { data: { code: "pretend-name" } })).status, 401);
  const { code } = await first.issueCode();
  await second.join(code);
  assert.equal(first.auth.profile, second.auth.profile);
  assert.equal((await request("/api/v3/join", { data: { code } })).status, 401);

  const raceCode = (await first.issueCode()).code;
  const contenders = await Promise.all([1, 2].map(() => request("/api/v3/join", { data: { code: raceCode } })));
  assert.deepEqual(contenders.map(result => result.status).sort(), [200, 401]);
  const temporary = await contenders.find(result => result.ok).json();
  await first.revokeDevice(temporary.device);
  assert.equal((await request("/api/v3/progress", { method: "PUT", token: temporary.token, data: emptyLearning() })).status, 401);

  // Expire only this test's random code in the local D1 database.
  const expiredCode = (await first.issueCode()).code;
  const hash = createHash("sha256").update(expiredCode).digest("hex");
  await promisify(execFile)(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "execute",
    "eintest-progress", "--local", "--command", `UPDATE private_pairing SET expires_at = 0 WHERE code_hash = '${hash}'`]);
  assert.equal((await request("/api/v3/join", { data: { code: expiredCode } })).status, 401);

  await first.answer("BE-2", false);
  await second.answer("BY-5", true);
  assert.deepEqual(await Promise.all([first.sync(), second.sync()]), [true, true]);
  assert.equal(await first.sync(), true);
  assert.deepEqual(first.summary().totals, { answered: 3, correct: 2, wrong: 1 });
  assert.equal(first.summary().weak.has("BE-2"), true);
  assert.equal(first.summary().seen.has("BY-5"), true);

  const legacy = await request("/api/v3/progress", { method: "PUT", token: first.auth.token,
    data: { version: 2, generation: 1, legacy: {}, devices: {} } });
  assert.equal(legacy.status, 400);
  const native = await request("/api/v3/devices", { method: "GET", token: first.auth.token, origin: "capacitor://localhost" });
  assert.equal(native.headers.get("access-control-allow-origin"), "capacitor://localhost");
  assert.equal((await request("/api/v3/devices", { method: "GET", token: first.auth.token, origin: "https://unrelated.example" })).status, 403);

  const large = emptyLearning();
  const now = Date.now();
  for (const { num } of QUESTIONS) {
    large.reviews[num] = { at: now, due: localDay(now) + 1, stage: 1, wrong: false };
    large.bookmarks[num] = { at: now, saved: true };
  }
  for (let index = 0; index < 220; index++) {
    large.exams[randomUUID()] = { at: now - index * 1000, state: "BE", type: "strict", score: 19, answered: 33 };
  }
  const bytes = Buffer.byteLength(JSON.stringify(large));
  assert.ok(bytes < MAX_PROFILE_BYTES);
  const saved = await request("/api/v3/progress", { method: "PUT", token: first.auth.token, data: large });
  assert.equal(saved.status, 200);
  assert.equal(Buffer.byteLength(JSON.stringify((await saved.json()).progress)) < MAX_PROFILE_BYTES, true);

  await first.reset();
  assert.equal(await first.sync(), true);
  const stale = await request("/api/v3/progress", { method: "PUT", token: second.auth.token, data: large });
  assert.equal(stale.status, 200);
  assert.equal(learningSummary((await stale.json()).progress).totals.answered, 0);

  const disconnectedToken = second.auth.token;
  await first.revokeDevice(second.auth.device);
  assert.equal(await second.sync(), false);
  assert.equal(second.status, "disconnected");
  await first.deleteProfile();
  assert.equal((await request("/api/v3/progress", { method: "PUT", token: disconnectedToken, data: large })).status, 401);
  assert.equal((await request("/api/v3/join", { data: { code: recovery } })).status, 401);
  assert.equal(first.auth, null);
  assert.equal(first.storage.getItem(`eintest_progress_v3:private:${profile}`), null);
  console.log(`Private D1 integration passed, including one-time/expired codes, revocation, offline merge, reset, deletion, and a ${bytes.toLocaleString("en")} byte profile.`);
} finally {
  if (first.auth) await first.deleteProfile().catch(() => {});
  await second.disconnect().catch(() => {});
}
