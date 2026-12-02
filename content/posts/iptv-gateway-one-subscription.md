---
title: "从抓包到一条订阅地址：让家里的 IPTV 在每块屏幕上看直播和 7 天回看"
date: 2026-12-02T06:50:00+08:00
draft: false
slug: "iptv-gateway-one-subscription"
description: "不需要会 OpenWrt。从为什么抓包、抓什么、怎么看，到专网口、策略路由、token 续期、组播转单播，每一步都配验证命令和失败对照。"
summary: "IPTV 只能在客厅那台电视上看？我把整套流程拆成 8 步，每步配一条验证命令，照着做就能把直播、回看和节目单收进一条 m3u。"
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

客厅那台机顶盒，大概是家里最封闭的设备：只认一台电视，回看只能在它上面点，换了软路由还可能直接罢工。

折腾一圈之后，我把它变成了一条订阅地址。现在卧室的电视、书房的电脑、手机和平板，只要填上 `http://192.168.2.1:8088/iptv.m3u`，就能看直播、点 7 天回看，节目单也对得上。

先说清楚这是什么：它**不是“破解机顶盒”**。它做的事情是让**你自己的软路由，以你自己家机顶盒的身份**，向运营商申请专网地址和会话，再把直播、回看、节目单重新打包成一条标准 m3u。

## 它解决什么问题

问题都很具体：

- **只能在一台电视上看**：卧室、书房、手机、平板想看，就得再加盒子或者拉线；
- **回看被锁在盒子里**：7 天回看只能在那台盒子上点，换台设备就没有了；
- **换了路由器就不行**：机顶盒插光猫能用，插软路由就不行；
- **节目单对不上**：频道名和实际播的内容经常不一致。

## 难点不在写代码

我一开始也以为难点是“写个服务”，真做完才发现，难点全在前面：

1. **身份**：怎么让软路由在运营商那里“像那个盒子”；
2. **路由**：怎么让专网流量只走专网，不把家里的网搞断；
3. **续期**：怎么让会话在 4 小时后自己续上，不用人管。

这三件事，一件都跳不过去。

所以这篇按顺序拆成 8 步，每一步都给你**一条验证命令**和**一张“失败时看什么”的对照**。你不需要有 OpenWrt 经验，但需要愿意照着敲命令、认真看输出。

## 全流程一览

| 步骤 | 做什么 | 怎么确认做对了 |
|---|---|---|
| 第 0 步 | 抓包，取下盒子的身份 | 拿到 MAC、STBID 和 122 个字符的 option60 |
| 第 1 步 | 新建专网接口 | `eth3` 拿到 `100.x.x.x` 地址 |
| 第 2 步 | 配置策略路由 | 从专网 IP `curl` 鉴权地址返回 200 |
| 第 3 步 | 部署服务，自动续 token | `/diag` 里 authd 续期是 `running` |
| 第 4 步 | 组播转单播 | `curl` 一路组播能下载到几 MB |
| 第 5 步 | 筛出真正能用的频道 | `tsname.py` 从流里读出真实台名 |
| 第 6 步 | 客户端接入一条订阅地址 | 播放器里直播、回看、节目单齐全 |
| 第 7 步 | 验收 | 7 项全部通过，重启后能自己恢复 |

> **关于运营商**：本文以移动系 IPTV 为例（鉴权域名形如 `*.loginauth.gitv.tv`）。电信、联通的接口和域名不一样，但**步骤顺序完全一样**：抓包拿身份 → 专网口 → 策略路由 → 换 token → 组播转单播 → 出列表。你只需要把文中的域名和地址换成自己抓到的。

## 开始之前：先看适不适合你

这套方案不适合所有人，先对一下：

| 适合 | 不适合 |
|---|---|
| 家里宽带有 IPTV 业务，机顶盒能正常看 | 宽带没有 IPTV 业务，或者已经退订 |
| 有一台至少 3 个网口的软路由（x86、R5S、R4S 都行） | 只有一个网口的小主机，或者不想动机器 |
| 愿意花 1～2 小时，能接受中途断网几分钟 | 想要“一键脚本，点一下就好” |

还需要准备：

- 机顶盒背面的照片（MAC、STBID 通常印在标签上）；
- 一条网线，以及软路由上一个空闲网口；
- 手机热点或另一条能上网的线路，万一把家里网络改断了，还能查资料；
- 软路由的 SSH 权限，系统是 OpenWrt 或 ImmortalWrt 都行；
- 装好 Docker（ImmortalWrt 的软件源里就有，第 3 步要用）。

