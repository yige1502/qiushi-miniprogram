const { cloudEnv } = require("./config");

App({
  onLaunch() {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    let navHeight = 44;
    try {
      const menu = wx.getMenuButtonBoundingClientRect();
      navHeight = (menu.top - info.statusBarHeight) * 2 + menu.height;
    } catch (error) {}
    this.globalData.statusBarHeight = info.statusBarHeight || 20;
    this.globalData.navHeight = navHeight;

    if (cloudEnv && wx.cloud) {
      try {
        wx.cloud.init({ env: cloudEnv, traceUser: false });
        this.globalData.cloudReady = true;
      } catch (error) {
        console.warn("云开发初始化失败，新闻将使用内置内容", error);
      }
    }
  },
  globalData: {
    role: "child",
    statusBarHeight: 20,
    navHeight: 44,
    routeAction: null,
    cloudReady: false,
  },
});
