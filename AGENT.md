# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

求是少女 ("Qiushi Girl") is a mobile-first, Chinese-language growth journal for a middle-school girl who dreams of attending Zhejiang University (浙大). The web app is a front-end-only demo; the mini program is the product build. Personal state (route, favorites, wall entries) is stored locally, with a role switch between child (孩子视角) and mom (妈妈视角). The mini program's news feed is additionally refreshed weekly by a WeChat cloud function from official ZJU pages.

The repository contains **two parallel front-ends of the same product**, which must be kept in sync, with two intentional divergences: the mini program uses real campus photos (the web app keeps illustrations) and a weekly cloud-refreshed news feed (the web app keeps the bundled static news snapshot).

| | Web demo | WeChat mini program |
|---|---|---|
| Entry | `index.html` | project root → `miniprogram/` (via `project.config.json`) |
| Logic | `app.js` (one plain global script) | `miniprogram/pages/*/*.js` |
| Content | `content.js` → `window.QS_CONTENT` | `miniprogram/utils/data.js` |
| State store | `localStorage` key `qiushi-growth-demo-v2` | `wx` storage key `qiushi-growth-v2` |
| Illustrations | inline SVG from `sceneSvg()` | pre-rendered PNGs in `miniprogram/assets/` |

Both implement the same five tabs: 今日 (today), 路线 (route), 探索 (explore), 动态 (news), 留言 (wall).

## Running

**Web:** no build step. Serve the repo root over HTTP so the localStorage origin is stable, e.g. `python3 -m http.server 8000`, then open `http://localhost:8000`. `index.html` loads `content.js` before `app.js`; that order matters because `app.js` destructures `window.QS_CONTENT` at load time.

**Mini program:** open the repository root in WeChat Developer Tools (it reads `project.config.json`, whose `miniprogramRoot` is `miniprogram/`). On this machine the CLI is available at `/Applications/wechatwebdevtools.app/Contents/MacOS/cli` (`cli open --project <repo-root>`).

There are **no** build, lint, or test commands for the two apps. The cloud functions under `cloudfunctions/` have their own `package.json` and are deployed separately from WeChat Developer Tools (云端安装依赖). `node_modules/` at the repo root is only an ad-hoc install of `miniprogram-automator` (plus its dependencies), apparently used for UI screenshots; `.mini-artifacts/` holds throwaway captures from it. Neither app imports anything from that `node_modules/`. Automation requires enabling the DevTools service port (安全设置 → 服务端口).

## Architecture

### Content is deliberately duplicated

`content.js` and `miniprogram/utils/data.js` define the same arrays: `fragments`, `campuses`, `people`, `motherMessages`, `newsItems`, `resources`. The copy, ordering, and meaning should stay identical; only the shape differs:

- Web uses `scene: "lake"` (a key into `sceneSvg`) and `icon` names (a key into `personIcon`); the mini program uses `image: "/assets/scenes/lake.png"` and a `mark` character.
- Mini-only fields: `flipped` on campuses, `shortDate` on news items.
- `content.js` also owns `sceneSvg()` (all campus/fragment illustrations as inline SVG) and `personIcon()`, and exposes everything as `window.QS_CONTENT`.

Any content, copy, or data change must be applied to both files. The same applies to shared visual tokens: the palette in `styles.css` (`:root`) and `miniprogram/app.wxss` (`page`) is duplicated manually.

### State model (schema version 2)

Both implementations share this persisted shape and the same default data:

```js
{
  version: 2,
  route: { currentId, stages: [{ id, time, title, goal, step, completed, stepDone }] },
  favorites: ["mom-2"],
  entries: [{ id, type: "step"|"mood", text, mood, expectation: "record"|"listen",
              visibility: "private"|"shared", createdAt, updatedAt, momResponse, demo, routeStageId }]
}
```

- Defaults and sanitization live in `defaultRoute` / `getDefaultState` / `normalizeState` in both `app.js` and `miniprogram/utils/store.js`. `normalizeState` caps collection sizes and field lengths (30 stages, 200 entries; title 30, time 30, goal 160, step 100, entry text 300, response 200) and **returns defaults wholesale if `version !== 2`**. Bump the version and update both normalizers when changing the schema.
- Business rules are duplicated in each page's handlers. Examples: completing a step prepends a private `step` entry to the wall; editing a stage's `step` resets `stepDone`; marking the current stage completed moves `currentId` to the next incomplete stage; deleting the current stage picks a neighbour.
- The web app keeps one mutable module-level `state` object and calls `saveState()`; stateful mini program pages reload state from storage in `onShow` because pages are separate.

### The child/mom roles are a privacy boundary

The role toggle is demo-only but the privacy semantics are the product's core safety design. Treat them as invariants:

