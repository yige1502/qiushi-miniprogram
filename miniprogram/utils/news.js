const { newsItems } = require("./data");
const { cloudEnv } = require("../config");

const CACHE_KEY = "qiushi-news-feed-v1";
const FEED_VERSION = 1;
const CHECK_COOLDOWN = 10 * 60 * 1000;
const FAILURE_COOLDOWN = 60 * 60 * 1000;
const CATEGORIES = ["校园生活", "讲座活动", "科研故事", "招生信息"];
const CATEGORY_ALIASES = {
  "校园生活": "校园生活",
  "讲座活动": "讲座活动",
  "科研故事": "科研故事",
  "招生信息": "招生信息",
  "科研": "科研故事",
  "招生": "招生信息",
};
const BUNDLED_META = {
  updatedAt: "2026-12-04",
  rangeStart: "2026-11-27",
  rangeEnd: "2026-12-04",
};

let currentFeed = null;
let inFlight = null;
let lastCheckAt = 0;
let lastFailureAt = 0;

function pad2(value) {
  return String(value).padStart(2, "0");
}

function cleanText(value) {
  return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
}

function validDate(value) {
  const text = String(value || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  return !Number.isNaN(Date.parse(`${text}T00:00:00Z`));
}

function addDays(date, days) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function shortDate(date) {
  const parts = String(date || "").split("-");
  if (parts.length !== 3) return date || "";
  return `${Number(parts[1])}月${parts[2]}日`;
}

function formatDateCn(date) {
  const parts = String(date || "").split("-");
  if (parts.length !== 3) return date || "";
  return `${Number(parts[1])}月${pad2(parts[2])}日`;
}

function formatSnapshot(feed) {
  return `更新于 ${formatDateCn(feed.updatedAt)} · 范围 ${formatDateCn(feed.rangeStart)}—${formatDateCn(feed.rangeEnd)}`;
}

function truncateSummary(value, max) {
  const text = cleanText(value);
  if (!text) return "";
  const limit = max || 120;
  if (text.length <= limit) return text;
  const slice = text.slice(0, limit);
  const boundary = Math.max(
    slice.lastIndexOf("。"),
    slice.lastIndexOf("！"),
    slice.lastIndexOf("？"),
    slice.lastIndexOf("；")
  );
  return (boundary >= Math.floor(limit * 0.6) ? slice.slice(0, boundary + 1) : slice) + "…";
}

function normalizeItem(item) {
  if (!item) return null;
  const title = cleanText(item.title).slice(0, 80);
  const date = validDate(item.date) ? item.date : null;
  const category = CATEGORY_ALIASES[item.category] || null;
  const url = /^https?:\/\//i.test(item.url || "") ? item.url : null;
  if (!title || !date || !category || !url) return null;

  const source = cleanText(item.source).slice(0, 30) || "浙江大学官网";
  return {
    id: String(item.id || url).slice(0, 80),
    date,
    shortDate: shortDate(date),
    category,
    title,
    source,
    sourceNote: cleanText(item.sourceNote || source).slice(0, 50),
    summary: truncateSummary(item.summary, 120) || "点开原文，看看这一条官方报道。",
    url,
    featured: Boolean(item.featured),
  };
}

function normalizeFeed(raw) {
  if (!raw || raw.version !== FEED_VERSION || !Array.isArray(raw.items)) return null;

  const items = [];
  const seenIds = {};
  const seenTitles = {};
  raw.items.forEach((item) => {
    const normalized = normalizeItem(item);
    if (!normalized) return;
    const titleKey = normalized.title.replace(/\s+/g, "");
    if (seenIds[normalized.id] || seenTitles[titleKey]) return;
    seenIds[normalized.id] = true;
    seenTitles[titleKey] = true;
    items.push(normalized);
  });

  if (raw.items.length > 0 && items.length === 0) return null;

  items.sort((a, b) => b.date.localeCompare(a.date));
  if (items.length > 20) items.length = 20;

  const updatedAt = validDate(raw.updatedAt) ? raw.updatedAt : (items[0] ? items[0].date : null);
  if (!updatedAt) return null;

  const rangeStart = validDate(raw.rangeStart) ? raw.rangeStart : addDays(updatedAt, -7);
  const rangeEnd = validDate(raw.rangeEnd) ? raw.rangeEnd : updatedAt;
  const featured = items.find((item) => item.featured) || items[0];
  items.forEach((item) => {
    item.featured = item === featured;
  });

  const feed = {
    version: FEED_VERSION,
    updatedAt,
    rangeStart,
    rangeEnd,
    fetchedAt: raw.fetchedAt || "",
    source: raw.source || "unknown",
    state: raw.state || "remote",
    items,
  };
  feed.snapshotLabel = formatSnapshot(feed);
  return feed;
}

function buildBundledFeed() {
  const items = newsItems
    .map((item) => normalizeItem({
      ...item,
      category: CATEGORY_ALIASES[item.category] || item.category,
      sourceNote: item.source,
    }))
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date));

  const featured = items.find((item) => item.id === "robot-evolution") || items[0];
  items.forEach((item) => {
    item.featured = item === featured;
  });

  const feed = {
    version: FEED_VERSION,
    updatedAt: BUNDLED_META.updatedAt,
    rangeStart: BUNDLED_META.rangeStart,
    rangeEnd: BUNDLED_META.rangeEnd,
    fetchedAt: "",
    source: "bundled",
    state: "bundled",
    items,
  };
  feed.snapshotLabel = formatSnapshot(feed);
  return feed;
}

