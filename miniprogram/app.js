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
  },
  globalData: {
    role: "child",
    statusBarHeight: 20,
    navHeight: 44,
    routeAction: null,
  },
});
