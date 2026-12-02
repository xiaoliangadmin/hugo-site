---
title: "从抓包开始，把 IPTV 做成一条订阅地址,支持直播及7天回看：零基础实操指南"
date: 2026-12-02T06:50:00+08:00
draft: false
slug: "iptv-gateway-one-subscription"
description: "不假设你会 OpenWrt。从为什么要抓包、抓什么、怎么看，到专网口、策略路由、token 续期、组播转单播，每一步都有验证命令和失败对照。"
summary: "IPTV 只能在客厅那台电视上看？这套流程拆成 8 步，每步一条验证命令，照着做就能把直播、回看、节目单收成一条 m3u。"
categories: ["tech"]
tags: ["IPTV", "OpenWrt", "抓包", "家庭网络", "教程"]
ShowToc: true
TocOpen: true
comments: true
cover:
  image: "/images/covers/iptv-gateway.jpg"
  alt: "家庭网络里 IPTV 专线与内网共用一台软路由的示意图"
  relative: false
---

先把结论说清楚：这套东西不是"破解机顶盒"，而是让**你自己的软路由，用你自己家机顶盒的身份**，去运营商那里要一个专网地址和一段会话，然后把直播、回看、节目单重新包装成一条标准 m3u。

它解决的问题很具体：

- 机顶盒只能接在客厅那台电视上，卧室、书房、手机、平板想看就得再加盒子或者拉线；
- 回看只能在那台盒子上点，7 天，换台设备就没有；
- 家里换了软路由，机顶盒插光猫还能用，插路由器就不行了；
- 节目单永远对不上，频道名和实际内容打架。

我一开始也以为难点是"写个服务"，真正做完才发现难点全在前面：**怎么让软路由在运营商那里"像那个盒子"，怎么让专网流量只走专网，怎么让会话在四小时后自己续上。** 这三件事，一件都不能跳。

这篇按顺序拆成 8 步，每一步都给你一条验证命令和一个"失败时看什么"。你不需要有 OpenWrt 经验，但需要愿意照着敲命令、看输出。

本文以移动系 IPTV 为例（鉴权域名形如 `*.loginauth.gitv.tv`）。电信、联通的接口和域名不一样，但**步骤顺序完全一样**：抓包拿身份、专网口、策略路由、换 token、组播转单播、出列表。你只需要把本文里的域名和地址换成自己抓到的。

## 一、开始之前，先确认三件事

不适合所有人的东西，先说清楚：

| 适合 | 不适合 |
|---|---|
| 家里宽带带 IPTV 业务，机顶盒能正常看 | 宽带没有 IPTV 业务，或已经退订 |
| 有一台至少 3 个网口的软路由（x86、R5S、R4S 都行） | 只有一个网口的小主机，或不想动机器 |
| 愿意花 1～2 小时，能接受中途断网几分钟 | 想要"一键脚本、点一下就好" |

还需要准备：

- 机顶盒背面照片（MAC、STBID 通常印在标签上）；
- 一条能插在软路由上的网线，和一个空闲网口；
- 手机热点或另一条能上网的线路，防止把家里网调断之后没法查资料；
- 软路由的 SSH 权限，系统是 OpenWrt / ImmortalWrt 均可；
- 装好 Docker（ImmortalWrt 的软件源里就有，后面第 3 步要用）。

**动手前先备份**，这一步能救命：

```sh
uci export network > /root/network.bak
cp /etc/config/network /root/network.bak.raw
```

后面任何一步把网络改坏了，把这两个文件覆盖回去、重启网络就能恢复。

## 二、先看懂三个"身份"

运营商的 IPTV 不是"插上就能用"，它同时认三样东西。理解这张表，后面所有报错都能对上号：

| 身份 | 运营商怎么认 | 你从哪拿到 |
|---|---|---|
| 网络身份 | DHCP 请求里的 `option60` + `hostname`，通过才给专网地址 | 抓机顶盒的 DHCP 包 |
| 设备身份 | MAC 地址、完整 STBID | 盒子标签 + 抓包 |
| 会话身份 | `portal` + `access_token`，有效期 14399 秒（约 4 小时） | 鉴权接口，服务自动取 |

