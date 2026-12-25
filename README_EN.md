<div align="center">
  <img src="docs/assets/banner.png" alt="FreeeeeeeeeApi / 福瑞免费API" width="100%">

  [![release](https://img.shields.io/github/v/release/Neo2009/FreeeeeeeeeApi?display_name=tag&style=flat-square&color=0f5e4e&label=release)](https://github.com/Neo2009/FreeeeeeeeeApi/releases/latest)
  [![fnOS](https://img.shields.io/badge/fnOS-x86__64-17624f?style=flat-square)](#-quick-start)
  [![OpenAI SDK](https://img.shields.io/badge/OpenAI-SDK%20compatible-f2a65a?style=flat-square)](#-openai-sdk)

  <p><strong>A little fox living in your fnOS NAS, handing out free-model keys to your LAN.</strong></p>
  <p><a href="README.md">中文版 README</a></p>
</div>

---

**FreeeeeeeeeApi** (Chinese name: **福瑞免费API**) is a personal fnOS distribution of [Our Free Model](https://github.com/Ebony-Vinyl/dsh-our-free-model). It puts the upstream free-model gateway on a 飞牛 NAS so laptops, phones and agents on the same LAN can share one **LAN Key**.

This is an indie project with a silly name (one F, one r, nine e's) and a serious checklist: keys stay separate, the admin page stays on your LAN, and credentials stay on the NAS.

## What you get

- **One-click fnOS package** — x86_64 FPK with the offline `linux/amd64` image embedded; Docker Compose is supported too.
- **Browser admin on the LAN** — no SSH tunnel; port `18900`.
- **One shared LAN Key** — inference goes through the separate relay on `18901`; the loopback `forwardKey` is never handed out.
- **OpenAI-compatible surface** — `/v1/models`, `/v1/chat/completions`, `/v1/responses`, Anthropic Messages, and more, depending on the selected lane.
- **A cautious front door** — private sources only, Host allowlist, same-origin Origin/Referer checks and an 8-failure / 5-minute login throttle per source IP.
- **Local data** — credentials, settings, usage and keys stay under `/data`; keys and settings survive restarts.

**Not promised:** uptime, unlimited quota, permanent free models, or secrecy of prompts sent to public free pools. Free quota, model availability and privacy terms are decided upstream. The admin page is HTTP only; keep it on a trusted LAN and do not publish ports `18900` or `18901` to the internet.

## 🚀 Quick start

Requirements: fnOS x86_64 (≥ 1.2.1200), Docker Compose available.

1. Download `FreeeeeeeeeApi_3.2.6-1_x86.fpk` from [Releases](https://github.com/Neo2009/FreeeeeeeeeApi/releases/latest) and use **App Center → Manual install**. The package is unsigned (`fnpack --nosign`); confirm you trust it before installing.
2. Set a **management password** (12–128 characters, not your fnOS password) and the **LAN IPv4 address** of the NAS in the install wizard. Leave the extra host field empty if you only use the IP.
3. Click **福瑞免费API** on the fnOS desktop, sign in, then open **API 接入**. Copy the LAN base URL and the shared LAN Key.

OpenAI SDK example:

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://192.168.1.50:18901/v1",
    api_key="<shared LAN Key from API 接入>",
)

print([model.id for model in client.models.list().data])
```

The model list follows the upstream lanes; use a current model ID from `/v1/models` or the console's model list.

<details>
<summary>Install with Docker Compose instead</summary>

```bash
cd deploy/fnos
cp .env.example .env
# Edit .env: set FAPI_ADMIN_PASSWORD and, preferably, bind both ports to the NAS LAN IP.
docker compose up -d --build
```

Open `http://<NAS LAN IP>:18900/` and sign in with `FAPI_ADMIN_PASSWORD`. The named volume is `freeeeeeeeeapi-data`. See [deploy/fnos/README.md](deploy/fnos/README.md) for backup/upgrade and the security boundary.

</details>

## How it is built

The fnOS changes live under [deploy/fnos](deploy/fnos): Dockerfile, Compose file, FPK source, lifecycle scripts and a reproducible `build-fpk.sh`. The LAN-hosted admin mode is opt-in (`--lan-admin`): it validates the Host and source address, keeps a separate login throttle and prevents LAN peers from using local inference on the admin port. The default upstream standalone service remains loopback-only.

For compatibility with upstream data and upgrade paths, some internal identifiers intentionally remain `OFM` / `our-free-model` (`OFM_HOME`, `OFM_INITIAL_MANAGEMENT_KEY`, `ofm-*` MCP tool names and the standalone product id). Visible branding, FPK app id, compose project, image, container and documentation use FreeeeeeeeeApi / 福瑞免费API.

Credential hygiene: upstream embedded a Google OAuth desktop-client secret in the Gemini login defaults. This fork does not ship it — set `CMDC_PAK_GOOGLE_CLIENT_SECRET` (and `CMDC_PAK_GOOGLE_CLIENT_ID` if needed) to use that account channel. The Windows-only `vendor/magpie/bin/magpie-win32-x64.exe` is omitted from this Linux / fnOS branch as well.

- [fnOS release notes, verification and limitations](docs/fnos-release.md)
- [Changelog](CHANGELOG.md)
- [Deployment guide](deploy/fnos/README.md)
- Brand source and screenshots: [docs/assets](docs/assets)

## Verification status

I have no physical x86_64 fnOS box, so this has been exercised in a Linux VM with real Docker (amd64 image under QEMU), a real browser UI test in Chrome, and a simulated FPK lifecycle (wizard variables → embedded image load → Compose → browser login). **Real fnOS App Center installation still needs confirmation on a real device.**

- Verified: unit/regression tests, LAN admin security checks, container E2E, browser UI flow, FPK packaging.
- Not yet verified on hardware: fnOS wizard rendering, desktop entry `type:url`, lifecycle script privileges, upgrade/uninstall behavior.
- E2E uses a local OpenAI-compatible mock upstream; no real free-model call was made from the container.

The full checklist is in [docs/fnos-release.md](docs/fnos-release.md).

## Credits and license

This is a fork of **[Our Free Model](https://github.com/Ebony-Vinyl/dsh-our-free-model)** by Ebony-Vinyl and contributors. Most of the gateway, protocol adapters and free-lane plumbing are theirs; this repository adds the fnOS packaging, browser-managed LAN mode and personal branding.

Licensing follows the upstream [LICENSE](LICENSE): own code is MIT, third-party components include GPL / AGPL / Apache terms (see [LICENSES](LICENSES)). Keep those notices if you redistribute. The upstream sponsor surfaces are hidden from this distribution's standalone UI.

<div align="center">
  <sub>Made by <a href="https://github.com/Neo2009">Neo2009</a> and one lazy fox.</sub>
</div>
