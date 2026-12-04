"use strict";

const { fragments, campuses, people, motherMessages, newsItems, resources, sceneSvg, personIcon } = window.QS_CONTENT;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const STORAGE_KEY = "qiushi-growth-demo-v2";
const moodNames = { tired: "有点累", upset: "有点烦", down: "不太有劲", calm: "平静", happy: "开心" };
let role = "child";
let toastTimer;
let confirmCallback = null;
let storageAvailable = true;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character]);
}

function withBreaks(value) {
  return escapeHtml(value).replace(/\n/g, "<br />");
}

function uid(prefix) {
  const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${id}`;
}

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
    favorites: ["mom-2"],
    entries: [
      { id: "sample-shared", type: "step", text: "今天把英语错题里不认识的词整理成了一小页。", mood: "calm", expectation: "record", visibility: "shared", createdAt: "2026-12-03T19:30:00+08:00", updatedAt: "2026-12-03T19:30:00+08:00", momResponse: "我看到啦。你认真起来的样子，很可爱。", demo: true },
      { id: "sample-private", type: "mood", text: "今天有点累，暂时不想说原因。", mood: "tired", expectation: "record", visibility: "private", createdAt: "2026-12-02T21:10:00+08:00", updatedAt: "2026-12-02T21:10:00+08:00", momResponse: "", demo: true },
    ],
  };
}

function normalizeState(raw) {
  const fallback = getDefaultState();
  if (!raw || raw.version !== 2) return fallback;
  const validMotherIds = new Set(motherMessages.map((message) => message.id));
  const stages = Array.isArray(raw.route?.stages) ? raw.route.stages.filter((stage) => stage && typeof stage.id === "string" && typeof stage.title === "string").slice(0, 30).map((stage) => ({
    id: stage.id,
    time: String(stage.time || "时间由你定").slice(0, 30),
    title: stage.title.slice(0, 30),
    goal: String(stage.goal || "").slice(0, 160),
    step: String(stage.step || "").slice(0, 100),
    completed: Boolean(stage.completed),
    stepDone: Boolean(stage.stepDone),
  })) : fallback.route.stages;
  const currentId = stages.some((stage) => stage.id === raw.route?.currentId) ? raw.route.currentId : stages[0]?.id || null;
  const entries = Array.isArray(raw.entries) ? raw.entries.filter((entry) => entry && typeof entry.id === "string" && typeof entry.text === "string").slice(0, 200).map((entry) => ({
    id: entry.id,
    type: entry.type === "step" ? "step" : "mood",
    text: entry.text.slice(0, 300),
    mood: Object.hasOwn(moodNames, entry.mood) ? entry.mood : "calm",
    expectation: entry.expectation === "listen" ? "listen" : "record",
    visibility: entry.visibility === "shared" ? "shared" : "private",
    createdAt: Number.isNaN(Date.parse(entry.createdAt)) ? new Date().toISOString() : entry.createdAt,
    updatedAt: Number.isNaN(Date.parse(entry.updatedAt)) ? new Date().toISOString() : entry.updatedAt,
    momResponse: String(entry.momResponse || "").slice(0, 200),
    demo: Boolean(entry.demo),
    routeStageId: typeof entry.routeStageId === "string" ? entry.routeStageId : undefined,
  })) : [];
  return {
    version: 2,
    route: { stages, currentId },
    favorites: Array.isArray(raw.favorites) ? [...new Set(raw.favorites.filter((id) => validMotherIds.has(id)))] : [],
    entries,
  };
}

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? normalizeState(JSON.parse(stored)) : getDefaultState();
  } catch {
    storageAvailable = false;
    return getDefaultState();
  }
}

let state = loadState();

function showToast(message) {
  const toast = $("#toast");
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    storageAvailable = true;
    return true;
  } catch {
    if (storageAvailable) showToast("浏览器未允许本地保存，本次修改只在当前页面有效。");
    storageAvailable = false;
    return false;
  }
}

function currentStage() {
  return state.route.stages.find((stage) => stage.id === state.route.currentId) || null;
}

function formatEntryDate(value) {
  const date = new Date(value);
  return new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

const pageTitles = {
  today: "求是少女 · 今天也向前一点点",
  route: "求是少女 · 我的成长路线",
  explore: "求是少女 · 探索浙大",
  news: "求是少女 · 浙大动态与资源",
  wall: "求是少女 · 我们的留言墙",
};

function switchPage(pageName, updateUrl = true) {
  if (!pageTitles[pageName]) return;
  $$('[data-page]').forEach((page) => { page.hidden = page.dataset.page !== pageName; });
  $$(".nav-item").forEach((item) => {
    const active = item.dataset.tabTarget === pageName;
    item.classList.toggle("is-active", active);
    if (active) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  if (updateUrl) history.replaceState(null, "", `#${pageName}`);
  document.title = pageTitles[pageName];
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  if (pageName === "explore" && currentExploreTab === "campus") requestAnimationFrame(() => scrollToCampus(currentCampus, "auto"));
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-tab-target]");
  if (target) switchPage(target.dataset.tabTarget);
});
window.addEventListener("hashchange", () => {
  const page = location.hash.slice(1);
  if (pageTitles[page]) switchPage(page, false);
});

