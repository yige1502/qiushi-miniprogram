const store = require("../../utils/store");
const { syncRole, changeRole } = require("../../utils/role");

const emptyForm = () => ({ id: "", title: "", time: "", goal: "", step: "", completed: false });

Page({
  data: {
    role: "child",
    stages: [],
    currentId: null,
    showStageEditor: false,
    showSplit: false,
    form: emptyForm(),
    splitStageId: "",
    splitStep: "",
  },

  onShow() {
    syncRole(this);
    this.refresh();
    const action = getApp().globalData.routeAction;
    getApp().globalData.routeAction = null;
    if (action && this.data.role === "child") {
      if (action.action === "add") this.openAdd();
      if (action.action === "edit" && action.id) this.openEditorById(action.id);
      if (action.action === "split" && action.id) this.openSplitById(action.id);
    }
  },

  onRoleChange(event) {
    changeRole(this, event.detail.role);
  },

  refresh() {
    this.state = store.loadState();
    this.setData({ stages: this.state.route.stages, currentId: this.state.route.currentId });
  },

  openAdd() {
    if (this.data.role !== "child") return;
    this.setData({ form: emptyForm(), showStageEditor: true });
  },

  openEditorById(id) {
    const stage = this.state.route.stages.find((item) => item.id === id);
    if (!stage) return;
    this.setData({ form: { ...stage }, showStageEditor: true });
  },

  openEditor(event) {
    this.openEditorById(event.currentTarget.dataset.id);
  },

  onFormInput(event) {
    this.setData({ [`form.${event.currentTarget.dataset.field}`]: event.detail.value });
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
    const form = this.data.form;
    const fields = ["title", "time", "goal", "step"];
    for (const field of fields) {
      if (!String(form[field]).trim()) {
        const messages = { title: "给这个阶段起个名字吧", time: "写一个大概时间就可以", goal: "写下这一阶段想做到的事", step: "写一件踮踮脚能够到的小事" };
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
      state.route.stages.push(stage);
      if (!state.route.currentId) state.route.currentId = stage.id;
    }
    if (existing && form.completed && state.route.currentId === existing.id) {
      const index = state.route.stages.findIndex((stage) => stage.id === existing.id);
      const next = state.route.stages.slice(index + 1).find((stage) => !stage.completed);
      if (next) state.route.currentId = next.id;
    }
    store.saveState(state);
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
    this.setData({ splitStageId: id, splitStep: stage.step, showSplit: true });
  },

  onSplitInput(event) {
    this.setData({ splitStep: event.detail.value });
  },

  splitSuggestion(event) {
    const suggestions = {
      scope: "只选其中 1 道题或 1 个知识点，先把它弄明白。",
      time: "先专注 10 分钟，从最容易开始的一处做起。",
      standard: "完成后能独立讲清 1 个错误原因，就算做到。",
    };
    this.setData({ splitStep: suggestions[event.currentTarget.dataset.mode] });
  },

  saveSplit() {
    if (this.data.role !== "child" || !this.data.splitStep.trim()) {
      wx.showToast({ title: "写下一个更小的动作吧", icon: "none" });
      return;
    }
    const state = store.loadState();
    const stage = state.route.stages.find((item) => item.id === this.data.splitStageId);
    if (!stage) return;
    stage.step = this.data.splitStep.trim();
    stage.stepDone = false;
    store.saveState(state);
    this.setData({ showSplit: false });
    this.refresh();
    wx.showToast({ title: "已经拆小了，现在开始就可以", icon: "none", duration: 2200 });
  },

  goNews() {
    wx.switchTab({ url: "/pages/news/news" });
  },
});
