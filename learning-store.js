import { mergeDocuments, normalizeUsername } from "./progress-model.js";
import { migrateLocalStorage } from "./scripts/migrate-localstorage.js";
import {
  cleanLearning, commitExam, emptyLearning, learningSummary, mergeLearning, parseBackup,
  recordPractice, setBookmark, setLearningPreferences
} from "./learning-progress.js";

const LEGACY_NAME = "eintest_username";
const CREDENTIAL_KEY = "eintest_private_device";

export function browserCredentials(storage) {
  return {
    get: async () => JSON.parse(storage.getItem(CREDENTIAL_KEY)),
    set: async value => storage.setItem(CREDENTIAL_KEY, JSON.stringify(value)),
    remove: async () => storage.removeItem(CREDENTIAL_KEY)
  };
}

export class LearningStore {
  constructor({ storage, api = "", credentials = browserCredentials(storage), fetcher = (...args) => fetch(...args),
    locks = globalThis.navigator?.locks, uuid = () => crypto.randomUUID(), onChange = () => {}, onStatus = () => {} }) {
    Object.assign(this, { storage, api, credentials, fetcher, locks, uuid, onChange, onStatus });
    this.scope = "guest";
    this.localScope = "guest";
    this.doc = emptyLearning();
    this.auth = null;
    this.status = "local";
    this.retryDelay = 5000;
  }

  async initialize() {
    try {
      this.deviceId = this.storage.getItem("eintest_device_id") || this.uuid();
      this.storage.setItem("eintest_device_id", this.deviceId);
      const oldName = this.storage.getItem(LEGACY_NAME);
      this.localScope = oldName ? `legacy:${normalizeUsername(oldName)}` : "guest";
      this.scope = this.localScope;
      this.doc = this.read();
      const auth = await this.credentials.get();
      if (auth?.profile && auth?.token) {
        const scope = `private:${auth.profile}`;
        this.doc = this.read(scope);
        this.scope = scope;
        this.auth = auth;
      }
    } catch (error) {
      this.storageError = error.message;
    }
    this.deviceId ||= this.uuid();
  }

  key(scope = this.scope) { return `eintest_progress_v3:${scope}`; }

  read(scope = this.scope) {
    const raw = this.storage.getItem(this.key(scope));
    if (raw) return cleanLearning(JSON.parse(raw));
    if (scope.startsWith("private:")) return emptyLearning();
    const key = scope === "guest" ? "guest" : `user:${scope.slice("legacy:".length)}`;
    const old = this.storage.getItem(`eintest_progress_v2:${key}`);
    const legacy = old ? JSON.parse(old) : scope === "guest" ? migrateLocalStorage(this.storage) : null;
    const doc = legacy ? cleanLearning(legacy) : emptyLearning();
    // The v1/v2 keys stay intact as migration sources for old clients.
    this.storage.setItem(this.key(scope), JSON.stringify(doc));
    return doc;
  }

  persist(scope, doc) {
    try {
      this.storage.setItem(this.key(scope), JSON.stringify(doc));
      this.storageError = "";
      return true;
    } catch {
      this.storageError = "Speichern auf diesem Gerät fehlgeschlagen. Exportiere eine Sicherung.";
      this.setStatus("error", this.storageError);
      return false;
    }
  }

  setStatus(status, message = "") {
    this.status = status;
    this.onStatus(status, message);
  }

  lock(action) {
    if (this.locks) return this.locks.request("eintest-learning", action);
    const pending = (this.pending || Promise.resolve()).then(action);
    this.pending = pending.catch(() => {});
    return pending;
  }

  summary() { return learningSummary(this.doc); }

  localProfiles() {
    const names = new Set();
    try {
      for (let index = 0; index < (this.storage.length ?? 0); index++) {
        const key = this.storage.key(index) ?? "";
        const match = /^eintest_progress_(?:v2:user|v3:legacy):([a-z0-9][a-z0-9_-]{2,31})$/.exec(key);
        if (match) names.add(match[1]);
      }
    } catch { /* Storage restrictions can hide other local profiles. */ }
    if (this.localScope.startsWith("legacy:")) names.add(this.localScope.slice(7));
    return [...names].sort();
  }

  async useLocalProfile(name) {
    await this.lock(() => {
      if (this.auth || (name && !this.localProfiles().includes(name))) {
        throw new Error("Dieses Profil ist auf diesem Gerät nicht verfügbar.");
      }
      const scope = name ? `legacy:${name}` : "guest";
      const doc = this.read(scope);
      if (name) this.storage.setItem(LEGACY_NAME, name);
      else this.storage.removeItem(LEGACY_NAME);
      this.localScope = scope;
      this.scope = scope;
      this.doc = doc;
      this.setStatus("local");
      this.onChange();
    });
  }

