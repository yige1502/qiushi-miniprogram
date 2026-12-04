function syncRole(page) {
  const role = getApp().globalData.role;
  page.setData({ role });
  return role;
}

function changeRole(page, role) {
  getApp().globalData.role = role;
  page.setData({ role });
}

module.exports = { syncRole, changeRole };
