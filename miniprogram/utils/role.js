// 默认妈妈视角；只有 app-header 的 4 位 PIN 校验通过后才会切到孩子视角。
function currentRole() {
  const app = getApp();
  const role = app.globalData.role === "child" ? "child" : "mom";
  app.globalData.role = role;
  return role;
}

function syncRole(page) {
  const role = currentRole();
  page.setData({ role });
  return role;
}

function changeRole(page, role) {
  const next = role === "child" ? "child" : "mom";
  getApp().globalData.role = next;
  page.setData({ role: next });
  return next;
}

module.exports = { currentRole, syncRole, changeRole };