$$('dialog').forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    document.body.style.overflow = $("dialog[open]") ? "hidden" : "";
  });
  $$('[data-close-dialog]', dialog).forEach((button) => button.addEventListener("click", () => dialog.close()));
});

function openDialog(dialog, focusTarget) {
  document.body.style.overflow = "hidden";
  dialog.showModal();
  if (focusTarget) requestAnimationFrame(() => focusTarget.focus());
}

function askConfirmation(title, message, callback, confirmLabel = "确定") {
  $("#confirm-title").textContent = title;
  $("#confirm-message").textContent = message;
  $("#confirm-ok").textContent = confirmLabel;
  confirmCallback = callback;
  openDialog($("#confirm-dialog"));
}

$("#confirm-cancel").addEventListener("click", () => {
  confirmCallback = null;
  $("#confirm-dialog").close();
});
$("#confirm-ok").addEventListener("click", () => {
  const callback = confirmCallback;
  confirmCallback = null;
  $("#confirm-dialog").close();
  if (callback) callback();
});

$$("#stage-form input, #stage-form textarea, #split-form textarea, #entry-form textarea, #response-form textarea").forEach((field) => {
  field.addEventListener("input", () => field.setCustomValidity(""));
});

function requireText(field, message) {
  if (field.value.trim()) return true;
  field.setCustomValidity(message);
  field.reportValidity();
  return false;
}

function renderTodayGoal() {
  const stage = currentStage();
  const container = $("#today-goal");
  if (!stage) {
    container.innerHTML = `<div class="goal-stage-line"><span class="goal-kicker">我的路线</span><span class="goal-current-pill">从任何地方开始</span></div><h2>先写下一个小目标。</h2><p class="goal-step-text">路线不必一次画完。可以从这周想做好的一件事情开始。</p>${role === "child" ? '<button class="goal-complete-button" type="button" data-goal-action="add">添加第一阶段</button>' : '<p class="goal-mom-note">她还没有添加阶段。</p>'}`;
    return;
  }
  const action = role === "mom"
    ? `<p class="goal-mom-note">${stage.stepDone ? "她已经完成了这一小步。" : "这是她此刻正在努力的一小步。"}</p>`
    : stage.stepDone
      ? `<div class="goal-actions"><span class="goal-done-badge">这一小步，已经做到</span><button class="goal-split-button" type="button" data-goal-action="edit">设置下一小步</button></div>`
      : `<div class="goal-actions"><button class="goal-complete-button" type="button" data-goal-action="complete">完成这一小步</button><button class="goal-split-button" type="button" data-goal-action="split">有点大，拆小一点</button></div>`;
  container.innerHTML = `<div class="goal-stage-line"><span class="goal-kicker">${escapeHtml(stage.time)}</span><span class="goal-current-pill">当前阶段</span></div><h2>现在，先做好这一件小事。</h2><p class="goal-step-text">${withBreaks(stage.step)}</p>${action}`;
}

$("#today-goal").addEventListener("click", (event) => {
  const button = event.target.closest("[data-goal-action]");
  if (!button || role !== "child") return;
  const stage = currentStage();
  if (button.dataset.goalAction === "add") return openStageDialog();
  if (!stage) return;
  if (button.dataset.goalAction === "complete") completeCurrentStep();
  if (button.dataset.goalAction === "split") openSplitDialog(stage.id);
  if (button.dataset.goalAction === "edit") openStageDialog(stage.id, true);
});

function completeCurrentStep() {
  const stage = currentStage();
  if (!stage || stage.stepDone || role !== "child") return;
  stage.stepDone = true;
  const now = new Date().toISOString();
  state.entries.unshift({ id: uid("step"), type: "step", text: `完成了路线里的一小步：${stage.step}`, mood: "calm", expectation: "record", visibility: "private", createdAt: now, updatedAt: now, momResponse: "", demo: false, routeStageId: stage.id });
  saveState();
  renderTodayGoal();
  renderRoute();
  renderWallEntries();
  showToast("这一小步已保存到留言墙，默认仅自己可见。");
}

function renderRoute() {
  const list = $("#route-list");
  if (!state.route.stages.length) {
    list.innerHTML = `<div class="wall-empty"><span>✧</span><p>路线还空着。可以从“这周想做好的一件事”开始。</p></div>`;
    return;
  }
  list.innerHTML = state.route.stages.map((stage, index) => {
    const current = stage.id === state.route.currentId;
    const actions = role === "child" ? `<div class="stage-actions"><button class="stage-edit" type="button" data-route-action="edit" data-id="${escapeHtml(stage.id)}">编辑</button><button type="button" data-route-action="split" data-id="${escapeHtml(stage.id)}">拆小一点</button><button type="button" data-route-action="delete" data-id="${escapeHtml(stage.id)}">删除</button><span class="stage-reorder"><button type="button" data-route-action="up" data-id="${escapeHtml(stage.id)}" aria-label="上移${escapeHtml(stage.title)}" ${index === 0 ? "disabled" : ""}>↑</button><button type="button" data-route-action="down" data-id="${escapeHtml(stage.id)}" aria-label="下移${escapeHtml(stage.title)}" ${index === state.route.stages.length - 1 ? "disabled" : ""}>↓</button></span>${!current ? `<button class="stage-current-button" type="button" data-route-action="current" data-id="${escapeHtml(stage.id)}">从这里继续</button>` : ""}</div>` : "";
    return `<article class="route-stage${current ? " is-current" : ""}${stage.completed ? " is-completed" : ""}" data-stage-id="${escapeHtml(stage.id)}"><span class="route-node" aria-hidden="true">${stage.completed ? "✓" : index + 1}</span><div class="stage-card"><div class="stage-top"><span class="stage-time">${escapeHtml(stage.time)}</span><span class="stage-badges">${current ? '<span class="stage-badge">当前</span>' : ""}${stage.completed ? '<span class="stage-badge completed">已完成阶段</span>' : ""}</span></div><h3>${escapeHtml(stage.title)}</h3><p class="stage-goal">${withBreaks(stage.goal)}</p><div class="stage-step-box"><span class="stage-step-label">${stage.stepDone ? "这一小步已完成" : "下一小步"}</span><span class="stage-step-text">${withBreaks(stage.step)}</span></div>${actions}</div></article>`;
  }).join("");
}

