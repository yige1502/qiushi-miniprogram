Component({
  properties: {
    role: { type: String, value: "child" },
  },
  data: {
    statusBarHeight: 20,
    navHeight: 44,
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
      this.triggerEvent("rolechange", { role: this.data.role === "child" ? "mom" : "child" });
    },
  },
});
