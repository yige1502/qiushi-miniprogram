const store = require("./store");
const childLock = require("./child-lock");
const { cloudEnv } = require("../config");

const META_KEY = "qiushi-journal-sync-v1";
const BASELINE_KEY = "qiushi-journal-baseline-v1";
const FUNCTION_NAME = "journalState";
const DEBOUNCE_MS = 700;
const IMPORT_CHUNK = 20;

function makeError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function rev(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function defaultMeta() {
  return {
    routeRevision: 0,
    favoritesRevision: 0,
    entriesRevision: 0,
    responsesRevision: 0,
    lockRevision: 0,
    dirty: false,
    hydrated: false,
    migrating: false,
    lastSyncedAt: 0,
    pendingDeletes: [],
  };
}

function readMeta() {
  try {
    const raw = wx.getStorageSync(META_KEY);
    if (!raw || typeof raw !== "object") return defaultMeta();
    return {
      routeRevision: rev(raw.routeRevision),
      favoritesRevision: rev(raw.favoritesRevision),
      entriesRevision: rev(raw.entriesRevision),
      responsesRevision: rev(raw.responsesRevision),
      lockRevision: rev(raw.lockRevision),
      dirty: Boolean(raw.dirty),
      hydrated: Boolean(raw.hydrated),
      migrating: Boolean(raw.migrating),
      lastSyncedAt: rev(raw.lastSyncedAt),
      pendingDeletes: Array.isArray(raw.pendingDeletes)
        ? [...new Set(raw.pendingDeletes.filter((id) => typeof id === "string" && id))].slice(-200)
        : [],
    };
  } catch (error) {
    return defaultMeta();
  }
}

const meta = readMeta();

function persistMeta() {
  try {
    wx.setStorageSync(META_KEY, meta);
  } catch (error) {}
}

function readBaseline() {
  try {
    const raw = wx.getStorageSync(BASELINE_KEY);
    if (!raw || raw.version !== 2) return null;
    return store.normalizeState(raw);
  } catch (error) {
    return null;
  }
}

function writeBaseline(state) {
  try {
    wx.setStorageSync(BASELINE_KEY, state);
  } catch (error) {}
}

function hasStoredState() {
  try {
    const raw = wx.getStorageSync(store.STORAGE_KEY);
    return Boolean(raw && typeof raw === "object" && raw.version === 2);
  } catch (error) {
    return false;
  }
}

function isEnabled() {
  return Boolean(cloudEnv && typeof wx !== "undefined" && wx.cloud);
}

function cloudReady() {
  if (!isEnabled()) return false;
  try {
    const app = getApp();
    return Boolean(app && app.globalData && app.globalData.cloudReady);
  } catch (error) {
    return false;
  }
}

function call(action, payload) {
  return new Promise((resolve, reject) => {
    let task;
    try {
      task = wx.cloud.callFunction({
        name: FUNCTION_NAME,
        data: { action, ...(payload || {}) },
      });
    } catch (error) {
      reject(makeError("CALL_FAILED"));
      return;
    }
    if (!task || typeof task.then !== "function") {
      reject(makeError("CALL_FAILED"));
      return;
    }
    task.then(
      (res) => {
        const result = res && res.result;
        if (!result) {
          reject(makeError("EMPTY_RESPONSE"));
          return;
        }
        if (!result.ok) {
          reject(makeError(result.code || "UNKNOWN"));
          return;
        }
        resolve(result);
      },
      () => reject(makeError("CALL_FAILED"))
    );
  });
}

function routeKey(route) {
  const source = route && typeof route === "object" ? route : {};
  const stages = Array.isArray(source.stages) ? source.stages : [];
  return JSON.stringify({
    currentId: source.currentId || null,
    stages: stages.map((stage) => [
      stage.id,
      stage.time,
      stage.title,
      stage.goal,
      stage.step,
      Boolean(stage.completed),
      Boolean(stage.stepDone),
    ]),
  });
}

function favoritesKey(favorites) {
  return JSON.stringify(Array.isArray(favorites) ? favorites : []);
}

// updatedAt 只表示本地编辑时间，妈妈回应走单独的 responses 文档，不参与正文比对。
function entryBodyKey(entry) {
  return JSON.stringify([
    entry.type,
    entry.text,
    entry.mood,
    entry.expectation,
    entry.visibility,
    entry.createdAt,
    entry.routeStageId,
  ]);
}

function entryPayload(entry) {
  return {
    id: entry.id,
    type: entry.type,
    text: entry.text,
    mood: entry.mood,
    expectation: entry.expectation,
    visibility: entry.visibility,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    routeStageId: entry.routeStageId || "",
  };
}

function chunks(list, size) {
  const result = [];
  for (let index = 0; index < list.length; index += size) {
    result.push(list.slice(index, index + size));
  }
  return result;
}

function hasLocalData(state) {
  const defaults = store.getDefaultState();
  if (routeKey(state.route) !== routeKey(defaults.route)) return true;
  if (favoritesKey(state.favorites) !== favoritesKey(defaults.favorites)) return true;
  return Boolean(state.entries && state.entries.length);
}

function diffStates(base, local) {
  const operations = [];
  if (routeKey(local.route) !== routeKey(base.route)) {
    operations.push({ action: "saveRoute", payload: { route: local.route } });
  }
  if (favoritesKey(local.favorites) !== favoritesKey(base.favorites)) {
    operations.push({ action: "saveFavorites", payload: { favorites: local.favorites } });
  }

  const baseEntries = new Map((base.entries || []).map((entry) => [entry.id, entry]));
  const localEntries = local.entries || [];

  if (localEntries.length === 0 && baseEntries.size > 0) {
    operations.push({ action: "clearEntries", payload: {} });
    return operations;
  }

  localEntries.forEach((entry) => {
    const previous = baseEntries.get(entry.id);
    if (!previous || entryBodyKey(previous) !== entryBodyKey(entry)) {
      operations.push({ action: "upsertEntry", payload: { entry: entryPayload(entry) } });
    }
  });

  localEntries.forEach((entry) => {
    const previous = baseEntries.get(entry.id);
    const before = previous ? String(previous.momResponse || "") : "";
    const after = String(entry.momResponse || "");
    // 私密留言不向云端写妈妈回应；重新分享时再补一次。
    if (entry.visibility !== "shared") return;
    const becameShared = Boolean(previous) && previous.visibility !== "shared";
    if (after !== before || becameShared) {
      if (after || before) {
        operations.push({ action: "respondEntry", payload: { entryId: entry.id, response: after } });
      }
    }
  });

  baseEntries.forEach((entry, id) => {
    if (!localEntries.some((item) => item.id === id)) {
      operations.push({ action: "deleteEntry", payload: { entryId: id } });
    }
  });

  return operations;
}

function remoteState(data) {
  return {
    version: 2,
    route: data.route || store.defaultRoute(),
    favorites: Array.isArray(data.favorites) ? data.favorites : [],
    entries: Array.isArray(data.entries) ? data.entries : [],
  };
}

let localLockWriteAt = 0;

function applyLockInfo(source, startedAt) {
  if (!source) return;
  if (startedAt && startedAt < localLockWriteAt) return;
  const lock = source.lock;
  if (!source.hasPin || !lock || !lock.salt || !lock.hash) {
    if (childLock.hasVerifier()) childLock.clearVerifier();
    meta.lockRevision = 0;
    return;
  }
  const revision = rev(lock.lockRevision);
  const current = childLock.getVerifier();
  if (!current || current.salt !== lock.salt || current.hash !== lock.hash || current.lockRevision !== revision) {
    childLock.writeVerifier({ salt: lock.salt, hash: lock.hash, lockRevision: revision });
  }
  meta.lockRevision = revision;
}

function applyDataRevisions(source) {
  meta.routeRevision = rev(source.routeRevision);
  meta.favoritesRevision = rev(source.favoritesRevision);
  meta.entriesRevision = rev(source.entriesRevision);
  meta.responsesRevision = rev(source.responsesRevision);
}

function dataChanged(source) {
  if (!meta.hydrated) return true;
  return (
    rev(source.routeRevision) !== meta.routeRevision ||
    rev(source.favoritesRevision) !== meta.favoritesRevision ||
    rev(source.entriesRevision) !== meta.entriesRevision ||
    rev(source.responsesRevision) !== meta.responsesRevision
  );
}

let setupNotified = false;
let syncToastShown = false;

function notifySetupOnce() {
  if (setupNotified) return;
  setupNotified = true;
  try {
    wx.showToast({ title: "云端记录还没准备好，先保存在本机", icon: "none", duration: 2600 });
  } catch (error) {}
}

let disabled = false;
let initState = "idle";
let initPromise = null;
let hydrationAppliedRemote = false;
let saveSeq = 0;
let flushTimer = null;
let flushing = null;
let pulling = null;

function markNotReady() {
  disabled = true;
  initState = "disabled";
  notifySetupOnce();
}

async function uploadAll(state, replace) {
  if (replace) await call("clearEntries");
  const routeResult = await call("saveRoute", { route: state.route });
  meta.routeRevision = rev(routeResult.routeRevision);
  const favoritesResult = await call("saveFavorites", { favorites: state.favorites });
  meta.favoritesRevision = rev(favoritesResult.favoritesRevision);

  const entries = Array.isArray(state.entries) ? state.entries : [];
  for (const chunk of chunks(entries, IMPORT_CHUNK)) {
    await call("importEntries", { entries: chunk.map(entryPayload) });
  }

  const responses = entries
    .filter((entry) => entry.momResponse && entry.visibility === "shared")
    .map((entry) => ({
      entryId: entry.id,
      momResponse: entry.momResponse,
      updatedAt: entry.updatedAt,
    }));
  for (const chunk of chunks(responses, IMPORT_CHUNK)) {
    await call("importResponses", { responses: chunk });
  }
  // entries/responses 的 revision 故意不在这里对齐：下一次 pull 会取回合并后的内容，
  // 也能看到其他设备在这次迁移期间新增的留言。
}

function askLocalOrCloud() {
  return new Promise((resolve) => {
    wx.showModal({
      title: "发现两份记录",
      content: "云端和这台手机上都有路线或留言。想用哪一份继续？选“用本机的”会把本机内容同步到云端。",
      cancelText: "用云端的",
      confirmText: "用本机的",
      confirmColor: "#c73b6b",
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false),
    });
  });
}

