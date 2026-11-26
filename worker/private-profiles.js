import { cleanLearning, emptyLearning, MAX_PROFILE_BYTES, mergeLearning } from "../learning-progress.js";

const PAIRING_DURATION = 5 * 60 * 1000;
const MAX_DEVICES = 24;
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
const secret = bytes => hex(crypto.getRandomValues(new Uint8Array(bytes)));
const sha256 = async value => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));

export class PrivateRequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const unauthorized = () => new PrivateRequestError(401, "Unknown or revoked credential");

async function readJson(request, limit = MAX_PROFILE_BYTES) {
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) {
    throw new PrivateRequestError(415, "JSON required");
  }
  if (Number(request.headers.get("Content-Length")) > limit) throw new PrivateRequestError(413, "Profile too large");
  const reader = request.body?.getReader();
  if (!reader) throw new PrivateRequestError(400, "Missing body");
  const decoder = new TextDecoder();
  let text = "", size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new PrivateRequestError(413, "Profile too large");
    }
    text += decoder.decode(value, { stream: true });
  }
  try { return JSON.parse(text + decoder.decode()); }
  catch { throw new PrivateRequestError(400, "Invalid JSON"); }
}

function serializedProgress(input) {
  if (input?.version !== 3) throw new PrivateRequestError(400, "Invalid progress version");
  let data;
  try { data = JSON.stringify(cleanLearning(input)); }
  catch { throw new PrivateRequestError(400, "Invalid progress"); }
  if (new TextEncoder().encode(data).length > MAX_PROFILE_BYTES) throw new PrivateRequestError(413, "Profile too large");
  return data;
}

function newDevice() {
  return { id: crypto.randomUUID(), token: secret(32), createdAt: Date.now() };
}

async function authenticate(db, token) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw unauthorized();
  const hash = await sha256(token);
  const row = await db.prepare("SELECT p.*, d.id AS device_id FROM private_profiles p JOIN private_devices d ON d.profile_id = p.id WHERE d.token_hash = ?")
    .bind(hash).first();
  if (!row) throw unauthorized();
  return { row, hash };
}

function deviceResponse(row, device, extra) {
  return { profile: row.id, label: row.label, device: device.id, token: device.token,
    progress: JSON.parse(row.data), ...extra };
}

async function createProfile(request, db) {
  const body = await readJson(request, MAX_PROFILE_BYTES + 1024);
  if (typeof body?.label !== "string" || body.label.trim().length > 32) throw new PrivateRequestError(400, "Invalid label");
  const label = body.label.trim();
  const data = serializedProgress(body.progress ?? emptyLearning());
  const id = crypto.randomUUID();
  const recovery = secret(32);
  const device = newDevice();
  const [recoveryHash, tokenHash] = await Promise.all([sha256(recovery), sha256(device.token)]);
  await db.batch([
    db.prepare("INSERT INTO private_profiles (id, label, recovery_hash, data) VALUES (?, ?, ?, ?)").bind(id, label, recoveryHash, data),
    db.prepare("INSERT INTO private_devices (token_hash, id, profile_id, created_at) VALUES (?, ?, ?, ?)").bind(tokenHash, device.id, id, device.createdAt)
  ]);
  return deviceResponse({ id, label, data }, device, { recovery });
}

async function joinProfile(request, db) {
  const body = await readJson(request, 1024);
  const code = typeof body?.code === "string" ? body.code.toLowerCase().trim().replace(/[-\s]/g, "") : "";
  if (!/^(?:[a-f0-9]{24}|[a-f0-9]{64})$/.test(code)) throw unauthorized();
  const device = newDevice();
  const [key, tokenHash] = await Promise.all([sha256(code), sha256(device.token)]);
  let result;
  if (code.length === 24) {
    [result] = await db.batch([
      db.prepare("INSERT INTO private_devices (token_hash, id, profile_id, created_at) SELECT ?, ?, c.profile_id, ? FROM private_pairing c WHERE c.code_hash = ? AND c.expires_at > ? AND (SELECT COUNT(*) FROM private_devices WHERE profile_id = c.profile_id) < ?")
        .bind(tokenHash, device.id, device.createdAt, key, device.createdAt, MAX_DEVICES),
      db.prepare("DELETE FROM private_pairing WHERE code_hash = ? AND EXISTS (SELECT 1 FROM private_devices WHERE token_hash = ?)").bind(key, tokenHash)
    ]);
  } else {
    result = await db.prepare("INSERT INTO private_devices (token_hash, id, profile_id, created_at) SELECT ?, ?, p.id, ? FROM private_profiles p WHERE p.recovery_hash = ? AND (SELECT COUNT(*) FROM private_devices WHERE profile_id = p.id) < ?")
      .bind(tokenHash, device.id, device.createdAt, key, MAX_DEVICES).run();
  }
  if (!result.meta.changes) throw unauthorized();
  const { row } = await authenticate(db, device.token);
  return deviceResponse(row, device);
}

