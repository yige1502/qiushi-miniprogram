const crypto = require("crypto");
const cloud = require("wx-server-sdk");
const validate = require("./validate");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const COLLECTION = "journal";
const db = cloud.database({ throwOnNotFound: false });
const _ = db.command;
const ALLOWED_SOURCES = ["wx_client", "wx_devtools", "wx_local", ""];

function docId(prefix, openid) {
  // 短前缀 + openid 控制在 30 字符内，同时方便管理员在控制台按 openid 查找。
  return `${prefix}-${openid}`;
}

function fail(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function isCollectionMissing(error) {
  const text = `${(error && error.errCode) || ""} ${(error && error.errMsg) || ""} ${(error && error.message) || ""}`;
  return /502005|DATABASE_COLLECTION_NOT_EXIST|collection.*not.*exist/i.test(text);
}

function isNotFound(error) {
  const text = `${(error && error.errCode) || ""} ${(error && error.errMsg) || ""} ${(error && error.message) || ""}`;
  return /DOCUMENT_NOT_FOUND|document.*not.*exist|document.*does not exist/i.test(text);
}

function revisionOf(doc) {
  if (!doc) return 0;
  return Number.isFinite(doc.revision) ? doc.revision : 1;
}

async function readDoc(id) {
  try {
    const res = await db.collection(COLLECTION).doc(id).get();
    return res && res.data ? res.data : null;
  } catch (error) {
    if (isCollectionMissing(error)) throw error;
    if (isNotFound(error)) return null;
    throw error;
  }
}

async function saveDoc(openid, id, data) {
  let exists = await readDoc(id);
  const payload = { ...data, updatedAt: Date.now() };
  if (!exists) {
    try {
      await db.collection(COLLECTION).add({
        data: { _id: id, ...payload, revision: 1, openid },
      });
      return 1;
    } catch (error) {
      if (isCollectionMissing(error)) throw error;
      // 并发的第一次写入可能刚创建了文档；只要文档已存在就改为更新。
      exists = await readDoc(id);
      if (!exists) throw error;
    }
  }
  // 不在 update 之后再读一次：如果另一台设备刚好写入，后读到的 revision 会更高，
  // 客户端可能以为已经同步而漏掉对方的内容。返回本设备视角下的下一个 revision，
  // 并发时宁可让客户端多拉一次。
  const nextRevision = revisionOf(exists) + 1;
  await db.collection(COLLECTION).doc(id).update({
    data: { ...payload, revision: _.inc(1) },
  });
  return nextRevision;
}

function hashPin(pin, salt) {
  return crypto.createHash("sha256").update(`${salt}:${pin}`).digest("hex");
}

function makeSalt() {
  return crypto.randomBytes(16).toString("hex");
}

function lockInfo(doc) {
  if (!doc || !doc.salt || !doc.hash) {
    return { salt: "", hash: "", lockRevision: 0, hasPin: false };
  }
  return {
    salt: doc.salt,
    hash: doc.hash,
    lockRevision: revisionOf(doc),
    hasPin: true,
  };
}

function revisions(routeDoc, favoritesDoc, entriesDoc, responsesDoc, lockDoc) {
  return {
    routeRevision: revisionOf(routeDoc),
    favoritesRevision: revisionOf(favoritesDoc),
    entriesRevision: revisionOf(entriesDoc),
    responsesRevision: revisionOf(responsesDoc),
    lockRevision: revisionOf(lockDoc),
  };
}

async function readAll(openid) {
  const [routeDoc, favoritesDoc, entriesDoc, responsesDoc, lockDoc] = await Promise.all([
    readDoc(docId("r", openid)),
    readDoc(docId("f", openid)),
    readDoc(docId("e", openid)),
    readDoc(docId("m", openid)),
    readDoc(docId("l", openid)),
  ]);
  return { routeDoc, favoritesDoc, entriesDoc, responsesDoc, lockDoc };
}

async function head(openid) {
  const docs = await readAll(openid);
  const lock = lockInfo(docs.lockDoc);
  return {
    ok: true,
    ...revisions(docs.routeDoc, docs.favoritesDoc, docs.entriesDoc, docs.responsesDoc, docs.lockDoc),
    hasPin: lock.hasPin,
    lock: { salt: lock.salt, hash: lock.hash, lockRevision: lock.lockRevision },
  };
}

async function get(openid) {
  const docs = await readAll(openid);
  const entries = docs.entriesDoc && Array.isArray(docs.entriesDoc.entries) ? docs.entriesDoc.entries : [];
  const storedResponses = docs.responsesDoc && Array.isArray(docs.responsesDoc.responses) ? docs.responsesDoc.responses : [];
  const responseMap = new Map();
  storedResponses.forEach((item) => {
    if (item && item.entryId) responseMap.set(item.entryId, item.momResponse || "");
  });
  const mergedEntries = entries.map((entry) => ({
    ...entry,
    momResponse: responseMap.get(entry.id) || "",
  }));
  const lock = lockInfo(docs.lockDoc);
  return {
    ok: true,
    ...revisions(docs.routeDoc, docs.favoritesDoc, docs.entriesDoc, docs.responsesDoc, docs.lockDoc),
    route: docs.routeDoc && docs.routeDoc.route ? docs.routeDoc.route : null,
    favorites: docs.favoritesDoc && Array.isArray(docs.favoritesDoc.favorites) ? docs.favoritesDoc.favorites : null,
    entries: mergedEntries,
    hasPin: lock.hasPin,
    lock: { salt: lock.salt, hash: lock.hash, lockRevision: lock.lockRevision },
  };
}

async function saveRoute(openid, event) {
  const route = validate.route(event.route);
  const revision = await saveDoc(openid, docId("r", openid), { route });
  return { ok: true, routeRevision: revision };
}

async function saveFavorites(openid, event) {
  const favorites = validate.favorites(event.favorites);
  const revision = await saveDoc(openid, docId("f", openid), { favorites });
  return { ok: true, favoritesRevision: revision };
}

async function upsertEntry(openid, event) {
  const entry = validate.entry(event.entry);
  const doc = await readDoc(docId("e", openid));
  const entries = doc && Array.isArray(doc.entries) ? [...doc.entries] : [];
  const index = entries.findIndex((item) => item.id === entry.id);
  if (index >= 0) {
    entries[index] = entry;
  } else {
    if (entries.length >= validate.MAX_ENTRIES) throw fail("TOO_MANY");
    entries.push(entry);
  }
  const revision = await saveDoc(openid, docId("e", openid), { entries });
  return { ok: true, entriesRevision: revision };
}

async function deleteEntry(openid, event) {
  const entryId = validate.entryId(event.entryId);
  let entriesRevision = 0;
  let responsesRevision = 0;

  const entriesDoc = await readDoc(docId("e", openid));
  if (entriesDoc) {
    entriesRevision = revisionOf(entriesDoc);
    if (Array.isArray(entriesDoc.entries) && entriesDoc.entries.some((item) => item.id === entryId)) {
      const entries = entriesDoc.entries.filter((item) => item.id !== entryId);
      entriesRevision = await saveDoc(openid, docId("e", openid), { entries });
    }
  }

  const responsesDoc = await readDoc(docId("m", openid));
  if (responsesDoc) {
    responsesRevision = revisionOf(responsesDoc);
    if (Array.isArray(responsesDoc.responses) && responsesDoc.responses.some((item) => item.entryId === entryId)) {
      const responses = responsesDoc.responses.filter((item) => item.entryId !== entryId);
      responsesRevision = await saveDoc(openid, docId("m", openid), { responses });
    }
  }

  return { ok: true, entriesRevision, responsesRevision };
}

async function clearEntries(openid) {
  let entriesRevision = 0;
  let responsesRevision = 0;

  const entriesDoc = await readDoc(docId("e", openid));
  if (entriesDoc) {
    entriesRevision = revisionOf(entriesDoc);
    if (Array.isArray(entriesDoc.entries) && entriesDoc.entries.length) {
      entriesRevision = await saveDoc(openid, docId("e", openid), { entries: [] });
    }
  }

  const responsesDoc = await readDoc(docId("m", openid));
  if (responsesDoc) {
    responsesRevision = revisionOf(responsesDoc);
    if (Array.isArray(responsesDoc.responses) && responsesDoc.responses.length) {
      responsesRevision = await saveDoc(openid, docId("m", openid), { responses: [] });
    }
  }

  return { ok: true, entriesRevision, responsesRevision };
}

async function respondEntry(openid, event) {
  const entryId = validate.entryId(event.entryId);
  const response = validate.response(event.response);

  const entriesDoc = await readDoc(docId("e", openid));
  const entries = entriesDoc && Array.isArray(entriesDoc.entries) ? entriesDoc.entries : [];
  const entry = entries.find((item) => item.id === entryId);
  if (!entry) throw fail("ENTRY_NOT_FOUND");
  if (entry.visibility !== "shared") throw fail("NOT_SHARED");

  const doc = await readDoc(docId("m", openid));
  const responses = doc && Array.isArray(doc.responses) ? [...doc.responses] : [];
  const index = responses.findIndex((item) => item.entryId === entryId);
  if (!response) {
    if (index < 0) return { ok: true, responsesRevision: revisionOf(doc) };
    responses.splice(index, 1);
  } else {
    const item = { entryId, momResponse: response, updatedAt: new Date().toISOString() };
    if (index >= 0) responses[index] = item;
    else {
      if (responses.length >= validate.MAX_RESPONSES) throw fail("TOO_MANY");
      responses.push(item);
    }
  }
  const revision = await saveDoc(openid, docId("m", openid), { responses });
  return { ok: true, responsesRevision: revision };
}

async function importEntries(openid, event) {
  const incoming = validate.importEntries(event.entries);
  const doc = await readDoc(docId("e", openid));
  const entries = doc && Array.isArray(doc.entries) ? [...doc.entries] : [];
  const map = new Map(entries.map((item) => [item.id, item]));
  incoming.forEach((item) => map.set(item.id, item));
  const merged = Array.from(map.values());
  if (merged.length > validate.MAX_ENTRIES) throw fail("TOO_MANY");
  const revision = await saveDoc(openid, docId("e", openid), { entries: merged });
  return { ok: true, entriesRevision: revision, count: merged.length };
}

async function importResponses(openid, event) {
  const incoming = validate.importResponses(event.responses);
  const doc = await readDoc(docId("m", openid));
  const responses = doc && Array.isArray(doc.responses) ? [...doc.responses] : [];
  const map = new Map(responses.map((item) => [item.entryId, item]));
  incoming.forEach((item) => {
    if (!item.momResponse) map.delete(item.entryId);
    else map.set(item.entryId, item);
  });
  const merged = Array.from(map.values());
  if (merged.length > validate.MAX_RESPONSES) throw fail("TOO_MANY");
  const revision = await saveDoc(openid, docId("m", openid), { responses: merged });
  return { ok: true, responsesRevision: revision, count: merged.length };
}

async function setPin(openid, event) {
  const mode = event.mode === "change" ? "change" : "set";
  const pin = validate.pin(event.pin);
  const id = docId("l", openid);
  const existing = await readDoc(id);

  if (mode === "set") {
    if (existing && existing.hash) throw fail("PIN_ALREADY_SET");
    const salt = makeSalt();
    const hash = hashPin(pin, salt);
    let revision;
    if (existing) {
      revision = await saveDoc(openid, id, { pin, salt, hash });
    } else {
      try {
        await db.collection(COLLECTION).add({
          data: { _id: id, pin, salt, hash, revision: 1, updatedAt: Date.now(), openid },
        });
        revision = 1;
      } catch (error) {
        if (isCollectionMissing(error)) throw error;
        const raced = await readDoc(id);
        if (!raced) throw error;
        if (raced.hash) throw fail("PIN_ALREADY_SET");
        revision = await saveDoc(openid, id, { pin, salt, hash });
      }
    }
    return { ok: true, lockRevision: revision, salt, hash };
  }

  const currentPin = validate.pin(event.currentPin);
  if (!existing || !existing.salt || !existing.hash) throw fail("PIN_NOT_SET");
  if (hashPin(currentPin, existing.salt) !== existing.hash) throw fail("PIN_MISMATCH");
  const salt = makeSalt();
  const hash = hashPin(pin, salt);
  const revision = await saveDoc(openid, id, { pin, salt, hash });
  return { ok: true, lockRevision: revision, salt, hash };
}

exports.main = async (event) => {
  const action = event && typeof event.action === "string" ? event.action : "";
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    if (!openid) throw fail("FORBIDDEN");
    const source = String(wxContext.SOURCE || "").split(",")[0];
    if (!ALLOWED_SOURCES.includes(source)) throw fail("FORBIDDEN");

    if (action === "head") return await head(openid);
    if (action === "get") return await get(openid);
    if (action === "saveRoute") return await saveRoute(openid, event);
    if (action === "saveFavorites") return await saveFavorites(openid, event);
    if (action === "upsertEntry") return await upsertEntry(openid, event);
    if (action === "deleteEntry") return await deleteEntry(openid, event);
    if (action === "clearEntries") return await clearEntries(openid);
    if (action === "respondEntry") return await respondEntry(openid, event);
    if (action === "importEntries") return await importEntries(openid, event);
    if (action === "importResponses") return await importResponses(openid, event);
    if (action === "setPin") return await setPin(openid, event);
    throw fail("UNKNOWN_ACTION");
  } catch (error) {
    if (isCollectionMissing(error)) return { ok: false, code: "NOT_READY" };
    const code = error && typeof error.code === "string" && /^[A-Z_]+$/.test(error.code) ? error.code : "INTERNAL";
    if (code === "INTERNAL") console.error("[journalState] action failed", action);
    return { ok: false, code };
  }
};