function openStageDialog(stageId, focusStep = false) {
  if (role !== "child") return;
  const form = $("#stage-form");
  form.reset();
  $$("input, textarea", form).forEach((field) => field.setCustomValidity(""));
  const stage = state.route.stages.find((item) => item.id === stageId);
  $("#stage-id").value = stage?.id || "";
  $("#stage-dialog-title").textContent = stage ? "修改这个阶段" : "添加一个阶段";
  $("#stage-completed-wrap").hidden = !stage;
  if (stage) {
    $("#stage-title-input").value = stage.title;
    $("#stage-time").value = stage.time;
    $("#stage-goal").value = stage.goal;
    $("#stage-step").value = stage.step;
    $("#stage-completed").checked = stage.completed;
  }
  openDialog($("#stage-dialog"), focusStep ? $("#stage-step") : $("#stage-title-input"));
}

$("#add-stage").addEventListener("click", () => openStageDialog());
$("#reset-route").addEventListener("click", () => {
  if (role !== "child") return;
  askConfirmation("恢复默认路线？", "你修改过的阶段、目标和小步都会被默认模板替换；已经保存的留言不会删除。", () => {
    state.route = defaultRoute();
    saveState();
    renderTodayGoal();
    renderRoute();
    showToast("路线已恢复为默认模板，留言仍然保留。");
  }, "恢复模板");
});

$("#stage-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (role !== "child") return;
  const titleInput = $("#stage-title-input");
  const timeInput = $("#stage-time");
  const goalInput = $("#stage-goal");
  const stepInput = $("#stage-step");
  if (!requireText(titleInput, "给这个阶段起个名字吧。")) return;
  if (!requireText(timeInput, "写一个大概时间就可以。")) return;
  if (!requireText(goalInput, "写下这一阶段想做到的事。")) return;
  if (!requireText(stepInput, "写一件踮踮脚能够到的小事。")) return;
  const id = $("#stage-id").value;
  const existing = state.route.stages.find((stage) => stage.id === id);
  const completed = $("#stage-completed").checked;
  if (existing) {
    const stepChanged = existing.step !== stepInput.value.trim();
    Object.assign(existing, { title: titleInput.value.trim(), time: timeInput.value.trim(), goal: goalInput.value.trim(), step: stepInput.value.trim(), completed });
    if (stepChanged) existing.stepDone = false;
  } else {
    const newStage = { id: uid("stage"), title: titleInput.value.trim(), time: timeInput.value.trim(), goal: goalInput.value.trim(), step: stepInput.value.trim(), completed: false, stepDone: false };
    state.route.stages.push(newStage);
    if (!state.route.currentId) state.route.currentId = newStage.id;
  }
  if (existing && completed && state.route.currentId === existing.id) {
    const index = state.route.stages.findIndex((stage) => stage.id === existing.id);
    const next = state.route.stages.slice(index + 1).find((stage) => !stage.completed);
    if (next) state.route.currentId = next.id;
  }
  saveState();
  $("#stage-dialog").close();
  renderTodayGoal();
  renderRoute();
  showToast(existing ? "阶段已保存，路线可以一直修改。" : "新阶段已放进路线。");
});

$("#route-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-route-action]");
  if (!button || role !== "child") return;
  const id = button.dataset.id;
  const index = state.route.stages.findIndex((stage) => stage.id === id);
  if (index < 0) return;
  const stage = state.route.stages[index];
  const action = button.dataset.routeAction;
  if (action === "edit") return openStageDialog(id);
  if (action === "split") return openSplitDialog(id);
  if (action === "current") {
    state.route.currentId = id;
    stage.completed = false;
    saveState();
    renderTodayGoal();
    renderRoute();
    showToast("现在从这里继续，不用追赶别的节点。");
    return;
  }
  if (action === "up" || action === "down") {
    const nextIndex = action === "up" ? index - 1 : index + 1;
    if (nextIndex < 0 || nextIndex >= state.route.stages.length) return;
    [state.route.stages[index], state.route.stages[nextIndex]] = [state.route.stages[nextIndex], state.route.stages[index]];
    saveState();
    renderRoute();
    return;
  }
  if (action === "delete") {
    askConfirmation("删除这个阶段？", `“${stage.title}”会从路线中移除，已经保存的留言不会删除。`, () => {
      state.route.stages.splice(index, 1);
      if (state.route.currentId === id) state.route.currentId = state.route.stages[Math.min(index, state.route.stages.length - 1)]?.id || null;
      saveState();
      renderTodayGoal();
      renderRoute();
      showToast("阶段已移除，路线仍然属于你。");
    }, "删除阶段");
  }
});