- The mom view is read-only: all mutating handlers guard on `role === "child"`.
- Private entries must never be rendered in mom view. Both apps filter `state.entries` by `visibility === "shared"` when role is mom.
- `expectation: "listen"` implies `visibility: "shared"`; choosing private forces expectation back to `record`. Mom can only respond to shared entries.
- Web expresses role via `body[data-role]` plus `.child-only` / `.mom-only` CSS classes, and re-renders dynamic sections on toggle. The mini program stores role in `getApp().globalData.role`, syncs it per page with `utils/role.js`, and branches in WXML/handlers.

### Web specifics (`index.html`, `app.js`, `styles.css`)

- All five screens are `<section data-page>` blocks in one HTML file. `switchPage()` toggles `hidden`, updates the bottom nav, document title, and `#hash` (hash routing is supported on load).
- No framework: UI is rendered with template strings and `innerHTML`, using event delegation and native `<dialog>` elements for forms/sheets. User-provided text must always pass through `escapeHtml()` / `withBreaks()` before interpolation.
- `styles.css` is a mobile shell (`max-width: 480px`) with hand-drawn SVG decorations and narrow/wide media queries; animations respect `prefers-reduced-motion`.

### Mini program specifics (`miniprogram/`)

- `app.json` defines five tabBar pages and `"navigationStyle": "custom"`. Every page includes the `app-header` component (and registers it in its page JSON); `app.js` computes `statusBarHeight`/`navHeight` from the system info and menu-button rect for that header.
- The header emits `rolechange`; each page forwards it via `changeRole()`. There is no global reactive store, and role is not persisted.
- Because tabs are separate pages, cross-page commands go through `getApp().globalData.routeAction`: e.g. today's "拆小一点" sets `{ action, id }` and `wx.switchTab`s to route, which consumes it in `onShow`.
- Sheets, dialogs, and toasts are custom `view` overlays styled in `app.wxss` / page WXSS (not native dialogs). WXML expressions are limited — compute labels in JS `data` rather than calling functions in templates.
- External URLs cannot be opened directly. `utils/link.js` copies the URL to the clipboard and explains that a business domain must be configured for in-app opening. Do not replace this with `web-view`/`navigateTo` unless business domains are actually configured.

### Cloud news pipeline (mini program only)

- `cloudfunctions/refreshNews/`: timer-triggered (`config.json`, `0 0 8 * * MON *` in UTC+8). It fetches official ZJU list pages and the main-site homepage arrays, filters for age-appropriate content in four categories — 校园生活, 讲座活动, 科研故事, 招生信息 — and writes one `news/latest` document in the cloud database. Administrative meetings, ceremonies, political content, and special admissions irrelevant to a middle schooler are excluded. `parse.js` is pure and can be tested against saved HTML.
- `cloudfunctions/getNews/`: reads `news/latest` and returns the feed to the mini program.
- `miniprogram/utils/news.js`: normalizes and caches the feed under `qiushi-news-feed-v1`, shares one in-flight request between the 动态 and 今日 pages, and falls back to cache → bundled `newsItems`.
- `miniprogram/config.js`: `cloudEnv` must be filled with the cloud environment ID; when empty, the app uses bundled news and makes no cloud calls. `project.config.json` has `cloudfunctionRoot`.
- Cloud function dependencies: `wx-server-sdk`, `axios`, `cheerio`, `acorn`. Set the `refreshNews` function timeout to 20–60 seconds in the cloud console; upload the timer trigger separately after deploying the function.
- Only official sources are allowed. Media items are included only when collected by the ZJU homepage and must keep their media source label. Store only headline, date, category, short excerpt, and original link; do not cache full articles or images.

### Assets

- `.asset-src/` holds the SVG masters: `scenes/*.svg` (720×420), `tabs/*.svg` (64×64), `brand.svg` (96×96). The web app draws the scenes inline; the mini program uses the PNG exports in `miniprogram/assets/` at those pixel sizes. There is no checked-in generation script, so artwork changes mean updating three places: the SVG master, the inline SVG data in `content.js`, and the exported PNG.

### Product/content constraints

- UI copy is Chinese and intentionally gentle and non-pressuring ("丧气也不需要被修改", "踮踮脚能够到"). Keep that tone in every new string, empty state, and confirmation; do not introduce competitive, diagnostic, or motivational-push language.
- The mini program news feed is refreshed weekly by the cloud function described above; `miniprogram/utils/data.js` `newsItems` (dated 2026-12-04) is only the offline fallback and the web app's static snapshot. Do not invent news items or use non-official sources; link to the official pages already collected in `resources`. Keep the four categories and the middle-school-appropriate filter.
- Admission-related screens carry explicit disclaimers that policies change and official sources for the actual year govern. Do not remove these.
- Personal persistence is local-only; the news pipeline stores only public headline/date/short excerpt/link data in the cloud database and must not record user identities (`traceUser: false`, no OPENID logging). Do not present local privacy as account-level security without a backend.
