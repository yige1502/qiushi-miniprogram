const sha256 = require("./sha256");

const STORAGE_KEY = "qiushi-child-lock-v1";
const MAX_ATTEMPTS = 5;
const LOCK_MS = 30 * 1000;

function readVerifier() {
  try {
    const raw = wx.getStorageSync(STORAGE_KEY);
    if (!raw || typeof raw !== "object") return null;
    if (typeof raw.salt !== "string" || !raw.salt) return null;
    if (typeof raw.hash !== "string" || !raw.hash) return null;
    return {
      salt: raw.salt,
      hash: raw.hash,
      lockRevision: Number.isFinite(raw.lockRevision) ? raw.lockRevision : 0,
      attempts: Number.isFinite(raw.attempts) ? raw.attempts : 0,
      lockedUntil: Number.isFinite(raw.lockedUntil) ? raw.lockedUntil : 0,
    };
  } catch (error) {
    return null;
  }
}

function writeVerifierData(data) {
  try {
    wx.setStorageSync(STORAGE_KEY, data);
    return true;
  } catch (error) {
    return false;
  }
}

function writeVerifier(info) {
  if (!info || typeof info.salt !== "string" || !info.salt) return false;
  if (typeof info.hash !== "string" || !info.hash) return false;
  const current = readVerifier();
  const changed = !current || current.salt !== info.salt || current.hash !== info.hash;
  return writeVerifierData({
    salt: info.salt,
    hash: info.hash,
    lockRevision: Number.isFinite(info.lockRevision) ? info.lockRevision : 0,
    attempts: changed ? 0 : current.attempts,
    lockedUntil: changed ? 0 : current.lockedUntil,
  });
}

function clearVerifier() {
  try {
    wx.removeStorageSync(STORAGE_KEY);
  } catch (error) {}
}

function hasVerifier() {
  return Boolean(readVerifier());
}

function hashPin(pin, salt) {
  return sha256(`${salt}:${pin}`);
}

function lockRemaining() {
  const current = readVerifier();
  if (!current || !current.lockedUntil) return 0;
  return Math.max(0, Math.ceil((current.lockedUntil - Date.now()) / 1000));
}

function verify(pin) {
  const current = readVerifier();
  if (!current) return { ok: false, code: "NO_PIN" };
  const remaining = lockRemaining();
  if (remaining > 0) return { ok: false, locked: true, retryAfter: remaining };
  if (typeof pin !== "string" || !/^\d{4}$/.test(pin)) return { ok: false, code: "INVALID_PIN" };

  if (hashPin(pin, current.salt) === current.hash) {
    writeVerifierData({ ...current, attempts: 0, lockedUntil: 0 });
    return { ok: true };
  }

  const attempts = current.attempts + 1;
  if (attempts >= MAX_ATTEMPTS) {
    writeVerifierData({ ...current, attempts: 0, lockedUntil: Date.now() + LOCK_MS });
    return { ok: false, locked: true, retryAfter: Math.ceil(LOCK_MS / 1000) };
  }
  writeVerifierData({ ...current, attempts });
  return { ok: false, attemptsLeft: MAX_ATTEMPTS - attempts };
}

module.exports = {
  MAX_ATTEMPTS,
  clearVerifier,
  getVerifier: readVerifier,
  hasVerifier,
  hashPin,
  lockRemaining,
  verify,
  writeVerifier,
};