function openSplitDialog(stageId) {
  if (role !== "child") return;
  const stage = state.route.stages.find((item) => item.id === stageId);
  if (!stage) return;
  $("#split-dialog").dataset.stageId = stageId;
  $("#split-step").value = stage.step;
  $("#split-step").setCustomValidity("");
  openDialog($("#split-dialog"), $("#split-step"));
}

$$("[data-split-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    const suggestions = {
      scope: "只选其中 1 道题或 1 个知识点，先把它弄明白。",
      time: "先专注 10 分钟，从最容易开始的一处做起。",
      standard: "完成后能独立讲清 1 个错误原因，就算做到。",
    };
    $("#split-step").value = suggestions[button.dataset.splitMode];
    $("#split-step").focus();
  });
});

$("#split-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("#split-step");
  if (!requireText(input, "写下一个更小的动作吧。")) return;
  const stage = state.route.stages.find((item) => item.id === $("#split-dialog").dataset.stageId);
  if (!stage || role !== "child") return;
  stage.step = input.value.trim();
  stage.stepDone = false;
  saveState();
  $("#split-dialog").close();
  renderTodayGoal();
  renderRoute();
  showToast("已经拆小了。现在这一步，就够得着。");
});

let fragmentIndex = Math.floor(Math.random() * fragments.length);
let fragmentTurning = false;
const discoveryCard = $("#discovery-card");

function paintFragment() {
  const fragment = fragments[fragmentIndex];
  $("#discovery-scene").innerHTML = sceneSvg(fragment.scene);
  $("#fragment-tag").textContent = fragment.tag;
  $("#fragment-text").textContent = fragment.text;
  $("#fragment-location").textContent = fragment.location;
  $("#fragment-announcement").textContent = `${fragment.tag}。${fragment.text}`;
}

function turnFragment(direction = 1) {
  if (fragmentTurning) return;
  let next = fragmentIndex;
  while (next === fragmentIndex) next = Math.floor(Math.random() * fragments.length);
  fragmentIndex = next;
  if (reduceMotion.matches || !discoveryCard.animate) return paintFragment();
  fragmentTurning = true;
  const out = discoveryCard.animate([{ opacity: 1, transform: "translateX(0)" }, { opacity: 0, transform: `translateX(${-18 * direction}px)` }], { duration: 140, fill: "forwards", easing: "ease-in" });
  out.onfinish = () => {
    paintFragment();
    const incoming = discoveryCard.animate([{ opacity: 0, transform: `translateX(${18 * direction}px)` }, { opacity: 1, transform: "translateX(0)" }], { duration: 280, fill: "forwards", easing: "cubic-bezier(.22,1,.36,1)" });
    incoming.onfinish = () => {
      discoveryCard.getAnimations().forEach((animation) => animation.cancel());
      fragmentTurning = false;
    };
  };
}

$("#next-fragment").addEventListener("click", () => turnFragment(1));
discoveryCard.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
    event.preventDefault();
    turnFragment(event.key === "ArrowRight" ? -1 : 1);
  }
});
let touchOrigin = null;
discoveryCard.addEventListener("touchstart", (event) => {
  const touch = event.changedTouches[0];
  touchOrigin = { x: touch.clientX, y: touch.clientY };
}, { passive: true });
discoveryCard.addEventListener("touchend", (event) => {
  if (!touchOrigin) return;
  const touch = event.changedTouches[0];
  const deltaX = touch.clientX - touchOrigin.x;
  const deltaY = touch.clientY - touchOrigin.y;
  touchOrigin = null;
  if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) turnFragment(deltaX < 0 ? 1 : -1);
}, { passive: true });

let currentNewsFilter = "all";

function newsCard(item) {
  return `<a class="news-card" data-category="${escapeHtml(item.category)}" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer"><div class="news-card-top"><span class="news-category">${escapeHtml(item.category)}</span><time datetime="${escapeHtml(item.date)}">${escapeHtml(item.date.slice(5).replace("-", "月"))}日</time><span>近一周</span></div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.summary)}</p><div class="news-source"><span>来源：${escapeHtml(item.source)}</span><span>↗</span></div></a>`;
}

function renderNews() {
  const sorted = [...newsItems].sort((a, b) => b.date.localeCompare(a.date));
  const filtered = currentNewsFilter === "all" ? sorted : sorted.filter((item) => item.category === currentNewsFilter);
  $("#news-list").innerHTML = filtered.map(newsCard).join("");
  $("#news-empty").hidden = filtered.length > 0;
  const featured = newsItems.find((item) => item.featured) || sorted[0];
  $("#today-news").innerHTML = `<button class="news-teaser" type="button" data-tab-target="news"><div class="news-teaser-top"><span class="news-category">${escapeHtml(featured.category)}</span><time>${escapeHtml(featured.date)}</time><span>· 官方内容快照</span></div><h3>${escapeHtml(featured.title)}</h3><p>${escapeHtml(featured.summary)}</p><span>看看这一周 →</span></button>`;
  $$("[data-news-filter]").forEach((button) => button.classList.toggle("is-active", button.dataset.newsFilter === currentNewsFilter));
}