**动手前一定先备份**，关键时候能救命：

```sh
uci export network > /root/network.bak
cp /etc/config/network /root/network.bak.raw
```

之后不管哪一步把网络改坏了，把这两个文件覆盖回去、重启网络就能恢复。

## 先看懂三种“身份”

运营商的 IPTV 不是插上就能用，它要同时核对三样东西。看懂这张表，后面几乎所有报错都能对上号：

| 身份 | 运营商怎么认 | 你从哪拿到 |
|---|---|---|
| 网络身份 | DHCP 请求里的 `option60` + `hostname`，通过了才给专网地址 | 抓机顶盒的 DHCP 包 |
| 设备身份 | MAC 地址、完整 STBID | 盒子标签 + 抓包 |
| 会话身份 | `portal` + `access_token`，有效期 14399 秒（约 4 小时） | 鉴权接口，由服务自动获取 |

顺序不能乱：**先确认能拿到专网地址，再确认能拿到 token，最后才是出列表。** 跳过任何一步，后面都会以很奇怪的方式失败，比如“能看直播但没有节目单”，或者“重启就好，过几个小时又坏”。

文中方括号里的都是占位符，要换成你自己的值：

```text
[STB_MAC]        盒子 MAC，冒号分隔，如 aa:bb:cc:dd:ee:ff
[MAC12]          MAC 去掉冒号、转大写后的 12 位
[STBID]          完整 STBID，盒子标签上那一串
[OPTION60_HEX]   DHCP option60 的 61 字节，转成连续十六进制
[IPTV_SRC_IP]    专网口拿到的地址
[IPTV_GATEWAY]   专网网关
[AUTH_HOST_IP]   鉴权域名解析出来的 IP
[PORTAL]         每次鉴权随机分配的 portal，形如 111.21.x.x:33200
[宽带账号]        鉴权返回体里的 pppoeuser
```

## 第 0 步：抓包，把盒子的“身份”取下来

### 为什么第一步是抓包

有三个值只存在于机顶盒自己发出的报文里，运营商不会告诉你，网上也搜不到：

1. **option60**：61 字节的厂商字符串，相当于在说“我是这个型号的盒子”；
2. **hostname**：DHCP 里的主机名，很多省份要求填**完整的 STBID**；
3. **盒子的 MAC**：鉴权 URL 里要用到它去掉冒号后的 12 位。

这三个值只要错一个，DHCP 就会沉默——不给地址，也不报错。所以**先抓包，再配置**。

### 抓 DHCP：把盒子插到空闲网口

最简单的方法，不需要镜像交换机，也不需要网桥：

1. 光猫的 IPTV 口先不动，把机顶盒从光猫上拔下来；
2. 把机顶盒插到软路由的**任意空闲网口**，比如 `eth4`，这个口不要加进任何网桥；
3. 在路由器上抓这个口的包，然后给机顶盒断电、再上电。

```sh
# 在路由器上执行，eth4 换成你插盒子的那个口
tcpdump -i eth4 -n -s 0 -vv 'udp port 67 or udp port 68'
```

因为盒子收不到上游的回应，它会不停重发 Discover，正好可以多抓几轮。输出大致是这样的（字段是示意，值是你自己的）：

```text
IP 0.0.0.0.68 > 255.255.255.255.67: BOOTP/DHCP, Request from [STB_MAC]
  DHCP-Message Option 53, length 1: Discover
  Client-ID Option 61, length 7: ...
  Hostname Option 12, length 32: "[STBID]"
  Vendor-Class Option 60, length 61: "..."
```

需要记下来的只有三样：

| 从包里看 | 记成什么 | 用在哪 |
|---|---|---|
| `Request from` 后面的 MAC | [STB_MAC] | 配置文件里的 `mac` |
| `Hostname Option 12` | [STBID] | DHCP 的 `hostname` |
| `Vendor-Class Option 60` | 61 字节的十六进制 | DHCP 的 `sendopts` |

Option 60 在路由器终端里可能显示成乱码或者被截断。**想拿到完整值，就把 pcap 拷到电脑上用 Wireshark 看**：

```sh
# 在路由器上先保存成文件
tcpdump -i eth4 -n -s 0 -w /tmp/dhcp.pcap 'udp port 67 or udp port 68'
# 在 Mac / Windows 上取回
scp root@192.168.2.1:/tmp/dhcp.pcap ~/Desktop/
```