  async mutate(change, { requireSave = false, scope = this.scope, generation } = {}) {
    await this.lock(() => {
      if (scope !== this.scope) throw new Error("Das Lernprofil wurde gewechselt.");
      let latest = this.doc;
      try { latest = mergeLearning(latest, this.read()); }
      catch { /* The in-memory document can still be exported. */ }
      if (generation !== undefined && generation !== latest.generation) {
        this.doc = latest;
        this.onChange();
        throw new Error("Der Fortschritt wurde zurückgesetzt. Starte eine neue Runde.");
      }
      const next = change(latest);
      const saved = this.persist(scope, next);
      if (!saved && requireSave) throw new Error(this.storageError);
      this.doc = next;
      this.onChange();
    });
    this.schedule();
  }

  answer(id, correct, session) { return this.mutate(doc => recordPractice(doc, this.deviceId, id, correct), session); }
  exam(exam, session) { return this.mutate(doc => commitExam(doc, this.deviceId, exam), { ...session, requireSave: true }); }
  reset() {
    return this.mutate(doc => ({ ...emptyLearning(doc.generation + 1), settings: doc.settings }), { requireSave: true });
  }
  preferences(values) { return this.mutate(doc => setLearningPreferences(doc, values)); }
  bookmark(id) { return this.mutate(doc => setBookmark(doc, id, !doc.bookmarks[id]?.saved)); }

  exportData() {
    return JSON.stringify({ format: "eintest-backup", exportedAt: new Date().toISOString(),
      profile: this.auth?.profile ?? null, progress: this.doc }, null, 2);
  }

  inspectBackup(raw) {
    const backup = parseBackup(raw);
    if (backup.profile && this.auth && backup.profile !== this.auth.profile) {
      throw new Error("Diese Sicherung gehört zu einem anderen Cloud-Profil.");
    }
    // A standalone recovery may open a private export in an empty local
    // profile, but never mix that export into unrelated local history.
    if (backup.profile && !this.auth && (this.summary().totals.answered || Object.keys(this.doc.exams).length ||
      Object.keys(this.doc.bookmarks).length || this.scope !== "guest")) {
      throw new Error("Öffne diese Sicherung in einem leeren lokalen Profil oder im zugehörigen Cloud-Profil.");
    }
    if (this.doc.generation && backup.progress.generation !== this.doc.generation) {
      throw new Error("Die Sicherung stammt aus einer anderen Fortschrittsgeneration.");
    }
    return { ...backup, scope: this.scope, generation: this.doc.generation, summary: learningSummary(backup.progress) };
  }

  restore(raw, preview) {
    return this.mutate(doc => {
      const backup = this.inspectBackup(raw);
      if (preview && (preview.scope !== backup.scope || preview.generation !== backup.generation)) {
        throw new Error("Das Lernprofil wurde seit der Vorschau geändert.");
      }
      if (doc.generation !== backup.progress.generation && (learningSummary(doc).totals.answered ||
        Object.keys(doc.exams).length || Object.keys(doc.bookmarks).length)) {
        throw new Error("Diese Sicherung kann nicht mit dem aktuellen Fortschritt zusammengeführt werden.");
      }
      const merged = mergeLearning(doc, backup.progress);
      const rollback = `${this.key()}:before-restore`;
      if (JSON.stringify(doc) !== JSON.stringify(merged)) this.storage.setItem(rollback, JSON.stringify(doc));
      return merged;
    }, { scope: preview?.scope ?? this.scope, generation: preview?.generation, requireSave: true });
  }

