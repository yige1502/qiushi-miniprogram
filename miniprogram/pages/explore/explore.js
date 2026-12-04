const { campuses, people } = require("../../utils/data");
const { syncRole, changeRole } = require("../../utils/role");
const { copyOfficialLink } = require("../../utils/link");

Page({
  data: {
    role: "child",
    currentTab: "campus",
    campuses: campuses.map((campus) => ({ ...campus })),
    people,
    currentCampus: 0,
    campusView: "campus-0",
    showPerson: false,
    selectedPerson: null,
  },

  onShow() {
    syncRole(this);
  },

  onReady() {
    wx.createSelectorQuery().in(this).select(".campus-card").boundingClientRect((rect) => {
      if (rect) this.cardWidth = rect.width + 14;
    }).exec();
  },

  onRoleChange(event) {
    changeRole(this, event.detail.role);
  },

  switchExploreTab(event) {
    this.setData({ currentTab: event.currentTarget.dataset.tab });
  },

  flipCampus(event) {
    const index = Number(event.currentTarget.dataset.index);
    this.setData({ [`campuses[${index}].flipped`]: !this.data.campuses[index].flipped });
  },

  goCampus(event) {
    const index = Math.max(0, Math.min(campuses.length - 1, Number(event.currentTarget.dataset.index)));
    this.setData({ currentCampus: index, campusView: `campus-${index}` });
  },

  previousCampus() {
    const index = Math.max(0, this.data.currentCampus - 1);
    this.setData({ currentCampus: index, campusView: `campus-${index}` });
  },

  nextCampus() {
    const index = Math.min(campuses.length - 1, this.data.currentCampus + 1);
    this.setData({ currentCampus: index, campusView: `campus-${index}` });
  },

  onCampusScroll(event) {
    if (!this.cardWidth) return;
    const index = Math.max(0, Math.min(campuses.length - 1, Math.round(event.detail.scrollLeft / this.cardWidth)));
    if (index !== this.data.currentCampus) this.setData({ currentCampus: index });
  },

  copyCampusLink() {
    copyOfficialLink("https://www.zju.edu.cn/xqxx2/list.htm");
  },

  openPerson(event) {
    const person = people[Number(event.currentTarget.dataset.index)];
    this.setData({ selectedPerson: person, showPerson: true });
  },

  closePerson() {
    this.setData({ showPerson: false });
  },

  copyMajorLink() {
    copyOfficialLink("https://zdzsc.zju.edu.cn/yxsz/list.htm");
  },

  noop() {},
});
