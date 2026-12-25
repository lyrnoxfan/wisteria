<div align="center">

# 藤 · Wisteria

一棵挂在网上的日本紫藤 — 纯视觉动态场景

[![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-f7df1e?logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
[![Canvas 2D](https://img.shields.io/badge/Render-Canvas%202D-2f6fed)](https://developer.mozilla.org/docs/Web/API/Canvas_API)
[![Cloudflare Workers](https://img.shields.io/badge/Deploy-Cloudflare%20Workers-f38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8)](https://web.dev/progressive-web-apps/)

</div>

---

## 简介

藤是一个运行在浏览器里的纯视觉动态场景：没有菜单，也没有说明文字，只有一棵日本紫藤、风、昼夜变化、往来停驻的鸟，以及偶尔在树下驻足的行人。它由原生 JavaScript 与 Canvas 2D 绘制，无框架、无构建步骤，构建产物即 `site/` 下的静态文件。天空与光线跟随访问者的本地时间流动，声音由 Web Audio 实时合成，也支持以 PWA 形式安装到桌面或手机全屏显示。

## ✨ 功能特性

- **三种花色**：紫藤、白藤、粉藤，可用 `?fuji=violet|white|pink` 指定，默认按权重随机。
- **花串物理**：花穗以真实枝条锚点做链式物理，阵风时成串摆动；点击或拖动可拨开花串、打落花瓣。
- **花瓣系统**：花瓣在空中翻转受风，落地后短暂堆积，行人经过会将其踢起。
- **鸟类生态**：梅鸟停枝、转头、跳枝、啄花、鸣叫；燕子掠过，远处有鸟群，黄昏有归鸦，地面有跳动的麻雀。
- **行人精灵**：Muse 行人从画面一侧走来，在树下减速、抬头停住再离开，走姿与抬头姿势交叉淡化。
- **时间驱动环境**：本地时间驱动天空、月相、星星、霞带、薄雾、树影与夜间地灯。
- **实时音频**：Web Audio 合成双声道风声、叶声、脚步、振翅、拨花沙沙，以及树莺、梅鸟、麻雀、燕子、乌鸦、猫头鹰与远寺钟；首次触摸后解锁。
- **可访问与可调试**：`prefers-reduced-motion` 下变为静止插画；URL 支持 `?hour=12&seed=7` 用于截图与调试。
- **轻量控制**：鼠标移到右上角或轻触画面显示按钮，键盘 `Space` 暂停、`M` 静音；减少动态模式下可手动继续播放。暂停或切到后台时同步挂起声音，`?mute` 可静音启动。
- **弱网回退**：优先加载树和选定花色，行人素材随后加载；个别花串或行人图片缺失时仍可欣赏场景，树图加载失败时可点击重试。

## 🧱 技术栈 / 架构

- **语言**：原生 JavaScript（ES Modules），无第三方运行时依赖。
- **渲染**：Canvas 2D，按设备像素比（DPR）自适应，单屏画布预算约 400 万像素；动态画质切换保留花串、花瓣、鸟与行人的状态。静态模式直接绘制盛放的紫藤。
- **音频**：Web Audio API 实时合成，分 `engine`（引擎）、`ambience`（环境）、`voices`（各类声源）三层。
- **工程形态**：纯静态站点（`site/`），零构建；用 `wrangler` 部署为 Cloudflare Workers 静态资源。
- **站点能力**：`manifest.webmanifest` 支持 PWA 全屏安装，`_headers` 与 `404.html` 提供安全头与回退页。

## 🚀 快速开始 / 本地预览

项目本身无需编译，直接以静态服务器托管 `site/` 即可：

```bash
# 方式一：Python 静态服务器
cd site
python3 -m http.server 8080

# 方式二：使用 package.json 脚本
npm run preview
```

然后打开 <http://localhost:8080/>。可用 `?hour=21&fuji=white&seed=7` 查看夜晚白藤。

## 📦 构建与部署

静态资源无需构建步骤。使用 Cloudflare Workers 静态资源部署：

```bash
npm install          # 安装 wrangler 开发依赖
npm run check        # 检查 JavaScript 语法、预载资源、三种花色和 PWA 图标
npm test             # 运行核心逻辑、布局和场景物理回归测试
npm run smoke        # 使用本机临时端口检查关键路由（需要 Python 3）
npm run dev          # 本地 wrangler dev 预览
npm run deploy       # wrangler deploy 上线
```

推送到 `main` 后，`.github/workflows/deploy.yml` 会先执行检查、核心测试和静态 smoke，再使用 `wrangler.toml` 的 `home` Worker Workers Static Assets 部署。需要在仓库中配置 `CLOUDFLARE_API_TOKEN` 与 `CLOUDFLARE_ACCOUNT_ID` secrets。`deploy/home-worker.js` 仅保留为固定 SHA 的应急回滚入口，不参与默认生产发布。

## 📂 目录结构

```
.
├── site/                 # 站点根目录（部署产物）
│   ├── index.html        # 极简页面壳，挂载 <canvas>
│   ├── js/               # 核心逻辑：view / env / audio / data / lib
│   ├── img/              # 树、花穗、行人姿势、PWA 图标与分享图
│   └── manifest.webmanifest / _headers / 404.html
├── deploy/home-worker.js # 线上 home Worker 的固定提交入口
├── assets/               # 素材生成中间文件
├── .github/workflows/    # 部署工作流
├── package.json          # 脚本与 wrangler 依赖
└── wrangler.toml         # Cloudflare Workers 静态资源配置
```

## 📄 许可与致谢

- 本仓库未附带独立的 `LICENSE` 许可证文件，使用前请与作者确认授权方式。
- 项目素材（树体、花穗、行人姿势图、PWA 图标等）随仓库自带，行人精灵素材名为 Muse。
- 线上站点：<https://lyrnox.com/>