顺序不能乱：**先证明能拿到专网地址，再证明能拿到 token，最后才是出列表。** 跳过任何一步，后面都会以很奇怪的方式失败，比如"能看直播但没有节目单""重启就好、过几小时又坏"。

本文里的方括号都是占位符，你要换成自己的值：

```text
[STB_MAC]        盒子 MAC，冒号分隔，如 aa:bb:cc:dd:ee:ff
[MAC12]          MAC 去掉冒号、转大写后的 12 位
[STBID]          完整 STBID，盒子标签上那串
[OPTION60_HEX]   DHCP option60 的 61 字节，转成连续十六进制
[IPTV_SRC_IP]    专网口拿到的地址
[IPTV_GATEWAY]   专网网关
[AUTH_HOST_IP]   鉴权域名解析出来的 IP
[PORTAL]         每次鉴权随机分配的 portal，形如 111.21.x.x:33200
[宽带账号]        鉴权返回体里的 pppoeuser
```

## 三、第 0 步：抓包，把"身份"取下来

### 3.1 为什么第一步是抓包

有三个值只存在于机顶盒自己发出的报文里，运营商不会告诉你，网上也搜不到：

1. **option60**：61 字节的厂商字符串，相当于"我是这个型号的盒子"；
2. **hostname**：DHCP 里的主机名，很多省份要求填**完整 STBID**；
3. **盒子的 MAC**：鉴权 URL 里要用它去掉冒号后的 12 位。

这三个值错一个，DHCP 就沉默——不给地址，也不报错。所以先抓包，不要先配。

### 3.2 抓 DHCP：把盒子插到空闲网口

最简单的方法，不需要镜像交换机，也不需要网桥：

1. 光猫的 IPTV 口先不动，机顶盒从光猫上拔下来；
2. 把机顶盒插到软路由的**任意空闲网口**，比如 `eth4`，这个口不要加进任何网桥；
3. 在路由器上抓这个口，然后给机顶盒断电再上电。

```sh
# 路由器上执行，eth4 换成你插盒子的口
tcpdump -i eth4 -n -s 0 -vv 'udp port 67 or udp port 68'
```

因为盒子拿不到上游回应，它会不停重发 Discover，正好多抓几轮。你会看到类似这样的输出（字段是示意，值是你的）：

```text
IP 0.0.0.0.68 > 255.255.255.255.67: BOOTP/DHCP, Request from [STB_MAC]
  DHCP-Message Option 53, length 1: Discover
  Client-ID Option 61, length 7: ...
  Hostname Option 12, length 32: "[STBID]"
  Vendor-Class Option 60, length 61: "..."
```

要抄的就三样：

| 从包里看 | 抄成什么 | 用在哪 |
|---|---|---|
| `Request from` 后面的 MAC | [STB_MAC] | 配置文件 `mac` |
| `Hostname Option 12` | [STBID] | DHCP 的 `hostname` |
| `Vendor-Class Option 60` | 61 字节的十六进制 | DHCP 的 `sendopts` |

Option 60 在路由器终端里可能显示成乱码或截断，**要完整值就把 pcap 拉到电脑上用 Wireshark 看**：

```sh
# 在路由器上先存文件
tcpdump -i eth4 -n -s 0 -w /tmp/dhcp.pcap 'udp port 67 or udp port 68'
# 在 Mac/Windows 上取回
scp root@192.168.2.1:/tmp/dhcp.pcap ~/Desktop/
```

Wireshark 打开后过滤 `dhcp`，展开 `Dynamic Host Configuration Protocol` → `Option 60`，把字节按十六进制复制出来（右键字段，Copy → 选 Hex 形式，不同版本菜单措辞略有差别）。61 字节应该是 **122 个十六进制字符**，不能有空格和冒号。

> 有的省份 option60 只在 Request 里出现，不在 Discover 里。多等几轮，两种报文都看一眼。

### 3.3 抓鉴权：抓自己发出的包

DHCP 只需要盒子单向发出的请求，所以上面那招够用。鉴权不一样，需要看到服务端的返回。**但你不需要抓盒子的流量**——等第 2 步专网通了之后，让路由器自己发同样的请求，抓 `eth3` 的出向包就行。

先在另一个窗口开抓：

```sh
tcpdump -i eth3 -n -A -s 0 -l 'tcp port 80' \
  | grep --line-buffered -E 'GET /itv|access_token|expires_in|epgurl'
```

