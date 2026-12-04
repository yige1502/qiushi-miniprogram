const cheerio = require("cheerio");
const acorn = require("acorn");

const CATEGORY = {
  CAMPUS: "校园生活",
  LECTURE: "讲座活动",
  RESEARCH: "科研故事",
  ADMISSION: "招生信息",
};

// 行政、会议、仪式类内容不进入给孩子的动态列表。
const BLOCK_RE = /党委|巡视|全会|常委会|书记|校长|会议|工作会|大会|总结|部署|干部|任免|职称|培训|签约|战略合作|调研|座谈|表彰|名单|公示|成立仪式|正式成立|揭牌|奠基|捐赠|走访|慰问|党建|整改|招标|采购|对口支援|主题教育|启用|院区|妇院|高质量发展|辅导员|宣讲营|工作室建设|援疆|季谈会|党的/;

// 招生专项里与初中生关系不大的类别。
const ADMISSION_EXCLUDE_RE = /港澳台|香港|澳门|台湾|国际学生|留学生|研究生|博士|硕士|辅导员|转专业|专升本|成人教育|继续教育/;

const ADMISSION_LAUNCH_RE = /本科招生工作.*启动|招生工作.*启动/;

const RULES = [
  { category: CATEGORY.ADMISSION, re: /招生|录取|志愿|选科|本科招生|招生简章|招生计划|报考|专业选择|招生专业/ },
  { category: CATEGORY.LECTURE, re: /讲座|论坛|讲坛|报告会|沙龙|工作坊|开放日|展览|演出|招募|报名|大讲堂|讲堂|公开课|读书会|分享会/ },
  { category: CATEGORY.RESEARCH, re: /科研|学术|研究|成果|团队|实验室|发现|突破|Science|Nature|Cell|科学|智能|机器人|材料|医学|生命|环境|海洋|天文|考古|设计|建筑|芯片|人工智能|AI|具身|光伏|脑机|技术|科创|论文|课题|实验|石墨烯|纳米|光电|能源|电池|催化|量子|基因|蛋白|细胞|免疫|肿瘤|疾病|药物|医疗|健康|生态|农业|食品|机械|电子|通信|计算机|软件|数理|物理|化学|生物|地质|大气|地理|心理|经济|管理|文学|历史|哲学|法学|社会学|教育学|传播/ },
  { category: CATEGORY.CAMPUS, re: /学生|学子|校园|社团|体育|运动|文化|艺术|志愿|宿舍|食堂|开学|毕业|运动会|青春|课堂|教学|比赛|大赛|夺冠|获奖|奖学金|实践|支教|国际交流|冠军|老师|教师|活动|仪式|文化节|艺术节|开学典礼|毕业典礼|志愿服务/ },
];

const MEDIA = [
  ["stdaily.com", "科技日报"],
  ["cctv.com", "央视网"],
  ["cyol.com", "中国青年报"],
  ["people.com.cn", "人民网"],
  ["youth.cn", "中国青年网"],
  ["gmw.cn", "光明网"],
  ["thepaper.cn", "澎湃新闻"],
];

const TRACKING_PARAMS = new Set([
  "scene", "click_id", "from", "sessionid", "subscene", "ascene",
  "devicetype", "version", "lang", "nettype", "pass_ticket",
  "wx_header", "exportkey", "acctmode", "realreporttime",
]);

const CURATED = [
  {
    re: /具身智能|机器人.*任务|工业机器人/,
    text: "浙江大学人工智能学院团队参与研究，让机器人不只完成一个动作，还能拆解并推进连续任务。",
  },
  {
    re: /校园体育|想运动|运动.*年轻人/,
    text: "从体育课、运动社团和一位同伴，看看大学里的运动日常。",
  },
  {
    re: /2027年本科招生|本科招生工作启动/,
    text: "新一年的招生工作已经启动；具体政策仍以对应年份正式公布为准。",
  },
  {
    re: /生物制造交叉研究中心/,
    text: "认识一个把生命科学和工程制造放在一起探索的新平台。",
  },
];

function pad2(value) {
  return String(value).padStart(2, "0");
}

