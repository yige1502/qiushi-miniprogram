const store = require("../../utils/store");
const journalSync = require("../../utils/journal-sync");
const { syncRole, changeRole } = require("../../utils/role");

const emptyForm = () => ({ id: "", title: "", time: "", goal: "", step: "", completed: false });

const TIME_OPTIONS = ["现在 · 初中", "中考前后", "高一", "高中中段", "高三", "大学及以后"];

function timeOptionsFor(time) {
  return time && !TIME_OPTIONS.includes(time) ? [time, ...TIME_OPTIONS] : TIME_OPTIONS;
}

function stageTimeRank(time) {
  const exact = TIME_OPTIONS.indexOf(time);
  if (exact !== -1) return exact;
  if (/初中|初一|初二|初三/.test(time)) return 0;
  if (/中考/.test(time)) return 1;
  if (/高一/.test(time)) return 2;
  if (/高二|高中中段/.test(time)) return 3;
  if (/高三/.test(time)) return 4;
  if (/高考|大学|以后/.test(time)) return 5;
  return TIME_OPTIONS.length;
}

Page({
  data: {
    role: "mom",
    stages: [],
    currentId: null,
    showStageEditor: false,
    showSplit: false,
    form: emptyForm(),
    stageTitle: "",
    stageGoal: "",
    stageStep: "",
    timeOptions: TIME_OPTIONS,
    timeIndex: 0,
    splitStageId: "",
    splitStep: "",
  },

  onShow() {
    const previousRole = this.data.role;
    const role = syncRole(this);
    if (previousRole !== role) this.closeRoleSheets();
    this.refresh();
    const action = getApp().globalData.routeAction;
    getApp().globalData.routeAction = null;
    journalSync
      .syncNow()
      .then(() => {
        this.refresh();
        this.runRouteAction(action);
      })
      .catch(() => this.runRouteAction(action));
  },

  runRouteAction(action) {
    if (!action || this.data.role !== "child") return;
    if (action.action === "add") this.openAdd();
    if (action.action === "edit" && action.id) this.openEditorById(action.id);
    if (action.action === "split" && action.id) this.openSplitById(action.id);
  },

  onRoleChange(event) {
    this.closeRoleSheets();
    changeRole(this, event.detail.role);
    this.refresh();
  },

  closeRoleSheets() {
    this.stageDraft = null;
    this.splitDraft = "";
    this.setData({
      showStageEditor: false,
      showSplit: false,
      form: emptyForm(),
      stageTitle: "",
      stageGoal: "",
      stageStep: "",
      splitStageId: "",
      splitStep: "",
    });
  },

  refresh() {
    this.state = store.loadState();
    this.setData({ stages: this.state.route.stages, currentId: this.state.route.currentId });
  },

  openAdd() {
    if (this.data.role !== "child") return;
    this.stageDraft = { title: "", goal: "", step: "" };
    this.setData({ form: emptyForm(), stageTitle: "", stageGoal: "", stageStep: "", timeOptions: TIME_OPTIONS, timeIndex: 0, showStageEditor: true });
  },

  openEditorById(id) {
    const stage = this.state.route.stages.find((item) => item.id === id);
    if (!stage) return;
    this.stageDraft = { title: stage.title, goal: stage.goal, step: stage.step };
    const timeOptions = timeOptionsFor(stage.time);
    const timeIndex = Math.max(0, timeOptions.indexOf(stage.time));
    this.setData({ form: { ...stage }, stageTitle: stage.title, stageGoal: stage.goal, stageStep: stage.step, timeOptions, timeIndex, showStageEditor: true });
  },

  openEditor(event) {
    this.openEditorById(event.currentTarget.dataset.id);
  },

  onStageDraft(event) {
    this.stageDraft[event.currentTarget.dataset.field] = event.detail.value;
  },

  selectStageTime(event) {
    const timeIndex = Number(event.detail.value) || 0;
    const time = this.data.timeOptions[timeIndex] || "";
    this.setData({ timeIndex, "form.time": time });
  },

  onCompletedChange(event) {
    this.setData({ "form.completed": event.detail.value.length > 0 });
  },

  closeStageEditor() {
    this.setData({ showStageEditor: false });
  },

  closeSplit() {
    this.setData({ showSplit: false });
  },

  noop() {},

  saveStage() {
    if (this.data.role !== "child") return;
    const draft = this.stageDraft || {};
    const form = {
      ...this.data.form,
      title: draft.title !== undefined ? draft.title : this.data.form.title,
      goal: draft.goal !== undefined ? draft.goal : this.data.form.goal,
      step: draft.step !== undefined ? draft.step : this.data.form.step,
    };
    const fields = ["title", "time", "goal", "step"];
    for (const field of fields) {
      if (!String(form[field] || "").trim()) {
        const messages = { title: "给这个阶段起个名字吧", time: "选一个大概时间就可以", goal: "写下这一阶段想做到的事", step: "写一件踮踮脚能够到的小事" };
        wx.showToast({ title: messages[field], icon: "none" });
        return;
      }
    }
    const state = store.loadState();
    const existing = state.route.stages.find((stage) => stage.id === form.id);
    if (existing) {
      const stepChanged = existing.step !== form.step.trim();
      Object.assign(existing, { title: form.title.trim(), time: form.time.trim(), goal: form.goal.trim(), step: form.step.trim(), completed: form.completed });
      if (stepChanged) existing.stepDone = false;
    } else {
      const stage = { id: store.createId("stage"), title: form.title.trim(), time: form.time.trim(), goal: form.goal.trim(), step: form.step.trim(), completed: false, stepDone: false };
      const stageRank = stageTimeRank(stage.time);
      const insertAt = state.route.stages.findIndex((item) => stageTimeRank(item.time) > stageRank);
      if (insertAt === -1) state.route.stages.push(stage);
      else state.route.stages.splice(insertAt, 0, stage);
      if (!state.route.currentId) state.route.currentId = stage.id;
    }
    if (existing && form.completed && state.route.currentId === existing.id) {
      const index = state.route.stages.findIndex((stage) => stage.id === existing.id);
      const next = state.route.stages.slice(index + 1).find((stage) => !stage.completed);
      if (next) state.route.currentId = next.id;
    }
    if (!store.saveState(state)) return;
    this.setData({ showStageEditor: false });
    this.refresh();
    wx.showToast({ title: existing ? "阶段已保存" : "新阶段已添加", icon: "none" });
  },

  onStageAction(event) {
    if (this.data.role !== "child") return;
    const { action, id } = event.currentTarget.dataset;
    const state = store.loadState();
    const index = state.route.stages.findIndex((stage) => stage.id === id);
    if (index < 0) return;
    const stage = state.route.stages[index];
    if (action === "edit") return this.openEditorById(id);
    if (action === "split") return this.openSplitById(id);
    if (action === "current") {
      state.route.currentId = id;
      stage.completed = false;
      store.saveState(state);
      this.refresh();
      wx.showToast({ title: "现在从这里继续", icon: "none" });
      return;
    }
    if (action === "up" || action === "down") {
      const nextIndex = action === "up" ? index - 1 : index + 1;
      if (nextIndex < 0 || nextIndex >= state.route.stages.length) return;
      [state.route.stages[index], state.route.stages[nextIndex]] = [state.route.stages[nextIndex], state.route.stages[index]];
      store.saveState(state);
      this.refresh();
      return;
    }
    if (action === "delete") {
      wx.showModal({
        title: "删除这个阶段？",
        content: `“${stage.title}”会从路线中移除，已经保存的留言不会删除。`,
        confirmText: "删除阶段",
        confirmColor: "#c73b6b",
        success: (result) => {
          if (!result.confirm) return;
          const latest = store.loadState();
          latest.route.stages = latest.route.stages.filter((item) => item.id !== id);
          if (latest.route.currentId === id) latest.route.currentId = latest.route.stages.length ? latest.route.stages[Math.min(index, latest.route.stages.length - 1)].id : null;
          store.saveState(latest);
          this.refresh();
        },
      });
    }
  },

  resetRoute() {
    if (this.data.role !== "child") return;
    wx.showModal({
      title: "恢复默认路线？",
      content: "你修改过的阶段、目标和小步都会被默认模板替换；留言不会删除。",
      confirmText: "恢复模板",
      confirmColor: "#c73b6b",
      success: (result) => {
        if (!result.confirm) return;
        const state = store.loadState();
        state.route = store.defaultRoute();
        store.saveState(state);
        this.refresh();
        wx.showToast({ title: "路线已恢复", icon: "none" });
      },
    });
  },

  openSplitById(id) {
    const state = store.loadState();
    const stage = state.route.stages.find((item) => item.id === id);
    if (!stage || this.data.role !== "child") return;
    this.splitDraft = stage.step;
    this.setData({ splitStageId: id, splitStep: stage.step, showSplit: true });
  },

  onSplitDraft(event) {
    this.splitDraft = event.detail.value;
  },

  splitSuggestion(event) {
    const suggestions = {
      scope: "只选其中 1 道题或 1 个知识点，先把它弄明白。",
      time: "先专注 10 分钟，从最容易开始的一处做起。",
      standard: "完成后能独立讲清 1 个错误原因，就算做到。",
    };
    const value = suggestions[event.currentTarget.dataset.mode];
    this.splitDraft = value;
    this.setData({ splitStep: value });
  },

  saveSplit() {
    if (this.data.role !== "child") return;
    const splitStep = String(this.splitDraft !== undefined ? this.splitDraft : this.data.splitStep || "").trim();
    if (!splitStep) {
      wx.showToast({ title: "写下一个更小的动作吧", icon: "none" });
      return;
    }
    const state = store.loadState();
    const stage = state.route.stages.find((item) => item.id === this.data.splitStageId);
    if (!stage) return;
    stage.step = splitStep;
    stage.stepDone = false;
    if (!store.saveState(state)) return;
    this.setData({ showSplit: false });
    this.refresh();
    wx.showToast({ title: "已经拆小了，现在开始就可以", icon: "none", duration: 2200 });
  },

  goNews() {
    wx.switchTab({ url: "/pages/news/news" });
  },
});
