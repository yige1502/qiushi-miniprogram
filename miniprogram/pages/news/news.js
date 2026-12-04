const { resources } = require("../../utils/data");
const newsRepo = require("../../utils/news");
const { syncRole, changeRole } = require("../../utils/role");
const { copyOfficialLink } = require("../../utils/link");

const CATEGORY_CLASS = {
  "校园生活": "campus",
  "讲座活动": "lecture",
  "科研故事": "research",
  "招生信息": "admission",
};

function withCategoryClass(items) {
  return items.map((item) => ({ ...item, categoryClass: CATEGORY_CLASS[item.category] || "general" }));
}

const initialFeed = newsRepo.getInitialFeed();
const initialCampusNews = withCategoryClass(initialFeed.items.filter((item) => item.category === "校园生活"));

Page({
  data: {
    role: "mom",
    filters: ["全部", "校园生活", "讲座活动", "科研故事", "招生信息"],
    activeFilter: "校园生活",
    allNews: withCategoryClass(initialFeed.items),
    filteredNews: initialCampusNews,
    snapshotLabel: initialFeed.snapshotLabel,
    feedState: initialFeed.state,
    resources,
    showNews: false,
    selectedNews: null,
  },

  onLoad() {
    this.applyFeed(newsRepo.getInitialFeed());
  },

  onShow() {
    syncRole(this);
    this.loadNews();
  },

  onRoleChange(event) {
    changeRole(this, event.detail.role);
  },

  loadNews() {
    newsRepo.refresh().then((feed) => {
      if (feed) this.applyFeed(feed);
    });
  },

  applyFeed(feed) {
    const allNews = withCategoryClass(feed.items);
    const filteredNews = this.data.activeFilter === "全部"
      ? allNews
      : allNews.filter((item) => item.category === this.data.activeFilter);
    this.setData({
      allNews,
      filteredNews,
      snapshotLabel: feed.snapshotLabel,
      feedState: feed.state || "remote",
    });
  },

  filterNews(event) {
    const filter = event.currentTarget.dataset.filter;
    const filteredNews = filter === "全部"
      ? this.data.allNews
      : this.data.allNews.filter((item) => item.category === filter);
    this.setData({ activeFilter: filter, filteredNews });
  },

  openNews(event) {
    const item = this.data.allNews.find((news) => news.id === event.currentTarget.dataset.id);
    if (!item) return;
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
