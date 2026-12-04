# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

求是少女 ("Qiushi Girl") is a mobile-first, Chinese-language growth journal for a middle-school girl who dreams of attending Zhejiang University (浙大). The web app is a front-end-only demo; the mini program is the product build. Personal state (route, favorites, wall entries) is stored locally in the web demo and synced per WeChat OPENID in the mini program, behind a child (孩子视角) / mom (妈妈视角) role switch that defaults to mom. The mini program's news feed is additionally refreshed weekly by a WeChat cloud function from official ZJU pages.

The repository contains **two parallel front-ends of the same product**, which must be kept in sync, with three intentional divergences: the mini program uses real campus photos (the web app keeps illustrations), a weekly cloud-refreshed news feed (the web app keeps the bundled static news snapshot), and account-level journal sync plus a 4-digit child-view PIN (the web app remains local-only).

| | Web demo | WeChat mini program |
|---|---|---|
| Entry | `index.html` | project root → `miniprogram/` (via `project.config.json`) |
| Logic | `app.js` (one plain global script) | `miniprogram/pages/*/*.js` |
| Content | `content.js` → `window.QS_CONTENT` | `miniprogram/utils/data.js` |
| State store | `localStorage` key `qiushi-growth-demo-v2` | local cache `qiushi-growth-v2` + `journal` cloud docs per OPENID |
| Illustrations | inline SVG from `sceneSvg()` | pre-rendered PNGs in `miniprogram/assets/` |

Both implement the same five tabs: 今日 (today), 路线 (route), 探索 (explore), 动态 (news), 留言 (wall).

## Running

**Web:** no build step. Serve the repo root over HTTP so the localStorage origin is stable, e.g. `python3 -m http.server 8000`, then open `http://localhost:8000`. `index.html` loads `content.js` before `app.js`; that order matters because `app.js` destructures `window.QS_CONTENT` at load time.

**Mini program:** open the repository root in WeChat Developer Tools (it reads `project.config.json`, whose `miniprogramRoot` is `miniprogram/`). On this machine the CLI is available at `/Applications/wechatwebdevtools.app/Contents/MacOS/cli` (`cli open --project <repo-root>`).

**Local configuration (not committed):** the real WeChat AppID and cloud environment ID are deliberately kept out of git. In a fresh clone:

```bash
cp project.config.example.json project.config.json   # then set your appid
cp miniprogram/config.example.js miniprogram/config.js # then set cloudEnv, or leave it empty for local mode
```

`project.config.json`, `project.private.config.json` and `miniprogram/config.js` are gitignored; never `git add -f` them. `README.md` has the same setup. AppID/cloudEnv are public identifiers, but keep them local per this repo's policy; real AppSecret/private keys must never be committed.

There are **no** build, lint, or test commands for the two apps. The cloud functions under `cloudfunctions/` have their own `package.json` and are deployed separately from WeChat Developer Tools (云端安装依赖). `node_modules/` at the repo root is only an ad-hoc install of `miniprogram-automator` (plus its dependencies), apparently used for UI screenshots; `.mini-artifacts/` holds throwaway captures from it. Neither app imports anything from that `node_modules/`. Automation requires enabling the DevTools service port (安全设置 → 服务端口).

**Cloud setup (required for mini-program sync and the child-view PIN):** in the cloud console create a `journal` collection with permission **仅管理端可读写**, then deploy `cloudfunctions/journalState` with cloud-installed dependencies. No timer trigger is needed. With `cloudEnv` configured but the collection/function missing, journal changes stay local and a toast says "云端记录还没准备好"; the first child-view PIN cannot be set because the verifier must also be stored remotely. (With `cloudEnv` left empty, the app runs fully local, including a local-only PIN with no admin recovery.) The news functions (`refreshNews`, `getNews`) are separate: deploy `refreshNews` with its timer and `getNews` for the feed.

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
- The mini program adds two local-only storage keys outside the schema, owned by `utils/journal-sync.js`: `qiushi-journal-sync-v1` (per-document revisions, dirty/hydrated/migrating flags, last sync time) and `qiushi-journal-baseline-v1` (the last state agreed with the cloud, used to diff local edits). The child-lock verifier lives under `qiushi-child-lock-v1`; see the cloud journal section.

### The child/mom roles are a privacy boundary

The privacy semantics are the product's core safety design. Treat them as invariants:

- The mom view is read-only for route, favorites and entries: those mutating handlers guard on `role === "child"`. The single mom-side write is a response to a shared entry.
- Private entries must never be rendered in mom view. Both apps filter `state.entries` by `visibility === "shared"` when role is mom.
- `expectation: "listen"` implies `visibility: "shared"`; choosing private forces expectation back to `record`. Mom can only respond to shared entries; the cloud `respondEntry` action re-checks `visibility === "shared"` server-side.
- In the mini program the default role is **mom**. Entering the child view for the first time requires setting a 4-digit PIN; afterwards every switch from mom to child requires unlocking. Switching child → mom needs no PIN. The role lives in `getApp().globalData.role`, is synced per page with `utils/role.js`, and is **not persisted**: relaunching returns to mom, while backgrounding keeps the current view. The UI calls this PIN “密码锁”; code and cloud fields keep the `PIN`/`pin` names. The web demo keeps its own role toggle.
- When the role changes, pages must close child editor/response sheets, clear drafts and their bound text, and re-render. `clearPersonal` (clear entries/favorites) is child-only in both the UI and the handler. Mom may still write a response to a shared entry.
- Web expresses role via `body[data-role]` plus `.child-only` / `.mom-only` CSS classes, and re-renders dynamic sections on toggle. The mini program branches in WXML/handlers.

