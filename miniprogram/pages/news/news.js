const { newsItems, resources } = require("../../utils/data");
const { syncRole, changeRole } = require("../../utils/role");
const { copyOfficialLink } = require("../../utils/link");

const CATEGORY_CLASS = {
  "校园生活": "campus",
  "科研": "research",
  "招生": "admission",
};

function withCategoryClass(items) {
  return items.map((item) => ({ ...item, categoryClass: CATEGORY_CLASS[item.category] || "general" }));
}

Page({
  data: {
    role: "child",
    filters: ["全部", "校园生活", "科研", "招生"],
    activeFilter: "全部",
    filteredNews: withCategoryClass(newsItems),
    resources,
    showNews: false,
    selectedNews: null,
  },

  onShow() {
    syncRole(this);
  },

  onRoleChange(event) {
    changeRole(this, event.detail.role);
  },

  filterNews(event) {
    const filter = event.currentTarget.dataset.filter;
    const filteredNews = filter === "全部" ? newsItems : newsItems.filter((item) => item.category === filter);
    this.setData({ activeFilter: filter, filteredNews: withCategoryClass(filteredNews) });
  },

  openNews(event) {
    const item = newsItems.find((news) => news.id === event.currentTarget.dataset.id);
    this.setData({ selectedNews: item, showNews: true });
  },

  closeNews() {
    this.setData({ showNews: false });
  },

  copySelectedNews() {
    if (this.data.selectedNews) copyOfficialLink(this.data.selectedNews.url, "原文链接已复制");
  },

  copyResource(event) {
    copyOfficialLink(event.currentTarget.dataset.url);
  },

  noop() {},
});
