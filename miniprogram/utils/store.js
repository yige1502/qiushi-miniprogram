const STORAGE_KEY = "qiushi-growth-v2";

function defaultRoute() {
  return {
    currentId: "junior",
    stages: [
      { id: "junior", time: "现在 · 初中", title: "把基础打得稳一点", goal: "数学愿意追问“为什么”，英语保持阅读与积累；也照顾作息和好奇心。", step: "这周弄懂错题本里的两道错题，并讲清错误原因。", completed: false, stepDone: false },
      { id: "highschool", time: "中考前后", title: "进入适合自己的高中", goal: "了解学校、确认志愿，也为新的学习节奏做准备。", step: "找一所感兴趣的高中学校，记下最想了解的三个问题。", completed: false, stepDone: false },
      { id: "senior1", time: "高一", title: "认识自己，了解选科", goal: "观察自己的兴趣与优势，按当年政策了解选考科目要求。", step: "浏览浙大专业介绍，挑一个感兴趣的方向看看。", completed: false, stepDone: false },
      { id: "senior2", time: "高中中段", title: "按节奏完成学考与积累", goal: "跟随学校安排推进学考与选考准备，保留真实的活动、阅读和实践记录。", step: "整理一次让自己有收获的活动或阅读。", completed: false, stepDone: false },
      { id: "senior3", time: "高三", title: "冲刺，也照顾好自己", goal: "复盘、练习、睡眠和心态同样重要；根据当年章程了解志愿。", step: "把最薄弱的一类问题列出来，和老师确认复盘方法。", completed: false, stepDone: false },
    ],
  };
}

function getDefaultState() {
  return {
    version: 2,
    route: defaultRoute(),
    favorites: [],
    entries: [],
  };
}

function normalizeState(raw) {
  const fallback = getDefaultState();
  if (!raw || raw.version !== 2) return fallback;
  const stages = Array.isArray(raw.route && raw.route.stages) ? raw.route.stages.filter((stage) => stage && typeof stage.id === "string" && typeof stage.title === "string").slice(0, 30).map((stage) => ({
    id: stage.id,
    time: String(stage.time || "时间由你定").slice(0, 30),
    title: stage.title.slice(0, 30),
    goal: String(stage.goal || "").slice(0, 160),
    step: String(stage.step || "").slice(0, 100),
    completed: Boolean(stage.completed),
    stepDone: Boolean(stage.stepDone),
  })) : fallback.route.stages;
  const rawCurrentId = raw.route && raw.route.currentId;
  const currentId = stages.some((stage) => stage.id === rawCurrentId) ? rawCurrentId : stages.length ? stages[0].id : null;
  const moods = ["tired", "upset", "down", "calm", "happy"];
  const rawEntries = Array.isArray(raw.entries) ? raw.entries : [];
  const isDemoEntry = (entry) => Boolean(entry) && (entry.demo === true || entry.id === "sample-shared" || entry.id === "sample-private");
  const hadDemoEntries = rawEntries.some(isDemoEntry);
  const entries = rawEntries.filter((entry) => !isDemoEntry(entry) && typeof entry.id === "string" && typeof entry.text === "string").slice(0, 200).map((entry) => {
    const visibility = entry.visibility === "shared" ? "shared" : "private";
    const expectation = visibility === "private" ? "record" : entry.expectation === "listen" ? "listen" : "record";
    return {
      id: entry.id,
      type: entry.type === "step" ? "step" : "mood",
      text: entry.text.slice(0, 300),
      mood: moods.includes(entry.mood) ? entry.mood : "calm",
      expectation,
      visibility,
      createdAt: Number.isNaN(Date.parse(entry.createdAt)) ? new Date().toISOString() : entry.createdAt,
      updatedAt: Number.isNaN(Date.parse(entry.updatedAt)) ? new Date().toISOString() : entry.updatedAt,
      momResponse: String(entry.momResponse || "").slice(0, 200),
      routeStageId: typeof entry.routeStageId === "string" ? entry.routeStageId : "",
    };
  });
  let favorites = Array.isArray(raw.favorites) ? [...new Set(raw.favorites.filter((id) => typeof id === "string"))] : [];
  if (hadDemoEntries && favorites.length === 1 && favorites[0] === "mom-2") favorites = [];
  return {
    version: 2,
    route: { stages, currentId },
    favorites,
    entries,
  };
}

function loadState() {
  try {
    const stored = wx.getStorageSync(STORAGE_KEY);
    return stored ? normalizeState(stored) : getDefaultState();
  } catch (error) {
    return getDefaultState();
  }
}

let saveHook = null;

function setSaveHook(hook) {
  saveHook = typeof hook === "function" ? hook : null;
}

function copyState(state) {
  try {
    return JSON.parse(JSON.stringify(state));
  } catch (error) {
    return state;
  }
}

function saveState(state) {
  try {
    wx.setStorageSync(STORAGE_KEY, state);
  } catch (error) {
    wx.showToast({ title: "暂时无法保存，请检查存储空间", icon: "none" });
    return false;
  }
  if (saveHook) {
    try {
      saveHook(copyState(state));
    } catch (error) {}
  }
  return true;
}

// 云端内容应用时只写本地，不触发上传钩子。
function writeLocalState(state) {
  const normalized = normalizeState(state);
  try {
    wx.setStorageSync(STORAGE_KEY, normalized);
    return normalized;
  } catch (error) {
    return null;
  }
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function currentStage(state) {
  return state.route.stages.find((stage) => stage.id === state.route.currentId) || null;
}

function formatEntryDate(value) {
  const date = new Date(value);
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

module.exports = {
  STORAGE_KEY,
  defaultRoute,
  getDefaultState,
  normalizeState,
  loadState,
  saveState,
  setSaveHook,
  writeLocalState,
  createId,
  currentStage,
  formatEntryDate,
};
