# 站点构建与发布说明

本仓库现在是一个**静态多板块平台**，一次构建产出整个站点：

```
dist/
├── index.html              门户壳（首页）
├── about-us.html / contacts.html / map.html / media.html / lab.html
├── blog-latest.json        CI 生成的「最新文章」数据
├── blog-latest.js          file:// 预览用的数据快照
├── .nojekyll
├── assets/                 共享 CSS / JS（platform.css、registry.js、latest-posts.js）
├── css/ js/ images/ fonts/ 门户壳依赖的旧资源
├── fonts/asfalto-grunge/  标题字体（OFL，子集 ~550 KB）
├── apps/                   只剩一个跳转页（/apps/ → /software/）
│   └── apps/media-player/   原 player.html 迁入，独立播放器页
├── games/  tools/  software/  三个板块（各自 index.html + manifest.json）
└── blog/                   Hexo 生成的博客（url root = /blog/）
```

## 本地构建

```bash
cd blog-source && npm ci --no-audit --no-fund && cd ..
node scripts/build-site.js     # 同步文章 + Hexo 生成 + 组装 dist/ + 刷新源码树快照
node scripts/verify-build.js   # 校验封面、链接、manifest、blog-latest.json
node scripts/scan-links.js     # 扫描所有 HTML 的站内引用（应输出 missing = 0）
node scripts/check-file-protocol.js  # 模拟 file:// 双击打开（应输出 missing = 0）
node scripts/verify-chrome.js  # 校验全站导航/页脚/社交/域名一致（应输出 12 pages 共享同一套）
```

`dist/` 已加入 `.gitignore`，不会提交。

### 直接双击打开（file://）

所有 HTML 的资源链接都是**相对路径**，所以 `index.html` 可以直接双击打开，
CSS / 图片 / 字体 / 导航都正常。`file://` 下浏览器会因 CORS 拦截
`fetch()`，因此构建脚本额外生成了 `<script>` 可加载的数据快照：

| 文件 | 作用 |
| --- | --- |
| `*/manifest.js` | 四板块卡片的本地数据（`window.PF_MANIFEST`） |
| `blog-latest.js` / `blog-latest.json` | 首页「最新文章」本地数据（`window.PF_LATEST_POSTS`） |
| `blog/` | Hexo 输出的镜像，供首页「博客」链接跳转 |

**改了 `manifest.json` 或写了新文章后，跑一次 `build-site.js` 即可**
（它会自动重新生成板块页、刷新数据快照）；通过 HTTP 访问时卡片还会
`fetch()` 最新 JSON 覆盖静态内容，无需刷新。

## 静态兜底（重要）

三个板块页（软件库 / 小游戏 / 工具）的卡片是**在构建时直接写进 HTML** 的，不是纯靠 JS 生成：

- JS 完全失效 / 被拦截 / 报错 → 页面仍然显示上一次构建的卡片（可被搜索引擎抓取）；
- JS 正常 → `registry.js` 拉取最新 `manifest.json`，成功后才重绘；
- 任何一步失败 → **保留静态卡片，绝不显示空白或错误横幅**。

因此编辑 `manifest.json` 后如果没重新构建，页面会显示旧卡片。
`build-site.js` 每次都会先跑 `gen-sections.js`，`verify-build.js` 还会校验
「静态卡片数 == manifest 条目数」，不一致直接构建失败。

卡片模板只有一份：[`scripts/card-template.js`](scripts/card-template.js)，
构建期与运行期共用，避免两边样式漂移。

`scripts/` 下保留的辅助脚本：

