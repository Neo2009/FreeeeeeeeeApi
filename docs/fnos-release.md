# 福瑞免费API 3.2.6-1 · fnOS 发行说明

日期：2026-12-25  
上游基线：`Ebony-Vinyl/dsh-our-free-model` v3.2.6（commit `c0b82b6`）  
发行版：**FreeeeeeeeeApi / 福瑞免费API** `3.2.6-1`

## 这是什么

这是给飞牛 fnOS 的个人发行版，提供两个入口：

- `FreeeeeeeeeApi_3.2.6-1_x86.fpk`：x86_64 应用中心手动安装包，内含离线 `linux/amd64` 镜像；
- `freeeeeeeeeapi-linux-amd64.tar.gz`：同一个镜像的 `docker load` 归档；
- `SHA256SUMS`：以上两个文件的校验和。

FPK 应用名 / 容器名 / 镜像名统一为 `freeeeeeeeeapi`，桌面显示 **福瑞免费API**。镜像标识为 `freeeeeeeeeapi:3.2.6-fnos1`。内部沿用了一些上游 `OFM` / `our-free-model` 标识以保持数据与升级路径兼容，说明见根 README。

安装、接入 OpenAI SDK 和 Compose 用法在 [deploy/fnos/README.md](../deploy/fnos/README.md)。API 接入页截图：

![福瑞免费API · API 接入页](../docs/assets/screenshot-api.png)

## 这个发行版做了什么

- **浏览器直接管理**：管理页固定 `18900`，无需 SSH 隧道。
- **局域网推理**：共享 LAN Key，走独立 `18901`；管理端口对局域网不提供推理（返回 404）。
- **安装密码**：`FAPI_ADMIN_PASSWORD` 写入 `OFM_INITIAL_MANAGEMENT_KEY`，只在数据卷还没有 `managementKey` 时生效。
- **管理面防线**：仅私有来源 IP、允许的 Host、同源 Origin/Referer；登录失败 8 次后该来源 IP 锁定 5 分钟；局域网来源不能打开本机取令牌终端。
- **重启持久化**：LAN Key、`forwardKey`、管理密钥、LAN 开关在数据目录里；`--lan-default` 只在首次生效，不覆盖用户保存的关闭选择。
- **品牌**：新名字、小狐狸图标、banner、登录页、侧栏、页脚和文档；独立界面隐藏了上游每日赞助弹窗、赞助菜单与反馈入口。
- **离线安装**：FPK 带镜像；安装回调 `docker load` 并检查镜像，`pull_policy: never` 不访问镜像仓库。
- **构建器**：`deploy/fnos/build-fpk.sh`，支持 Docker 构建，也可以用 `FAPI_IMAGE_TAR` 复用已导出的镜像。

## 验证结果

验证环境：macOS arm64 宿主；Linux VM（Ubuntu 26.04，Docker 29.10 + QEMU amd64 binfmt）构建并运行 `linux/amd64` 镜像；Node 24.24.0；fnpack 1.3.4。

- `node scripts/fnos-lan-admin-test.mjs`：**16/16**（局域网管理、Host/Origin 围栏、限流、初始管理密码、LAN Key 与 OpenAI 风格 Chat、保存设置优先于首次默认值）。
- `node scripts/trust-test.mjs`：通过。
- `node scripts/standalone-lan-test.mjs`：**27/27**。
- `node scripts/standalone-management-test.mjs`：**27/27**。
- `node scripts/standalone-test.mjs`：**23/23**。
- `node scripts/standalone-frontend-test.mjs`、`node scripts/standalone-management-transport-test.mjs`：通过。
- standalone TypeScript 检查：通过。
- `node scripts/build-standalone-ui.mjs --check`：通过（64 个本地资源）。
- 真实 amd64 镜像的容器 E2E（模拟上游 + 从另一 LAN 地址访问）：**20 项断言通过**（健康检查、非 root、LAN 页面/登录、Host 围栏、模型刷新、共享 LAN Key、Chat Completions、错误 Key 401、管理端口 404、重启后 Key/登录保持）。
- 无头 Chrome 浏览器 UI：登录页 → 密码登录 → 概览 → API 接入（显示 LAN 地址）→ 查看密钥返回共享 LAN Key，并通过“不出现赞助弹窗”的检查。
- FPK 生命周期模拟：**9 项通过**（安装校验、`install_callback` 载入内嵌镜像、Compose 解析/启动/健康、LAN 管理页与登录、停止清理）。