$("#news-filters").addEventListener("click", (event) => {
  const button = event.target.closest("[data-news-filter]");
  if (!button) return;
  currentNewsFilter = button.dataset.newsFilter;
  renderNews();
});

$("#resource-grid").innerHTML = resources.map((resource) => `<a class="resource-card" href="${escapeHtml(resource.url)}" target="_blank" rel="noopener noreferrer"><span class="resource-mark" aria-hidden="true">${escapeHtml(resource.mark)}</span><span class="resource-arrow">↗</span><h3>${escapeHtml(resource.title)}</h3><p>${escapeHtml(resource.description)}</p><span class="resource-source">${escapeHtml(resource.source)}</span></a>`).join("");

let currentExploreTab = "campus";
let currentCampus = 0;
let campusScrollFrame = null;
const carousel = $("#campus-carousel");

function switchExploreTab(tab) {
  currentExploreTab = tab;
  $$("[data-explore-tab]").forEach((button) => {
    const active = button.dataset.exploreTab === tab;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
  $("#explore-campus-panel").hidden = tab !== "campus";
  $("#explore-people-panel").hidden = tab !== "people";
  if (tab === "campus") requestAnimationFrame(() => scrollToCampus(currentCampus, "auto"));
}

$$("[data-explore-tab]").forEach((button) => button.addEventListener("click", () => switchExploreTab(button.dataset.exploreTab)));

carousel.innerHTML = campuses.map((campus, index) => `<button class="campus-card" type="button" data-campus="${index}" aria-pressed="false" aria-label="翻开${campus.name}校区卡片"><span class="campus-card-inner"><span class="campus-front"><span class="campus-art" aria-hidden="true">${sceneSvg(campus.scene)}</span><span class="campus-front-content"><span class="campus-label"><span>${campus.city}</span><span>轻点翻卡 ↗</span></span><span class="campus-title">${campus.name}</span><span class="campus-life">${campus.life}</span><span class="campus-detail"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m8 1 1.7 4.8L15 8l-5.3 2.2L8 15 6.3 10.2 1 8l5.3-2.2L8 1Z"/></svg>${campus.detail}</span><span class="campus-question">${campus.question}</span></span></span><span class="campus-back"><span class="back-constellation" aria-hidden="true"><svg viewBox="0 0 115 90"><path d="m10 67 26-38 30 18 23-34 17 55-70 12Z" fill="none" stroke-dasharray="2 3"/><circle cx="10" cy="67" r="3"/><circle cx="36" cy="29" r="2.5"/><circle cx="66" cy="47" r="4"/><circle cx="89" cy="13" r="2.5"/><circle cx="106" cy="68" r="3"/><circle cx="36" cy="80" r="2"/></svg></span><span class="back-place">${campus.name} · 与你相识</span><span class="back-title">这个地方，<br />和你有了一点联系。</span><span class="back-response">${campus.response.replace("\n", "<br />")}</span><span class="flip-back-hint">再轻点一下，翻回去</span></span></span></button>`).join("");
$("#campus-dots").innerHTML = campuses.map((campus, index) => `<button class="campus-dot${index === 0 ? " is-current" : ""}" type="button" data-campus-dot="${index}" aria-label="查看${campus.name}校区"${index === 0 ? ' aria-current="true"' : ""}></button>`).join("");
const campusCards = $$(".campus-card");
const campusDots = $$(".campus-dot");

function updateCampusControls() {
  campusDots.forEach((dot, index) => {
    const active = index === currentCampus;
    dot.classList.toggle("is-current", active);
    if (active) dot.setAttribute("aria-current", "true");
    else dot.removeAttribute("aria-current");
  });
  $("#campus-prev").disabled = currentCampus === 0;
  $("#campus-next").disabled = currentCampus === campuses.length - 1;
}

function scrollToCampus(index, behavior = reduceMotion.matches ? "auto" : "smooth") {
  const card = campusCards[index];
  if (!card || !carousel.clientWidth) return;
  currentCampus = index;
  carousel.scrollTo({ left: card.offsetLeft - (carousel.clientWidth - card.offsetWidth) / 2, behavior });
  updateCampusControls();
}

campusCards.forEach((card, index) => {
  card.addEventListener("click", () => {
    const flipped = card.classList.toggle("is-flipped");
    card.setAttribute("aria-pressed", String(flipped));
    card.setAttribute("aria-label", `${flipped ? "翻回" : "翻开"}${campuses[index].name}校区卡片`);
    if (index !== currentCampus) scrollToCampus(index);
  });
});
campusDots.forEach((dot) => dot.addEventListener("click", () => scrollToCampus(Number(dot.dataset.campusDot))));
$("#campus-prev").addEventListener("click", () => scrollToCampus(Math.max(0, currentCampus - 1)));
$("#campus-next").addEventListener("click", () => scrollToCampus(Math.min(campuses.length - 1, currentCampus + 1)));
carousel.addEventListener("scroll", () => {
  if (campusScrollFrame) return;
  campusScrollFrame = requestAnimationFrame(() => {
    const center = carousel.scrollLeft + carousel.clientWidth / 2;
    let nearest = 0;
    let distance = Infinity;
    campusCards.forEach((card, index) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      if (Math.abs(cardCenter - center) < distance) {
        nearest = index;
        distance = Math.abs(cardCenter - center);
      }
    });
    currentCampus = nearest;
    updateCampusControls();
    campusScrollFrame = null;
  });
}, { passive: true });
window.addEventListener("resize", () => scrollToCampus(currentCampus, "auto"));
updateCampusControls();

$("#people-grid").innerHTML = people.map((person, index) => `<button class="person-card" type="button" data-person="${index}" aria-label="选择${person.title}"><span class="person-arrow" aria-hidden="true">↗</span><span class="person-icon">${personIcon(person.icon)}</span><span class="person-title">${person.title}</span><span class="person-description">${person.short}</span></button>`).join("");
$("#people-grid").addEventListener("click", (event) => {
  const card = event.target.closest("[data-person]");
  if (!card) return;
  const person = people[Number(card.dataset.person)];
  $("#person-dialog-content").innerHTML = `<div class="dialog-person-icon">${personIcon(person.icon)}</div><span class="dialog-kicker">此刻像你 · ${person.title}</span><h2 id="person-dialog-title">${person.sceneTitle}</h2><p class="imagined-scene">${person.daily}</p><div class="related-directions"><span>也许你会想慢慢了解</span><div class="direction-tags">${person.directions.map((direction) => `<span>${direction}</span>`).join("")}</div></div><p class="dialog-disclaimer">校园日常为虚构画面，不是真实学生轶事，也不是专业结论。以后的你，还可以有很多答案。</p><a class="dialog-official-link" href="https://zdzsc.zju.edu.cn/yxsz/list.htm" target="_blank" rel="noopener noreferrer">去招生网认识真实专业<span>↗</span></a>`;
  openDialog($("#person-dialog"));
});

let motherIndex = 0;
let letterTurning = false;
let currentWallTab = "letters";
let currentWallFilter = "all";

function renderLetters() {
  const message = motherMessages[motherIndex];
  $("#mother-message").textContent = message.text;
  const favorite = state.favorites.includes(message.id);
  const favoriteButton = $("#favorite-letter");
  favoriteButton.classList.toggle("is-favorite", favorite);
  favoriteButton.setAttribute("aria-pressed", String(favorite));
  favoriteButton.setAttribute("aria-label", favorite ? "取消收藏这段话" : "收藏这段话");
  const favorites = state.favorites.map((id) => motherMessages.find((item) => item.id === id)).filter(Boolean);
  $("#favorites-count").textContent = `${favorites.length} 段`;
  $("#favorites-list").innerHTML = favorites.length ? favorites.map((item) => `<div class="favorite-note"><p>${withBreaks(item.text)}</p><button type="button" data-remove-favorite="${item.id}" aria-label="取消收藏这段话">×</button></div>`).join("") : `<div class="favorites-empty">还没有收藏。遇到喜欢的话，点一下右上角的爱心。</div>`;
}

$("#favorite-letter").addEventListener("click", () => {
  if (role !== "child") return;
  const id = motherMessages[motherIndex].id;
  const favorite = state.favorites.includes(id);
  state.favorites = favorite ? state.favorites.filter((item) => item !== id) : [...state.favorites, id];
  saveState();
  renderLetters();
  showToast(favorite ? "已取消收藏。" : "这段话已经收好，刷新后也会在这里。");
});

$("#favorites-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-favorite]");
  if (!button || role !== "child") return;
  state.favorites = state.favorites.filter((id) => id !== button.dataset.removeFavorite);
  saveState();
  renderLetters();
});