| 脚本 | 作用 |
| --- | --- |
| `build-site.js` | 统一构建入口（本地与 CI 共用） |
| `card-template.js` | 卡片 HTML 模板（构建期 + 运行期共用） |
| `gen-blog-latest.js` | 从 Hexo `db.json` 生成首页「最新文章」数据 |
| `gen-data-js.js` | 生成 `file://` 用的 `*.js` 数据快照 |
| `site-chrome.js` | 导航/页脚/社交账号的**唯一数据源**，被下面三个生成器共用 |
| `gen-sections.js` | 重新生成三个板块的 `index.html`（含静态卡片） |
| `gen-gallery.js` | 从图库外壳生成 `/gallery/` 页面 |
| `gen-chrome.js` | 用手写页（首页、关于、联系方式、媒体中心、实验室、位置、播放器）套用同一份导航/页脚与 head 元数据 |
| `gen-sitemap.js` | 生成 `robots.txt` 与 `sitemap.xml`（含当前文章列表） |
| `inject-theme.js` | 给所有页面注入深浅色主题接线（幂等，构建时自动跑） |
| `verify-build.js` / `scan-links.js` / `check-file-protocol.js` | 构建产物完整性校验 |
| `verify-deploy.js` | 发布前把关：关键入口齐全、源文件不泄露 |
| `test-static-fallback.js` | 验证无 JS / 请求中 / 失败时卡片仍在 |
| `test-theme.js` | 验证三态主题切换、右键归零、过渡门控与 CSS 覆盖 |
| `test-live.js` | 部署后抓线上真实文件跑渲染，确认线上正常 |

## 白天 / 黑夜主题

全站（含博客）支持浅色与深色主题，按钮在导航栏社交图标旁。

| 操作 | 效果 |
| --- | --- |
| 单击 | light → dark → auto 三态循环 |
| 右键 | 直接回到 `auto`（跟随系统） |
| 自动记忆 | 存在 localStorage 的 `pf-theme` |

实现要点：

- `assets/css/theme.css`：靠 `data-theme` 属性切换配色。不重写 legacy
  `style.css`（约 290 处硬编码 `#fff`），而是覆盖真正影响观感的表面，
  并把 `--pf-ink` / `--pf-muted` / `--pf-border` / `--pf-surface`
  重新指向深色值，组件自动跟随。
- `assets/js/theme.js`：切换逻辑与按钮注入（注入到 `.list-share-2`）。
- **防闪烁**：每个页面 `<head>` 内有一段内联脚本，在首次绘制前就设好
  `data-theme`，避免先白后黑。
- **过渡门控**：`html.pf-theme-ready` 延迟 80ms 才加，保证首屏不播放动画，
  之后切换才有平滑过渡。
- 博客：`blog-source/scripts/theme-sync.js` 在门户与 Butterfly 之间双向
  同步主题键，并为暗色模式重写代码块配色（Butterfly 的 highlight 主题是
  构建期固定的，无法运行时切换）。`autoChangeMode` 已设为 `false`，
  避免按时间段强制切换与用户选择冲突。

改主题相关文件后跑 `node scripts/inject-theme.js` 重新接线；
`build-site.js` 每次构建也会自动执行一次。

## GitHub Actions

`.github/workflows/update_posts.yml` 在 `main` 分支相关路径变更（或手动
`workflow_dispatch`）时执行：

1. `npm ci`（`blog-source/package-lock.json` 已解除忽略并纳入版本控制）；
2. `node scripts/build-site.js`：
   - 把 `posts/` 同步进 `blog-source/source/_posts/`（**唯一文章源**）；
   - `npx hexo clean && npx hexo generate`（输出到 `blog-source/public/blog`）；
   - 把门户壳、三个板块、图库、`assets/`、`css/js/images/fonts` 组装进 `dist/`；
   - 从 `blog-source/db.json` 生成 `dist/blog-latest.json`；
3. `node scripts/verify-build.js` + `node scripts/scan-links.js` 做完整性校验；
4. `peaceiris/actions-gh-pages@v4` 把 `dist/` 推到 `gh-pages` 分支。

## Pages 源：gh-pages

Pages 源已从 `main` 切到 `gh-pages`（`Settings → Pages → Build and deployment →
Source` 选 **Deploy from a branch** → branch `gh-pages`、folder `/ (root)`）。
此前 Pages 同时发布 `main`，导致 `posts/*.md`、`blog-source/_config.yml`、
`scripts/build-site.js`、本文档这类源文件都能被直接下载。切到 `gh-pages` 后
线上只剩 `dist/` 的产物，实测确认：