用 Wireshark 打开后过滤 `dhcp`，展开 `Dynamic Host Configuration Protocol` → `Option 60`，把字节按十六进制复制出来（右键字段 → Copy → 选 Hex 形式，不同版本的菜单措辞略有差别）。

复制出来的值应该正好是 **122 个十六进制字符**（61 字节 × 2），中间不能有空格和冒号。

> 有些省份的 option60 只出现在 Request 里，Discover 里没有。多等几轮，两种报文都看一眼。

鉴权请求的抓包要等专网打通、服务部署好之后才能做，放在第 3 步讲。

### 抓不到怎么办

先分清是哪一种“抓不到”：

| 现象 | 原因 | 怎么处理 |
|---|---|---|
| 盒子插在自己的网口上，只看到它发，没有回 | 正常，请求根本没到光猫 | 不需要回复，配置好后由路由器自己去要 |
| 想看盒子完整的直播 / 频道列表请求 | 单播流量不经过路由器 | 需要镜像交换机，或临时把两个口桥接；不是必需的 |
| `eth3` 上抓不到组播包 | 驱动卸载绕过了抓包路径 | 正常，用第 4 步的 `curl` 验证 |
| 看到的是 TLS 而不是明文 | 你所在的省份用了 HTTPS | 只能看到域名和 SNI，参数得从盒子文件或 App 里找 |

**抓完立刻把 pcap 删掉**，或者加进 `.gitignore`。里面有 MAC、STBID 和宽带账号，发到群里就等于把线路送人。

```sh
rm -f /tmp/*.pcap ~/Desktop/*.pcap
```

## 第 1 步：给软路由一个专网身份

目标：新建一个只跑 IPTV 的接口，**不动原来的 wan 和 lan**。下面以 `eth3` 为例：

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

有两个坑几乎人人都会踩，提前说：

- **坑 1：`hostname` 必须写完整的 STBID。** 写成 `OpenWrt` 或者写短了，DHCP 一声不吭，就是不给地址。
- **坑 2：`defaultroute` 必须设成 0。** 不设的话，DHCP 会把专网网关塞成默认路由，家里宽带当场断掉，后面所有排查都会被这条错误的路由带偏。

**检查点：**

```sh
ip -4 -br addr show eth3
```

通过标准：`eth3` 状态是 `UP`，并且拿到了一个形如 `100.x.x.x/21` 的地址。没有地址，就回到第 0 步核对 option60 和 hostname。

> 为什么不是 `192.168` 开头？因为这是运营商的专网地址段，每个省都不一样。看到 `100.` 开头就对了。

网关从哪里来？配置好之后，再抓一次自己的 DHCP 交互，Offer 里的 `Router Option 3` 就是：

```sh
tcpdump -i eth3 -n -vv 'udp port 67 or udp port 68'
# Router Option 3, length 4: [IPTV_GATEWAY]
```

把它记下来，下一步填在 `via` 后面。

## 第 2 步：策略路由（全篇最大的坑）

拿到地址只是开始。这时直接 `curl` 专网地址，大概率是不通的。很多人以为是运营商封了，其实是路由写错了。

### 错误写法：只写网段，不写网关

```sh
ip route add 111.20.0.0/16 dev eth3        # 错误
```

内核会把 `111.20.0.0/16` 当成 `eth3` 上的**直连网段**，于是直接发 ARP 找目标：

```text
ARP, Request who-has 111.20.43.8 tell [IPTV_SRC_IP]
```

可对方根本不在同一个二层网络里，没人应答，包就卡死在这一步。表面上看是“网络不通”，实际上一个 TCP 包都没发出去。**这就是为什么抓包只能看到 ARP。**

### 正确写法：独立路由表 + 指定网关

```sh
ip route add 111.20.0.0/16  via [IPTV_GATEWAY] dev eth3 table 101
ip route add 111.21.0.0/16  via [IPTV_GATEWAY] dev eth3 table 101
ip route add 211.137.0.0/16 via [IPTV_GATEWAY] dev eth3 table 101
ip route add 39.134.0.0/16  via [IPTV_GATEWAY] dev eth3 table 101

ip rule add from [IPTV_SRC_IP] table 101 priority 1001
```