async function hydrate() {
  if (!cloudReady()) throw makeError("CLOUD_NOT_READY");
  const startedAt = Date.now();
  const head = await call("head");
  applyLockInfo(head, startedAt);

  const baseline = readBaseline();
  const local = store.loadState();
  const cloudHasData = Boolean(
    rev(head.routeRevision) || rev(head.favoritesRevision) || rev(head.entriesRevision) || rev(head.responsesRevision)
  );
  const localHasData = hasLocalData(local);
  const seq = saveSeq;

  if (meta.migrating) {
    // 迁移途中本地 state 丢失时，不要把默认模板当成“本机最新”去清空云端。
    if (!hasStoredState() && cloudHasData) {
      meta.migrating = false;
      persistMeta();
    } else {
      const current = store.loadState();
      await uploadAll(current, true);
      writeBaseline(current);
      meta.migrating = false;
      meta.hydrated = true;
      if (saveSeq === seq) meta.dirty = false;
      persistMeta();
      if (meta.dirty) scheduleFlush();
      return;
    }
  }

  if (!cloudHasData) {
    if (localHasData) {
      meta.migrating = true;
      persistMeta();
      await uploadAll(local, false);
      meta.migrating = false;
    }
    writeBaseline(local);
    meta.hydrated = true;
    if (saveSeq === seq) meta.dirty = false;
    persistMeta();
    if (meta.dirty) scheduleFlush();
    return;
  }

  if (!baseline && localHasData) {
    const useLocal = await askLocalOrCloud();
    const current = store.loadState();
    if (useLocal) {
      meta.migrating = true;
      persistMeta();
      await uploadAll(current, true);
      meta.migrating = false;
      writeBaseline(current);
      if (saveSeq === seq) meta.dirty = false;
    } else {
      const dataStartedAt = Date.now();
      const data = await call("get");
      if (saveSeq !== seq) throw makeError("RETRY");
      const applied = store.writeLocalState(remoteState(data));
      if (!applied) throw makeError("LOCAL_WRITE_FAILED");
      writeBaseline(applied);
      applyDataRevisions(data);
      applyLockInfo(data, dataStartedAt);
      hydrationAppliedRemote = true;
      meta.dirty = false;
    }
    meta.hydrated = true;
    persistMeta();
    if (meta.dirty) scheduleFlush();
    return;
  }

  if (!baseline && !localHasData) {
    const dataStartedAt = Date.now();
    const data = await call("get");
    if (saveSeq !== seq) throw makeError("RETRY");
    const applied = store.writeLocalState(remoteState(data));
    if (!applied) throw makeError("LOCAL_WRITE_FAILED");
    writeBaseline(applied);
    applyDataRevisions(data);
    applyLockInfo(data, dataStartedAt);
    hydrationAppliedRemote = true;
    meta.dirty = false;
    meta.hydrated = true;
    persistMeta();
    return;
  }

  // 本地 state 键丢失、只剩基线时，不要把默认 state 当成“删除全部”，先从云端恢复。
  if (baseline && !hasStoredState()) {
    const dataStartedAt = Date.now();
    const data = await call("get");
    if (saveSeq !== seq) throw makeError("RETRY");
    const applied = store.writeLocalState(remoteState(data));
    if (!applied) throw makeError("LOCAL_WRITE_FAILED");
    writeBaseline(applied);
    applyDataRevisions(data);
    applyLockInfo(data, dataStartedAt);
    hydrationAppliedRemote = true;
    meta.dirty = false;
    meta.hydrated = true;
    persistMeta();
    return;
  }

  // 基线还在但同步标记丢失时，把与基线的差异当作待上传的本地修改。
  if (baseline && diffStates(baseline, local).length) meta.dirty = true;
  meta.hydrated = true;
  persistMeta();
  if (meta.dirty) scheduleFlush();
}