### Web specifics (`index.html`, `app.js`, `styles.css`)

- All five screens are `<section data-page>` blocks in one HTML file. `switchPage()` toggles `hidden`, updates the bottom nav, document title, and `#hash` (hash routing is supported on load).
- No framework: UI is rendered with template strings and `innerHTML`, using event delegation and native `<dialog>` elements for forms/sheets. User-provided text must always pass through `escapeHtml()` / `withBreaks()` before interpolation.
- `styles.css` is a mobile shell (`max-width: 480px`) with hand-drawn SVG decorations and narrow/wide media queries; animations respect `prefers-reduced-motion`.

### Mini program specifics (`miniprogram/`)

- `app.json` defines five tabBar pages and `"navigationStyle": "custom"`. Every page includes the `app-header` component (and registers it in its page JSON); `app.js` computes `statusBarHeight`/`navHeight` from the system info and menu-button rect for that header.
- The header emits `rolechange`; each page forwards it via `changeRole()`. There is no global reactive store, and role is not persisted. The header owns the `<child-lock>` overlay: mom taps ask for the PIN, child taps return to mom immediately.
- Because tabs are separate pages, cross-page commands go through `getApp().globalData.routeAction`: e.g. today's "拆小一点" sets `{ action, id }` and `wx.switchTab`s to route, which waits for `syncNow()` and then consumes it in `onShow`.
- 今日/路线/留言 call `journalSync.syncNow()` in `onShow` (after rendering local state), then re-render when it resolves. The debounced save hook uploads after each `saveState()`.
- Native `input`/`textarea` inside a fixed bottom sheet set `fixed="{{true}}"`; textareas hide the system confirm bar (`show-confirm-bar="{{false}}"`) and use `adjust-position="{{false}}"`. The sheet is lifted by a `keyboardHeight` read from `bindfocus` / `bindkeyboardheightchange`, and the instance form drafts are mirrored into the bound fields on blur (never per keystroke) to keep the Chinese-IME fix.
- Sheets, dialogs, and toasts are custom `view` overlays styled in `app.wxss` / page WXSS (not native dialogs). WXML expressions are limited — compute labels in JS `data` rather than calling functions in templates.
- External URLs cannot be opened directly. `utils/link.js` copies the URL to the clipboard and explains that a business domain must be configured for in-app opening. Do not replace this with `web-view`/`navigateTo` unless business domains are actually configured.

### Cloud news pipeline (mini program only)

- `cloudfunctions/refreshNews/`: timer-triggered (`config.json`, `0 0 8 * * MON *` in UTC+8). It fetches official ZJU list pages and the main-site homepage arrays, filters for age-appropriate content in four categories — 校园生活, 讲座活动, 科研故事, 招生信息 — and writes one `news/latest` document in the cloud database. Administrative meetings, ceremonies, political content, and special admissions irrelevant to a middle schooler are excluded. `parse.js` is pure and can be tested against saved HTML.
- `cloudfunctions/getNews/`: reads `news/latest` and returns the feed to the mini program.
- `miniprogram/utils/news.js`: normalizes and caches the feed under `qiushi-news-feed-v1`, shares one in-flight request between the 动态 and 今日 pages, and falls back to cache → bundled `newsItems`.
- `miniprogram/config.js`: `cloudEnv` must be filled with the cloud environment ID; when empty, the app uses bundled news, keeps journal state local-only, and makes no cloud calls. `project.config.json` has `cloudfunctionRoot`.
- Cloud function dependencies: `wx-server-sdk`, `axios`, `cheerio`, `acorn`. Set the `refreshNews` function timeout to 20–60 seconds in the cloud console; upload the timer trigger separately after deploying the function.
- Only official sources are allowed. Media items are included only when collected by the ZJU homepage and must keep their media source label. Store only headline, date, category, short excerpt, and original link; do not cache full articles or images.

### Cloud journal sync and child-view PIN (mini program only)

- `cloudfunctions/journalState/`: the only journal writer. It derives document IDs from `getWXContext().OPENID` (never from the client), rejects a missing OPENID and disallowed SOURCE, and stores one document per slice in the `journal` collection:
  - `r-{openid}` `{ route, revision, updatedAt }` — whole route; last save wins.
  - `f-{openid}` `{ favorites, revision, updatedAt }` — whole favorites list.
  - `e-{openid}` `{ entries: [...], revision, updatedAt }` — child entries, upsert/delete by entry id; 200 cap.
  - `m-{openid}` `{ responses: [{ entryId, momResponse, updatedAt }], revision, updatedAt }` — mom responses kept apart so they never overwrite child text; `get` merges them into entries. (An array rather than an id-keyed map avoids Cloud Database field-name restrictions.)
  - `l-{openid}` `{ pin, salt, hash, revision, updatedAt, openid }` — recovery PIN plus the verifier synced to devices.
