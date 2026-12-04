# 求是少女

一个中文的成长记录小程序：路线、收藏、留言和每周浙大动态。仓库同时包含网页演示和微信小程序。

## 本地配置（不要提交）

仓库不包含真实的微信 AppID 和云开发环境 ID。首次打开项目时：

```bash
# 1. 小程序项目配置：把 appid 改成自己的小程序 AppID
cp project.config.example.json project.config.json

# 2. 云开发环境：填入自己的 cloudEnv；留空则使用内置新闻和本地记录模式
cp miniprogram/config.example.js miniprogram/config.js
```

`project.config.json`、`project.private.config.json`、`miniprogram/config.js` 都是本地配置，已在 `.gitignore` 中忽略。不要用 `git add -f` 提交它们。

AppID 和云环境 ID 会出现在小程序客户端里，本身不是 AppSecret；真正的 AppSecret、私钥和云 API 密钥绝不要放进仓库。

## 网页演示

```bash
python3 -m http.server 8000
# 打开 http://localhost:8000
```

网页版只使用本地存储，不参与云同步。

## 微信小程序

用微信开发者工具打开仓库根目录（它会读取 `project.config.json`）。云函数在 `cloudfunctions/` 下单独部署，具体命令、集合权限和云开发配置见 `CLAUDE.md` 的 Running 与 Architecture 部分。