function init() {
  if (initState === "ready" || initState === "disabled") return Promise.resolve();
  if (initPromise) return initPromise;
  if (!isEnabled()) {
    disabled = true;
    initState = "disabled";
    return Promise.resolve();
  }
  if (!syncToastShown && cloudReady() && !meta.hydrated && !readBaseline()) {
    syncToastShown = true;
    try {
      wx.showToast({ title: "正在同步云端记录", icon: "none", duration: 1200 });
    } catch (error) {}
  }
  initPromise = hydrate()
    .then(() => {
      initState = "ready";
      initPromise = null;
    })
    .catch((error) => {
      initPromise = null;
      if (error && error.code === "NOT_READY") {
        markNotReady();
        return;
      }
      throw error;
    });
  return initPromise;
}

async function doFlush() {
  await init();
  if (disabled) return false;
  if (!meta.dirty) return true;
  if (!cloudReady()) return false;

  const baseline = readBaseline();
  if (!baseline) return false;

  // state 键丢失时先把最近一次同步的基线写回本地，避免把默认值当成删除操作上传。
  if (!hasStoredState()) {
    store.writeLocalState(baseline);
    meta.dirty = false;
    persistMeta();
    return true;
  }

  const snapshot = store.loadState();
  const seq = saveSeq;
  const operations = diffStates(baseline, snapshot);
  const hasClear = operations.some((operation) => operation.action === "clearEntries");
  const pending = meta.pendingDeletes.slice();

  // 单条删除可能不在基线里（基线滞后/缺失），也显式补一个 deleteEntry，
  // 让云端按 id 清掉留言和对应的妈妈回应。
  if (!hasClear) {
    pending.forEach((entryId) => {
      const alreadyQueued = operations.some(
        (operation) => operation.action === "deleteEntry" && operation.payload.entryId === entryId
      );
      if (!alreadyQueued) operations.push({ action: "deleteEntry", payload: { entryId } });
    });
  }

  if (!operations.length) {
    writeBaseline(snapshot);
    if (saveSeq === seq) meta.dirty = false;
    persistMeta();
    return true;
  }

  try {
    let routeRevision = 0;
    let favoritesRevision = 0;
    for (const operation of operations) {
      let result;
      try {
        result = await call(operation.action, operation.payload);
      } catch (error) {
        // 远端留言已被另一台设备删除或改为私密时，跳过这条回应；下一次 pull 会重新对齐。
        if (
          operation.action === "respondEntry" &&
          (error.code === "NOT_SHARED" || error.code === "ENTRY_NOT_FOUND")
        ) {
          continue;
        }
        throw error;
      }
      if (result.routeRevision) routeRevision = result.routeRevision;
      if (result.favoritesRevision) favoritesRevision = result.favoritesRevision;
    }
    if (routeRevision) meta.routeRevision = rev(routeRevision);
    if (favoritesRevision) meta.favoritesRevision = rev(favoritesRevision);
    if (hasClear) {
      meta.pendingDeletes = [];
    } else {
      meta.pendingDeletes = meta.pendingDeletes.filter((entryId) => !pending.includes(entryId));
    }
    writeBaseline(snapshot);
    if (saveSeq === seq) meta.dirty = false;
    meta.lastSyncedAt = Date.now();
    persistMeta();
    if (saveSeq !== seq) scheduleFlush();
    return true;
  } catch (error) {
    if (error && error.code === "NOT_READY") markNotReady();
    return false;
  }
}