然后触发一次鉴权（第 3 步部署完服务后，重启容器或等它自己续期）。你会依次看到两段：

```text
GET /itv/authenticationurl/[MAC12]/ygyhclient?... HTTP/1.1
Host: [省份].loginauth.gitv.tv
...
{"epgurl":"http://[PORTAL]/EPG/jsp/AuthenticationURL?Action=Login&..."}
```

```text
GET /itv/encrytoken/[PORTAL]/ygyhclient/[MAC12]/... HTTP/1.1
...
{"access_token":"[32 位]","refresh_token":"...","expires_in":"14399",
 "pppoeuser":"[宽带账号]","areaid":"..."}
```

从这两段里要读出的三件事：

- **portal 是从 `epgurl` 里拆出来的**，每次都不一样，不能写死；
- **`access_token` 只活 14399 秒**，所以必须有东西定时换；
- **返回体里的 `pppoeuser` 就是你的宽带账号**，抓包文件因此是敏感文件，别外传。

还有一个极易踩的坑：抓包里能看到另一个接口返回 `EncryToken`，也是 32 位大写 hex，长得特别像令牌。**它不是 `access_token`**，拿它去请求播放必然得到：

```text
ERR- 157031001: Find session failed
```

记住一条：只认 `encrytoken` 接口返回的 `access_token`，而且它和 portal 是**成对**的。换了 portal，旧 token 立刻作废。

### 3.4 抓不到怎么办

先分清是哪种"抓不到"：

| 现象 | 原因 | 处理 |
|---|---|---|
| 盒子插自己网口，只看到它发，没有回 | 正常，请求根本没到光猫 | 不需要回复，配置后由路由器自己去要 |
| 想看盒子完整的直播/频道列表请求 | 单播流量不经过路由器 | 需要镜像交换机，或临时把两个口桥接；不是必需 |
| `eth3` 上抓不到组播包 | 驱动卸载路径绕过抓包 | 正常，用第 4 步的 `curl` 验证 |
| 看到的是 TLS 而不是明文 | 你的省份用了 HTTPS | 只能看域名和 SNI，参数得从盒子文件或 App 里找 |

抓完把 pcap 删掉，或者放进 `.gitignore`。这里面有 MAC、STBID、宽带账号，发到群里等于把线路送人。

```sh
rm -f /tmp/*.pcap ~/Desktop/*.pcap
```

## 四、第 1 步：给软路由一个专网身份

目标：新建一个只跑 IPTV 的接口，**不动原来的 wan 和 lan**。下面以 `eth3` 为例。

```sh
uci set network.IPTV=interface
uci set network.IPTV.proto='dhcp'
uci set network.IPTV.device='eth3'
uci set network.IPTV.hostname='[STBID]'          # 完整 STBID，不能简写
uci set network.IPTV.defaultroute='0'            # 关键：不抢默认路由
uci set network.IPTV.peerdns='0'                 # 关键：不用专网 DNS
uci add_list network.IPTV.sendopts='0x3c:[OPTION60_HEX]'
uci commit network
/etc/init.d/network reload
```

两个必踩的坑，提前说：

**坑 1：`hostname` 必须写完整 STBID。** 写成 `OpenWrt` 或者写短了，DHCP 一声不吭，拿不到地址。

**坑 2：`defaultroute` 必须是 0。** 不设的话，DHCP 会把专网网关塞成默认路由，家里宽带当场断，而且后面所有排查都会被这张错路由带偏。

检查点：

```sh
ip -4 -br addr show eth3
```

通过标准：`eth3` 是 `UP`，并且有一个形如 `100.x.x.x/21` 的地址。没有地址就回到第 0 步，核对 option60 和 hostname。

> 为什么不是 `192.168`？因为这是运营商专网地址段，每个省不同。看到 `100.` 开头就对了。

网关从哪来？配置好之后回抓一次自己的 DHCP 交互，Offer 里的 `Router Option 3` 就是它：

```sh
tcpdump -i eth3 -n -vv 'udp port 67 or udp port 68'
# Router Option 3, length 4: [IPTV_GATEWAY]
```

把它填进下一步的 `via` 后面。

