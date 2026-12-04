# 求是少女

求是少女是面向中学生的中文成长记录应用，以浙大为未来方向，帮助孩子记录路线、完成小目标、探索校区与兴趣、阅读浙大动态，并在孩子视角和妈妈视角之间安全切换。

本仓库同时维护两套平行前端：浏览器中的本地演示版，以及微信小程序产品版。除三项有意保留的差异外，两端的页面、文案、数据和视觉规范应保持一致：

| 实现 | 运行方式 | 数据与新闻 | 插画 |
|---|---|---|---|
| 网页演示 | `index.html` + 原生 JS，无构建步骤 | `localStorage`；内置静态新闻快照 | 内联 SVG |
| 微信小程序 | `miniprogram/`，微信开发者工具打开 | 本地缓存 + 按微信 OPENID 云端同步；可按周刷新新闻 | 预渲染 PNG |

## 功能

- **今日**：查看当前成长阶段、完成当日小目标、翻看浙大校园碎片。
- **路线**：编辑阶段、目标和可完成的小步，调整顺序或恢复默认路线。
- **探索**：浏览浙大七个校区、了解六种兴趣倾向。
- **动态**：筛选浙大新闻与官方资源；小程序可读取云端周更内容。
- **留言**：收藏妈妈的话，保存私密或分享给妈妈的成长记录；妈妈可以回应已分享的内容。
- **角色切换**：网页演示版切换角色，小程序默认以妈妈视角进入，孩子视角由四位数 PIN 保护。

> 招生章程、选科、学考和校园政策可能变化。实际报考以当年的官方发布为准。

## 仓库结构

```text
.
├── index.html                 网页入口
├── app.js                     网页业务逻辑与角色、状态处理
├── content.js                 网页内容、图示和新闻快照
├── styles.css                 网页移动端视觉与交互样式
├── project.config.example.json  小程序项目配置模板
├── miniprogram/
│   ├── app.json               五个 tab 页与全局配置
│   ├── app.js                 云开发初始化与全局状态
│   ├── assets/                校区、品牌和 tab PNG资源
│   ├── components/            页面头部、角色锁等组件
│   ├── pages/                 today / route / explore / news / wall
│   └── utils/                 内容、状态、同步、新闻和 PIN 工具
├── cloudfunctions/
│   ├── journalState/          按 OPENID 同步成长记录与 PIN
│   ├── refreshNews/           定时抓取和解析浙大官方动态
│   └── getNews/               向小程序返回最新新闻文档
├── .asset-src/                插画 SVG 源文件
└── CLAUDE.md                  仓库架构和开发约束
```

仓库代码以原生 JavaScript 为主：网页无需框架，小程序使用原生 WXML、WXSS 和小程序 API。内容仍刻意在 `content.js` 与 `miniprogram/utils/data.js` 中保留两份，以便网页和小程序独立运行；修改文案、数据或资源时必须同步两端。

## 本地运行

### 网页演示

不需要安装依赖或构建。请通过 HTTP 服务器启动，以保证 `localStorage` 的来源稳定：

```bash
python3 -m http.server 8000
```

然后访问：

```text
http://localhost:8000
```

入口脚本顺序固定为 `index.html → content.js → app.js`。网页仅使用浏览器本地存储，存储键为 `qiushi-growth-demo-v2`。

### 微信小程序

1. 在仓库根目录复制本地配置：

```bash
cp project.config.example.json project.config.json
cp miniprogram/config.example.js miniprogram/config.js
```

2. 在 `project.config.json` 填入自己的小程序 AppID。
3. 在 `miniprogram/config.js` 填入云开发环境 ID；留空则使用内置新闻和本地记录模式。
4. 用微信开发者工具打开仓库根目录。项目配置中的 `miniprogramRoot` 指向 `miniprogram/`。

macOS 上也可以使用开发者工具 CLI：

```bash
/Applications/wechatwebdevtools.app/Contents/MacOS/cli open --project "$(pwd)"
```

本地配置不应提交：

- `project.config.json`
- `project.private.config.json`
- `miniprogram/config.js`

不要使用 `git add -f` 强制提交这些文件。AppID 和云环境 ID 是客户端公开识别信息，但仍按仓库约定保存在本地；AppSecret、私钥或云 API 密钥绝不能提交。

## 云开发配置

小程序记录和 PIN 是可选云能力。未配置 `cloudEnv` 时，小程序完全使用本地缓存，不会调用云函数。

配置完成后：

1. 在云开发控制台创建 `journal` 集合，并将权限设为“仅管理端可读写”。
2. 部署 `cloudfunctions/journalState`，使用云端安装依赖。
3. 部署 `cloudfunctions/getNews`。
4. 部署 `cloudfunctions/refreshNews`，使用云端安装依赖，并上传其定时触发器；定时配置为每周一 08:00（UTC+8）。

`refreshNews` 会从浙大官方页面收集适合青少年的内容。若内容缺失或云函数尚未部署，动态页会依次回退到本地缓存和内置快照。

### 云端记录

`journalState` 的数据按微信 OPENID 隔离，并将完整状态拆分为：

- `r-{openid}`：路线
- `f-{openid}`：收藏
- `e-{openid}`：留言，最多保留 200 条
- `m-{openid}`：妈妈回应
- `l-{openid}`：四位数 PIN 的加盐摘要和管理员找回信息

云端只负责存储和合并，子视角的私密性仍依赖应用端过滤与角色切换。PIN 是孩子视图入口保护，不是内容加密；同一微信账号下可被修改后的客户端读取云端数据，真正隔离需要独立账户和服务端权限体系。

若只部署了云环境但未创建集合或云函数，记录仍会保存在本地，并提示“云端记录还没准备好”；首次设置孩子视角 PIN 时也会要求云端验证记录可用。

## 状态与隐私约定

小程序本地状态采用版本 2：

```js
{
  version: 2,
  route: { currentId, stages: [...] },
  favorites: [],
  entries: []
}
```

留言包含类型、心情、文字、可见范围、回复内容和时间戳。实现时请保留以下规则：

- 默认角色为妈妈视角；网页演示版的数据只保存在当前浏览器。
- 私密留言在妈妈视角中不可见，云端只应合并允许的数据。
- 私密留言不能使用“听听我说”或共享模式；选择监听意味着公开给妈妈。
- 清空个人数据、编辑路线、收藏和留言只允许孩子视角执行；妈妈只能回应已分享的留言。
- 修改阶段的小步后，原有完成状态应重置。
- 保存前、云端同步后都应按限制长度和最大条目数进行规范化。
- 每次修改内容、复制、文案和视觉令牌时，同时检查网页与小程序是否一致。

详细架构约束、页面实现模式和云同步设计见 [`CLAUDE.md`](CLAUDE.md)。

## 开发注意

仓库没有统一的 build、lint 或 test 命令。

- 网页直接使用浏览器加载，无 npm 构建流程。
- 小程序在微信开发者工具中编译和预览。
- 各云函数有独立的 `package.json`，部署时需要在云端安装依赖。
- 根目录的 `node_modules/` 是 UI 截图工具的临时依赖，两个前端不会引用其中的包。
- `.mini-artifacts/` 是开发截图等临时文件，不属于运行时资源。
- 新页面应沿用中文、温柔、低压迫的表达；不要把成长目标包装成排名或强迫式冲刺。

## 常用自动化说明

仓库可能已安装 `miniprogram-automator` 用于截图或界面检查。使用前需在微信开发者工具中启用“安全设置 → 服务端口”。具体截图脚本或产物不属于应用运行依赖。
