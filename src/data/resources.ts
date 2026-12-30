export type ResourceCategory = "command" | "prompt" | "tool" | "doc";

export interface ResourceItem {
  id: string;
  title: string;
  category: ResourceCategory;
  summary: string;
  episodeSlug: string;
  episodeTitle: string;
  copyText?: string;
  url?: string;
  tags: string[];
}

export const RESOURCE_CATEGORIES: Array<{
  key: "all" | ResourceCategory;
  label: string;
}> = [
  { key: "all", label: "全部" },
  { key: "command", label: "排障命令" },
  { key: "prompt", label: "AI 提示词" },
  { key: "tool", label: "开源工具" },
  { key: "doc", label: "技术规范" },
];

export const RESOURCE_CATEGORY_LABEL: Record<ResourceCategory, string> = {
  command: "排障命令",
  prompt: "AI 提示词",
  tool: "开源工具",
  doc: "技术规范",
};

export const CURATED_RESOURCES: ResourceItem[] = [
  {
    id: "cgnat-check",
    title: "OpenWrt CGNAT 一键对比命令",
    category: "command",
    summary: "3 秒对比 WAN 口真实 IP 与对外公网 IP，判断是否被圈进 100.64/10 大内网。",
    episodeSlug: "cgnat-qos-bufferbloat",
    episodeTitle: "CGNAT、QoS 与 Bufferbloat 排障指南",
    copyText: `echo "WAN口实际IP: $(ip -4 addr show dev pppoe-wan | awk '/inet /{print $2}')"\necho "对外公网IP:  $(curl -4s https://ip.sb)"`,
    tags: ["OpenWrt", "CGNAT", "SSH"],
  },
  {
    id: "mtu-pmtud-test",
    title: "MTU / PMTUD 路径黑洞 10 秒自测命令",
    category: "command",
    summary: "覆盖 Windows / macOS / Linux 三端的不分片 ping 命令，快速判定 PPPoE 净宽 1492。",
    episodeSlug: "mtu-pmtud-blackhole-mss-clamping",
    episodeTitle: "MTU 路径黑洞与 MSS 钳制排查实战",
    copyText: `# Windows\nping -f -l 1464 223.5.5.5\n\n# macOS（注意：Mac 的 -f 是洪水压测，用 -D 代替）\nping -D -s 1464 223.5.5.5\n\n# Linux\nping -M do -s 1464 223.5.5.5`,
    tags: ["MTU", "PPPoE", "PMTUD"],
  },
  {
    id: "wireshark-iptv-filters",
    title: "Wireshark IPTV 3 条核心过滤口令",
    category: "command",
    summary: "从数万个抓包数据中 1 秒筛出组播 IP、视频流端口与开机明文频道表。",
    episodeSlug: "iptv-packet-capture-beginner-ai-guide",
    episodeTitle: "纯小白 IPTV 抓包保姆级教程",
    copyText: `# 1. 查看所有 239.x.x.x 组播加组/退组记录\nigmp\n\n# 2. 确认实际视频流端口与外层 rtp / udp 协议\nudp\n\n# 3. 捞出机顶盒开机明文频道表请求\nhttp`,
    tags: ["Wireshark", "IPTV", "抓包"],
  },
  {
    id: "immortalwrt-tcpdump",
    title: "ImmortalWrt 透明网桥 tcpdump 无损录像",
    category: "command",
    summary: "配合新建的无协议透明网桥 br-iptv，SSH 一行命令录制完整机顶盒冷重启抓包。",
    episodeSlug: "iptv-packet-capture-beginner-ai-guide",
    episodeTitle: "纯小白 IPTV 抓包保姆级教程",
    copyText: `tcpdump -i br-iptv -w /tmp/iptv.pcap`,
    tags: ["ImmortalWrt", "tcpdump", "IPTV"],
  },
  {
    id: "iperf3-fake-gigabit",
    title: "5 分钟「假千兆」iPerf3 内网基准压测",
    category: "command",
    summary: "先用两台有线设备实测局域网上下行上限，排除缺芯 94M 网线与旧交换机瓶颈。",
    episodeSlug: "fake-gigabit-speedtest-tcp-guide",
    episodeTitle: "「假千兆」4 层真相与排障工具箱",
    copyText: `# 1. 服务端（NAS 或有线电脑，放行 TCP 5201）\niperf3 -s\n\n# 2. 客户端测上行（客户端 → 服务端）\niperf3 -c 192.168.2.1 -t 10\n\n# 3. 客户端反向测下行（服务端 → 客户端）\niperf3 -c 192.168.2.1 -t 10 -R`,
    tags: ["iPerf3", "千兆宽带", "排障"],
  },
  {
    id: "ont-backup-template",
    title: "光猫更换前 6 项核心参数备份模板",
    category: "command",
    summary: "拔光纤前必录的协议类型、LOID、SN、MAC、VLAN 与光功率基线脱敏模板。",
    episodeSlug: "ont-auth-omci-guide",
    episodeTitle: "2.5G 光猫与 SFP 猫棒底层鉴权与备份清单",
    copyText: `[原光猫备份模板 · 请替换为自家实测值]\n1. 光纤接入协议类型：XG-PON              （EPON / GPON / 10G-EPON / XG-PON）\n2. LOID 与配套 Password：GZ12345678 / ****  （宽带逻辑编号与省份注册口令）\n3. 完整 SN 序列号：HWTC1A2B3C4D           （区分大小写，注意前 4 位厂商 OUI）\n4. 光猫 MAC 地址：AA:BB:CC:11:22:33       （部分省份强绑定终端网卡指纹）\n5. VLAN ID 与辅助参数：上网 41 / IPTV 43  （顺手记下 PPPoE 账密与原固件版本）\n6. 换前接收光功率基线：-18.6 dBm          （用于新设备接入后对比物理光衰）`,
    tags: ["光猫", "LOID", "OMCI"],
  },
  {
    id: "iptv-ai-prompt",
    title: "Antigravity AI 一键解析 iptv.pcap 提示词",
    category: "prompt",
    summary: "自动识别 rtp/udp 协议前缀、交叉配对频道表、剔除鉴权信息并导出标准 m3u 文件。",
    episodeSlug: "iptv-packet-capture-beginner-ai-guide",
    episodeTitle: "纯小白 IPTV 抓包保姆级教程",
    copyText: `帮我分析目录下的这个 iptv.pcap，提取里面的组播地址、端口、rtp 或 udp 协议以及开机频道表，剔除我的账号和鉴权信息，直接整理成 m3u 文件。`,
    tags: ["Antigravity", "IPTV", "m3u"],
  },
  {
    id: "wifi-ai-agent-prompt",
    title: "AI Agent 自动诊断全屋 Wi-Fi 完整提示词",
    category: "prompt",
    summary: "读取 wifi-optimizer SKILL.md 规范，只读采样信道/SNR/DFS/MTU 并输出分级优化报告。",
    episodeSlug: "fake-gigabit-speedtest-tcp-guide",
    episodeTitle: "「假千兆」4 层真相与排障工具箱",
    copyText: `请先读取这份开源无线诊断规范文档：\nhttps://raw.githubusercontent.com/zemul/wifi-optimizer/main/SKILL.md\n\n然后严格按照 SKILL.md 里的步骤，只读采集我本机当前的 Wi-Fi 接口信息、周边信道干扰（BSSID 扫描）、网关 ping 延迟与丢包、大包测试、MTU 与代理状态（不要私自修改我的系统或路由器配置）。\n\n最后用中文输出一份结构化诊断报告，包含：\n1. 关键证据总表（信号/SNR、信道/频宽、是否 DFS、网关延迟抖动、丢包率、实测吞吐、代理是否接管）；\n2. 定位出的核心隐患（例如：同频/160MHz 强邻居干扰、MTU 异常、AWDL/隔空播放周期离频、缓冲区膨胀等）；\n3. 按「零风险 → 路由器后台手动调整 → 可选改动」排序的优化清单，并提前说明每一项的副作用与回滚方式。`,
    tags: ["Wi-Fi", "Agent", "诊断"],
  },
  {
    id: "openwrt-mss-check",
    title: "OpenWrt MSS 钳制生效核验与开启命令",
    category: "command",
    summary: "通过 uci 与 nftables 核验 fw4 转发链上是否真正挂上了 maxseg size set rt mtu。",
    episodeSlug: "mtu-pmtud-blackhole-mss-clamping",
    episodeTitle: "MTU 路径黑洞与 MSS 钳制排查实战",
    copyText: `# 查看防火墙区域是否打开 mtu_fix\nuci show firewall | grep mtu_fix\n\n# 查看 nftables 转发链上的 MSS 钳制动作\nnft list chain inet fw4 mangle_forward`,
    tags: ["OpenWrt", "nftables", "MSS"],
  },
  {
    id: "tcp-bbr-enable",
    title: "Linux / 软路由一键开启 Google TCP BBR",
    category: "command",
    summary: "在高延迟、轻度丢包的跨网长连接场景下，显著改善单线程 TCP 下载吞吐。",
    episodeSlug: "fake-gigabit-speedtest-tcp-guide",
    episodeTitle: "「假千兆」4 层真相与排障工具箱",
    copyText: `# 查看当前拥塞控制算法\nsysctl net.ipv4.tcp_congestion_control\n\n# 写入 /etc/sysctl.conf 持久化开启 fq + bbr\necho "net.core.default_qdisc=fq" | sudo tee -a /etc/sysctl.conf\necho "net.ipv4.tcp_congestion_control=bbr" | sudo tee -a /etc/sysctl.conf\nsudo sysctl -p`,
    tags: ["Linux", "BBR", "TCP"],
  },
  {
    id: "mtr-diagnostic-cmd",
    title: "跨平台 50 包 MTR 晚高峰丢包诊断命令",
    category: "command",
    summary: "区分中间跳限速假警报、第 1 跳自家 Bufferbloat 与运营商出口真实拥塞。",
    episodeSlug: "cgnat-qos-bufferbloat",
    episodeTitle: "CGNAT、QoS 与 Bufferbloat 排障指南",
    copyText: `# macOS（ICMP 标准汇总）\nsudo mtr -n -r -c 50 1.1.1.1\n\n# macOS（TCP 443 探测，绕开 ICMP 限速）\nsudo mtr -n -r -c 50 -T -P 443 1.1.1.1\n\n# Linux\nmtr -n -r -w -z -b -c 50 1.1.1.1`,
    tags: ["MTR", "丢包", "晚高峰"],
  },
  {
    id: "tool-wifi-optimizer",
    title: "zemul/wifi-optimizer 无线诊断 Skill",
    category: "tool",
    summary: "配合 AI Agent 只读采集无线网络信道、延迟与 MTU 指标的开源诊断规范仓库。",
    episodeSlug: "fake-gigabit-speedtest-tcp-guide",
    episodeTitle: "「假千兆」4 层真相与排障工具箱",
    url: "https://github.com/zemul/wifi-optimizer",
    tags: ["GitHub", "Skill", "Wi-Fi"],
  },
  {
    id: "tool-iperf3",
    title: "iPerf3 官方跨平台吞吐压测工具",
    category: "tool",
    summary: "验证千兆 / 2.5G 局域网真实 TCP 带宽与链路硬件健康度的行业标准工具。",
    episodeSlug: "fake-gigabit-speedtest-tcp-guide",
    episodeTitle: "「假千兆」4 层真相与排障工具箱",
    url: "https://iperf.fr/iperf-download.php",
    tags: ["工具", "压测", "内网"],
  },
  {
    id: "doc-rfc-6349",
    title: "IETF RFC 6349：真实 TCP 吞吐量测试规范",
    category: "doc",
    summary: "定义如何基于 BDP 与基线 RTT 科学评估一条广域网链路的真实 TCP 承载能力。",
    episodeSlug: "fake-gigabit-speedtest-tcp-guide",
    episodeTitle: "「假千兆」4 层真相与排障工具箱",
    url: "https://www.rfc-editor.org/rfc/rfc6349",
    tags: ["RFC", "TCP", "标准"],
  },
  {
    id: "doc-itu-g984-3",
    title: "ITU-T G.984.3：GPON O1–O5 激活状态机",
    category: "doc",
    summary: "详解光猫注册卡 20% / 30% / 40% 对应的 O1–O5 底层握手流程与 AES-128 加密。",
    episodeSlug: "ont-auth-omci-guide",
    episodeTitle: "2.5G 光猫与 SFP 猫棒底层鉴权与备份清单",
    url: "https://www.itu.int/rec/T-REC-G.984.3",
    tags: ["ITU-T", "GPON", "OMCI"],
  },
  {
    id: "doc-itu-g988",
    title: "ITU-T G.988：OMCI 管理与控制接口规范",
    category: "doc",
    summary: "机房 OLT 下发配置、管控光猫 VLAN/业务模板与私有 ME 兼容性的权威协议文档。",
    episodeSlug: "ont-auth-omci-guide",
    episodeTitle: "2.5G 光猫与 SFP 猫棒底层鉴权与备份清单",
    url: "https://www.itu.int/rec/T-REC-G.988",
    tags: ["ITU-T", "OMCI", "光猫"],
  },
];
