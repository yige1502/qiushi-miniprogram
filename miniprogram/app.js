const { cloudEnv } = require("./config");
// 载入同步模块即安装 saveState 钩子；真正拉取在页面 onShow 时进行。
require("./utils/journal-sync");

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
    // 记录同步在第一个需要它的页面 onShow 时启动，避免在页面渲染前弹窗。
  },
  globalData: {
    role: "mom",
    statusBarHeight: 20,
    navHeight: 44,
    routeAction: null,
    cloudReady: false,
  },
});