我这边需要走专网的是这四个网段。它们是怎么来的？把抓包里鉴权域名的解析结果、调度接口返回的 CDN 地址归并成网段，就是这些。各省不完全一样，以你自己抓到的为准。

**为什么一定要用独立的表？** 如果把这些路由直接写进 `main` 表（也就是不加 `table 101`），路由器自己访问外网、内网设备上网都可能被带进专网，结果就是“IPTV 好了，家里的网废了”。

而 `ip rule from [IPTV_SRC_IP]` 的意思是：**只有源地址是专网 IP 的流量才去查表 101**。路由器自身和内网设备的源地址都不是它，照旧走家里的宽带。

**检查点：**

```sh
ip route get [AUTH_HOST_IP] from [IPTV_SRC_IP]
# 期望看到 via [IPTV_GATEWAY] dev eth3 table 101

curl -s -m 8 --interface [IPTV_SRC_IP] -o /dev/null \
  -w '%{http_code} %{time_total}s\n' http://[AUTH_HOST_IP]/itv/authenticationurl/...
# 期望返回 200，耗时几十毫秒
```

结果对照：

- `curl` 超时、`tcpdump` 里只有 ARP → `via` 漏了；
- `curl` 通了，但家里断网 → 路由写进了 `main` 表。

> 重启后这些路由会丢失。仓库里的 `autostart.sh` 会在开机时自动补上路由和规则。第一次调试时，建议先手动敲一遍，确认逻辑没问题，再交给脚本。

## 第 3 步：把 token 交给服务去续

到这一步网络已经通了。接下来直接用仓库里现成的服务，不用自己再写一遍：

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
| `msd_lite_base` | `http://192.168.2.1:7088` | 第 4 步 msd_lite 的监听地址 |

`portal`、`access_token`、`gitv_token` 全部留空，服务会自动获取并写进 `state.json`。`extra_channels` 先留一个空数组。

启动：

```sh
docker compose up -d --build
docker logs -f iptv-gw
```

日志里应该能看到：

```text
[authd] 续期托管已启动
[authd] 拉起子进程：authd.py --iface eth3 --src [IPTV_SRC_IP] ...
[authd] 推送成功 ...
```

然后打开自检页：

```sh
curl -s http://127.0.0.1:8088/diag | python3 -m json.tool
```

`/diag` 会按顺序检查八项：配置、专网地址、路由、token、portal、组播、EPG、列表。重点看其中的 `authd 续期`：`state=running`、`pid` 有值、`push_age_s` 小于 10800。

### 顺手抓一次鉴权，看懂 token 从哪来

这一步不是必需的，但强烈建议做一次。看懂鉴权链路之后，后面遇到 token 相关的报错就不会慌。

DHCP 只需要看盒子单向发出的请求，鉴权则需要看到服务端的返回。不过**你不需要抓盒子的流量**——现在专网已经通了，服务会用同样的方式去鉴权，抓 `eth3` 的出向包就行。

先在另一个终端窗口开始抓：

```sh
tcpdump -i eth3 -n -A -s 0 -l 'tcp port 80' \
  | grep --line-buffered -E 'GET /itv|access_token|expires_in|epgurl'
```

然后触发一次鉴权（重启容器，或者等它自己续期）。你会依次看到两段：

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

从这两段里能读出三件事：

- **portal 是从 `epgurl` 里拆出来的**，每次都不一样，不能写死；
- **`access_token` 只有 14399 秒的寿命**，所以必须有程序定时去换；
- **返回体里的 `pppoeuser` 就是你的宽带账号**，所以抓包内容属于敏感信息，不要外传。

还有一个特别容易踩的坑：抓包里能看到另一个接口返回 `EncryToken`，也是 32 位大写十六进制，长得非常像令牌。**但它不是 `access_token`**，拿它去请求播放，一定会得到：

```text
ERR- 157031001: Find session failed
```

记住一条：**只认 `encrytoken` 接口返回的 `access_token`，而且它和 portal 是成对的。** 一旦换了 portal，旧 token 立刻作废。

## 第 4 步：组播转单播

直播走的是组播，大多数客户端不认，需要用 `msd_lite` 把它转成 HTTP：

```sh
opkg update
opkg install msd_lite
```

可以在 LuCI 的“服务 → msd_lite”里配置，也可以直接改配置文件：监听地址填 **LAN 的 IP**，端口 `7088`，上游接口选 `eth3`。完整字段见仓库里的 `docs/single-cast.md`，可以直接照抄。

