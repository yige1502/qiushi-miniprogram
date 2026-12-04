// 微信云开发环境 ID。
// 填入后：
// - 动态页每周从云端读取浙大新闻；
// - 路线、收藏、孩子留言和妈妈回应按微信账号（OPENID）同步；
// - 孩子视角密码锁的找回依赖云端 lock 文档。
// 留空时小程序继续使用内置 newsItems，记录只留在本机；
// 此时密码锁也只保存在本机，没有管理员找回入口。
//
// 本地开发：复制本文件为 miniprogram/config.js，再填入自己的环境 ID。
// miniprogram/config.js 已被 .gitignore 忽略，不要提交。
module.exports = {
  cloudEnv: "",
};
