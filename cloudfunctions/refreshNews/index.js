const crypto = require("crypto");
const axios = require("axios");
const cloud = require("wx-server-sdk");
const parser = require("./parse");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36";

const SOURCES = [
  { name: "要闻", type: "newsList", url: "http://www.news.zju.edu.cn/745/list.htm", base: "http://www.news.zju.edu.cn" },
  { name: "院系", type: "newsList", url: "http://www.news.zju.edu.cn/777/list.htm", base: "http://www.news.zju.edu.cn" },
  { name: "快讯", type: "newsList", url: "http://www.news.zju.edu.cn/758/list.htm", base: "http://www.news.zju.edu.cn" },
  { name: "教育教学", type: "newsList", url: "http://www.news.zju.edu.cn/jyjx/list.htm", base: "http://www.news.zju.edu.cn" },
  { name: "讲座活动", type: "lectures", url: "https://www.zju.edu.cn/jzlt/list.htm" },
  { name: "科研故事", type: "academic", url: "https://www.zju.edu.cn/76700/list.htm" },
  { name: "招生信息", type: "admissions", url: "https://zdzsc.zju.edu.cn/zxgg/list.htm", base: "https://zdzsc.zju.edu.cn" },
  { name: "首页动态", type: "homepage", url: "https://www.zju.edu.cn/" },
];

function chinaToday() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function addDays(date, days) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

async function fetchText(url, timeout) {
  const response = await axios.get(url, {
    timeout: timeout || 8000,
    responseType: "text",
    maxContentLength: 2 * 1024 * 1024,
    maxBodyLength: 2 * 1024 * 1024,
    headers: {
      "User-Agent": USER_AGENT,
      "Accept-Language": "zh-CN,zh;q=0.9",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
    transformResponse: [(data) => data],
  });
  return typeof response.data === "string" ? response.data : String(response.data);
}

async function collect() {
  const results = await Promise.allSettled(
    SOURCES.map(async (source) => {
      const html = await fetchText(source.url);
      if (source.type === "newsList") return parser.parseNewsList(html, source.base, source.name);
      if (source.type === "admissions") return parser.parseAdmissions(html, source.base);
      if (source.type === "academic") return parser.parseAcademic(html);
      if (source.type === "lectures") return parser.parseLectures(html);
      if (source.type === "homepage") return parser.parseHomepage(html);
      return [];
    })
  );

  const items = [];
  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      items.push(...result.value);
    } else {
      console.warn(`[refreshNews] ${SOURCES[index].name} failed:`, result.reason && result.reason.message);
    }
  });

  if (!items.length) {
    console.warn("[refreshNews] primary sources returned no items, trying homepage fallback");
    try {
      const html = await fetchText("https://www.zju.edu.cn/");
      items.push(...parser.parseHomepage(html));
    } catch (error) {
      console.error("[refreshNews] homepage fallback failed:", error.message);
    }
  }

  return items;
}

function isInternalArticle(url) {
  try {
    const host = new URL(url).hostname;
    return (
      (host === "www.zju.edu.cn" || host === "www.news.zju.edu.cn" || host === "zdzsc.zju.edu.cn") &&
      /page\.htm/i.test(url)
    );
  } catch (error) {
    return false;
  }
}

async function mapLimit(list, limit, task) {
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, list.length) }, async () => {
    while (index < list.length) {
      const current = index;
      index += 1;
      await task(list[current]);
    }
  });
  await Promise.all(workers);
}

async function enrich(items) {
  items.forEach((item) => {
    const curated = parser.curatedSummary(item.title);
    if (curated) item.summary = curated;
  });

  const candidates = items.filter((item) => !item.summary && isInternalArticle(item.url)).slice(0, 5);
  await mapLimit(candidates, 3, async (item) => {
    try {
      const html = await fetchText(item.url, 3000);
      const meta = parser.extractArticleMeta(html);
      if (!item.summary && meta.summary) item.summary = meta.summary;
      if (meta.source) {
        item.source = meta.source.slice(0, 30);
        item.sourceNote = meta.source.slice(0, 50);
      }
    } catch (error) {
      console.warn("[refreshNews] summary failed:", item.url, error.message);
    }
  });

  items.forEach((item) => {
    item.summary = parser.truncateSummary(item.summary, 100) || "点开原文，看看这一条官方报道。";
  });

  return items;
}