const bundledFeed = buildBundledFeed();

function readCache() {
  try {
    const raw = wx.getStorageSync(CACHE_KEY);
    if (!raw) return null;
    const feed = normalizeFeed(raw);
    if (feed) {
      feed.state = "cache";
      return feed;
    }
    wx.removeStorageSync(CACHE_KEY);
  } catch (error) {
    return null;
  }
  return null;
}

function writeCache(feed) {
  try {
    wx.setStorageSync(CACHE_KEY, feed);
  } catch (error) {}
}

function getInitialFeed() {
  if (currentFeed) return currentFeed;
  currentFeed = readCache() || bundledFeed;
  return currentFeed;
}

function cloudReady() {
  if (!cloudEnv || !wx.cloud) return false;
  try {
    const app = getApp();
    return Boolean(app && app.globalData && app.globalData.cloudReady);
  } catch (error) {
    return false;
  }
}

function recentMonday8() {
  const now = Date.now();
  const china = new Date(now + 8 * 3600 * 1000);
  const day = china.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;
  let monday = Date.UTC(
    china.getUTCFullYear(),
    china.getUTCMonth(),
    china.getUTCDate() - daysSinceMonday
  );
  if (monday > now) monday -= 7 * 86400000;
  return monday;
}

function refresh() {
  const current = getInitialFeed();
  if (!cloudReady()) return Promise.resolve(current);
  if (inFlight) return inFlight;

  const now = Date.now();
  const monday = recentMonday8();
  const fetchedAt = Date.parse(current.fetchedAt || "");
  if (!Number.isNaN(fetchedAt) && fetchedAt >= monday) {
    return Promise.resolve(current);
  }
  if (lastFailureAt && now - lastFailureAt < FAILURE_COOLDOWN) {
    return Promise.resolve(current);
  }
  if (lastCheckAt && now - lastCheckAt < CHECK_COOLDOWN) {
    return Promise.resolve(current);
  }

  inFlight = wx.cloud.callFunction({ name: "getNews" })
    .then((res) => {
      const result = res && res.result;
      if (!result || !result.ok || !result.feed) {
        lastFailureAt = Date.now();
        return current;
      }
      const feed = normalizeFeed(result.feed);
      if (!feed) {
        lastFailureAt = Date.now();
        return current;
      }
      feed.state = feed.items.length ? "remote" : "empty";
      const feedFetchedAt = Date.parse(feed.fetchedAt || "");
      if (!Number.isNaN(feedFetchedAt) && feedFetchedAt >= monday) {
        lastFailureAt = 0;
      } else {
        // 云端还是上一周的内容，说明定时任务尚未成功，先退避一小时再试。
        lastFailureAt = Date.now();
      }
      lastCheckAt = Date.now();
      writeCache(feed);
      currentFeed = feed;
      return feed;
    })
    .catch(() => {
      lastFailureAt = Date.now();
      return current;
    })
    .then((feed) => {
      inFlight = null;
      return feed;
    });

  return inFlight;
}

module.exports = {
  CATEGORIES,
  formatSnapshot,
  getInitialFeed,
  normalizeFeed,
  refresh,
};
