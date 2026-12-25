# 福瑞免费API · 飞牛 fnOS 发行版

**FreeeeeeeeeApi（福瑞免费API）** 是 [Our Free Model](https://github.com/Ebony-Vinyl/dsh-our-free-model) v3.2.6 的 fnOS 个人发行版。本目录放的是这个发行版自己的部署改动：

- 用 **FPK 一键安装**（x86_64）或 **Docker Compose** 在飞牛上运行独立服务；
- 在局域网浏览器里 **直接打开管理页**，不需要 SSH 隧道；
- 给局域网设备共用一把 **共享 LAN Key**，通过 OpenAI 兼容接口调用模型；
- 默认仍只监听回环；局域网管理必须由部署入口显式开启。

> 这是个人 fork，不是上游官方发行包，也没有提交到飞牛应用中心。FPK 用 `fnpack build --nosign` 构建，仅供本机手动安装与测试；系统可能显示“未经验证应用”的提示。正式分发前需要申请开发者证书并签名，并复核许可证义务。

## 1. 选哪条部署路线

| 路线 | 入口 | 适合 |
| --- | --- | --- |
| FPK 手动安装 | 飞牛应用中心 → 手动安装 → `FreeeeeeeeeApi_3.2.6-1_x86.fpk` | 想从飞牛桌面点击图标、用浏览器管理 |
| Docker Compose | 本目录的 `docker-compose.yml` | 已在用 Docker Compose，或想自己查看/改服务配置 |

两条路线使用同一个镜像，行为一致。FPK 固定管理端口 `18900`、局域网 API 端口 `18901`；Compose 也使用这两个端口。

### 环境要求

- 飞牛 fnOS x86_64，版本 `>= 1.2.1200`（多端口 manifest 能力所需），Docker Compose 可用。
- 至少预留约 1 GB 磁盘给镜像与数据；CPU 仅做转发，不运行模型推理。
- 局域网能访问飞牛；**不要把 18900 / 18901 端口通过路由器转发到公网**。

## 2. FPK 一键安装

1. 从 [Releases](https://github.com/Neo2009/FreeeeeeeeeApi/releases/latest) 下载 `FreeeeeeeeeApi_3.2.6-1_x86.fpk`（未签名）。
2. 飞牛桌面打开 **应用中心 → 设置 / 手动安装**，选择该 FPK，按系统提示确认未验证应用。
3. 安装向导填写：
   - **管理密码**：12–128 个字符，请为福瑞免费API单独设置，不要复用飞牛登录密码；
   - **监听 IPv4 地址**：推荐填写飞牛的局域网 IP（例如 `192.168.1.50`），这样只绑定该网卡。留 `0.0.0.0` 会监听所有接口；
   - **额外管理域名**：只用 `http://<飞牛局域网 IP>:18900` 访问时留空；若用 `fnos.local` 等域名访问，把主机名填在这里（逗号分隔）。
4. 安装完成后，从飞牛桌面点击 **福瑞免费API** 图标，会在浏览器打开 `http://<飞牛 IP>:18900/`。
5. 输入安装时设置的管理密码登录。进入 **API 接入**：
   - 页面顶部的 API Base URL 和 API Key 会显示为 **局域网 API 地址** 和 **共享 LAN Key**（前提是网络中继已开启，FPK 首次安装默认开启）；
   - 若提示“先启用网络访问”，在下方“网络访问”卡片打开并点击应用，端口固定为 `18901`。
6. 把 API Base URL 和 LAN Key 复制到局域网设备。模型 ID 以 `GET /v1/models` 的返回或控制台“模型清单”里的 ID 为准。

安装包里已经带了 `linux/amd64` 容器镜像，安装时不依赖 Docker Hub 拉取。它仍会在首次启动时访问各模型上游，飞牛需要有访问对应上游的网络路径。

### 数据、升级与卸载

- FPK 的数据位于飞牛应用数据目录（`${TRIM_PKGVAR}`，可通过 SSH 查看 `/var/apps/freeeeeeeeeapi/var` 下的 `settings.json`、`channel-credentials.json` 等）。该目录包含明文凭据与所有 API Key，请限制访问并做好备份。
- 升级：用新版本 FPK 覆盖安装；`upgrade_callback` 会导入新镜像。升级不会重置已保存的 `managementKey`、LAN Key 和模型配置。
- 卸载：当前 FPK 不删除数据；重新安装后可以继续使用原数据。若要清空，卸载后手工删除应用数据目录。
- **管理密码修改**：目前没有改管理密码的 UI。首次安装的 `OFM_INITIAL_MANAGEMENT_KEY` 只在数据目录里还没有 `managementKey` 时生效；后续改密码需要停止服务后修改数据 `settings.json` 中的 `managementKey` 再启动，或清空数据重新安装。不要忘记：清空数据会丢失账号凭据和 LAN Key。
- 没有内置自动更新；请用新的已验收 FPK 覆盖升级。

### 使用限制与安全边界

- `18900` 是**管理端口**，开启 `--lan-admin` 后能从局域网访问，但仅限私有地址来源、允许的 Host、同源 Origin/Referer 请求；登录失败 8 次锁定该来源 IP 5 分钟；局域网来源不能使用本机终端取令牌入口。
- 管理端口对局域网请求**不提供模型推理**（`/v1/*` 返回 404）。推理走 `18901` 中继，使用独立的 `standaloneLanKey`；本机 `forwardKey` 在局域网中继上无效。
- 服务是 **HTTP**，没有内置 HTTPS。请只在可信局域网中使用，不要把端口或反向代理暴露到公网；当前管理请求的同源检查按 HTTP 设计，HTTPS 反向代理需要另行适配。
- `0.0.0.0` 监听会包含飞牛上其他接口。飞牛装有多网卡或 VPN 时，优先把向导里的监听地址填为具体局域网 IP，并用飞牛防火墙 / 路由器 ACL 限制来源网段。
- 免费模型额度由上游按出口 IP / 会话控制，不是无限量，也不能保证长期可用。Kilo 等公共免费池可能记录提示词；不要通过它们发送密码、密钥、身份信息或商业机密。

## 3. Docker Compose 部署

在仓库根目录：

```bash
cd deploy/fnos
cp .env.example .env
# 编辑 .env：至少改 FAPI_ADMIN_PASSWORD；建议把监听地址绑定到 LAN IP
docker compose up -d --build
```

然后：

- 浏览器打开 `http://<飞牛局域网 IP>:18900/`，用 `.env` 里的 `FAPI_ADMIN_PASSWORD` 登录；
- 在 **API 接入** 页面复制局域网 API 地址和 LAN Key；
- 查看日志：`docker compose logs -f freeeeeeeeeapi`。

Compose 默认把 `18900`/`18901` 发布到 `0.0.0.0`，并通过环境变量 `FAPI_ADMIN_BIND_IP` / `FAPI_LAN_BIND_IP` 允许绑定到具体 NAS IP。建议在 `.env` 里填具体 IP，并在防火墙只允许局域网来源。

### 常用操作

```bash
# 备份数据卷（包含明文密钥，注意保管）
docker run --rm -v freeeeeeeeeapi-data:/data -v "$PWD":/backup alpine \
  tar -czf /backup/freeeeeeeeeapi-data-backup.tar.gz -C /data .

# 停止 / 重启
docker compose stop
docker compose up -d

# 重新构建镜像并重启
docker compose up -d --build
```

- 数据卷名：`freeeeeeeeeapi-data`。
- 服务默认监听：管理 `18900`、局域网 API `18901`。
- `FAPI_ADMIN_PASSWORD` 会在容器内映射为 `OFM_INITIAL_MANAGEMENT_KEY`（内部兼容名），只在数据卷里还没有管理密钥时生效；之后修改 `.env` 不会覆盖已保存的密码。
- `FAPI_LAN_ADMIN_HOSTS` 会映射为内部 `OFM_LAN_ADMIN_HOSTS`，用于自定义管理域名。
- 通过管理页轮换 LAN Key 后，旧 Key 立即失效；所有局域网设备需更新配置。

### 自己构建 FPK

```bash
FNPACK=/path/to/fnpack deploy/fnos/build-fpk.sh
# 或者用已导出的镜像打包（本机没有 Docker 也可以）：
FNPACK=/path/to/fnpack \
FAPI_IMAGE_TAR=/path/to/freeeeeeeeeapi-linux-amd64.tar.gz \
deploy/fnos/build-fpk.sh
```

产物默认写到仓库上级的 `artifacts/`：`FreeeeeeeeeApi_3.2.6-1_x86.fpk`、`freeeeeeeeeapi-linux-amd64.tar.gz`、`SHA256SUMS`。需要 Docker（BuildKit / buildx）和官方 `fnpack 1.3.4`。

## 4. OpenAI SDK 接入

管理页里复制到的 LAN API 地址通常是 `http://<飞牛 LAN IP>:18901/v1`。示例（Python OpenAI SDK）：

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://192.168.1.50:18901/v1",
    api_key="<管理页 API 接入里的共享 LAN Key>",
)

models = client.models.list()
print([m.id for m in models.data])

response = client.chat.completions.create(
    model="<从 /v1/models 复制的模型 ID>",
    messages=[{"role": "user", "content": "你好，小狐狸"}],
)
print(response.choices[0].message.content)
```

命令行等价检查：

```bash
curl http://192.168.1.50:18901/v1/models \
  -H "Authorization: Bearer <LAN Key>"
```

`/v1/chat/completions`（含 `stream: true`）、`/v1/responses` 和 Anthropic Messages 入口的列表与限制见仓库的[独立服务说明](../../packages/standalone/README.md)。模型清单可能随上游刷新；控制台“模型清单”和 `/v1/models` 的当前返回是最终依据。

## 5. 本分发改了什么

- `src/trust.js`：增加显式 LAN-admin Host / 私有来源校验，默认 loopback 行为保持不变。
- `scripts/fnos-lan-admin-test.mjs`：覆盖局域网管理、同源围栏、限流、初始管理密码、LAN Key、OpenAI 风格请求与重启持久化。
- `scripts/standalone-lan-test.mjs` 与现有测试继续回归。
- `packages/standalone/cli.mjs`：新增 `--lan-admin`（显式开启局域网管理）、`--host`、`--lan-default`（仅首次启用，已保存设置优先）；环境变量 `OFM_INITIAL_MANAGEMENT_KEY`、`OFM_LAN_ADMIN_HOSTS`。
- `packages/standalone/service.mjs` / `management.mjs`：可选的局域网管理模式、按请求 Host 生成管理页与局域网 API 地址、管理员登录限流、管理端口不承载局域网推理。
- 前端：福瑞免费API品牌、局域网管理登录文案与跳转逻辑、API 接入页在局域网模式展示共享 LAN 地址和 LAN Key；独立界面不显示上游赞助弹窗和赞助菜单。
- `Dockerfile` / `docker-compose.yml` / `container-entrypoint.sh` / `build-fpk.sh` / `fpk/`：x86_64 镜像、离线 FPK 安装与运维配置。

上游默认的独立服务仍是 loopback-only；不传 `--lan-admin` 时上面的新能力不会启用。内部 `OFM` / `our-free-model` / `ofm-*` 标识保留作兼容用途，原因见根 [README](../../README.md)。

## 6. 已知验证边界

本工作区没有真实飞牛 fnOS 设备，因此：

- 已在本机 Linux 容器内验证镜像构建与启动行为；回环、容器网络、端口和浏览器路径的端到端验证状态以 [docs/fnos-release.md](../../docs/fnos-release.md) 为准。
- FPK 已用官方 `fnpack 1.3.4` 打包，但**尚未在真实飞牛应用中心安装验收**（安装向导变量、Docker 项目生命周期、桌面入口和升级流程需上机确认）。
- 上游免费模型来自第三方，真实账号渠道、OAuth 登录、上游限流和账号条款都不在本分发的验收承诺中。