function itemScore(item) {
  return (item.summary ? 2 : 0) + (isInternalArticle(item.url) ? 1 : 0);
}

function normalizeItems(rawItems, rangeStart, rangeEnd) {
  const byTitle = new Map();

  rawItems.forEach((item) => {
    if (!item || !item.title || !item.url || !item.date || !item.category) return;
    if (item.date < rangeStart || item.date > rangeEnd) return;
    const key = parser.normalizeTitle(item.title);
    if (!key) return;
    const current = byTitle.get(key);
    if (!current || itemScore(item) > itemScore(current)) byTitle.set(key, item);
  });

  let items = Array.from(byTitle.values()).sort(
    (a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, "zh")
  );
  if (items.length > 20) items = items.slice(0, 20);

  const preferredCategories = ["科研故事", "校园生活", "讲座活动"];
  const suitable = items.filter((item) => preferredCategories.includes(item.category));
  const featured =
    suitable.find((item) => parser.curatedSummary(item.title)) ||
    suitable[0] ||
    items[0];

  return items.map((item) => ({
    id: crypto.createHash("sha1").update(item.url).digest("hex").slice(0, 16),
    date: item.date,
    shortDate: parser.shortDate(item.date),
    category: item.category,
    title: item.title.slice(0, 100),
    source: item.source.slice(0, 30),
    sourceNote: (item.sourceNote || item.source).slice(0, 50),
    summary: item.summary.slice(0, 120),
    url: item.url,
    featured: item === featured,
  }));
}

async function readLatest() {
  try {
    const res = await db.collection("news").doc("latest").get();
    return res.data;
  } catch (error) {
    return null;
  }
}

async function ensureCollection() {
  if (typeof db.createCollection !== "function") return;
  try {
    await db.createCollection("news");
  } catch (error) {
    const message = error.errMsg || error.message || "";
    if (!/exist/i.test(message)) console.warn("[refreshNews] createCollection:", message);
  }
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext();
  const source = (wxContext.SOURCE || "").split(",")[0];
  // 只允许定时器、IDE/控制台和本地调试触发；拒绝小程序端和 HTTP 触发。
  if (["wx_client", "wx_http", "wx_crawler"].includes(source)) {
    return { ok: false, code: "FORBIDDEN" };
  }

  try {
    const latest = await readLatest();
    if (!event || !event.force) {
      if (latest && latest.fetchedAt && Date.now() - Date.parse(latest.fetchedAt) < 3600 * 1000) {
        return { ok: true, skipped: true, reason: "recent" };
      }
    }

    const today = chinaToday();
    const rangeStart = addDays(today, -7);
    const rawItems = await collect();
    console.log(`[refreshNews] parsed ${rawItems.length} candidate items`);

    if (!rawItems.length) {
      throw new Error("no official news items parsed");
    }

    const ranged = rawItems.filter((item) => item.date >= rangeStart && item.date <= today);
    await enrich(ranged);
    const items = normalizeItems(ranged, rangeStart, today);
    const feed = {
      version: 1,
      updatedAt: today,
      rangeStart,
      rangeEnd: today,
      fetchedAt: new Date().toISOString(),
      source: "zju-news",
      items,
    };

    await ensureCollection();
    await db.collection("news").doc("latest").set({ data: feed });
    console.log(`[refreshNews] wrote ${items.length} items for ${rangeStart}..${today}`);

    return { ok: true, count: items.length, updatedAt: today, rangeStart };
  } catch (error) {
    console.error("[refreshNews] failed:", error);
    return { ok: false, error: error.message || String(error) };
  }
};
