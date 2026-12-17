# 状态面板

查看 DSH 所在设备的资源占用和进程。

## 安装

在 DSH Desktop 或 DSH Web 的“插件 → 添加插件”中输入 `@dsh-awesome/dsh-status-panel`。

## 使用

点击侧边栏底部的资源用量打开面板，再次点击返回会话。右上角可切换最近 2 分钟、15 分钟或 1 小时的趋势。

- **侧边栏** 显示 CPU、内存和系统盘的使用率，以及下载速度。
- **进程** 按 CPU 或内存占用列出前 5 个进程。CPU 占用按全部核心计算，所有核心满载为 100%。
- **历史记录** 每 2 秒采样一次，重启 DSH 后清空。

使用 DSH Web 时，面板显示服务器的状态。

## 开发

```sh
npm ci
npm run check
npm pack --pack-destination artifacts
```