| 路径 | 状态 |
| --- | --- |
| `/DEPLOYMENT.md` | **404**（已不再暴露） |
| `/scripts/build-site.js` | **404** |
| `/posts/coding/markdown-guide.md` | **404** |
| `/blog/index.html` | 200（正常） |
| `/apps/media-player/index.html` | 200（正常） |

随之完成：仓库根 `blog/` 镜像已删除，构建不再生成第二份副本；
`draft/` 加入 `.gitignore`（保留本地草稿与截图，不提交）。

每次构建都会先过 `verify-deploy.js`：检查 39 个关键入口存在、6 个不该发布的
文件确实不在、CNAME 存在且无 BOM、robots.txt / sitemap.xml 已发布、总文件数
合理，不通过就不发布。

随时可用 `node scripts/check-pages-source.js` 复查当前状态。

### 验证是否生效

- `https://llewellyn.top/` → 出现「从这里逛起」五个入口与「最新文章」；
- `/blog-latest.json` 返回 JSON；`/software/`、`/games/`、`/tools/`、`/gallery/` 返回列表页；
- `/robots.txt` 与 `/sitemap.xml` 返回 200（不再由 GitHub Pages 的软 404 顶替）；
- `/posts/...`、`/old/...` 之类的源文件路径应当 **404**（不再暴露源文件）。

## 自定义域名：llewellyn.top

仓库根 `CNAME` 的内容是 **`llewellyn.top`**（根域名），构建时会被复制进
`dist/CNAME` 一并发布。`build-site.js` 会检查文件头没有 UTF-8 BOM —— 有 BOM
会导致 GitHub Pages 静默忽略该域名，所以发现 BOM 会直接让构建失败。

### 必须先在 Cloudflare 配好 DNS

`llewellyn.top` 的 NS 是 `tate.ns.cloudflare.com` / `reza.ns.cloudflare.com`。
当前根域**没有可用的 A 记录、只有 IPv6**，`www` 也不存在，所以要先加记录：

| 类型 | 名称 | 内容 | 代理状态 |
| --- | --- | --- | --- |
| A | `@` | `185.199.108.153` | **DNS only（灰云）** |
| A | `@` | `185.199.109.153` | **DNS only（灰云）** |
| A | `@` | `185.199.110.153` | **DNS only（灰云）** |
| A | `@` | `185.199.111.153` | **DNS only（灰云）** |
| CNAME | `www` | `llewellyn12138.github.io` | DNS only（灰云） |

⚠️ **必须用灰云（DNS only）**：橙云会让 Cloudflare 代理并接管 TLS，
与 GitHub Pages 的证书签发冲突，容易出现 522/重定向循环。

### 然后在 GitHub 设置

`Settings → Pages → Custom domain` 填 `llewellyn.top`，保存后勾选
**Enforce HTTPS**（证书签发通常需要几分钟到几小时）。

### 顺带说明 old.llewellyn.top

`old.llewellyn.top` 仍由 Cloudflare 代理到旧站，与新域名互不影响，
可以保留也可以之后删掉那条 DNS 记录。

## 图床（imgbed.llewellyn.top）

站点上的图片托管在 **Llewellyn ImgHub**（sanyue_imghub，Vue SPA）。

| 用途 | 做法 |
| --- | --- |
| 博客配图 | 上传后在文章里直接写图床直链 |
| 图库页 | 把直链追加到 `gallery/manifest.json` 的 `items`，重新构建 |
| 上传 | 网页操作；或 `IMGHUB_TOKEN=<token> node scripts/upload-to-imgbed.js <文件>` |

图床的写入接口需要登录鉴权（匿名 `POST` 返回 401），所以自动化上传需要
token，**不要把 token 提交进仓库**。

图库页 `/gallery/` 会展示清单里的所有图片，支持点开大图与一键复制直链。

## 展示字体（标题）

