function copyOfficialLink(url, title = "官方链接已复制") {
  wx.setClipboardData({
    data: url,
    success() {
      wx.showModal({
        title,
        content: "可在手机浏览器中打开。",
        showCancel: false,
        confirmText: "知道啦",
        confirmColor: "#c73b6b",
      });
    },
  });
}

module.exports = { copyOfficialLink };