$("#next-letter").addEventListener("click", () => {
  if (letterTurning) return;
  let next = motherIndex;
  while (next === motherIndex) next = Math.floor(Math.random() * motherMessages.length);
  motherIndex = next;
  if (reduceMotion.matches || !$("#letter-wrap").animate) return renderLetters();
  letterTurning = true;
  const wrap = $("#letter-wrap");
  const out = wrap.animate([{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(8px)" }], { duration: 150, fill: "forwards" });
  out.onfinish = () => {
    renderLetters();
    const incoming = wrap.animate([{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 320, fill: "forwards" });
    incoming.onfinish = () => {
      wrap.getAnimations().forEach((animation) => animation.cancel());
      letterTurning = false;
    };
  };
});

function switchWallTab(tab) {
  currentWallTab = tab;
  $$("[data-wall-tab]").forEach((button) => {
    const active = button.dataset.wallTab === tab;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
  $("#wall-letters-panel").hidden = tab !== "letters";
  $("#wall-entries-panel").hidden = tab !== "entries";
  if (tab === "entries") renderWallEntries();
}

$$("[data-wall-tab]").forEach((button) => button.addEventListener("click", () => switchWallTab(button.dataset.wallTab)));

function lockIcon(shared) {
  return shared
    ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 7h10v7H3zM5 7V5a3 3 0 0 1 6 0"/></svg>'
    : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 7h10v7H3zM5 7V5a3 3 0 0 1 6 0v2"/></svg>';
}

function renderWallEntries() {
  const visible = state.entries.filter((entry) => role === "child" || entry.visibility === "shared");
  const filtered = currentWallFilter === "all" ? visible : visible.filter((entry) => entry.type === currentWallFilter);
  const sorted = [...filtered].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  $("#wall-list").innerHTML = sorted.map((entry) => {
    const shared = entry.visibility === "shared";
    const response = entry.momResponse ? `<div class="entry-response"><strong>妈妈留给你的一句话</strong><p>${withBreaks(entry.momResponse)}</p></div>` : "";
    const request = shared && entry.expectation === "listen" && !entry.momResponse ? `<p class="entry-request">${role === "mom" ? "她想听你说一句。先回应感受，不急着讲道理。" : "已和妈妈分享，想听她说一句。"}</p>` : "";
    const actions = role === "child"
      ? `<div class="entry-actions"><button type="button" data-entry-action="edit" data-id="${escapeHtml(entry.id)}">编辑</button><button type="button" data-entry-action="delete" data-id="${escapeHtml(entry.id)}">删除</button></div>`
      : `<div class="entry-actions"><button class="respond-button" type="button" data-entry-action="respond" data-id="${escapeHtml(entry.id)}">${entry.momResponse ? "修改回应" : "留一句话"}</button></div>`;
    return `<article class="wall-entry" data-type="${entry.type}" data-entry-id="${escapeHtml(entry.id)}"><div class="entry-meta"><span class="entry-type">${entry.type === "step" ? "今天的一小步" : `随便说说 · ${moodNames[entry.mood]}`}</span><time datetime="${escapeHtml(entry.createdAt)}">${escapeHtml(formatEntryDate(entry.createdAt))}</time>${entry.demo ? '<span class="demo-label">示例</span>' : ""}</div><p class="entry-text">${withBreaks(entry.text)}</p>${request}<div class="entry-bottom"><span class="privacy-badge">${lockIcon(shared)}${role === "mom" ? "她主动分享的" : shared ? "已和妈妈分享" : "仅自己可见"}</span>${actions}</div>${response}</article>`;
  }).join("");
  $("#wall-empty").hidden = sorted.length > 0;
  $("#wall-empty-text").textContent = role === "mom" ? "她主动分享的内容会出现在这里。没有展示的内容，不需要追问。" : currentWallFilter === "all" ? "还没有留下内容。第一句，不需要写得很好。" : "这一类还没有内容，可以慢慢写。";
  $$("[data-wall-filter]").forEach((button) => button.classList.toggle("is-active", button.dataset.wallFilter === currentWallFilter));
}

$("#wall-filters").addEventListener("click", (event) => {
  const button = event.target.closest("[data-wall-filter]");
  if (!button) return;
  currentWallFilter = button.dataset.wallFilter;
  renderWallEntries();
});

function setEntryType(type) {
  const radio = $(`input[name="entry-type"][value="${type}"]`, $("#entry-form"));
  if (radio) radio.checked = true;
  $("#entry-mood-field").hidden = type === "step";
  $("#entry-dialog-title").textContent = type === "step" ? "保存今天的一小步" : "随便说说";
  $("#entry-text").placeholder = type === "step" ? "比如：今天独立弄懂了一道错题" : "开心、委屈、累了，都可以";
}

function updateEntryPrivacyNote() {
  const visibility = $('input[name="visibility"]:checked', $("#entry-form"))?.value || "private";
  $("#entry-privacy-note").textContent = visibility === "private"
    ? "仅自己可见：妈妈视角不会出现。Demo 使用本机存储模拟权限。"
    : "和妈妈分享：妈妈视角可以看到并回应。正式版需要账号与服务端权限保护。";
}

$$('input[name="entry-type"]').forEach((radio) => radio.addEventListener("change", () => setEntryType(radio.value)));
$$('input[name="visibility"]').forEach((radio) => radio.addEventListener("change", () => {
  if (radio.checked && radio.value === "private") $('input[name="expectation"][value="record"]').checked = true;
  updateEntryPrivacyNote();
}));
$$('input[name="expectation"]').forEach((radio) => radio.addEventListener("change", () => {
  if (radio.checked && radio.value === "listen") $('input[name="visibility"][value="shared"]').checked = true;
  updateEntryPrivacyNote();
}));

function openEntryDialog(entryId, type = "mood") {
  if (role !== "child") return;
  const form = $("#entry-form");
  form.reset();
  $("#entry-text").setCustomValidity("");
  const entry = state.entries.find((item) => item.id === entryId);
  $("#entry-id").value = entry?.id || "";
  setEntryType(entry?.type || type);
  if (entry) {
    $("#entry-text").value = entry.text;
    $("#entry-mood").value = entry.mood;
    $(`input[name="expectation"][value="${entry.expectation}"]`).checked = true;
    $(`input[name="visibility"][value="${entry.visibility}"]`).checked = true;
  }
  updateEntryPrivacyNote();
  switchWallTab("entries");
  openDialog($("#entry-dialog"), $("#entry-text"));
}

$$("[data-entry-type]").forEach((button) => button.addEventListener("click", () => openEntryDialog(null, button.dataset.entryType)));

$("#entry-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (role !== "child") return;
  const input = $("#entry-text");
  if (!requireText(input, "写一句也可以，不用组织得很完整。")) return;
  const id = $("#entry-id").value;
  const existing = state.entries.find((entry) => entry.id === id);
  const type = $('input[name="entry-type"]:checked').value;
  const visibility = $('input[name="visibility"]:checked').value;
  const expectation = visibility === "private" ? "record" : $('input[name="expectation"]:checked').value;
  const now = new Date().toISOString();
  if (existing) {
    Object.assign(existing, { type, text: input.value.trim(), mood: type === "step" ? "calm" : $("#entry-mood").value, visibility, expectation, updatedAt: now });
  } else {
    state.entries.unshift({ id: uid("entry"), type, text: input.value.trim(), mood: type === "step" ? "calm" : $("#entry-mood").value, visibility, expectation, createdAt: now, updatedAt: now, momResponse: "", demo: false });
  }
  saveState();
  $("#entry-dialog").close();
  renderWallEntries();
  showToast(visibility === "private" ? "已保存，仅自己可见。" : "已保存，并和妈妈分享。");
});

$("#wall-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-entry-action]");
  if (!button) return;
  const entry = state.entries.find((item) => item.id === button.dataset.id);
  if (!entry) return;
  const action = button.dataset.entryAction;
  if (action === "edit" && role === "child") return openEntryDialog(entry.id, entry.type);
  if (action === "respond" && role === "mom" && entry.visibility === "shared") return openResponseDialog(entry.id);
  if (action === "delete" && role === "child") {
    askConfirmation("删除这条留言？", "这句话会从留言墙移除，且无法撤销。你也可以先选择编辑。", () => {
      state.entries = state.entries.filter((item) => item.id !== entry.id);
      saveState();
      renderWallEntries();
      showToast("留言已删除。");
    }, "删除留言");
  }
});

function openResponseDialog(entryId) {
  const entry = state.entries.find((item) => item.id === entryId);
  if (!entry || role !== "mom" || entry.visibility !== "shared") return;
  $("#response-entry-id").value = entry.id;
  $("#response-original").textContent = `她写的是：“${entry.text}”`;
  $("#response-text").value = entry.momResponse;
  $("#response-text").setCustomValidity("");
  openDialog($("#response-dialog"), $("#response-text"));
}

$("#response-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("#response-text");
  if (!requireText(input, "写一句回应吧。")) return;
  const entry = state.entries.find((item) => item.id === $("#response-entry-id").value);
  if (!entry || role !== "mom" || entry.visibility !== "shared") return;
  entry.momResponse = input.value.trim();
  entry.updatedAt = new Date().toISOString();
  saveState();
  $("#response-dialog").close();
  renderWallEntries();
  showToast("回应已留给她，孩子视角可以看到。");
});

function renderRole() {
  document.body.dataset.role = role;
  $("#role-label").textContent = role === "child" ? "孩子视角" : "妈妈视角";
  $("#role-switch").setAttribute("aria-label", `切换为${role === "child" ? "妈妈" : "孩子"}视角，演示用`);
  $("#wall-tab-label").textContent = role === "child" ? "我的留言" : "她的分享";
  $("#wall-intro").textContent = role === "child" ? "开心可以保存，丧气也不需要被修改。" : "她愿意分享的内容在这里，私密内容不会出现。";
  $("#role-explanation").textContent = role === "child" ? "带锁的留言只有自己能看到。分享给谁，由你决定。" : "你正在查看妈妈视角。她未分享的留言不会出现，也不需要追问。";
  $("#letter-recipient").textContent = role === "child" ? "写给我的女孩" : "你写给她的话";
}

$("#role-switch").addEventListener("click", () => {
  role = role === "child" ? "mom" : "child";
  renderRole();
  renderTodayGoal();
  renderRoute();
  renderLetters();
  renderWallEntries();
  showToast(role === "mom" ? "已切换到妈妈视角，私密留言已隐藏。" : "已回到孩子视角，你的私密留言仍在这里。");
});

$("#open-data-settings").addEventListener("click", () => openDialog($("#data-dialog")));
$("#clear-personal").addEventListener("click", () => {
  askConfirmation("清空留言与收藏？", "所有留言、妈妈的回应和收藏都会被删除，路线保持不变。", () => {
    state.entries = [];
    state.favorites = [];
    saveState();
    renderLetters();
    renderWallEntries();
    $("#data-dialog").close();
    showToast("留言与收藏已清空，路线仍然保留。");
  }, "清空内容");
});
$("#reset-all").addEventListener("click", () => {
  askConfirmation("恢复全部演示数据？", "路线、留言和收藏都会回到初始示例状态。", () => {
    state = getDefaultState();
    saveState();
    renderRole();
    renderTodayGoal();
    renderRoute();
    renderLetters();
    renderWallEntries();
    $("#data-dialog").close();
    showToast("已恢复全部演示数据。");
  }, "恢复演示数据");
});

function renderAll() {
  $$(".mom-only").forEach((element) => { element.hidden = false; });
  renderRole();
  renderTodayGoal();
  renderRoute();
  renderLetters();
  renderWallEntries();
  renderNews();
}

$("#today-date").textContent = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "long" }).format(new Date());
paintFragment();
renderAll();
saveState();
const initialPage = location.hash.slice(1);
switchPage(pageTitles[initialPage] ? initialPage : "today", false);
if (!storageAvailable) showToast("当前浏览器未允许本地保存，修改可能只在本次打开期间有效。");