## 还没有在真实飞牛上验证的事

**本机没有 x86_64 飞牛设备，所以没有在 fnOS 应用中心实际点过安装。** 下列项目需要真机确认：

1. 应用中心手动安装向导是否正确渲染 `wizard/install`（密码、监听地址、额外域名）并持久化；
2. `install_init` / `install_callback` 在飞牛生命周期中的运行身份和 Docker 权限；
3. `app/ui/config` 的 `type:url` 桌面入口是否打开 `http://<飞牛 IP>:18900/`；
4. `service_port=18900,18901`、`os_min_version=1.2.1200` 与目标飞牛版本的条件是否满足；
5. 升级 / 卸载 FPK 时 Compose 项目、数据目录和权限的实际行为。

另外：FPK 当前**未签名**（`fnpack build --nosign`）；E2E 连接的是本机模拟上游，未从容器调用真实免费模型。免费车道的模型清单、限流、地区可用性和隐私条款由上游决定。

## 真机上机验收清单

1. 飞牛应用中心 → 手动安装 `FreeeeeeeeeApi_3.2.6-1_x86.fpk`；管理密码至少 12 位，监听地址填飞牛 LAN IP。
2. 安装后点击桌面 **福瑞免费API**；应打开 `http://<飞牛 IP>:18900/` 的新品牌管理登录页。用向导密码登录。
3. 浏览器中 **API 接入** 应显示 `http://<飞牛 IP>:18901/v1` 和共享 LAN Key；若未显示，确认“网络访问”已开启并点击应用。
4. 在同网段另一台设备的 OpenAI SDK 中填 base URL 与共享 LAN Key，先列 `/v1/models`，再用一个当前模型 ID 发一条 Chat Completions。
5. 另一台设备打开 `http://<飞牛 IP>:18900/` 应能看到登录页但读不到管理接口；`http://<飞牛 IP>:18900/v1/models` 不应提供推理。
6. 重启容器 / 飞牛后：登录密码仍有效、LAN Key 不变；在管理页轮换 LAN Key 后旧 Key 返回 401。
7. 确认 18900 / 18901 没有在路由器上映射到公网，只在可信 LAN 使用。

## 已知限制

- 管理页只有 **HTTP**，无内置 HTTPS；不要公开到公网。管理面的同源检查按 HTTP 设计，HTTPS 反向代理需要另行适配。
- 没有修改管理密码的 UI；`FAPI_ADMIN_PASSWORD` 只在首次无 `managementKey` 时生效，后续修改需要停止服务后编辑数据目录 `settings.json` 的 `managementKey`（或清空数据重装）。
- 固定端口 `18900` / `18901`，不自动顺延；被占用时先释放。
- 首版一把共享 LAN Key，没有每设备 Key、独立配额或用量隔离。
- Gemini 账号渠道的 Google OAuth 默认 client secret 已从本 fork 移除（需要时自己设置 `CMDC_PAK_GOOGLE_CLIENT_SECRET`）；Windows 专用 Magpie 二进制不在本分支。
- FPK 当前是未签名本机手动安装包，不是应用中心上架包；没有自动升级。
- 免费 ≠ 无限、也不等于私密；不要向公共免费池发送敏感内容。真实来源与隐私说明见 [功能详解](features.md) 和 [网络与隐私边界](privacy-and-network.md)。