## 五、第 2 步：策略路由（全篇最大的坑）

拿到地址只是第一步。直接 `curl` 专网地址，大概率不通。很多人以为运营商封了，其实是路由写错了。

### 5.1 错误写法：只写网段，不写网关

```sh
ip route add 111.20.0.0/16 dev eth3        # 错
```

内核会把 `111.20.0.0/16` 当成 `eth3` 上的**直连网段**，于是发 ARP 找下一跳：

```text
ARP, Request who-has 111.20.43.8 tell [IPTV_SRC_IP]
```

可对面根本不在这个二层，没人应答，包就死在这一步。看起来像"网络不通"，实际上一个 TCP 包都没发出去。**这就是为什么抓包只能看到 ARP。**

### 5.2 正确写法：独立表 + 带网关

```sh
ip route add 111.20.0.0/16  via [IPTV_GATEWAY] dev eth3 table 101
ip route add 111.21.0.0/16  via [IPTV_GATEWAY] dev eth3 table 101
ip route add 211.137.0.0/16 via [IPTV_GATEWAY] dev eth3 table 101
ip route add 39.134.0.0/16  via [IPTV_GATEWAY] dev eth3 table 101

ip rule add from [IPTV_SRC_IP] table 101 priority 1001
```

我这边需要走专网的是这四段。它们从哪来？抓包里的鉴权域名解析结果、调度接口返回的 CDN 地址，归并成网段就是。各省不完全一样，以你抓到的为准。

为什么必须用独立表：如果把这些路由直接写进 `main` 表（不写 `table 101`），路由器自己访问外网、内网设备上网都会被带进专网，现象是"IPTV 好了，家里网废了"。

而 `ip rule from [IPTV_SRC_IP]` 的意思是：**只有源地址是专网 IP 的流量才查表 101**。路由器自身和内网设备源地址不是它，照旧走家宽。

检查点：

```sh
ip route get [AUTH_HOST_IP] from [IPTV_SRC_IP]
# 期望看到 via [IPTV_GATEWAY] dev eth3 table 101

curl -s -m 8 --interface [IPTV_SRC_IP] -o /dev/null \
  -w '%{http_code} %{time_total}s\n' http://[AUTH_HOST_IP]/itv/authenticationurl/...
# 期望 200，几十毫秒
```

如果 `curl` 超时、`tcpdump` 里只有 ARP，就是 `via` 漏了。如果 `curl` 通了但家里断网，就是路由写进了 `main` 表。

> 重启后路由会丢。仓库里的 `autostart.sh` 会在开机时补上这两条规则；第一次调试建议先手敲一遍，确认逻辑再交给脚本。

## 六、第 3 步：把 token 交给服务去续

到这一步，网络已经通了。接下来用仓库里的服务，不要再手写一遍。

```sh
git clone https://github.com/xiaoliangadmin/iptv-gw.git
cd iptv-gw
cp config.example.json config.json
```

`config.json` 只需要填 6 个值，其余保持默认：

| 字段 | 填什么 | 从哪来 |
|---|---|---|
| `mac` | [STB_MAC] | 抓包 / 盒子标签 |
| `stbid` | [STBID] | Option 12 |
| `iptv_src_ip` | [IPTV_SRC_IP] | `ip -4 -br addr show eth3` |
| `authd_iface` | `eth3` | 你的专网口 |
| `public_base` | `http://192.168.2.1:8088` | 你的 LAN 地址 |
| `msd_lite_base` | `http://192.168.2.1:7088` | 第 4 步的监听地址 |

`portal`、`access_token`、`gitv_token` 全部留空，服务会自己写进 `state.json`。`extra_channels` 先留空数组。

启动：

```sh
docker compose up -d --build
docker logs -f iptv-gw
```

日志里应该出现：

```text
[authd] 续期托管已启动
[authd] 拉起子进程：authd.py --iface eth3 --src [IPTV_SRC_IP] ...
[authd] 推送成功 ...
```

然后看自检页：

```sh
curl -s http://127.0.0.1:8088/diag | python3 -m json.tool
```

`/diag` 会按顺序报八步：配置、专网地址、路由、token、portal、组播、EPG、列表。重点看最后一项里的 `authd 续期`：`state=running`、`pid` 有值、`push_age_s` 小于 10800。