- Actions: `head`, `get`, `saveRoute`, `saveFavorites`, `upsertEntry`, `deleteEntry`, `clearEntries`, `respondEntry`, `importEntries`, `importResponses`, `setPin`. Imports are chunked to 20 for first migration. `respondEntry` accepts a non-empty response only for shared entries and only writes `m-{openid}`; an empty response deletes it. `head` is the cheap revision probe; `get` returns the merged full state plus revisions and lock `{ salt, hash, lockRevision }` but **never the recovery `pin`**.
- Revisions use `db.command.inc(1)` on updates. Whole-document writes (route, favorites) follow last-save-wins; entries and responses are merged per item/document.
- `miniprogram/utils/journal-sync.js`: local-first. `saveState()` in `store.js` calls the installed save hook, which sets `dirty` and defers a diff upload by ~700ms. Diffs are minimal: route/favorites whole-doc, entries per upsert/delete/clear, mom responses via `respondEntry`. A serial single-flight queue retries on the next save/page show.
- `syncNow()` flushes dirty first, then `head`; only if a data revision differs does it `get` and apply remote via `store.writeLocalState()` (which normalizes and does not fire the hook). Applying remote sets the baseline; a save during a pull discards the remote apply and reschedules a flush (local wins), guarded by an in-memory save sequence.
- Single-entry deletes also persist a `pendingDeletes` list in the sync meta. `doFlush` appends `deleteEntry` for those ids even when the baseline lags, so the cloud `m-{openid}` mom response is always cleared with the entry; an explicit `clearEntries` clears the pending list.
- First-run hydration: cloud empty + local data → upload (entries/responses chunked); cloud data + local default → adopt cloud; both have real data with no baseline → one `wx.showModal` choice between cloud and this device; an unfinished migration retries with local-wins replace semantics. Once a baseline exists, pages only flush and pull; the whole state is never uploaded in one request.
- `utils/child-lock.js` + `utils/sha256.js`: a 4-digit keypad PIN (`components/child-lock/`) with a local SHA-256+salt verifier. Set/change sync remotely via `setPin` and need network; daily unlock checks the local verifier and works offline. Five wrong attempts pause 30 seconds. `setPin` is the only writer of `l-{openid}`; `head`/`get` return the salt/hash to new devices, never the recovery PIN.
- Admin recovery: the administrator uses the WeChat cloud console, opens `journal` → finds the row by its `openid` field, opens `l-{openid}`, reads the plaintext `pin` and tells the child, or deletes the lock document to force a fresh setup. Do not hand-edit `pin`: the verifier hash is derived from it and would no longer match. There is intentionally **no in-app reset** in mom view.
- Configuration: `miniprogram/config.js` `cloudEnv`; `project.config.json` `cloudfunctionRoot`. Create the `journal` collection admin-only and deploy `journalState`. Without a configured cloud env the app stays wholly local (local PIN, no admin recovery); with a configured env but missing collection/function it keeps local data and cannot set the first PIN.
- Boundaries: the 4-digit PIN is a **view gate**, not encryption. Child and mom share the same OPENID, so a modified client can read the cloud state; real isolation would need separate accounts. Do not describe the PIN as account-level security. The web app remains local-only.

### Assets

- `.asset-src/` holds the SVG masters: `scenes/*.svg` (720×420), `tabs/*.svg` (64×64), `brand.svg` (96×96). The web app draws the scenes inline; the mini program uses the PNG exports in `miniprogram/assets/` at those pixel sizes. There is no checked-in generation script, so artwork changes mean updating three places: the SVG master, the inline SVG data in `content.js`, and the exported PNG.

### Product/content constraints

- UI copy is Chinese and intentionally gentle and non-pressuring ("丧气也不需要被修改", "踮踮脚能够到"). Keep that tone in every new string, empty state, and confirmation; do not introduce competitive, diagnostic, or motivational-push language.
- The mini program news feed is refreshed weekly by the cloud function described above; `miniprogram/utils/data.js` `newsItems` (dated 2026-12-04) is only the offline fallback and the web app's static snapshot. Do not invent news items or use non-official sources; link to the official pages already collected in `resources`. Keep the four categories and the middle-school-appropriate filter.
- Admission-related screens carry explicit disclaimers that policies change and official sources for the actual year govern. Do not remove these.
- Mini-program personal state (route, favorites, entries, mom responses) is stored in the admin-only `journal` collection keyed by OPENID; the child-view PIN wraps the UI only. Keep `traceUser: false` and never log OPENID, PIN, or state content; cloud functions must not return the recovery PIN. The news pipeline stores only public headline/date/short excerpt/link data. The web demo remains local-only. Do not present the PIN or local privacy as account-level security.
