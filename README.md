# riichi-score-miniapp

日本立直麻将番符与打点计算器。当前仓库已经同时包含：

- 一套可直接部署的 PWA 网页版
- 早期的微信原生小程序代码

## 已实现

- 手牌点选（暗手）
- 副露录入（吃/碰/明杠/暗杠）
- 和牌条件录入（自摸/荣和、场风/自风、立直/一发）
- 宝牌/里宝/赤宝输入
- 自动计算：役种、番数、符数、打点、符明细
- 本地历史记录（最多 50 条）
- PWA 安装与离线缓存

## 推荐打开方式

如果只是自己和朋友使用，优先使用 PWA。

### 本地预览 PWA

在项目目录启动一个静态文件服务，例如：

```bash
cd /home/tyh/workspace/riichi-score-miniapp
python3 -m http.server 4173
```

然后在浏览器里打开：

```text
http://localhost:4173
```

手机和同一局域网设备访问时，可把 `localhost` 换成你电脑的局域网 IP。

### 部署 PWA

这个项目是纯静态站点，直接把下面这些文件和目录部署到任意静态托管即可：

- `index.html`
- `pwa.css`
- `pwa-app.js`
- `manifest.webmanifest`
- `sw.js`
- `assets/`
- `web/`

常见的托管方式：

- Cloudflare Pages
- Netlify
- Vercel
- GitHub Pages

## 打开方式

下面这部分是旧的小程序导入方式，仅在你还想继续维护微信版时使用。

1. 打开微信开发者工具。
2. 导入目录：`/home/tyh/workspace/riichi-score-miniapp`
3. AppID 可先使用游客模式（`touristappid`）。

## 说明

- 首版固定规则：雀魂常用预设（开食断、赤宝3、数え役满）。
- 当前引擎已覆盖常用役种与部分役满（含国士、九莲、四暗刻）。
- 算法测试脚本位于 `tests/engine.test.js`。
- 浏览器端引擎 bundle 生成脚本位于 `scripts/build-browser-bundle.mjs`。