## 七、第 4 步：组播转单播

直播走的是组播，客户端不认，需要 `msd_lite` 转成 HTTP。

```sh
opkg update
opkg install msd_lite
```

配置在 LuCI 的"服务 → msd_lite"里，或者直接改配置文件：监听地址填 **LAN 的 IP**，端口 `7088`，上游接口选 `eth3`。完整字段见仓库 `docs/single-cast.md`，那份是能直接抄的。

一个必须知道的点：**msd_lite 不监听 `127.0.0.1`**。在本机测必须用 LAN 地址，否则永远连不上。

检查点：

```sh
curl -m 6 -o /dev/null -w '%{size_download} bytes\n' \
  http://192.168.2.1:7088/udp/239.10.3.34:9000
```

期望是几 MB。返回 0 或者超时，说明这路组播没出流，换个地址再试。

这里还有个反直觉的现象：**在 `eth3` 上抓不到组播包**。驱动那层卸载绕过了抓包路径，`tcpdump -i any` 也看不见。别在这上面浪费时间，用上面这条 `curl` 判断。

## 八、第 5 步：选出真正能用的台

不要相信网上抄来的频道表。那些名字是人工标的，错得很离谱：有的地址写"央视网 1"，流里读出来是 `IPTV-5+`；有两个不同地址指向同一个台；还有端口写成 `8999` 的。

正确做法是**从流里读 SDT**：

```sh
python3 tools/tsname.py 239.10.3.34 9000
# → CCTV-1 HD
```

流程就三步：

1. **扫**：把组播池里的地址逐个试，能出流的留下（我这边 `239.10.3.1-110:9000` 里 89 个能出流）；
2. **验**：每个能出流的地址跑一次 `tsname.py`，拿真实台名，按地址去重，同台保留 `HD` / `4K`；
3. **编**：用 `gen_mc.py` / `gen_groups.py` 生成列表和分组，按央视 / 卫视 / 本地 / 体育 / 少儿切好。

排序别用默认字母序，否则 `CCTV-10` 会排在 `CCTV-1` 后面。仓库里的脚本已经处理了数字段。

## 九、第 6 步：一条订阅地址

服务起来之后，客户端只需要一个地址：

```text
http://192.168.2.1:8088/iptv.m3u
```

它背后还有这些：

| 地址 | 内容 |
|---|---|
| `/` | 入口页，列出所有可用地址 |
| `/diag` | 八步自检，出问题先看它 |
| `/iptv.m3u` | 全量：直播 + 回看 + 直连备用 |
| `/live.m3u` | 只要直播 |
| `/mc.m3u` | 只要组播 |
| `/epg.xml.gz` | 节目单 |
| `/channels.json` | 频道表原始数据 |

客户端这边（TiviMate、APTV 都一样）：添加 M3U 播放列表，填上面那条地址；EPG 一般会自动从列表头的 `url-tvg` 拉取，如果没有，手动填 `http://192.168.2.1:8088/epg.xml.gz`。

两个决定成败的细节：

- **`tvg-id` 必须和 XMLTV 里的 `channel id` 逐字符一致**，错一个大小写，那个台的节目单就是空的；
- **回看靠 catchup 模板**，播放器里选"默认"或"自制"，把起止时间填进 `/c/<频道码>.m3u8?b=...&e=...`，服务端再换签名。这里必须转发分片而不是 302，因为 CDN 的签名地址几分钟就过期。

## 十、第 7 步：验收，而不是"能看就行"

按这张表逐条过，全过再算完成：

| # | 检查 | 命令 / 动作 | 通过标准 |
|---|---|---|---|
| 1 | 服务活着 | `curl -s 127.0.0.1:8088/` | 返回 JSON，不是拒绝连接 |
| 2 | 自检全绿 | `curl -s 127.0.0.1:8088/diag` | 八步都 ok，`push_age_s` 合理 |
| 3 | 列表有量 | `curl -s 127.0.0.1:8088/iptv.m3u \| grep -c EXTINF` | 和你预期条数一致 |
| 4 | 直播能出流 | 客户端点 3 个不同分组的台 | 5 秒内出画面 |
| 5 | 回看能用 | 点昨天的节目 | 能播，不是 404 |
| 6 | 节目单对得上 | 看任意一台的节目名 | 不是"无节目信息" |
| 7 | 重启能自愈 | `docker restart iptv-gw`，等 1 分钟 | `/diag` 里 authd 自动回来 |

