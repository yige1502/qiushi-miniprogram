const MOODS = ["tired", "upset", "down", "calm", "happy"];
const MAX_STAGES = 30;
const MAX_ENTRIES = 200;
const MAX_FAVORITES = 300;
const MAX_RESPONSES = 200;
const MAX_IMPORT = 20;

function fail(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function stringField(value, max, code) {
  if (value == null) return "";
  if (typeof value !== "string" || value.length > max) throw fail(code);
  return value;
}

function requiredId(value) {
  if (typeof value !== "string" || !value || value.length > 80) throw fail("INVALID_ID");
  return value;
}

function validDate(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function route(input) {
  if (!isObject(input)) throw fail("INVALID_ROUTE");
  if (!Array.isArray(input.stages) || input.stages.length > MAX_STAGES) throw fail("INVALID_ROUTE");
  const ids = new Set();
  const stages = input.stages.map((stage) => {
    if (!isObject(stage)) throw fail("INVALID_ROUTE");
    const id = requiredId(stage.id);
    if (ids.has(id)) throw fail("INVALID_ROUTE");
    ids.add(id);
    return {
      id,
      time: stringField(stage.time, 30, "INVALID_ROUTE"),
      title: stringField(stage.title, 30, "INVALID_ROUTE"),
      goal: stringField(stage.goal, 160, "INVALID_ROUTE"),
      step: stringField(stage.step, 100, "INVALID_ROUTE"),
      completed: Boolean(stage.completed),
      stepDone: Boolean(stage.stepDone),
    };
  });
  let currentId = input.currentId == null ? null : requiredId(input.currentId);
  if (currentId && !ids.has(currentId)) throw fail("INVALID_ROUTE");
  if (!currentId && stages.length) currentId = stages[0].id;
  return { currentId, stages };
}

function favorites(input) {
  if (!Array.isArray(input) || input.length > MAX_FAVORITES) throw fail("INVALID_FAVORITES");
  const result = [];
  const seen = new Set();
  input.forEach((item) => {
    if (typeof item !== "string" || !item || item.length > 80) throw fail("INVALID_FAVORITES");
    if (seen.has(item)) return;
    seen.add(item);
    result.push(item);
  });
  return result;
}

function entry(input) {
  if (!isObject(input)) throw fail("INVALID_ENTRY");
  const id = requiredId(input.id);
  const visibility = input.visibility === "shared" ? "shared" : "private";
  const expectation = visibility === "private" || input.expectation !== "listen" ? "record" : "listen";
  const createdAt = validDate(input.createdAt) ? input.createdAt : new Date().toISOString();
  return {
    id,
    type: input.type === "step" ? "step" : "mood",
    text: stringField(input.text, 300, "INVALID_ENTRY"),
    mood: MOODS.includes(input.mood) ? input.mood : "calm",
    expectation,
    visibility,
    createdAt,
    updatedAt: validDate(input.updatedAt) ? input.updatedAt : createdAt,
    routeStageId: stringField(input.routeStageId, 80, "INVALID_ENTRY"),
  };
}

function response(value) {
  if (typeof value !== "string" || value.length > 200) throw fail("INVALID_RESPONSE");
  const text = value.trim();
  if (text.length > 200) throw fail("INVALID_RESPONSE");
  return text;
}

function pin(value) {
  if (typeof value !== "string" || !/^\d{4}$/.test(value)) throw fail("INVALID_PIN");
  return value;
}

function importEntries(input) {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_IMPORT) throw fail("BAD_REQUEST");
  return input.map(entry);
}

function importResponses(input) {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_IMPORT) throw fail("BAD_REQUEST");
  return input.map((item) => {
    if (!isObject(item)) throw fail("INVALID_RESPONSE");
    return {
      entryId: requiredId(item.entryId),
      momResponse: response(item.momResponse),
      updatedAt: validDate(item.updatedAt) ? item.updatedAt : new Date().toISOString(),
    };
  });
}

module.exports = {
  MOODS,
  MAX_ENTRIES,
  MAX_FAVORITES,
  MAX_RESPONSES,
  fail,
  route,
  favorites,
  entry,
  entryId: requiredId,
  response,
  pin,
  importEntries,
  importResponses,
};
