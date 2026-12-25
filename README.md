<div align="center">
  <img src="docs/assets/banner.png" alt="福瑞免费API · FreeeeeeeeeApi" width="100%">
  <br>

  [![release](https://img.shields.io/github/v/release/Neo2009/FreeeeeeeeeApi?display_name=tag&style=flat-square&color=0f5e4e&label=release)](https://github.com/Neo2009/FreeeeeeeeeApi/releases/latest)
  [![fnOS](https://img.shields.io/badge/飞牛-fnOS%20x86__64-17624f?style=flat-square)](#-三步开箱)
  [![OpenAI SDK](https://img.shields.io/badge/OpenAI-SDK%20兼容-f2a65a?style=flat-square)](#-接入-openai-sdk)
  [![upstream](https://img.shields.io/badge/based%20on-Our%20Free%20Model%20v3.2.6-e8b978?style=flat-square)](https://github.com/Ebony-Vinyl/dsh-our-free-model)
  [![license](https://img.shields.io/badge/license-see%20LICENSE-9ca3af?style=flat-square)](LICENSE)

  <p><strong>一只住在飞牛 NAS 里的小狐狸，给局域网设备发免费模型钥匙。</strong></p>
  <p>数一下：1 个 F、1 个 r、9 个 e。名字是随便起的，网关是认真写的。</p>
</div>

---

## 这是啥？

**福瑞免费API（FreeeeeeeeeApi）** 是一个给飞牛 fnOS 做的个人发行版：把 [Our Free Model](https://github.com/Ebony-Vinyl/dsh-our-free-model) 的免费模型网关装进飞牛，让局域网里的电脑、手机和 Agent 共用一把 **LAN Key**。

装好后：

- 从飞牛桌面点开图标，浏览器直接进管理页；
- 在 **API 接入** 复制地址和共享 LAN Key；
- 把地址填进 OpenAI SDK 的 `base_url`，就能列出模型、聊天、流式输出。

模型来自上游的免费车道、账号渠道或你自己的 API Key。它**不生产模型，也不承诺永久免费**；它只是把钥匙递给你。🦊

> 个人项目的边界：只在可信局域网里用。别把管理端口 `18900` 或 API 端口 `18901` 暴露到公网。

## 它能做什么

| | |
| --- | --- |
| 🧰 **两种安装方式** | x86_64 飞牛 **FPK 一键安装**（离线镜像已内置）或 Docker Compose |
| 🖥️ **浏览器直接管理** | 管理页在 `18900`，不需要 SSH 隧道 |
| 🔑 **一把共享 LAN Key** | 局域网推理走独立 `18901`，不用把本机 `forwardKey` 分给其他人 |
| 🔌 **OpenAI SDK 兼容** | `/v1/models`、`/v1/chat/completions`、`/v1/responses`、Anthropic Messages 等 |
| 🛡️ **管理面有单独的门** | 仅私有来源、允许的 Host、同源 Origin/Referer；登录失败 8 次锁定来源 IP 5 分钟 |
| 💾 **数据留在 NAS** | 凭据、模型设置、用量看板都在本机；设置和 LAN Key 重启后保留 |
| 🎨 **改了皮** | 新名字、新小狐狸图标、新登录页；去掉了上游的每日赞助弹窗和赞助菜单入口 |

不支持的事情也要说清楚：管理页只有 **HTTP**，没有内置 HTTPS；首版不做每设备独立 Key、不做配额面板、不做公网暴露。隐私、限流与第三方条款见文末和 [部署手册](deploy/fnos/README.md)。

## 🚀 三步开箱

> 目标：**飞牛 fnOS x86_64，版本 ≥ 1.2.1200，Docker Compose 可用**。

1. 到 [Releases](https://github.com/Neo2009/FreeeeeeeeeApi/releases/latest) 下载 `FreeeeeeeeeApi_3.2.6-1_x86.fpk`，在飞牛 **应用中心 → 手动安装** 选择它。
   当前包使用 `fnpack --nosign` 打包，没有开发者证书，系统会提示“未验证”，确认来源后再继续。
2. 安装向导里设置一个 **管理密码**（12–128 位，别和飞牛登录密码一样），并填上 **飞牛的局域网 IP**（例如 `192.168.1.50`）。只用 IP 访问时，额外域名留空。
3. 从桌面点击 **福瑞免费API**，用刚才的密码登录 → 打开 **API 接入** → 复制“API Base URL”和“网络密钥”。

管理端口固定为 `18900`，局域网 API 端口固定为 `18901`。如果“网络访问”被关掉了，在 API 接入页重新打开即可。

### 接入 OpenAI SDK

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://192.168.1.50:18901/v1",  # 管理页「API 接入」里的地址
    api_key="<管理页「API 接入」里的共享 LAN Key>",
)

print([m.id for m in client.models.list().data])

reply = client.chat.completions.create(
    model="<从上面 /v1/models 里选一个模型 ID>",
    messages=[{"role": "user", "content": "你好，小狐狸"}],
)
print(reply.choices[0].message.content)
```

模型 ID 会随上游清单变化，**以管理页的「模型清单」或 `/v1/models` 的当前返回为准**。

<details>
<summary>用 Docker Compose 安装（不装 FPK 也可以）</summary>

```bash
cd deploy/fnos
cp .env.example .env
# 编辑 .env：改 FAPI_ADMIN_PASSWORD，建议把 FAPI_ADMIN_BIND_IP / FAPI_LAN_BIND_IP 设为飞牛局域网 IP
docker compose up -d --build
```

然后打开 `http://<飞牛局域网 IP>:18900/`，使用 `FAPI_ADMIN_PASSWORD` 登录。数据卷名为 `freeeeeeeeeapi-data`。
完整参数、备份、升级和绑定地址说明在 [deploy/fnos/README.md](deploy/fnos/README.md)。

</details>

## 🦊 小狐狸的规矩

- **管理 key 和 LAN Key 分家。** 管理页的 `forwardKey` 只在容器回环可用；局域网设备拿到的只有 `standaloneLanKey`。管理端口 `18900` 对局域网推理返回 404。
- **门只向可信局域网开。** `--lan-admin` 是显式开关；Host 只认私有 IP literal 或 `FAPI_LAN_ADMIN_HOSTS`（进程内沿用兼容名 `OFM_LAN_ADMIN_HOSTS`）里明确写的域名；跨站、DNS rebinding Host、公网来源都会被拒绝。
- **管理密码只初始化一次。** 它只在数据目录里还没有 `managementKey` 时写入；之后改 `.env` 不会覆盖。目前没有改密码的 UI。
- **LAN Key 可以轮换。** 在「API 接入 → 网络访问」里点“轮换网络密钥”，旧 Key 立刻失效。谁有这个 Key，谁就能花上游额度；别把它贴到公开群。
- **免费 ≠ 无限，也不等于私密。** 额度、限流、模型去留由上游决定。公开免费池可能记录提示词，别往里面塞密码、密钥、身份证和商业机密。EAC 协付会转发完整请求，详见上游的[网络与隐私边界](docs/privacy-and-network.md)。
- **不要在公网开端口。** 这是为家庭局域网设计的小工具，不是公网 SaaS。需要公网访问就自己套 VPN；HTTPS 反向代理目前没有适配管理面的同源检查。

## 🧪 现在验证到哪一步

我没有真实的 x86_64 飞牛设备，所以：

- ✅ 已在本机跑过 Node 回归、真实 `linux/amd64` 镜像的容器 E2E、无头 Chrome 的浏览器 UI 测试，以及 FPK 生命周期模拟（安装向导变量 → 载入内嵌镜像 → Compose 启动 → 浏览器登录）。
- ✅ FPK 用官方 `fnpack 1.3.4` 成功打包。
- ⚠️ 还没在真实 fnOS 应用中心点过“安装”；桌面入口、向导渲染、生命周期脚本的运行身份需要上机确认。详细清单在 [docs/fnos-release.md](docs/fnos-release.md)。
- ⚠️ E2E 用的是本机模拟上游，没有调用真实免费模型；模型可用性取决于你的网络和上游。

<details>
<summary>更细的验证记录与变更</summary>

- [fnOS 发行说明、验收清单与已知限制](docs/fnos-release.md)
- [CHANGELOG](CHANGELOG.md)
- 测试入口：`node scripts/fnos-lan-admin-test.mjs`，以及上游回归的 `node scripts/standalone-lan-test.mjs`、`node scripts/standalone-management-test.mjs` 等。
- 截图：[API 接入](docs/assets/screenshot-api.png)

</details>

## 🛠 开发者备注

这个仓库是 [Ebony-Vinyl/dsh-our-free-model](https://github.com/Ebony-Vinyl/dsh-our-free-model) v3.2.6 的 fork。个人维护，更新会跟上游慢慢来，不追 `main`。为了不把升级和持久化数据弄坏，**内部保留了一些 `OFM` / `our-free-model` / `ofm-*` 标识**（例如 `OFM_HOME`、`OFM_INITIAL_MANAGEMENT_KEY`、MCP 工具名、设置路径）；你看到的品牌、FPK 应用名、容器、镜像和文档已经换成 `FreeeeeeeeeApi` / 福瑞免费API。

- 飞牛部署改动：[deploy/fnos](deploy/fnos) · [Dockerfile](deploy/fnos/Dockerfile) · [FPK 构建脚本](deploy/fnos/build-fpk.sh)
- 局域网管理校验：[src/trust.js](src/trust.js) · [packages/standalone/remote-admin.mjs](packages/standalone/remote-admin.mjs)
- 前端品牌：`packages/standalone/frontend/i18n.mjs`、`app.tsx`、`components/shell.tsx`；图标和 banner 的源文件在 [docs/assets](docs/assets)
- 上游的 DSH 插件、账号渠道、本地模型工作台等代码基本保持原样；这个发行版的验收重点是独立 fnOS 网关。
- 凭据卫生：上游的 Gemini 登录默认值里内嵌了一个 Google OAuth 客户端 secret。这个 fork 不带上它——需要 Gemini 账号渠道时，请设置 `CMDC_PAK_GOOGLE_CLIENT_SECRET`（必要时同时设置 `CMDC_PAK_GOOGLE_CLIENT_ID`）。Windows 专用的 `vendor/magpie/bin/magpie-win32-x64.exe` 也从 Linux / fnOS 分支移除了。

想复现 FPK：

```bash
FNPACK=/path/to/fnpack deploy/fnos/build-fpk.sh
# 或复用已经导出的镜像（没有 Docker 的本机也能打包）：
FNPACK=/path/to/fnpack \
FAPI_IMAGE_TAR=/path/to/freeeeeeeeeapi-linux-amd64.tar.gz \
deploy/fnos/build-fpk.sh
```

产物在 `../artifacts/`（默认相对仓库根），包括 FPK、镜像 tar 和 `SHA256SUMS`。

## 💛 给上游的掌声

没有 **[Our Free Model](https://github.com/Ebony-Vinyl/dsh-our-free-model)** 就没有这只狐狸。免费车道、账号渠道、网关协议适配、前端和那些踩过的坑，绝大部分都是上游和 contributors 的成果；这个仓库主要是飞牛打包、局域网直接管理和个人品牌层。

- 上游：<https://github.com/Ebony-Vinyl/dsh-our-free-model>
- 原项目文档（仍保留在仓库里）：[独立服务说明](packages/standalone/README.md)、[中文快速上手](docs/standalone-quickstart-zh.md)、[上游功能与边界](docs/features.md)
- 许可证：本项目沿用上游的 [LICENSE](LICENSE)（自有代码 MIT，第三方组件含 GPL / AGPL / Apache 等，详见 [LICENSES](LICENSES)）。分发或二次修改前请自己读一遍；尤其别把别人的许可证声明删了。
- 赞助商：上游原本的赞助内容在本发行版的独立界面里隐藏了；上游社区和作者仍值得一颗 Star。

---

<div align="center">
  <sub>由 <a href="https://github.com/Neo2009">Neo2009</a> 和一只爱偷懒的小狐狸维护 · 2026</sub><br>
  <sub>如果它今天刚好能连上，那就先蹭一口；连不上也别急，去给上游提个 Issue。</sub>
</div>