有一点必须知道：**msd_lite 不监听 `127.0.0.1`**。在路由器本机上测试，也必须用 LAN 地址，否则永远连不上。

**检查点：**

```sh
curl -m 6 -o /dev/null -w '%{size_download} bytes\n' \
  http://192.168.2.1:7088/udp/239.10.3.34:9000
```

期望下载到几 MB。返回 0 或者超时，说明这一路组播没有出流，换个地址再试。

还有个反直觉的现象：**在 `eth3` 上抓不到组播包**，用 `tcpdump -i any` 也看不到，因为驱动层的卸载绕过了抓包路径。别在这上面浪费时间，以上面这条 `curl` 的结果为准。

## 第 5 步：筛出真正能用的频道

不要相信网上抄来的频道表。那些名字是人工标注的，错得很离谱：有的地址写着“央视网 1”，流里读出来却是 `IPTV-5+`；有两个不同地址指向同一个台；还有把端口写成 `8999` 的。

正确的做法是**直接从流里读 SDT**（节目流自带的频道描述信息）：

```sh
python3 tools/tsname.py 239.10.3.34 9000
# → CCTV-1 HD
```

整个流程就三步：

1. **扫**：把组播池里的地址逐个试一遍，留下能出流的（我这边 `239.10.3.1-110:9000` 里有 89 个能出流）；
2. **验**：对每个能出流的地址跑一次 `tsname.py`，拿到真实台名，按地址去重；同一个台有多个版本时，保留 `HD` / `4K`；
3. **编**：用 `gen_mc.py` / `gen_groups.py` 生成列表和分组，按央视、卫视、本地、体育、少儿分好。

排序别用默认的字母序，否则 `CCTV-10` 会排在 `CCTV-1` 和 `CCTV-2` 之间。仓库里的脚本已经按数字处理好了。

## 第 6 步：一条订阅地址

服务跑起来之后，客户端只需要这一个地址：

```text
http://192.168.2.1:8088/iptv.m3u
```

它背后还提供了这些接口：

| 地址 | 内容 |
|---|---|
| `/` | 入口页，列出所有可用地址 |
| `/diag` | 八项自检，出问题先看它 |
| `/iptv.m3u` | 全量：直播 + 回看 + 直连备用 |
| `/live.m3u` | 只有直播 |
| `/mc.m3u` | 只有组播 |
| `/epg.xml.gz` | 节目单 |
| `/channels.json` | 频道表原始数据 |

客户端这边（TiviMate、APTV 都一样）：添加 M3U 播放列表，填上面那条地址。EPG 一般会从列表头部的 `url-tvg` 自动拉取；如果没有，就手动填 `http://192.168.2.1:8088/epg.xml.gz`。

有两个细节决定成败：

- **`tvg-id` 必须和 XMLTV 里的 `channel id` 逐字符一致**，大小写错一个，那个台的节目单就是空的；
- **回看靠 catchup 模板**：在播放器里选“默认”或“自定义”，把起止时间填进 `/c/<频道码>.m3u8?b=...&e=...`，由服务端去换签名。这里服务端必须**转发分片，而不是 302 跳转**，因为 CDN 的签名地址几分钟就过期。

## 第 7 步：验收，而不是“能看就行”

按这张表逐条过一遍，全部通过才算完成：

| # | 检查项 | 命令 / 动作 | 通过标准 |
|---|---|---|---|
| 1 | 服务在运行 | `curl -s 127.0.0.1:8088/` | 返回 JSON，而不是拒绝连接 |
| 2 | 自检全绿 | `curl -s 127.0.0.1:8088/diag` | 八项都 ok，`push_age_s` 在合理范围 |
| 3 | 列表数量正确 | `curl -s 127.0.0.1:8088/iptv.m3u \| grep -c EXTINF` | 和你预期的条数一致 |
| 4 | 直播能出流 | 在客户端点 3 个不同分组的台 | 5 秒内出画面 |
| 5 | 回看能用 | 点一个昨天的节目 | 能播放，不是 404 |
| 6 | 节目单对得上 | 随便看一个台的节目名 | 不是“无节目信息” |
| 7 | 重启能自愈 | `docker restart iptv-gw`，等 1 分钟 | `/diag` 里 authd 自动恢复 |

第 7 条最重要。**这套东西的价值不在于“能看”，而在于“断电重启之后不用人管”。** 如果每次重启都要手动 exec 一次，它迟早会在你半夜看球的时候失效。