async function issuePairing(db, { row, hash }) {
  const code = secret(12);
  const codeHash = await sha256(code);
  const now = Date.now();
  const expiresAt = now + PAIRING_DURATION;
  const [, result] = await db.batch([
    db.prepare("DELETE FROM private_pairing WHERE expires_at <= ?").bind(now),
    db.prepare("INSERT INTO private_pairing (code_hash, profile_id, expires_at) SELECT ?, profile_id, ? FROM private_devices WHERE token_hash = ?").bind(codeHash, expiresAt, hash)
  ]);
  if (!result.meta.changes) throw unauthorized();
  return { code, expiresAt, profile: row.id };
}

async function syncProgress(request, db, auth, token) {
  const incoming = JSON.parse(serializedProgress(await readJson(request)));
  for (let attempt = 0; attempt < 5; attempt++) {
    const { row, hash } = attempt ? await authenticate(db, token) : auth;
    let progress;
    try { progress = mergeLearning(JSON.parse(row.data), incoming); }
    catch { throw new PrivateRequestError(413, "Profile too large"); }
    const data = serializedProgress(progress);
    if (data === row.data) return { progress };
    const result = await db.prepare("UPDATE private_profiles SET data = ?, revision = revision + 1 WHERE id = ? AND revision = ? AND EXISTS (SELECT 1 FROM private_devices WHERE token_hash = ? AND profile_id = ?)")
      .bind(data, row.id, row.revision, hash, row.id).run();
    if (result.meta.changes) return { progress };
  }
  throw new PrivateRequestError(409, "Busy; retry sync");
}

export async function privateRequest(request, path, db) {
  const method = request.method;
  if (path === "/api/v3/profiles" && method === "POST") return createProfile(request, db);
  if (path === "/api/v3/join" && method === "POST") return joinProfile(request, db);
  const token = request.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  const auth = await authenticate(db, token);
  const { row, hash } = auth;
  if (path === "/api/v3/pairing" && method === "POST") return issuePairing(db, auth);
  if (path === "/api/v3/progress" && method === "PUT") return syncProgress(request, db, auth, token);
  if (path === "/api/v3/devices" && method === "GET") {
    const { results } = await db.prepare("SELECT id, created_at FROM private_devices WHERE profile_id = ? ORDER BY created_at, id")
      .bind(row.id).all();
    return { devices: results.map(device => ({ id: device.id, addedAt: device.created_at, current: device.id === row.device_id })) };
  }
  const device = /^\/api\/v3\/devices\/([a-f0-9-]{36})$/.exec(path)?.[1];
  if (device && method === "DELETE") {
    const result = await db.prepare("DELETE FROM private_devices WHERE id = ? AND profile_id = ? AND EXISTS (SELECT 1 FROM private_devices WHERE token_hash = ? AND profile_id = ?)")
      .bind(device, row.id, hash, row.id).run();
    if (!result.meta.changes) throw new PrivateRequestError(404, "Device not found");
    return { ok: true };
  }
  if (path === "/api/v3/profiles" && method === "DELETE") {
    const result = await db.prepare("DELETE FROM private_profiles WHERE id = ? AND EXISTS (SELECT 1 FROM private_devices WHERE token_hash = ? AND profile_id = ?)")
      .bind(row.id, hash, row.id).run();
    if (!result.meta.changes) throw unauthorized();
    return { ok: true };
  }
  throw new PrivateRequestError(404, "Not found");
}
