const { motherMessages } = require("../../utils/data");
const store = require("../../utils/store");
const { syncRole, changeRole } = require("../../utils/role");

const moodOptions = [
  { value: "tired", label: "有点累" },
  { value: "upset", label: "有点烦" },
  { value: "down", label: "不太有劲" },
  { value: "calm", label: "平静" },
  { value: "happy", label: "开心" },
];
const emptyEntry = () => ({ id: "", type: "mood", text: "", mood: "tired", moodLabel: "有点累", expectation: "record", visibility: "private" });

Page({
  data: {
    role: "child",
    wallTab: "letters",
    currentMessage: motherMessages[0],
    favorite: false,
    favoriteMessages: [],
    filters: [{ value: "all", label: "全部" }, { value: "step", label: "小步" }, { value: "mood", label: "心情" }],
    activeFilter: "all",
    entries: [],
    moodOptions,
    moodIndex: 0,
    entryForm: emptyEntry(),
    showEntryEditor: false,
    showResponse: false,
    responseEntryId: "",
    responseOriginal: "",
    responseText: "",
  },

  onLoad() {
    this.motherIndex = 0;
  },

  onShow() {
    syncRole(this);
    this.refreshAll();
  },

  onRoleChange(event) {
    changeRole(this, event.detail.role);
    this.refreshAll();
    wx.showToast({ title: this.data.role === "mom" ? "妈妈视角：私密留言已隐藏" : "孩子视角：私密留言仍在这里", icon: "none", duration: 2200 });
  },

  refreshAll() {
    const state = store.loadState();
    const message = motherMessages[this.motherIndex];
    const favoriteMessages = state.favorites.map((id) => motherMessages.find((item) => item.id === id)).filter(Boolean);
    this.setData({ currentMessage: message, favorite: state.favorites.includes(message.id), favoriteMessages });
    this.renderEntries(state);
  },

  renderEntries(state = store.loadState()) {
    const visible = state.entries.filter((entry) => this.data.role === "child" || entry.visibility === "shared");
    const filtered = this.data.activeFilter === "all" ? visible : visible.filter((entry) => entry.type === this.data.activeFilter);
    const entries = filtered.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).map((entry) => ({
      ...entry,
      displayDate: store.formatEntryDate(entry.createdAt),
      typeLabel: entry.type === "step" ? "今天的一小步" : `随便说说 · ${(moodOptions.find((mood) => mood.value === entry.mood) || moodOptions[3]).label}`,
      shared: entry.visibility === "shared",
    }));
    this.setData({ entries });
  },

  switchWallTab(event) {
    this.setData({ wallTab: event.currentTarget.dataset.tab });
    this.renderEntries();
  },

  switchWallFilter(event) {
    this.setData({ activeFilter: event.currentTarget.dataset.filter });
    this.renderEntries();
  },

  nextLetter() {
    let next = this.motherIndex;
    while (next === this.motherIndex) next = Math.floor(Math.random() * motherMessages.length);
    this.motherIndex = next;
    this.refreshAll();
  },

  toggleFavorite() {
    if (this.data.role !== "child") return;
    const state = store.loadState();
    const id = motherMessages[this.motherIndex].id;
    const exists = state.favorites.includes(id);
    state.favorites = exists ? state.favorites.filter((item) => item !== id) : [...state.favorites, id];
    store.saveState(state);
    this.refreshAll();
    wx.showToast({ title: exists ? "已取消收藏" : "这段话已经收好", icon: "none" });
  },

  removeFavorite(event) {
    if (this.data.role !== "child") return;
    const state = store.loadState();
    state.favorites = state.favorites.filter((id) => id !== event.currentTarget.dataset.id);
    store.saveState(state);
    this.refreshAll();
  },

  setEntryForm(form) {
    const moodIndex = Math.max(0, moodOptions.findIndex((mood) => mood.value === form.mood));
    this.setData({ entryForm: form, moodIndex, showEntryEditor: true });
  },

  openComposer(event) {
    if (this.data.role !== "child") return;
    this.setEntryForm({ ...emptyEntry(), type: event.currentTarget.dataset.type });
  },

  openEntryById(id) {
    if (this.data.role !== "child") return;
    const state = store.loadState();
    const entry = state.entries.find((item) => item.id === id);
    if (!entry) return;
    const mood = moodOptions.find((item) => item.value === entry.mood) || moodOptions[3];
    this.setEntryForm({ id: entry.id, type: entry.type, text: entry.text, mood: entry.mood, moodLabel: mood.label, expectation: entry.expectation, visibility: entry.visibility });
  },

  closeEntryEditor() {
    this.setData({ showEntryEditor: false });
  },

  onEntryInput(event) {
    this.setData({ "entryForm.text": event.detail.value });
  },

  selectEntryType(event) {
    this.setData({ "entryForm.type": event.currentTarget.dataset.type });
  },

  selectMood(event) {
    const mood = moodOptions[Number(event.detail.value)];
    this.setData({ moodIndex: Number(event.detail.value), "entryForm.mood": mood.value, "entryForm.moodLabel": mood.label });
  },

  selectExpectation(event) {
    const expectation = event.currentTarget.dataset.value;
    this.setData({ "entryForm.expectation": expectation, "entryForm.visibility": expectation === "listen" ? "shared" : this.data.entryForm.visibility });
  },

  selectVisibility(event) {
    const visibility = event.currentTarget.dataset.value;
    this.setData({ "entryForm.visibility": visibility, "entryForm.expectation": visibility === "private" ? "record" : this.data.entryForm.expectation });
  },

  saveEntry() {
    if (this.data.role !== "child") return;
    const form = this.data.entryForm;
    if (!form.text.trim()) {
      wx.showToast({ title: "写一句也可以，不用很完整", icon: "none" });
      return;
    }
    const state = store.loadState();
    const existing = state.entries.find((entry) => entry.id === form.id);
    const visibility = form.visibility;
    const expectation = visibility === "private" ? "record" : form.expectation;
    const now = new Date().toISOString();
    if (existing) {
      Object.assign(existing, { type: form.type, text: form.text.trim(), mood: form.type === "step" ? "calm" : form.mood, visibility, expectation, updatedAt: now });
    } else {
      state.entries.unshift({ id: store.createId("entry"), type: form.type, text: form.text.trim(), mood: form.type === "step" ? "calm" : form.mood, visibility, expectation, createdAt: now, updatedAt: now, momResponse: "", demo: false, routeStageId: "" });
    }
    store.saveState(state);
    this.setData({ showEntryEditor: false, wallTab: "entries" });
    this.renderEntries(state);
    wx.showToast({ title: visibility === "private" ? "已保存，仅自己可见" : "已保存，并和妈妈分享", icon: "none", duration: 2200 });
  },

  onEntryAction(event) {
    const { action, id } = event.currentTarget.dataset;
    const state = store.loadState();
    const entry = state.entries.find((item) => item.id === id);
    if (!entry) return;
    if (action === "edit" && this.data.role === "child") return this.openEntryById(id);
    if (action === "respond" && this.data.role === "mom" && entry.visibility === "shared") {
      this.setData({ showResponse: true, responseEntryId: id, responseOriginal: entry.text, responseText: entry.momResponse });
      return;
    }
    if (action === "delete" && this.data.role === "child") {
      wx.showModal({
        title: "删除这条留言？",
        content: "这句话会从留言墙移除，且无法撤销。你也可以先选择编辑。",
        confirmText: "删除留言",
        confirmColor: "#c73b6b",
        success: (result) => {
          if (!result.confirm) return;
          const latest = store.loadState();
          latest.entries = latest.entries.filter((item) => item.id !== id);
          store.saveState(latest);
          this.renderEntries(latest);
        },
      });
    }
  },

  closeResponse() {
    this.setData({ showResponse: false });
  },

  onResponseInput(event) {
    this.setData({ responseText: event.detail.value });
  },

  saveResponse() {
    if (this.data.role !== "mom" || !this.data.responseText.trim()) {
      wx.showToast({ title: "写一句回应吧", icon: "none" });
      return;
    }
    const state = store.loadState();
    const entry = state.entries.find((item) => item.id === this.data.responseEntryId);
    if (!entry || entry.visibility !== "shared") return;
    entry.momResponse = this.data.responseText.trim();
    entry.updatedAt = new Date().toISOString();
    store.saveState(state);
    this.setData({ showResponse: false });
    this.renderEntries(state);
    wx.showToast({ title: "回应已留给她", icon: "none" });
  },

  openDataSettings() {
    wx.showActionSheet({
      itemList: ["清空留言与收藏", "恢复全部演示数据"],
      success: (result) => {
        if (result.tapIndex === 0) this.clearPersonal();
        if (result.tapIndex === 1) this.resetAll();
      },
    });
  },

  clearPersonal() {
    wx.showModal({
      title: "清空留言与收藏？",
      content: "所有留言、妈妈的回应和收藏都会被删除，路线保持不变。",
      confirmText: "清空内容",
      confirmColor: "#c73b6b",
      success: (result) => {
        if (!result.confirm) return;
        const state = store.loadState();
        state.entries = [];
        state.favorites = [];
        store.saveState(state);
        this.refreshAll();
      },
    });
  },

  resetAll() {
    wx.showModal({
      title: "恢复全部演示数据？",
      content: "路线、留言和收藏都会回到初始示例状态。",
      confirmText: "恢复演示数据",
      confirmColor: "#c73b6b",
      success: (result) => {
        if (!result.confirm) return;
        store.saveState(store.getDefaultState());
        this.motherIndex = 0;
        this.refreshAll();
      },
    });
  },

  noop() {},
});
