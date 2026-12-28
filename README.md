# 薛定谔的网络 · YouTube 配套视频中心

> 线上地址：<https://www.netlabnote.top>
> YouTube 频道：<https://www.youtube.com/@schroding-d>
> 源码仓库：<https://github.com/xiaoliangadmin/hugo-site>

本站点已从旧版 Hugo + Solitude 博客重构为基于 **Astro 5 + Tailwind CSS v4 + Expressive Code + Pagefind + Cloudflare Workers 静态资产** 的极简工程风 YouTube 视频配套中心。

> 旧版 Hugo 站点与历史文章已完整备份在 Git 分支 `archive/hugo-legacy`。

---

## 1. 目录结构

```text
.
├── astro.config.mjs           # Astro / Tailwind v4 / Expressive Code / Sitemap 配置
├── wrangler.jsonc             # Cloudflare Workers 静态资产配置（指向 ./dist）
├── scripts/
│   └── new-video.mjs          # 一键新建期数 Markdown 草稿
├── public/
│   ├── favicon.* / *.png      # 站点图标
│   └── images/                # 视频封面与正文配图（/images/...）
└── src/
    ├── config/site.ts         # 站点信息、YouTube 频道、Giscus、专题元数据
    ├── content.config.ts      # Zod 强类型内容 Schema
    ├── content/videos/        # 所有视频期数 Markdown 文档
    ├── components/            # 极简组件（Header、VideoCard、YouTubeEmbed、TOC、SearchModal 等）
    ├── layouts/BaseLayout.astro
    ├── pages/                 # 首页 / 视频详情 / 播放列表 / 关于 / RSS / 404
    ├── styles/global.css      # 浅深双色 Design Tokens 与排版规则
    └── utils/video.ts         # 视频查询、封面回退与专题分组工具
```

---

## 2. 常用命令

需要 Node.js 22+（见 `.nvmrc`）：

```bash
# 安装依赖
npm install

# 本地开发预览（http://localhost:4321）
npm run dev

# 类型与内容 Schema 校验
npm run check

# 生产构建 + 生成 Pagefind 中文全文搜索索引
npm run build

# 本地预览生产构建产物（可完整体验全文搜索）
npm run preview

# 新建一期视频文档草稿
npm run new -- my-video-slug
```

---

## 3. 发布一期新视频

1. 运行 `npm run new -- openwrt-vlan-note` 生成 `src/content/videos/openwrt-vlan-note.md`。
2. 填写 Front Matter：

```yaml
---
title: "视频标题"
date: 2026-12-28T18:00:00+08:00
description: "一句话摘要，用于卡片展示与 SEO。"
series: "家庭网络排错" # 家庭网络排错 | IPTV 实战 | 建站与工具 | 自建服务
seriesOrder: 3
youtubeId: "xxxxxxxxxxx" # 11 位 YouTube 视频 ID，填入即激活懒加载播放器
duration: "15:30"
cover: "/images/covers/xxx.jpg" # 可选；不填时自动读取 YouTube 高清封面
tags: ["OpenWrt", "VLAN"]
resources:
  - label: "配套脚本与配置"
    url: "https://github.com/xiaoliangadmin/hugo-site"
    type: "github" # github | download | doc | link
draft: false
---
```

3. 封面自动降级规则（永不破图）：
   - 优先使用 `cover`；
   - 未填 `cover` 但有 `youtubeId` 时，自动使用 `https://i.ytimg.com/vi/<youtubeId>/maxresdefault.jpg`（缺失时自动降级 `hqdefault.jpg`）；
   - 两者都未填时，渲染极简工程点阵排版封面。
4. 本地运行 `npm run check && npm run build` 确认无报错后，提交推送 `main` 分支即可自动上线。

---

## 4. Cloudflare Workers 后台一次性配置

从旧版 Hugo 迁移到新版 Astro 后，请在 Cloudflare 后台 **Workers & Pages → 本项目 → Settings → Builds & deployments** 中更新一次构建配置：

| 配置项 | 新值 | 旧值（替换） |
|---|---|---|
| **Build command** | `npm ci && npm run build` | `git submodule update --init --recursive && hugo --gc --minify` |
| **Deploy command** | `npx wrangler deploy`（保持不变） | `npx wrangler deploy` |
| **环境变量** | 新增 `NODE_VERSION = 22` | 删除 `HUGO_VERSION` |

---

## 5. 回溯旧版 Hugo 站点

旧版 Hugo 配置、主题与全部历史文章（含马拉松生活文与早期 4 期技术文档）均完整保留在本地分支 `archive/hugo-legacy`：

```bash
# 查看旧站分支历史
git log --oneline archive/hugo-legacy -n 10

# 查看某个旧文件
git show archive/hugo-legacy:content/posts/iptv-unicast-r5s.md
```
