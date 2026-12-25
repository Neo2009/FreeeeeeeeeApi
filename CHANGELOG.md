# Changelog

## 3.2.6-1 · 福瑞免费API 的第一个 fnOS 版

第一个公开的个人发行版，基于 Our Free Model v3.2.6。

### 新名字，新皮

- 项目改名 **FreeeeeeeeeApi / 福瑞免费API**，换上新小狐狸图标、banner、登录页品牌和 API 接入文案。
- 入口改成福瑞免费API；登录后是「福瑞免费API」控制台。
- 独立界面里去掉上游每日赞助弹窗和赞助菜单入口（上游作者与项目仍然在 README 里被认真感谢）。

### 飞牛 fnOS

- 新增 x86_64 FPK：`FreeeeeeeeeApi_3.2.6-1_x86.fpk`，内嵌离线 `linux/amd64` 镜像，应用中心手动安装。
- 新增 Docker Compose 部署（`deploy/fnos/docker-compose.yml`），项目、容器、镜像和卷统一为 `freeeeeeeeeapi`。
- 安装向导：管理密码、监听局域网 IPv4、可选额外管理域名；桌面入口用浏览器直接打开管理页。
- 管理页固定 `18900`，局域网 API 固定 `18901`；服务以非 root 用户运行。

### 局域网直管

- 显式 `--lan-admin` 模式：私有来源、Host 白名单、同源 Origin/Referer 校验；跨站和 DNS rebinding 被拒绝。
- 管理端口对局域网推理返回 404；LAN Key 和 `forwardKey` 分离。
- 局域网登录失败 8 次后，对来源 IP 限流 5 分钟；局域网来源不能打开本机取令牌终端。
- 管理页显示当前浏览器实际使用的 LAN 地址和 LAN Key，不再显示容器内网地址作为“其他地址”。
- 首次管理密码由 `OFM_INITIAL_MANAGEMENT_KEY` 提供，只在没有已存 `managementKey` 时生效。

### 文档与验收

- 重写项目 README；新增英文 README、本 Changelog、`docs/fnos-release.md` 验收清单。
- 新增 `scripts/fnos-lan-admin-test.mjs`，并保留原有 standalone、LAN、management、frontend 回归。

### 兼容性说明

- 内部包/环境/MCP 标识中的 `OFM`、`our-free-model`、`ofm-*` 继续保留，避免弄坏上游数据、设置和升级路径。
- `FAPI_ADMIN_PASSWORD`、`FAPI_LAN_ADMIN_HOSTS`、`FAPI_ADMIN_BIND_IP`、`FAPI_LAN_BIND_IP` 是 Compose 面向用户的变量名；容器内部仍映射到 `OFM_*` 变量。
- 上游 DSH 插件及其更新通道不是这次 fnOS 发行版的验收目标。
- 不内嵌上游的 Google OAuth 默认 client secret（Gemini 账号渠道需设置 `CMDC_PAK_GOOGLE_CLIENT_SECRET`），并移除 Windows 专用的 Magpie 二进制；Linux / fnOS 网关不需要它。
