CREATE TABLE private_profiles (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  recovery_hash TEXT NOT NULL UNIQUE,
  data TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE private_devices (
  token_hash TEXT PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  profile_id TEXT NOT NULL REFERENCES private_profiles(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);

CREATE INDEX private_devices_profile ON private_devices(profile_id);

CREATE TABLE private_pairing (
  code_hash TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES private_profiles(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE INDEX private_pairing_expiry ON private_pairing(expires_at);