  async request(path, { method = "POST", data, token = this.auth?.token } = {}) {
    if (!this.api) throw new Error("Synchronisierung ist noch nicht eingerichtet.");
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (data !== undefined) headers["Content-Type"] = "application/json";
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 12000);
    try {
      const response = await this.fetcher(`${this.api}${path}`, {
        method, headers, body: data === undefined ? undefined : JSON.stringify(data),
        signal: abort.signal, cache: "no-store"
      });
      if (!response.ok) {
        const error = new Error({
          400: "Bitte prüfe deine Eingabe.",
          401: "Der Code ist ungültig oder das Gerät wurde getrennt.",
          404: "Dieser Dienst ist noch nicht verfügbar.",
          413: "Das Profil ist zu groß. Exportiere bitte eine Sicherung."
        }[response.status] || "Verbindung fehlgeschlagen. Dein Fortschritt bleibt lokal.");
        error.status = response.status;
        throw error;
      }
      return await response.json();
    } finally { clearTimeout(timeout); }
  }

  async adopt(response) {
    const { profile, token, device, label, progress } = response;
    const auth = { profile, token, device, label };
    const scope = `private:${profile}`;
    await this.lock(async () => {
      let doc = cleanLearning(progress);
      try { doc = mergeLearning(doc, this.read(scope)); } catch { /* Keep the returned snapshot. */ }
      if (!this.persist(scope, doc)) throw new Error(this.storageError);
      await this.credentials.set(auth);
      this.auth = auth;
      this.scope = scope;
      this.doc = doc;
      this.onChange();
    });
    this.setStatus("synced");
    this.schedule();
  }

  async create(label, includeLocal) {
    if (this.auth) throw new Error("Trenne dieses Gerät vor dem Wechsel zu einem neuen Profil.");
    const response = await this.request("/api/v3/profiles", { data: {
      label, progress: includeLocal ? this.doc : emptyLearning()
    } });
    await this.adopt(response);
    return response.recovery;
  }

  async join(code) {
    if (this.auth) throw new Error("Trenne dieses Gerät vor dem Wechsel zu einem anderen Profil.");
    const response = await this.request("/api/v3/join", { data: { code } });
    await this.adopt(response);
  }

  issueCode() { return this.request("/api/v3/pairing"); }
  listDevices() { return this.request("/api/v3/devices", { method: "GET" }); }
  revokeDevice(id) { return this.request(`/api/v3/devices/${encodeURIComponent(id)}`, { method: "DELETE" }); }

  async disconnect({ deleted = false } = {}) {
    clearTimeout(this.timer);
    await this.lock(async () => {
      await this.credentials.remove();
      if (deleted) {
        const key = this.key();
        for (const suffix of ["", ":before-restore"]) this.storage.removeItem(key + suffix);
        this.storage.removeItem(`eintest_quiz_v2:${this.scope}`);
      }
      this.auth = null;
      this.scope = this.localScope;
      this.doc = this.read();
      this.onChange();
    });
    this.setStatus("local");
  }

  async deleteProfile() {
    let remoteConfirmed = true;
    try { await this.request("/api/v3/profiles", { method: "DELETE" }); }
    catch (error) {
      // Replaying a deletion after a lost response still clears this device's
      // copy. A revoked credential can only remove its own local copy.
      if (error.status !== 401) throw error;
      remoteConfirmed = false;
    }
    await this.disconnect({ deleted: true });
    return remoteConfirmed;
  }

  async refreshLegacy() {
    if (!this.scope.startsWith("legacy:")) return;
    const name = this.scope.slice("legacy:".length);
    const { progress } = await this.request(`/api/progress/${encodeURIComponent(name)}`, { method: "GET" });
    await this.mutate(doc => ({ ...doc, legacy: mergeDocuments(doc.legacy, progress) }), { scope: `legacy:${name}` });
  }

  schedule(delay = 1200) {
    if (!this.auth || this.status === "disconnected") return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { void this.sync(); }, delay);
    this.timer.unref?.();
  }

  async sync() {
    clearTimeout(this.timer);
    if (!this.auth) return false;
    if (this.inFlight) { this.schedule(1500); return false; }
    const { scope, auth } = this;
    const stillCurrent = () => this.scope === scope && this.auth === auth;
    this.inFlight = true;
    this.setStatus("syncing");
    try {
      await this.refreshLocal();
      if (!stillCurrent()) return false;
      const sent = this.doc;
      const { progress } = await this.request("/api/v3/progress", { method: "PUT", data: sent, token: auth.token });
      await this.lock(() => {
        if (!stillCurrent()) return;
        const merged = mergeLearning(this.doc, progress);
        this.persist(scope, merged);
        this.doc = merged;
        this.onChange();
        this.retryDelay = 5000;
        this.setStatus(this.storageError ? "error" : "synced", this.storageError);
        if (JSON.stringify(merged) !== JSON.stringify(progress)) this.schedule();
      });
      return stillCurrent();
    } catch (error) {
      if (!stillCurrent()) return false;
      this.setStatus(error.status === 401 ? "disconnected" : "error", error.message);
      if (error.status !== 401 && error.status !== 413) {
        this.schedule(this.retryDelay);
        this.retryDelay = Math.min(this.retryDelay * 2, 60000);
      }
      return false;
    } finally { this.inFlight = false; }
  }

  refreshLocal() {
    return this.lock(() => {
      try { this.doc = mergeLearning(this.doc, this.read()); this.onChange(); }
      catch { /* Keep the in-memory copy if storage is unavailable. */ }
    });
  }
}
