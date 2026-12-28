export const SITE = {
  title: "薛定谔的网络",
  shortTitle: "NetLabNote",
  url: "https://www.netlabnote.top",
  description: "硬核家庭网络排错、OpenWrt、IPTV 与自建服务实战视频配套文档。",
  author: "薛定谔的网络",
  locale: "zh-CN",
  youtubeChannelUrl: "https://www.youtube.com/@schroding-d",
  youtubeCanonicalUrl: "https://www.youtube.com/channel/UCjow55jRpOnAPe8fKCq98jA",
  youtubeHandle: "@schroding-d",
  githubUrl: "https://github.com/xiaoliangadmin",
  githubRepoUrl: "https://github.com/xiaoliangadmin/hugo-site",
  rssUrl: "/rss.xml",
} as const;

export const GISCUS = {
  repo: "xiaoliangadmin/hugo-site",
  repoId: "R_kgDOV3PsXg",
  category: "Announcements",
  categoryId: "DIC_kwDOV3PsXs4DLson",
} as const;

export const SERIES_LIST = [
  "家庭网络排错",
  "IPTV 实战",
  "建站与工具",
  "自建服务",
] as const;

export type SeriesName = (typeof SERIES_LIST)[number];

export const SERIES_META: Record<
  SeriesName,
  { description: string; order: number }
> = {
  "家庭网络排错": {
    description: "从抓包现象到协议原理，定位丢包、延迟、CGNAT、QoS 与 MTU 黑洞。",
    order: 1,
  },
  "IPTV 实战": {
    description: "光猫桥接、VLAN 抓包分析、AI 提取频道表与多端稳定播放方案。",
    order: 2,
  },
  "建站与工具": {
    description: "零成本静态站点部署、自动化工作流与实用效率工具。",
    order: 3,
  },
  "自建服务": {
    description: "家庭服务端容器编排、备份策略与稳定运维实践。",
    order: 4,
  },
};
