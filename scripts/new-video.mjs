import fs from "node:fs";
import path from "node:path";

const rawSlug = process.argv[2]?.trim();
if (!rawSlug) {
  console.error("用法: npm run new -- <video-slug>");
  console.error("示例: npm run new -- openwrt-vlan-iptv");
  process.exit(1);
}

const slug = rawSlug
  .toLowerCase()
  .replace(/[^a-z0-9-]+/g, "-")
  .replace(/^-+|-+$/g, "");

if (!slug) {
  console.error("无效的 slug，请使用英文小写字母、数字和短横线。");
  process.exit(1);
}

const destDir = path.resolve("src/content/videos");
const destFile = path.join(destDir, `${slug}.md`);

if (fs.existsSync(destFile)) {
  console.error(`文件已存在: ${destFile}`);
  process.exit(1);
}

// Compute current Beijing time (+08:00) ISO string
const now = new Date();
const shanghaiOffsetMs = 8 * 60 * 60 * 1000;
const shanghaiDate = new Date(now.getTime() + shanghaiOffsetMs)
  .toISOString()
  .slice(0, 19);
const dateStr = `${shanghaiDate}+08:00`;

const template = `---
title: "这里填写视频标题"
date: ${dateStr}
description: "一句话概括本期视频解决的核心问题与配套内容。"
series: "家庭网络排错" # 可选：家庭网络排错 | IPTV 实战 | 建站与工具 | 自建服务
seriesOrder: 1
youtubeId: "" # 填入 11 位 YouTube 视频 ID 后自动渲染播放器
duration: "" # 例如 "12:34"
# cover: "/images/covers/${slug}.jpg" # 可选；不填时若存在 youtubeId 将自动使用 YouTube 封面
tags: []
resources: []
#  - label: "配置文件与脚本"
#    url: "https://github.com/xiaoliangadmin/hugo-site"
#    type: "github" # github | download | doc | link
draft: true
---

这里开始编写本期视频的配套实战文档与命令步骤。

## 环境说明

- 设备：
- 系统版本：

## 核心步骤

\`\`\`bash
echo "hello netlabnote"
\`\`\`
`;

fs.mkdirSync(destDir, { recursive: true });
fs.writeFileSync(destFile, template, "utf8");
console.log(`已创建新期数草稿: src/content/videos/${slug}.md`);
