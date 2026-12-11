# To-Do to Done Mover (Indent)

A fork of [DonnervS/obsidian-todo-done-mover](https://github.com/DonnervS/obsidian-todo-done-mover) with one focused change: completed tasks are moved into `DoneList` **after the latest list item**, and **inherit its indentation**, so they become siblings of the latest DoneItem instead of being appended at column 0 after trailing callouts.

> 一个 Obsidian 插件：勾选完成后，把任务自动移动到 `DoneList`，并和最新那条 DoneItem **同级缩进吸附**。

## 和原版的区别

原版：

- 插到 Done 区“最后一条非空行”后面
- 任务会被还原到顶格（0 缩进）
- 如果 Done 区后面还有 `[!danger]` 之类的 callout，任务会跑到 callout 后面

本 fork：

- 插到 Done 区**最后一条列表项**后面（忽略后面的 callout / 普通段落）
- 任务缩进会**复制最后一条列表项的前导空白**
- 所以如果最新 DoneItem 是 `\t6. 总结...`，新任务就是 `\t- [x] ...`，和它同级

## 效果

移动前：

```markdown
## DoneList

2. 把工程制图翘了
	1. 写下感受
	6. 总结出了我的笔记空行风格，以便 AI 把笔记变得赏心悦目

[!danger] 记得完成数学作业
```

勾选一个 TODO 后：

```markdown
## DoneList

2. 把工程制图翘了
	1. 写下感受
	6. 总结出了我的笔记空行风格，以便 AI 把笔记变得赏心悦目
	- [x] 高数作业 ✅ 2026-12-11

[!danger] 记得完成数学作业
```

## 安装

### 手动安装

1. 从 [Releases](https://github.com/SavingPot/obsidian-todo-done-mover-indent/releases) 下载 `main.js` 和 `manifest.json`
2. 放到：

```text
<你的 vault>/.obsidian/plugins/todo-done-mover-indent/
```

3. 重载 Obsidian，在 `Settings → Community plugins` 启用 **To-Do to Done Mover (Indent)**

### BRAT

1. 安装并启用 [BRAT](https://github.com/TfTHacker/obsidian42-brat)
2. 在 BRAT 里添加：

```text
SavingPot/obsidian-todo-done-mover-indent
```

3. 启用插件

## 设置

| 设置 | 说明 | 默认 |
|---|---|---|
| Auto mode | 勾选后自动移动 | 关 |
| Done heading | 目标标题文本，不含 `##` | `DoneList` |
| Append completion date | 移动到任务末尾追加 `✅ YYYY-MM-DD` | 开 |
| Excluded folders/files | 这些路径下不自动移动（手动命令仍可用） | 空 |

## 使用

1. 在笔记里准备一个 Done 区，例如：

```markdown
## DoneList

1. 已完成的事
```

2. 在任意位置写一个 `- [ ]` 任务：

```markdown
- [ ] 写高数作业
```

3. 勾选它。约 0.4 秒后，它会移动到 `DoneList` 的最后一条列表项后面，缩进与最后一条同级。

## 注意

- 只处理 **`- [ ]`** 任务；`* [ ]` 和 `+ [ ]` 不会被识别。
- 自动移动依赖编辑视图的 `editor-change`；在 **Reading view** 里勾选可能不会触发。
- 会移动当前笔记里**所有**已完成的 `- [ ]` 任务（包括每日习惯等），不会只限定某一个 section。
- 目标标题按文本匹配，不区分标题级别；默认 `DoneList`。
- 如果 Done 区没有列表项，会退回到最后一条非空行/标题。

## 开发

```bash
npm install
npm run build
```

构建产物是 `main.js`，入口是 `main.ts`。

## License

MIT。原项目版权归 [DonnervS](https://github.com/DonnervS)；fork 修改归 SavingPot。详见 [LICENSE](LICENSE)。
