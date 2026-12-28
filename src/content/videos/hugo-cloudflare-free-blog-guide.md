---
title: "零基础保姆级教程：用 Hugo + GitHub + Cloudflare 免费搭建个人博客"
date: 2026-12-12T12:00:00+08:00
description: "纯小白也能一次跑通：从安装 Hugo、GitHub 建仓库、本地预览测试到 Cloudflare 自动部署，跟着复制命令，最后把这篇文章直接发布成你的第一篇博客。"
series: "建站与工具"
seriesOrder: 1
youtubeId: "lGM-c1_vwq4"
duration: "30:05"
cover: "/images/covers/hugo-course.jpg"
tags: ["Hugo", "Cloudflare", "GitHub", "个人博客", "建站教程", "新手教程"]
draft: false
---

> **成品演示参考**：[https://www.netlabnote.top](https://www.netlabnote.top)
>
> **本文特别设计**：你现在看到的这篇教程，本身就已经写好了完整的 Hugo 文章格式（Front Matter）。跟着下面一步步复制命令操作，**最后你会直接把这篇教学文档作为你的第一篇博客文章，成功发布上线！**

---

## 一、开始前先搞懂：整套免费博客怎么跑起来？

用 **Hugo + GitHub + Cloudflare** 搭博客，完全不需要买云服务器，也不需要维护数据库，底层逻辑只有三步：

```text
本地电脑（用 Hugo 写 Markdown 文章）
   └── git push ──▶ GitHub（免费存你的博客源码和文章）
                         └── 自动触发 ──▶ Cloudflare（自动打包网页 + 全球免费加速上线）
```

在正式敲命令之前，先确认准备好下面 3 样东西（全部免费）：

1. **一个 GitHub 账号**：前往 [https://github.com](https://github.com) 注册并登录。
2. **一个 Cloudflare 账号**：前往 [https://dash.cloudflare.com](https://dash.cloudflare.com) 注册并登录。
3. **电脑已安装 Git**：打开终端（macOS 打开「终端 Terminal」，Windows 打开「PowerShell」），运行下面命令检查：

```bash
git --version
```

- 如果输出类似 `git version 2.xx.x`，说明已经装好了。
- 如果提示找不到命令：
  - **Windows**：前往 [https://git-scm.com/download/win](https://git-scm.com/download/win) 下载安装，一路点 Next 即可。
  - **macOS**：运行 `xcode-select --install` 或使用 Homebrew 安装 `brew install git`。

如果是第一次在电脑上使用 Git，先配置一下你的用户名和邮箱（换成你注册 GitHub 时的信息）：

```bash
git config --global user.name "你的名字"
git config --global user.email "你的GitHub邮箱@example.com"
```

---

## 二、第一步：下载并安装 Hugo（务必装 Extended 扩展版）

> **小白避坑提醒**：Hugo 分为标准版和 **Extended（扩展版）**。下面要用的 Solitude 主题在构建时会处理样式，**一定要安装 Extended 扩展版**，否则启动时会直接报错。

### 1. macOS 用户（推荐用 Homebrew）

```bash
brew install hugo
```

> Homebrew 默认安装的就是 Extended 扩展版。如果还没装 Homebrew，先到 [https://brew.sh](https://brew.sh) 复制官网的安装命令运行即可。

### 2. Windows 用户（推荐用系统自带的 winget）

打开 **PowerShell**，复制运行：

```powershell
winget install Hugo.Hugo.Extended
```

> 安装完成后，**请关闭当前 PowerShell 窗口并重新打开一个新窗口**，命令才会生效。

### 3. 检查是否安装成功（并记住版本号！）

```bash
hugo version
```

看到类似下面的输出就说明成功了（确认里面带有 **`extended`** 字样）：

```text
hugo v0.170.1+extended darwin/arm64 BuildDate=...
```

**两个要点：**

- **记下这里的纯数字版本号（例如 `0.170.1`）**，第五步在 Cloudflare 部署时要填它。
- **版本必须不低于 `0.164.0`**。Solitude 主题明确要求这个版本，版本偏老会直接构建失败。用 Homebrew 装的如果偏老，先执行 `brew update && brew upgrade hugo` 升级；Windows 用 winget 的可以先 `winget upgrade Hugo.Hugo.Extended`。

---

## 三、第二步：本地初始化博客并安装主题

### 1. 创建新的 Hugo 博客项目

先切换到你想放博客代码的目录（比如桌面或文档目录），复制运行：

```bash
hugo new site my-blog
cd my-blog
```

初始化后的核心目录说明：

- `hugo.toml`：博客全局配置文件（网址、标题、主题都在这里改）
- `content/posts/`：以后存放你所有 Markdown 博客文章的地方
- `themes/`：存放博客主题
- `static/`：存放图片、网站图标（favicon）等静态文件

### 2. 初始化 Git 并安装 Solitude 主题

本教程用的是 **Solitude** 主题：卡片式文章列表、自带侧栏、深色模式、站内搜索，颜值和可玩性都很高。复制下面两行命令执行：

```bash
git init
git submodule add --depth=1 https://github.com/everfu/hugo-solitude.git themes/solitude
```

> **为什么用 `git submodule` 而不是直接下载 ZIP 解压？**
> Cloudflare 拉取 GitHub 代码时会自动同步 submodule 里的主题文件，仓库更干净，以后升级主题也只需一行命令。
>
> 主题主页是 <https://github.com/everfu/hugo-solitude>，所有可配置项都写在它的 `hugo.yaml` 里，以后想改细节翻这里最快。

### 3. 配置 `hugo.toml`

用编辑器（VS Code、记事本或 TextEdit）打开 `my-blog` 根目录下的 `hugo.toml`，**清空原有内容，完整复制下面配置粘贴并保存**：

```toml
baseURL = 'https://www.netlabnote.top/'
locale = 'zh-CN'
defaultContentLanguage = 'zh-cn'
timeZone = 'Asia/Shanghai'
title = 'NetLabNote 个人博客'
theme = 'solitude'

[pagination]
  pagerSize = 10

# Solitude 的搜索框依赖首页多生成一份搜索索引，这行别删
[outputs]
  home = ['HTML', 'RSS', 'Search', 'Links']

[params]
  description = '记录我的技术折腾、学习笔记与生活思考'

  [params.author]
    name = 'NetLabNote'

  [params.solitude]
    # 顶部导航栏显示的站点名
    [params.solitude.site]
      [params.solitude.site.name]
        class = 'text'
        custom = 'NetLabNote'

    # 首页顶部的大标题和一句话介绍
    [params.solitude.hometop]
      [params.solitude.hometop.banner]
        title = 'Hi，欢迎来到我的博客'
        desc = '这是我用 Hugo + Cloudflare 免费搭建的个人空间。'

    # 侧栏卡片里「运行时间」的起点
    [params.solitude.aside]
      [params.solitude.aside.siteinfo]
        runtime = '2026-12-01 00:00:00'

[[menu.main]]
  identifier = 'posts'
  name = '文章'
  pageRef = '/posts/'
  weight = 10

[[menu.main]]
  identifier = 'categories'
  name = '分类'
  pageRef = '/categories/'
  weight = 20

[[menu.main]]
  identifier = 'tags'
  name = '标签'
  pageRef = '/tags/'
  weight = 30

[[menu.main]]
  identifier = 'archives'
  name = '归档'
  pageRef = '/archives/'
  weight = 40
```

> 暂时没有自己的域名？等第五步部署完，把 `baseURL` 改成 Cloudflare 分配的 `https://xxx.pages.dev/` 即可。
>
> Solitude 的设置全在 `params.solitude` 下面，主题自带一套默认值，所以这里只写需要改的部分，不写的项不会报错。

### 4. 补一个归档页（Solitude 特有，别漏）

Solitude 的「归档」不是自动生成的，需要在 `content/` 下建一个目录页并标明类型，否则点导航栏的「归档」会是空白页：

```bash
mkdir -p content/archives
cat << 'EOF' > content/archives/_index.md
+++
title = "归档"
type = "archives"
+++
EOF
```

Windows 用户可以手动新建 `content/archives/_index.md`，把上面 `+++` 之间的两行内容原样粘进去。

---

## 四、第三步：把这篇教程放进博客并本地预览测试

现在，我们直接把**你手上这份 `hugo-cloudflare-free-blog-guide.md` 文件**放进博客的文章目录，让它成为你的第一篇正式文章！

### 1. 创建文章目录并放入本文件

先在 `my-blog` 目录下创建 `content/posts` 文件夹：

```bash
mkdir -p content/posts
```

然后把这份 **`hugo-cloudflare-free-blog-guide.md`** 文件直接复制到 `my-blog/content/posts/` 文件夹里。
（文件顶部已经写好了 `draft: false` 和完整的标题、标签、封面、描述，不需要再手动改格式！）

> 文件头部有一行 `cover: "/images/covers/hugo-course.jpg"`，这是封面图路径。你本地没有这张图的话，把这一行删掉即可，主题会自动用一张默认封面顶上，不会报错。

### 2. 启动本地网页测试服务器

在 `my-blog` 根目录运行：

```bash
hugo server -D
```

看到终端输出 `Web Server is available at http://localhost:1313/` 后，打开浏览器访问：

```text
http://localhost:1313/
```

正常情况下你会看到：

- 首页一张顶部大卡片，下面是**卡片式的文章列表**，右侧是侧栏（头像、「最新文章」、标签云、文章统计）；
- 点开第一篇文章，标题区是渐变蓝色横幅，正文右侧有**自动生成的目录**，代码块右上角带语言标签和**一键复制按钮**；
- 点右上角的太阳/月亮图标可以切换**深色模式**，点放大镜可以站内搜索。

确认效果满意后，回到终端按 **`Ctrl + C`** 停止本地预览。

---

## 五、第四步：在 GitHub 开仓库并推送本地代码

### 1. 新建 `.gitignore` 文件（忽略本地临时构建文件）

在 `my-blog` 根目录运行下面命令（macOS / Linux），或手动新建 `.gitignore` 文件并粘贴其中的内容：

```bash
cat << 'EOF' > .gitignore
public/
resources/
.hugo_build.lock
.DS_Store
Thumbs.db
EOF
```

> Windows PowerShell 用户可直接用编辑器在 `my-blog` 根目录新建 `.gitignore` 文件，写入 `public/`、`resources/`、`.hugo_build.lock` 并保存。
> 忽略 `public/` 是因为 Cloudflare 会在云端自动重新编译网页，GitHub 只需要保存轻量的源码和 Markdown 文章即可。

### 2. 创建站点配置文件

```
cat << 'EOF' > wrangler.jsonc
{
  // Cloudflare Workers 静态资源站点配置
  // 构建命令由 Workers 构建设置提供：hugo --gc --minify
  // 部署命令需设置为：npx wrangler deploy
  "name": "my-blog",
  "compatibility_date": "2026-12-01",
  "assets": {
    "directory": "./public",
    "not_found_handling": "404-page"
  }
}
EOF
```

### 3. 在 GitHub 网页新建一个空仓库

1. 登录 [https://github.com](https://github.com)，点击右上角 **`+`** → **`New repository`**。
2. **Repository name** 填：`my-blog`。
3. 权限选 **Public（公开）** 或 **Private（私有）** 都可以。
4. **不要勾选** README、.gitignore 或 license（保持完全空仓库）。
5. 点击 **`Create repository`**，复制页面上的 HTTPS 仓库地址（如 `https://github.com/你的用户名/my-blog.git`）。

### 4. 推送博客代码和这篇教程到 GitHub

回到本地终端（确保在 `my-blog` 目录下），依次复制运行（把倒数第二行换成你自己的仓库地址）：

```bash
git add .
git commit -m "init blog and publish first hugo cloudflare tutorial"
git branch -M main
git remote add origin https://github.com/你的GitHub用户名/my-blog.git
git push -u origin main
```

刷新 GitHub 仓库页面，看到 `hugo.toml`、`wrangler.jsonc`、`themes/solitude` 和 `content/posts/hugo-cloudflare-free-blog-guide.md` 都已经上传成功，就可以进入下一步了。

---

## 六、第五步：在 Cloudflare 关联 GitHub 自动部署

1. 登录 [Cloudflare 控制台](https://dash.cloudflare.com/)。
2. 左侧菜单点击 **Workers & Pages**。
3. 点击右上角 **Create（创建）** → 选择从 Git 仓库导入，授权登录你的 GitHub 账号，选中刚刚建好的 `my-blog` 仓库。
4. 在构建配置页面，按下面表格填写：

| 配置项 | 填写内容 | 说明 |
| :--- | :--- | :--- |
| **Project name** | `my-blog`（可自定义） | 决定免费网址 `xxx.pages.dev` 的前缀 |
| 构建命令 | `hugo --gc --minify` |  |
| 部署命令 | `npx wrangler deploy` |  |

5. **关键避坑步骤（90% 新手首次部署成功的关键）**：
   展开 **Environment variables (advanced)（环境变量）**，点击 **Add variable**：
   - **Variable name**：`HUGO_VERSION`（必须全大写）
   - **Value**：填你第一步 `hugo version` 查到的纯数字版本号，且必须 **不低于 0.164**（例如 `0.170.1`）

> 这一步不能省。Cloudflare 默认给的是较老的 Hugo 版本，不填这个变量时，Solitude 主题会因为版本不够直接构建失败。

6. 点击 **Save and Deploy（保存并部署）**。

等待约 30 秒到 1 分钟，看到绿色成功提示后，点击生成的 `https://my-blog.pages.dev` 链接——恭喜你，你的个人博客已经正式上线，而且**这篇教程就是你博客上的第一篇正式文章！**

---

## 七、第六步：绑定自定义域名（以 `www.netlabnote.top` 为例，可选）

如果暂时没有域名，直接永久免费使用 `xxx.pages.dev` 即可。
如果你想绑定自己的域名（例如 `www.netlabnote.top`），只需 4 步：

1. 在 Cloudflare 项目页顶部点击 **Custom domains（自定义域）** → **Set up a custom domain**。
2. 输入 `www.netlabnote.top`，点击 **Continue**。
3. 按页面提示确认 DNS 解析：
   - 域名已托管在 Cloudflare：直接点 **Activate domain**，自动配置 CNAME 并签发免费 SSL 证书。
   - 域名在其他服务商：去域名后台添加一条 **CNAME** 记录，主机记录填 `www`，记录值填 `my-blog.pages.dev`。
4. 确认本地 `hugo.toml` 第一行 `baseURL = 'https://www.netlabnote.top/'` 与你的正式域名一致，如有修改，保存后执行：

```bash
git add hugo.toml
git commit -m "update baseURL"
git push
```

几分钟后访问 `https://www.netlabnote.top/posts/hugo-cloudflare-free-blog-guide/`，你的专属域名和 HTTPS 小锁就全部生效了！

---

## 八、以后怎么发新文章？（日常更新 3 步闭环）

博客搭好以后，以后发新文章再也不用进 Cloudflare 后台，只需要这 3 步：

```bash
# 1. 新建一篇文章
hugo new content/posts/my-second-post.md

# 2. 用编辑器写内容，写完把顶部 draft 改成 false（本地可用 hugo server -D 预览）

# 3. 推送到 GitHub，约 1 分钟自动更新全球上线
git add .
git commit -m "新增文章：文章标题"
git push
```

> 新文章头部写分类要用**方括号列表**：`categories: ["tech"]`。写成单个字符串 `categories: "tech"` 会让 Solitude 首页构建失败。

---

## 九、纯小白常见报错速查表（FAQ）

| 遇到的问题 | 常见原因 | 解决办法 |
| :--- | :--- | :--- |
| **Cloudflare 部署第一步就报错** | 没加 `HUGO_VERSION`，云端默认版本太老 | 在项目 → Settings → Environment variables 添加 `HUGO_VERSION`（填入本地版本号）后重新部署 |
| **构建日志提示 Hugo 版本不够 / `requires Hugo 0.164.0`** | 变量填的版本低于主题要求 | 把 `HUGO_VERSION` 改成 `0.170.1` 之类 0.164 以上的版本，重新部署 |
| **本地 `hugo server` 报错提示 SCSS / extended** | 装成了标准版 Hugo | 卸载重装 Extended 版，用 `hugo version` 确认输出包含 `extended` |
| **本地能看到文章，上线后网页里没有** | 文章头部还是 `draft: true` | 把 `draft: true` 改为 `draft: false` 后重新 `git push` |
| **首页报错 `range can't iterate over tech`** | 分类写成了字符串 | 改成 `categories: ["tech"]` 这种列表写法 |
| **导航栏点「归档」是空白页** | 缺少归档页 | 按第三步第 4 小步创建 `content/archives/_index.md`，写明 `type = "archives"` |
| **网页打开只有白底黑字，没有样式** | `baseURL` 填错或主题没同步 | 检查 `baseURL` 是否和实际访问域名一致（含 `https://`），并确认 GitHub 仓库里有 `themes/solitude` |
| **`git push` 提示鉴权失败** | GitHub 已停用账号密码直接推送 | 使用 VS Code / GitHub Desktop 授权登录，或配置 SSH Key / Personal Access Token |

---

## 十、想再折腾一下？主题还能改这些

跑通之后再回头翻主题文件，所有可配置项都在 `themes/solitude/hugo.yaml` 里，改的时候复制到自己的 `hugo.toml` 的 `[params.solitude]` 下覆盖即可：

- **头像和侧栏卡片**：`params.solitude.aside.my_card`，可以放一句自我介绍、几行签名、GitHub / RSS 图标。
- **页脚链接**：`params.solitude.footer`，换成你自己的社交账号。
- **文章评论**：`params.solitude.comment.use` 支持 giscus 等方案，填好仓库信息就能用。
- **首页顶部横幅**：`params.solitude.hometop.banner`，除了标题和简介，还能轮播多个词。

慢慢改，不用一次配完——先把博客跑起来，剩下的都是锦上添花。