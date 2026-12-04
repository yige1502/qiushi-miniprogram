const { fragments } = require("../../utils/data");
const newsRepo = require("../../utils/news");
const store = require("../../utils/store");
const journalSync = require("../../utils/journal-sync");
const { syncRole, changeRole } = require("../../utils/role");

const initialFeed = newsRepo.getInitialFeed();
const initialFeatured = initialFeed.items.find((item) => item.featured) || initialFeed.items[0] || null;

Page({
  data: {
    role: "mom",
    date: "",
    stage: null,
    fragment: fragments[0],
    featured: initialFeatured,
  },

  onLoad() {
    const now = new Date();
    const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
    this.fragmentIndex = Math.floor(Math.random() * fragments.length);
    this.setData({
      date: `${now.getMonth() + 1}月${now.getDate()}日 星期${weekdays[now.getDay()]}`,
      fragment: fragments[this.fragmentIndex],
    });
  },

  onShow() {
    syncRole(this);
    this.refreshGoal();
    this.refreshFeatured();
    journalSync.syncNow().then(() => this.refreshGoal()).catch(() => {});
  },

  onRoleChange(event) {
    changeRole(this, event.detail.role);
  },

  refreshGoal() {
    this.state = store.loadState();
    this.setData({ stage: store.currentStage(this.state) });
  },

  refreshFeatured() {
    newsRepo.refresh().then((feed) => {
      const featured = feed.items.find((item) => item.featured) || feed.items[0] || null;
      this.setData({ featured });
    });
  },

  completeStep() {
    if (this.data.role !== "child" || !this.data.stage || this.data.stage.stepDone) return;
    const state = store.loadState();
    const stage = store.currentStage(state);
    if (!stage) return;
    stage.stepDone = true;
    const now = new Date().toISOString();
    state.entries.unshift({ id: store.createId("step"), type: "step", text: `完成了路线里的一小步：${stage.step}`, mood: "calm", expectation: "record", visibility: "private", createdAt: now, updatedAt: now, momResponse: "", routeStageId: stage.id });
    store.saveState(state);
    this.setData({ stage });
    wx.showToast({ title: "已保存到留言墙，仅自己可见", icon: "none", duration: 2200 });
  },

  openRouteAction(event) {
    if (this.data.role !== "child") return;
    const action = event.currentTarget.dataset.action;
    getApp().globalData.routeAction = { action, id: this.data.stage ? this.data.stage.id : null };
    wx.switchTab({ url: "/pages/route/route" });
  },

  nextFragment() {
    let next = this.fragmentIndex;
    while (next === this.fragmentIndex) next = Math.floor(Math.random() * fragments.length);
    this.fragmentIndex = next;
    this.setData({ fragment: fragments[next] });
  },

  onTouchStart(event) {
    const touch = event.changedTouches[0];
    this.touchOrigin = { x: touch.clientX, y: touch.clientY };
  },

  onTouchEnd(event) {
    if (!this.touchOrigin) return;
    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - this.touchOrigin.x;
    const deltaY = touch.clientY - this.touchOrigin.y;
    this.touchOrigin = null;
    if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) this.nextFragment();
  },

  goNews() {
    wx.switchTab({ url: "/pages/news/news" });
  },
});