function cleanText(value) {
  return String(value == null ? "" : value)
    .replace(/​/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTitle(value) {
  return cleanText(value).replace(/[\s“”"'’‘，。！？、：；·—\-（）()《》【】\[\]]/g, "").toLowerCase();
}

function classify(title, forcedCategory) {
  const text = cleanText(title);
  if (!text) return null;

  const admissionLaunch = ADMISSION_LAUNCH_RE.test(text) && !ADMISSION_EXCLUDE_RE.test(text);
  if (BLOCK_RE.test(text) && !admissionLaunch) return null;
  if (admissionLaunch) return CATEGORY.ADMISSION;

  if (forcedCategory) {
    if (forcedCategory === CATEGORY.ADMISSION && ADMISSION_EXCLUDE_RE.test(text)) return null;
    return forcedCategory;
  }

  for (const rule of RULES) {
    if (!rule.re.test(text)) continue;
    if (rule.category === CATEGORY.ADMISSION && ADMISSION_EXCLUDE_RE.test(text)) return null;
    return rule.category;
  }
  return null;
}

function normalizeDate(value) {
  const text = String(value == null ? "" : value).trim();
  if (!text) return null;
  const match = text.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function shortDate(date) {
  const parts = String(date || "").split("-");
  if (parts.length !== 3) return "";
  return `${Number(parts[1])}月${parts[2]}日`;
}

function mediaName(url) {
  try {
    const host = new URL(url).hostname;
    const hit = MEDIA.find(([domain]) => host.endsWith(domain));
    return hit ? hit[1] : "";
  } catch (error) {
    return "";
  }
}

function resolveUrl(href, base) {
  if (!href || /^\s*javascript:/i.test(href)) return null;
  try {
    const url = new URL(href, base);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    TRACKING_PARAMS.forEach((key) => url.searchParams.delete(key));
    return url.href;
  } catch (error) {
    return null;
  }
}

function sourceForItem(url, options) {
  const opts = options || {};
  if (/mp\.weixin\.qq\.com/i.test(url)) {
    return { source: "浙江大学官方微信", sourceNote: "浙江大学官方微信" };
  }
  const media = mediaName(url);
  if (media) {
    return { source: media, sourceNote: `${media} · 浙大官网收录` };
  }
  return {
    source: opts.source || "浙江大学官网",
    sourceNote: opts.sourceNote || opts.source || "浙江大学官网",
  };
}

function curatedSummary(title) {
  const hit = CURATED.find((item) => item.re.test(title));
  return hit ? hit.text : "";
}

function truncateSummary(value, max) {
  const text = cleanText(value);
  if (!text) return "";
  const limit = max || 100;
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

function makeItem(raw) {
  if (!raw || !raw.title || !raw.date || !raw.url || !raw.category) return null;
  return {
    title: cleanText(raw.title).slice(0, 100),
    date: raw.date,
    url: raw.url,
    category: raw.category,
    source: cleanText(raw.source || "浙江大学官网").slice(0, 30),
    sourceNote: cleanText(raw.sourceNote || raw.source || "浙江大学官网").slice(0, 50),
    summary: cleanText(raw.summary || ""),
    section: raw.section || "",
  };
}

function parseNewsList(html, baseUrl, sectionName) {
  const $ = cheerio.load(html);
  const items = [];
  $("li.cols").each((_, el) => {
    const $el = $(el);
    const $a = $el.find(".cols_title a").first();
    if (!$a.length) return;
    const title = cleanText($a.attr("title") || $a.text());
    const date = normalizeDate($el.find(".cols_meta").first().text());
    const category = classify(title);
    const url = resolveUrl($a.attr("href"), baseUrl);
    const item = makeItem({ title, date, url, category, source: "浙江大学求是新闻网", sourceNote: "浙江大学求是新闻网", section: sectionName });
    if (item) items.push(item);
  });
  return items;
}

function parseAdmissions(html, baseUrl) {
  const $ = cheerio.load(html);
  const items = [];
  $("li").each((_, el) => {
    const $el = $(el);
    const $a = $el.find("a").first();
    if (!$a.length) return;
    const title = cleanText($a.find(".des").first().text() || $a.attr("title") || $a.text());
    const timeParts = $a.find(".time div");
    let date = null;
    if (timeParts.length >= 2) {
      const md = $(timeParts[0]).text().trim();
      const year = $(timeParts[1]).text().trim();
      date = normalizeDate(`${year}-${md}`);
    }
    const category = classify(title, CATEGORY.ADMISSION);
    const url = resolveUrl($a.attr("href"), baseUrl);
    const item = makeItem({ title, date, url, category, source: "浙江大学本科招生网", sourceNote: "浙江大学本科招生网", section: "招生信息" });
    if (item) items.push(item);
  });
  return items;
}

function getProp(objectNode, name) {
  const properties = objectNode.properties || [];
  for (const property of properties) {
    if (!property || property.type !== "Property") continue;
    const key = property.key;
    const keyName = key && (key.name || key.value);
    if (keyName !== name) continue;
    return readValue(property.value);
  }
  return "";
}

function readValue(node) {
  if (!node) return "";
  if (node.type === "Literal") return node.value;
  if (node.type === "TemplateLiteral") {
    return node.quasis.map((quasi) => (quasi.value.cooked != null ? quasi.value.cooked : quasi.value.raw)).join("");
  }
  if (
    node.type === "CallExpression" &&
    node.callee &&
    node.callee.type === "MemberExpression" &&
    node.callee.object &&
    node.callee.object.name === "JSON" &&
    node.callee.property &&
    node.callee.property.name === "stringify" &&
    node.arguments &&
    node.arguments[0]
  ) {
    return readValue(node.arguments[0]);
  }
  return "";
}

function sanitizeMultilineStrings(source) {
  let output = "";
  let quote = null;
  let escaped = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (escaped) {
        output += char;
        escaped = false;
        continue;
      }
      if (char === "\\") {
        output += char;
        escaped = true;
        continue;
      }
      if (char === quote) {
        quote = null;
        output += char;
        continue;
      }
      if ((char === "\n" || char === "\r") && quote !== "`") {
        output += " ";
        continue;
      }
      output += char;
    } else {
      if (char === "'" || char === '"' || char === "`") quote = char;
      output += char;
    }
  }
  return output;
}

function parseJsArray(html, marker, baseUrl, options) {
  const opts = options || {};
  const markerIndex = html.indexOf(marker);
  if (markerIndex === -1) return [];
  const bracketIndex = html.indexOf("[", markerIndex);
  if (bracketIndex === -1) return [];

  let node;
  try {
    const source = sanitizeMultilineStrings(html.slice(bracketIndex));
    node = acorn.parseExpressionAt(source, 0, { ecmaVersion: 2022 });
  } catch (error) {
    return [];
  }
  if (!node || node.type !== "ArrayExpression") return [];

  const items = [];
  node.elements.forEach((element) => {
    if (!element || element.type !== "ObjectExpression") return;
    const title = cleanText(getProp(element, "title"));
    const date = normalizeDate(getProp(element, "time"));
    const text = cleanText(getProp(element, "text"));
    const info = cleanText(getProp(element, "info"));
    const url = resolveUrl(getProp(element, "href"), baseUrl);
    const category = classify(title, opts.forcedCategory);
    if (!title || !date || !url || !category) return;

    const sourceInfo = info
      ? { source: info, sourceNote: `${info} · 浙大官网收录` }
      : sourceForItem(url, opts);
    const item = makeItem({
      title,
      date,
      url,
      category,
      source: sourceInfo.source,
      sourceNote: sourceInfo.sourceNote,
      summary: text,
      section: opts.section,
    });
    if (item) items.push(item);
  });
  return items;
}

function parseAcademic(html) {
  return parseJsArray(html, "list._academic", "https://www.zju.edu.cn/", {
    forcedCategory: CATEGORY.RESEARCH,
    source: "浙江大学官网",
    sourceNote: "浙江大学官网",
    section: "学术科研",
  });
}

function parseLectures(html) {
  return parseJsArray(html, "list._vitalitylist", "https://www.zju.edu.cn/", {
    forcedCategory: CATEGORY.LECTURE,
    source: "浙江大学官网",
    sourceNote: "浙江大学官网",
    section: "讲座论坛",
  });
}

function parseHomepage(html) {
  const blocks = [
    { marker: "main._newsJson11", source: "浙江大学官网", sourceNote: "浙江大学官网", section: "求是新闻" },
    { marker: "main._newsJson12", source: "浙江大学官网", sourceNote: "浙江大学官网", section: "浙大要闻" },
    { marker: "main._newsJson13", source: "媒体报道", sourceNote: "媒体报道 · 浙大官网收录", section: "媒体浙大" },
    { marker: "main._newsJson31", forcedCategory: CATEGORY.RESEARCH, source: "浙江大学官方微信", sourceNote: "浙江大学官方微信", section: "科研动态" },
  ];
  let items = [];
  blocks.forEach((block) => {
    items = items.concat(parseJsArray(html, block.marker, "https://www.zju.edu.cn/", block));
  });
  return items;
}

function extractArticleMeta(html) {
  const $ = cheerio.load(html);
  const metas = [];
  $('meta[name="description"], meta[property="og:description"]').each((_, el) => {
    const content = cleanText($(el).attr("content"));
    if (content) metas.push(content);
  });
  metas.sort((a, b) => b.length - a.length);

  let source = cleanText($(".arti-info").first().text()).replace(/^来源[:：]\s*/, "");
  if (!source) {
    const match = cleanText(html).match(/来源[:：]\s*([^<\n]{2,40})/);
    if (match) source = match[1].trim();
  }

  return { summary: metas[0] || "", source };
}

module.exports = {
  CATEGORY,
  classify,
  cleanText,
  curatedSummary,
  extractArticleMeta,
  makeItem,
  normalizeDate,
  normalizeTitle,
  parseAcademic,
  parseAdmissions,
  parseHomepage,
  parseJsArray,
  parseLectures,
  parseNewsList,
  resolveUrl,
  shortDate,
  truncateSummary,
};
