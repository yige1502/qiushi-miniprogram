const { motherMessages } = require("../../utils/data");
const store = require("../../utils/store");
const journalSync = require("../../utils/journal-sync");
const { syncRole, changeRole } = require("../../utils/role");

const moodOptions = [
  { value: "tired", label: "有点累" },
  { value: "upset", label: "有点烦" },
  { value: "down", label: "不太有劲" },
  { value: "calm", label: "平静" },
  { value: "happy", label: "开心" },
];
const emptyEntry = () => ({ id: "", type: "mood", text: "", mood: "tired", moodLabel: "有点累", expectation: "record" });

Page({
  data: {
    role: "mom",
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
    entryText: "",
    showEntryEditor: false,
    showResponse: false,
    responseEntryId: "",
    responseOriginal: "",
    responseText: "",
    showPinChange: false,
  },

  onLoad() {
    this.motherIndex = 0;
  },

  onShow() {
    const previousRole = this.data.role;
    const role = syncRole(this);
    if (previousRole !== role) this.closePrivateSheets();
    this.refreshAll();
    journalSync.syncNow().then(() => this.refreshAll()).catch(() => {});
  },

  onRoleChange(event) {
    this.closePrivateSheets();
    changeRole(this, event.detail.role);
    this.refreshAll();
    wx.showToast({ title: this.data.role === "mom" ? "妈妈视角：私密留言已隐藏" : "孩子视角：私密留言仍在这里", icon: "none", duration: 2200 });
  },

  closePrivateSheets() {
    this.entryDraft = "";
    this.responseDraft = "";
    this.setData({
      showEntryEditor: false,
      showResponse: false,
      showPinChange: false,
      entryForm: emptyEntry(),
      entryText: "",
      responseEntryId: "",
      responseOriginal: "",
      responseText: "",
    });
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
    this.entryDraft = form.text || "";
    this.setData({ entryForm: form, entryText: form.text || "", moodIndex, showEntryEditor: true });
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
    this.setEntryForm({ id: entry.id, type: entry.type, text: entry.text, mood: entry.mood, moodLabel: mood.label, expectation: entry.expectation });
  },

  closeEntryEditor() {
    this.setData({ showEntryEditor: false });
  },

  onEntryDraft(event) {
    this.entryDraft = event.detail.value;
  },

  selectEntryType(event) {
    this.setData({ "entryForm.type": event.currentTarget.dataset.type });
  },

  selectMood(event) {
    const mood = moodOptions[Number(event.detail.value)];
    this.setData({ moodIndex: Number(event.detail.value), "entryForm.mood": mood.value, "entryForm.moodLabel": mood.label });
  },

  selectExpectation(event) {
    this.setData({ "entryForm.expectation": event.currentTarget.dataset.value });
  },

  saveEntry() {
    if (this.data.role !== "child") return;
    const form = this.data.entryForm;
    const text = String(this.entryDraft !== undefined ? this.entryDraft : form.text || "").trim();
    if (!text) {
      wx.showToast({ title: "写一句也可以，不用很完整", icon: "none" });
      return;
    }
    const expectation = form.expectation === "listen" ? "listen" : "record";
    const visibility = expectation === "listen" ? "shared" : "private";
    const state = store.loadState();
    const existing = state.entries.find((entry) => entry.id === form.id);
    const now = new Date().toISOString();
    if (existing) {
      Object.assign(existing, { type: form.type, text, mood: form.type === "step" ? "calm" : form.mood, visibility, expectation, updatedAt: now });
    } else {
      state.entries.unshift({ id: store.createId("entry"), type: form.type, text, mood: form.type === "step" ? "calm" : form.mood, visibility, expectation, createdAt: now, updatedAt: now, momResponse: "", routeStageId: "" });
    }
    if (!store.saveState(state)) return;
    this.setData({ showEntryEditor: false, wallTab: "entries", activeFilter: "all" });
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
      this.responseDraft = entry.momResponse || "";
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

  onResponseDraft(event) {
    this.responseDraft = event.detail.value;
  },

  saveResponse() {
    if (this.data.role !== "mom") return;
    const responseText = String(this.responseDraft !== undefined ? this.responseDraft : this.data.responseText || "").trim();
    if (!responseText) {
      wx.showToast({ title: "写一句回应吧", icon: "none" });
      return;
    }
    const state = store.loadState();
    const entry = state.entries.find((item) => item.id === this.data.responseEntryId);
    if (!entry || entry.visibility !== "shared") return;
    entry.momResponse = responseText;
    entry.updatedAt = new Date().toISOString();
    if (!store.saveState(state)) return;
    this.setData({ showResponse: false });
    this.renderEntries(state);
    wx.showToast({ title: "回应已留给她", icon: "none" });
  },

  openPinChange() {
    if (this.data.role !== "child") return;
    this.setData({ showPinChange: true });
  },

  closePinChange() {
    this.setData({ showPinChange: false });
  },

  onPinChanged() {
    this.setData({ showPinChange: false });
    wx.showToast({ title: "PIN 已更新，只有你知道", icon: "none" });
  },

  clearPersonal() {
    if (this.data.role !== "child") return;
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
        if (!store.saveState(state)) return;
        this.refreshAll();
      },
    });
  },

  noop() {},
});