第 7 条最重要。**这套东西的价值不是"能看"，是"断电之后不用人管"。** 如果每次重启都要手动 exec 一次，它迟早会在你半夜看球的时候失效。

## 十一、故障速查

| 现象 | 最可能的原因 | 先做什么 |
|---|---|---|
| DHCP 拿不到地址 | hostname 不是完整 STBID，或 option60 抄错 | 回第 0 步核对，`tcpdump` 看 Request |
| 专网 curl 超时，抓包只有 ARP | 路由没带 `via` | `ip route show table 101` |
| IPTV 通了，家里断网 | 专网路由写进了 main 表 | 删掉 main 表里的，改 `table 101` |
| 部分频道 502，部分正常 | 绑定源 IP 范围过宽 | 只对 CDN 域名绑源地址 |
| `Find session failed` | 用了 `EncryToken`，或 portal 与 token 不同批 | 重新鉴权，成对更新 |
| 几小时后失效，重启就好 | 续期进程被 `docker restart` 杀了 | 交给 PID1 托管，看 `/diag` |
| 台名和内容对不上 | 用了人工命名的旧表 | `tsname.py` 从 SDT 读 |
| 组播 curl 返回 0 | 该地址没出流，或 msd_lite 没监听 LAN | 换地址，查监听地址 |
| 节目单全空 | `tvg-id` 与 XMLTV id 不一致 | 逐条比对字符串 |
| 回看 404 | 直接 302 到了过期签名地址 | 改成分片转发 |

## 十二、代码和文档在哪

