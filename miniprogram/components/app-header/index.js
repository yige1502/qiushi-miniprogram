Component({
  properties: {
    role: { type: String, value: "mom" },
  },
  data: {
    statusBarHeight: 20,
    navHeight: 44,
    showLock: false,
  },
  lifetimes: {
    attached() {
      const app = getApp();
      this.setData({
        statusBarHeight: app.globalData.statusBarHeight,
        navHeight: app.globalData.navHeight,
      });
    },
  },
  methods: {
    goToday() {
      wx.switchTab({ url: "/pages/today/today" });
    },
    toggleRole() {
      if (this.data.role === "child") {
        this.triggerEvent("rolechange", { role: "mom" });
        return;
      }
      this.setData({ showLock: true });
    },
    onLockSuccess() {
      this.setData({ showLock: false });
      this.triggerEvent("rolechange", { role: "child" });
    },
    onLockClose() {
      this.setData({ showLock: false });
    },
  },
});