全站标题（页面标题、板块标题、卡片标题、文章标题、分类标题）统一用
**Asfalto CN Grunge Narrow**：Asfalto 的字形加上中文，粗、窄，边缘刻意做旧
（grunge）。正文不参与，仍走系统 sans 栈（Roboto → PingFang / 微软雅黑）。

- 授权：SIL OFL 1.1，可商用，原文在 `fonts/asfalto-grunge/OFL.txt`；
  保留字体名是「素材集市社会体」，我们用的是派生名，不冲突。
- **发布的是子集**：完整 TTF 约 30 MB，单个 woff2 子集约 550 KB，覆盖站点里
  会出现在标题上的 511 个字符（含拉丁与标点）。标题里出现子集外的字不会报错，
  会回落到系统黑体——看起来会「不像同一套字」，重跑子集即可。
- 字重区间写成 `100 900` 是故意的：这套字体本身只有 800 一个字面，
  这样浏览器不会再合成伪粗体把做旧边缘糊平。
- 源文件（TTF / 预制的 common woff2）放在 `fonts/_src/`，已 gitignore，
  且 `build-site.js` 组装 `dist/` 时会剔除，不会发到线上。

重新生成子集：

```bash
node scripts/collect-display-chars.js > /tmp/font-chars.txt
python -m fontTools.subset fonts/_src/AsfaltoCN-GrungeNarrow.ttf \
  --text-file=/tmp/font-chars.txt --flavor=woff2 \
  --output-file=fonts/asfalto-grunge/asfalto-cn-grunge-narrow-subset.woff2 \
  --no-hinting --layout-features=kern
```

## 内容维护## 内容维护

| 想做的事 | 改哪里 |
| --- | --- |
| 写博客 | `posts/<分类>/<文件名>.md`（**只改这里**）；`blog-source/source/_posts/` 是自动同步的镜像，已 gitignore |
| 新增游戏 / 工具 | 页面放 `games/<name>/index.html` 或 `tools/<name>/index.html`，再在对应 `manifest.json` 的 `items` 加一条 |
| 新增小应用 | 小应用已并入软件库：直接登记到 `software/manifest.json`，不要再往 `apps/` 加页面 |
| 软件库 | 大文件传 GitHub Releases，`manifest.json` 里 `external: true` + Releases 链接；<10 MB 单文件放 `software/files/` |
| 改板块页外观 | `assets/css/platform.css` + `assets/js/registry.js`；板块 `index.html` 由 `node scripts/gen-sections.js` 重新生成 |
| 改导航 / 页脚 / 社交账号 | 只改 `scripts/site-chrome.js`，再跑 `node scripts/gen-sections.js && node scripts/gen-gallery.js && node scripts/gen-chrome.js`；不要手改各页 HTML，会被覆盖 |
| 图库加图 | 编辑 `gallery/manifest.json` 的 `items`，再跑 `node scripts/gen-gallery.js` |
| 改展示标题字体 | 字体在 `fonts/asfalto-grunge/`；重新裁子集看该目录 `README.md`，不要提交 30 MB 的源文件 |
| 换首页 banner | 改 `scripts/gen-banners.js` 里的配色重新生成（输出到 `images/`） |

`manifest.json` 字段：`name` / `description` / `link` / `image` / `icon` /
`tags[]` / `status`(`online`|`planned`) / `external` / `date`。

## 已修复的历史问题

- `public_dir` 从 `../blog` 改为 `public/blog`，配合 `root: /blog/`，与 `publish_dir` 对齐；
- 博客封面图复制到 `blog-source/source/images/`（含 `default.jpg`、`markdown-guide.jpg`），
  生成后落在 `/blog/images/...`，不再 404；
- `posts/ffmpeg/ffmpeg-guide.md` 的 `category:` 改为 `categories:` 并补 `cover`；
- `scaffolds/post.md` 的默认图改为实际存在的 `images/default.jpg`；
- 删除重复的 `blog-source/scripts/scripts/auto_category.js`；
- `player.html` 迁入 `apps/media-player/`，所有资源链接改为根绝对路径，
  `media.html` 的入口同步指向新位置。