function flush() {
  if (!meta.dirty) return Promise.resolve(true);
  if (flushing) return flushing;
  flushing = doFlush().finally(() => {
    flushing = null;
  });
  return flushing;
}

async function doPull() {
  if (disabled || !cloudReady() || meta.dirty) return false;
  const seq = saveSeq;
  const startedAt = Date.now();
  let head;
  try {
    head = await call("head");
  } catch (error) {
    if (error && error.code === "NOT_READY") markNotReady();
    return false;
  }
  applyLockInfo(head, startedAt);
  if (!dataChanged(head)) {
    meta.lastSyncedAt = Date.now();
    persistMeta();
    return false;
  }

  let data;
  try {
    data = await call("get");
  } catch (error) {
    if (error && error.code === "NOT_READY") markNotReady();
    return false;
  }
  if (saveSeq !== seq) {
    scheduleFlush();
    return false;
  }

  const applied = store.writeLocalState(remoteState(data));
  if (!applied) return false;
  writeBaseline(applied);
  applyDataRevisions(data);
  applyLockInfo(data, startedAt);
  meta.dirty = false;
  meta.hydrated = true;
  meta.lastSyncedAt = Date.now();
  persistMeta();
  return true;
}

function pull() {
  if (pulling) return pulling;
  pulling = doPull().finally(() => {
    pulling = null;
  });
  return pulling;
}

