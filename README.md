# AI Games Platform

基于 GitHub Pages、Topic 标签与 GitHub Actions 构建的**去中心化小游戏发现平台与 AI 接入规范**。

## 核心设计原则
1. **面向 AI 的接入协议**：规范文档（`AGENTS.md`、`docs/AI_INTEGRATION_SPEC.md`）与 JSON Schema 直接面向 AI Coding Agent 编写，方便 AI 一键生成并发布合规小游戏。
2. **强元数据、弱实现绑定**：平台只强制校验 `game.manifest.json`（游戏名/多语言、Logo、简介、标签、单机/局域网模式声明）；本地缓存、存档导入导出、云存档和局域网联机仅作为推荐指引提供。
3. **GitHub 原生热度**：通过 Actions 扫描自动汇总仓库的 Stars、Forks 与最近活跃度，零自建统计后端。
4. **一键创建游戏仓库**：通过模板子仓库 `ai-games-template` 提供开箱即用的游戏脚手架。

## 快速启用
1. 修改 `config/platform.config.json` 中的 `templateRepo` 与 `platformRepo` 为你的 GitHub 组织/用户名。
2. 开启本仓库的 **GitHub Pages**（Source 选择 `GitHub Actions`）。
3. 手动触发一次 `Update Game Registry` Workflow 即可开始扫描带 `ai-minigame` 标签的仓库。

## 本地预览
```bash
node scripts/build-registry.mjs --seed
python3 -m http.server 8080 --directory site
```
