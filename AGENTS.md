# AGENTS.md

本文件说明 AI 或协作者在这个仓库里的工作方式。

## 隐私与通用 README

1. **不要暴露发布者的隐私**。README、示例、截图和提交信息里不要出现：
   - 个人日程、课程、作息
   - 健康状况、训练或饮食记录
   - 真实笔记内容、私人目录名、本机绝对路径
2. 示例一律使用通用内容，例如 `任务 A`、`整理会议记录`、`<你的日记目录>`，不要照搬作者的真实笔记。
3. 不要提交任何 token、密钥、OAuth 凭据，或 `.obsidian` 下的私人配置。
4. 如果发现已发布内容泄露隐私：先改内容，再按需要清理提交历史。

## 这个仓库是什么

- Obsidian 插件 `todo-done-mover-indent`，许可证 GPL-3.0-only。
- 入口 `main.ts`，逻辑在 `src/`，构建产物是 `main.js`。

## 开发

```bash
npm install
npm run build
```

- 修改后至少跑一次 `npx tsc --noEmit -skipLibCheck` 和 `npm run build`。
- 版本号同步修改 `manifest.json`、`package.json`、`versions.json`。
- 发布由仓库所有者决定；不要自行打 tag 或创建 Release。

## 许可证

GPL-3.0-only。第三方代码声明保留在 `NOTICE`，不要删除。