function scheduleFlush() {
  if (!isEnabled()) return;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    init()
      .then(() => {
        if (!disabled) return flush();
      })
      .catch(() => {});
  }, DEBOUNCE_MS);
}

function syncNow() {
  if (!isEnabled()) return Promise.resolve(false);
  return init()
    .then(() => {
      if (disabled) return false;
      const adopted = hydrationAppliedRemote;
      hydrationAppliedRemote = false;
      return flush().then((ok) => {
        if (!ok || meta.dirty) return adopted;
        return pull().then((changed) => changed || adopted);
      });
    })
    .catch(() => false);
}

function withTimeout(promise, ms) {
  let timer = null;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  return Promise.race([promise, timeout]).then((value) => {
    if (timer) clearTimeout(timer);
    return value;
  });
}

async function ensureLockInfo() {
  if (!isEnabled()) {
    return { hasPin: childLock.hasVerifier(), online: true, localOnly: true };
  }
  const work = (async () => {
    try {
      await init();
    } catch (error) {}
    if (disabled) {
      return { hasPin: childLock.hasVerifier(), online: false };
    }
    if (!cloudReady()) {
      return { hasPin: childLock.hasVerifier(), online: false };
    }
    try {
      const startedAt = Date.now();
      const result = await call("head");
      applyLockInfo(result, startedAt);
      persistMeta();
      return { hasPin: childLock.hasVerifier(), online: true };
    } catch (error) {
      if (error && error.code === "NOT_READY") markNotReady();
      return { hasPin: childLock.hasVerifier(), online: false };
    }
  })();
  // 离线时不让键盘等太久：有本地校验器就先允许本地解锁。
  const result = await withTimeout(work, 3500);
  return result || { hasPin: childLock.hasVerifier(), online: false, timedOut: true };
}

function randomSalt() {
  let salt = "";
  for (let index = 0; index < 32; index += 1) {
    salt += Math.floor(Math.random() * 16).toString(16);
  }
  return salt;
}

function setPinLocally(payload) {
  if (!payload || typeof payload.pin !== "string" || !/^\d{4}$/.test(payload.pin)) {
    throw makeError("INVALID_PIN");
  }
  if (payload.mode === "change") {
    const current = childLock.verify(payload.currentPin);
    if (!current.ok) {
      if (current.locked) throw makeError("PIN_LOCKED");
      throw makeError("PIN_MISMATCH");
    }
  }
  const salt = randomSalt();
  const hash = childLock.hashPin(payload.pin, salt);
  if (!childLock.writeVerifier({ salt, hash, lockRevision: 0 })) {
    throw makeError("LOCAL_WRITE_FAILED");
  }
  return { ok: true, localOnly: true, salt, hash, lockRevision: 0 };
}

async function setPin(payload) {
  if (!isEnabled()) return setPinLocally(payload);
  const result = await call("setPin", payload);
  localLockWriteAt = Date.now();
  const stored = childLock.writeVerifier({
    salt: result.salt,
    hash: result.hash,
    lockRevision: rev(result.lockRevision),
  });
  meta.lockRevision = rev(result.lockRevision);
  persistMeta();
  if (!stored) throw makeError("LOCAL_WRITE_FAILED");
  return result;
}

function enqueue() {
  if (!isEnabled()) return;
  saveSeq += 1;
  meta.dirty = true;
  persistMeta();
  scheduleFlush();
}

function markEntryDeleted(id) {
  if (!isEnabled() || typeof id !== "string" || !id) return;
  if (!meta.pendingDeletes.includes(id)) {
    meta.pendingDeletes.push(id);
    if (meta.pendingDeletes.length > 200) meta.pendingDeletes = meta.pendingDeletes.slice(-200);
  }
  meta.dirty = true;
  persistMeta();
  scheduleFlush();
}

store.setSaveHook(enqueue);

module.exports = {
  init,
  syncNow,
  ensureLockInfo,
  setPin,
  markEntryDeleted,
  diffStates,
};