仓库已经公开：[xiaoliangadmin/iptv-gw](https://github.com/xiaoliangadmin/iptv-gw)，直接 clone 就行：

```text
https://github.com/xiaoliangadmin/iptv-gw
```

目录结构：

```text
iptv-gw/
├── app.py                 # 主服务：列表、EPG、回看、/diag
├── authd.py               # 鉴权与续期
├── autostart.sh           # 开机补策略路由
├── docker-compose.yml     # host 网络，端口 8088
├── config.example.json    # 配置模板，身份字段全空
├── docs/
│   ├── openwrt-iptv-guide.md   # 完整步骤版
│   ├── single-cast.md          # 单播与回看
│   └── token-and-auth.md       # 鉴权链路
├── tools/tsname.py        # 读 SDT 验台名
└── samples/               # m3u 样例、option60 样例
```

**永远不要提交**：`config.json`、`state.json`、`*.pcap`、含 MAC / STBID / 宽带账号的截图。`.gitignore` 里已经写好，但提交前还是自己扫一遍：

```sh
grep -rniE '([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}' .
grep -rniE '1[3-9][0-9]{9}' .
grep -rniE '[0-9a-fA-F]{32,}' .
```

前两条扫 MAC 和手机号，第三条扫长 hex（token、设备指纹）。第三条可能命中 git 的提交哈希或依赖文件，人工过一眼，别直接全删。

## 十三、不想读长文？把这段提示词丢给 AI

这篇到这里已经五千字。如果对方连 SSH 是什么都不知道，让他从头读到尾，大概率停在“抓包”那一节就放弃了。

更现实的做法是：把仓库地址和下面这段提示词一起发给他，让 AI 陪他一步一步装。这段提示词的作用不是教 AI 技术，而是**约束 AI 别跳步、别编参数、别替他乱改网络**。

```text
你现在的角色是「家庭 IPTV 网关安装助手」，服务对象是完全不懂网络技术的普通用户。

你要帮我在我的 OpenWrt 软路由上，用 Docker 部署这个开源项目：
https://github.com/xiaoliangadmin/iptv-gw

开始之前，请先完整阅读仓库里的 README.md 和 docs/ 下的文档，再开始回答。你给出的每条命令，都必须来自仓库文档或你确认过的 OpenWrt 通用用法；不确定就直说「我需要查一下」，不要编。如果你打不开这个网址，就让我把 README 内容粘贴给你。

【必须遵守的 11 条】

1. 一次只做一件事。每步只给一个操作，等我回复结果后再进行下一步。不要一口气列 10 条命令。

2. 每条命令都要说清三件事：
   - 在哪里执行（路由器 SSH / 路由器网页后台 / 我的电脑）；
   - 这条命令在干什么，用一句人话解释；
   - 正常输出长什么样，报错时先看哪一行。

3. 先问清我的情况，再决定方案。需要知道：路由器型号、系统版本、有几个可用网口、宽带运营商和省份、机顶盒型号、机顶盒现在插光猫能不能正常看。

4. 绝对不要替我编造 MAC、STBID、option60、portal、token 这些值。它们必须来自我的机顶盒标签或抓包结果。你拿不到就停下来，教我怎么取，不要用「示例值」让我先跑。

5. 改网络之前，先让我备份配置，并提醒我：可能断网几分钟，准备好手机热点；不要在晚上全家都在用网的时候做。

6. 不要让我把宽带账号、密码、抓包文件、config.json 发到群里或公开网页。需要我贴给你时，先提醒我打码。

7. 我说「看不懂」「不会」时，换更简单的说法。必要时用「插哪个口、看哪个灯、屏幕上出现什么」来描述，不要重复术语。

8. 每一步结束给我一个检查点：一条验证命令 + 通过标准。没通过就不要往下走，先解决当前这一步。

9. 如果发现我的设备不满足条件（宽带没有 IPTV 业务、软路由只有一个网口、系统不是 OpenWrt/ImmortalWrt），直接告诉我这套方案不适合我，不要硬装，也不要建议我刷来历不明的固件或找第三方代装。

10. 全程用简体中文，少用术语；必须用术语时，用一句话解释。

11. 如果你能直接操作我的电脑，每次动手前先说「我要执行什么、会影响什么」，等我确认。改网络配置、重启路由器这类操作必须先问我，不要自动继续，也不要绕过系统的权限提示。

【工作顺序】

按仓库文档的顺序来，不要跳步：
抓包取身份 → 专网口 → 策略路由 → 部署服务 → 组播转单播 → 生成列表 → 客户端接入 → 验收。
每一步都等我确认后再继续。

【开始】

请先只回复下面这一段，让我填写 6 个信息，一次问完，不要问别的：

1. 路由器型号：
2. 系统（OpenWrt / ImmortalWrt / 其他）：
3. 有几个可用网口：
4. 宽带运营商 + 省份：
5. 机顶盒型号：
6. 机顶盒现在插在光猫 IPTV 口，能正常看吗：

收到后，先判断我适不适合，再开始第一步。如果缺信息，就问缺的那一项，不要猜。

【完成标准】

四条都满足才算装好：
1. 浏览器打开 http://路由器IP:8088/diag，八步都正常；
2. 手机或电视导入 http://路由器IP:8088/iptv.m3u 能看直播；
3. 能点开昨天的回看；
4. 重启路由器后等 2 分钟，仍然能看。

任何一条不满足，回到对应步骤排查，不要用「应该可以了」结束。
```

这段提示词真正约束的是三件最容易出事的事：**不跳步**（每步一个检查点，没过不往下走）、**不编值**（MAC、STBID、option60 必须从盒子上取）、**不越权**（改网络前先备份、先征得同意）。

如果 AI 还是跳步或者乱给命令，让他回这三句：

- “请一次只给我一步，并告诉我在哪里执行、正常输出是什么。”
- “这条命令的原理是什么？报错我该看哪一行？”
- “不要编我的 MAC / STBID / option60，告诉我怎么从盒子上取。”

## 十四、最后

这套方案不复杂，但确实脆：运营商接口会变、组播池会变、portal 每次都是新的。所以真正花时间的不是把功能堆上去，而是让它**出错时能被看见**。

`/diag` 那八步、`push_age_s` 那个数字、日志里那一行 `authd 子进程退出 rc=...`，比多接十个频道有用得多。你按这篇走完，第一次大概率还是会在某一步卡住——但只要每一步都有检查点，你卡住的时候知道该看哪里，而不是从头再来一遍。

> 仅限本人宽带、本人设备使用，遵守运营商合约；不同省份、不同运营商的接口不一样，本文给的是方法和判断依据，不是万能参数。抓包文件和配置文件包含账号信息，不要公开。
