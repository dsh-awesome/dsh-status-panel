# 状态面板项目规则

遵循 [AGENTS.md](./AGENTS.md)。查看 DSH 所在设备的资源占用和进程，适用于 DSH 桌面端和浏览器（Web 端显示服务器状态）。

## 基本信息

- 包名：`@dsh-awesome/dsh-status-panel`。
- 入口：`sidebar.footer.action`（侧栏底部资源摘要及面板入口）、`main`（面板页面，通过 `ctx.layout.selectPanel` 打开）。
- 捆绑依赖：`systeminformation`（许可证汇总到 `dist/THIRD-PARTY-NOTICES.txt`），仅使用其只读查询。

## 接口与协议

- HTTP 路由：`GET /api/dsh-status-panel/snapshot`（只读）。

## 实现约束

- 采样与开销：服务端从加载起每 2 秒采样一次并在内存保留 1 小时历史（以 `shared.ts` 的 `interval`、`historyWindow` 为准，改动同步 README），磁盘每 30 秒读一次。macOS 每次采样会起 `vm_stat`、`netstat` 子进程，新增常驻指标前须评估开销，仅面板打开时需要的指标放进 `read()`。页面隐藏时客户端停止轮询。
- 宿主 DOM 依赖（升级 DSH 必查）：`layout.css` 用 `:has()` 调整侧栏底部摘要行，属有意例外，保留注释。
- 平台差异：进程 CPU 占用以全部核心满载为 100%（macOS 的 `ps` 按单核计算，由 `server/platform.ts` 除以逻辑核心数）；进程数以 `shared.ts` 的 `topCount` 为准（改动同步 README）。新增指标须在 macOS、Linux、Windows 核对语义一致。
