# 状态面板

查看 DSH 所在设备的资源占用和进程。

## 安装

在 DSH 的“插件 → 添加插件”中输入 `@dsh-awesome/dsh-status-panel`。

## 使用

点击侧边栏底部的资源摘要打开或关闭面板，右上角可切换最近 2 分钟、15 分钟或 1 小时的趋势。使用 DSH Web 时显示服务器状态。

- **侧边栏**：实时显示 CPU、内存、系统盘使用率与下载速度。
- **进程**：按 CPU 或内存占用列出前 5 个进程（CPU 占用按全部核心满载 100% 计算）。
- **历史记录**：每 2 秒采样一次，仅存于内存，重启 DSH 后清空。

## 开发

```sh
npm ci
npm run check
npm pack --pack-destination artifacts
```
