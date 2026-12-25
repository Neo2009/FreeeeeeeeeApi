#!/usr/bin/env node
import path from 'node:path'
import { startStandalone } from './service.mjs'

const usage = `FreeeeeeeeeApi 独立本地服务
用法：node packages/standalone/cli.mjs [选项]

  --port <端口>       监听端口，默认 18900（冲突时自动选择可用端口）
  --data-dir <目录>   数据目录，默认 OFM_HOME 或 ~/.our-free-model
  --no-refresh        跳过启动与周期刷新；仍可手动刷新和推理
  --probe             已停用（保留兼容）：自动探测不会发送任何请求
  --host <地址>       管理监听地址；默认 127.0.0.1，--lan-admin 时默认 0.0.0.0
  --lan-admin         显式开启局域网管理页（仅信任局域网来源；默认关闭）
  --lan-default       首次启动即启用 LAN 中继；之后以保存的设置优先
  --lan               启用并保存 LAN 推理中继（独立密钥，管理页仍仅限本机）
  --no-lan            关闭并保存 LAN 推理中继
  --lan-port <端口>   保存 LAN 期望端口，默认 0；不会单独开启中继
  --help              显示帮助
`

async function main() {
  const options = {}
  for (let index = 2; index < process.argv.length; index++) {
    const flag = process.argv[index]
    if (flag === '--help') { process.stdout.write(usage); return }
    if (flag === '--no-refresh') { options.refresh = false; continue }
    if (flag === '--probe') { options.probe = true; continue }
    if (flag === '--lan-admin') { options.allowLanAdmin = true; continue }
    if (flag === '--lan-default') { options.lanDefault = true; continue }
    if (flag === '--lan' || flag === '--no-lan') { options.lanEnabled = flag === '--lan'; continue }
    if (!['--port', '--data-dir', '--lan-port', '--host'].includes(flag) || !process.argv[index + 1] || process.argv[index + 1].startsWith('--')) {
      throw new Error(`未知选项或缺少参数：${flag}`)
    }
    const value = process.argv[++index]
    if (flag === '--port' || flag === '--lan-port') {
      if (!/^\d+$/.test(value) || Number(value) > 65535) throw new Error('端口必须为 0 到 65535 的整数')
      options[flag === '--port' ? 'port' : 'lanPort'] = Number(value)
    } else if (flag === '--data-dir') options.dataDir = path.resolve(value)
    else options.host = value
  }
  if (options.allowLanAdmin && options.host === undefined) options.host = '0.0.0.0'
  const env = process.env ?? {}
  const trustedHosts = String(env.OFM_LAN_ADMIN_HOSTS ?? '').split(',').map(host => host.trim()).filter(Boolean)
  if (trustedHosts.length > 0) options.trustedLanAdminHosts = trustedHosts
  if (typeof env.OFM_INITIAL_MANAGEMENT_KEY === 'string' && env.OFM_INITIAL_MANAGEMENT_KEY !== '') {
    options.initialManagementKey = env.OFM_INITIAL_MANAGEMENT_KEY
  }
  const service = await startStandalone({ ...options, backgroundLocalHub: true })
  let stopping = false
  const shutdown = () => {
    if (stopping) return
    stopping = true
    void service.close().catch(error => {
      process.stderr.write(`停止失败：${error.message}\n`)
      process.exitCode = 1
    })
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
  if (options.allowLanAdmin) {
    process.stdout.write(`${service.product} ${service.version}\n管理页面：请从飞牛应用入口打开，或 http://<飞牛局域网 IP>:<管理端口>/\n管理员密码：安装时设置的管理密码\n本机 API 仅回环可调用；局域网客户端请使用管理页显示的 LAN API 地址和 LAN Key。\nAPI Key 保存在：${service.keyFile}\n`)
  } else {
    process.stdout.write(`${service.product} ${service.version}\n管理页面（10 分钟内一次性登录）：${service.managementUrl}\nAPI：${service.url}/v1\nAPI Key 保存在：${service.keyFile}\n`)
  }
  if (service.lan.running) {
    process.stdout.write(options.allowLanAdmin
      ? 'LAN API：请在管理页「API 接入」查看局域网 API 地址\nLAN Key：请在管理页「API 接入」查看共享 LAN Key（独立于本机 API Key）\n'
      : `LAN API：${service.lan.baseUrls.join(', ') || `端口 ${service.lan.port}`}\nLAN Key：请在本机管理接口中查看（独立于本机 API Key）\n`)
  } else if (service.lan.error) process.stderr.write(`${service.lan.error}\n`)
}

main().catch(error => {
  process.stderr.write(`启动失败：${error.code === 'EEXIST' ? '数据目录已有服务运行，或 service.lock 的归属无法确认；请先退出已有服务。Windows 和 Linux 会自动回收已确认进程退出的陈旧锁。' : error.message}\n`)
  process.exitCode = 1
})