## 故障速查

| 现象 | 最可能的原因 | 先做什么 |
|---|---|---|
| DHCP 拿不到地址 | hostname 不是完整 STBID，或 option60 抄错 | 回到第 0 步核对，用 `tcpdump` 看 Request |
| 专网 curl 超时，抓包只有 ARP | 路由没带 `via` | `ip route show table 101` |
| IPTV 通了，家里断网 | 专网路由写进了 main 表 | 删掉 main 表里的路由，改用 `table 101` |
| 部分频道 502，部分正常 | 绑定源 IP 的范围过宽 | 只对 CDN 域名绑定源地址 |
| `Find session failed` | 用了 `EncryToken`，或 portal 与 token 不是同一批 | 重新鉴权，两者成对更新 |
| 几小时后失效，重启就好 | 续期进程被 `docker restart` 杀掉了 | 交给 PID 1 托管，看 `/diag` |
| 台名和内容对不上 | 用了人工命名的旧表 | 用 `tsname.py` 从 SDT 读 |
| 组播 curl 返回 0 | 该地址没出流，或 msd_lite 没监听 LAN | 换个地址，检查监听地址 |
| 节目单全空 | `tvg-id` 与 XMLTV 的 id 不一致 | 逐条比对字符串 |
| 回看 404 | 直接 302 到了已过期的签名地址 | 改成分片转发 |

## 代码和文档

仓库已经公开：[xiaoliangadmin/iptv-gw](https://github.com/xiaoliangadmin/iptv-gw)，直接 clone 即可：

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
├── tools/tsname.py        # 读 SDT 验证台名
└── samples/               # m3u 样例、option60 样例
```

**以下内容永远不要提交**：`config.json`、`state.json`、`*.pcap`，以及任何带 MAC、STBID、宽带账号的截图。`.gitignore` 里已经写好了，但提交前最好还是自己扫一遍：

```sh
grep -rniE '([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}' .
grep -rniE '1[3-9][0-9]{9}' .
grep -rniE '[0-9a-fA-F]{32,}' .
```

前两条扫 MAC 地址和手机号，第三条扫长串十六进制（token、设备指纹）。第三条可能会命中 git 提交哈希或依赖文件，需要人工过一眼，别直接全删。

## 不想读长文？把这段提示词交给 AI

这篇文章已经很长了。如果对方连 SSH 是什么都不知道，让他从头读到尾，大概率会在“抓包”那一节放弃。

更现实的做法是：把仓库地址和下面这段提示词一起发给他，让 AI 陪他一步一步装。这段提示词的作用不是教 AI 技术，而是**约束 AI：别跳步、别编参数、别擅自改网络**。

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
1. 浏览器打开 http://路由器IP:8088/diag，八项都正常；
2. 手机或电视导入 http://路由器IP:8088/iptv.m3u 能看直播；
3. 能点开昨天的回看；
4. 重启路由器后等 2 分钟，仍然能看。

任何一条不满足，回到对应步骤排查，不要用「应该可以了」结束。
```

这段提示词真正约束的，是三件最容易出事的事：

- **不跳步**：每一步都有检查点，没通过就不往下走；
- **不编值**：MAC、STBID、option60 必须从盒子上取；
- **不越权**：改网络前先备份，并且先征得同意。

如果 AI 还是跳步或者乱给命令，让他直接回复这三句：

- “请一次只给我一步，并告诉我在哪里执行、正常输出是什么。”
- “这条命令的原理是什么？报错的话我该看哪一行？”
- “不要编我的 MAC / STBID / option60，告诉我怎么从盒子上取。”

## 写在最后

这套方案不复杂，但确实脆弱：运营商的接口会变，组播池会变，portal 每次都是新的。所以真正值得花时间的，不是往上堆功能，而是让它**出错的时候能被看见**。

`/diag` 那八项自检、`push_age_s` 那个数字、日志里那一行 `authd 子进程退出 rc=...`，比多接十个频道有用得多。

照着这篇走完，第一次大概率还是会在某一步卡住。但因为每一步都有检查点，卡住的时候你知道该看哪里，而不是推倒重来。

> **声明**：仅限本人宽带、本人设备使用，请遵守运营商的服务协议。不同省份、不同运营商的接口各不相同，本文提供的是方法和判断依据，不是万能参数。抓包文件和配置文件里包含账号信息，请不要公开。
