# To-Do to Done Mover (Indent)

A fork of [DonnervS/obsidian-todo-done-mover](https://github.com/DonnervS/obsidian-todo-done-mover) with two focused changes:

1. Completed tasks are inserted **after the latest list item** in `DoneList` and **inherit its indentation**, so they become siblings of the latest DoneItem instead of being appended at column 0 after trailing callouts.
2. The moved task **adapts to the list format** already used in `DoneList` (numbered lists keep numbering, `-`/`*`/`+` stay as they are), or you can force a format in the settings.

> 一个 Obsidian 插件：勾选完成后，把任务自动移动到 `DoneList`，和最新那条 DoneItem **同级缩进吸附**，并**自动匹配列表格式**（编号会接着往下数）。
>
> 界面支持 **中文 / English / Deutsch**，跟随 Obsidian 语言自动切换。

## 和原版的区别

原版：

- 插到 Done 区“最后一条非空行”后面
- 任务会被还原到顶格（0 缩进）
- 如果 Done 区后面还有 `[!danger]` 之类的 callout，任务会跑到 callout 后面
- 固定写成 `- [x] 任务`，并默认追加 `✅ YYYY-MM-DD`

本 fork：

- 插到 Done 区**最后一条列表项**后面（忽略后面的 callout / 普通段落）
- 任务缩进会**复制最后一条列表项的前导空白**
- 任务格式**自动适配**：最后一条是 `6. ...` 就写成 `7. ...`，是 `- ...` 就写 `- ...`，是 `* ...` 就写 `* ...`
- 也可以在设置里手动指定：编号 / `-` / `*` / `+` / 保留 checkbox
- 完成日期**默认不追加**，需要时在设置里打开
- 路径过滤支持**黑名单 / 白名单**两种模式，默认黑名单
- 界面支持中文

## 效果

移动前：

```markdown
## DoneList

2. 把工程制图翘了
	1. 写下感受
	6. 总结出了我的笔记空行风格，以便 AI 把笔记变得赏心悦目

[!danger] 记得完成数学作业

## 预期事项 TODO

- [ ] 高数作业
```

勾选 `高数作业` 后（`auto` 模式）：

```markdown
## DoneList

2. 把工程制图翘了
	1. 写下感受
	6. 总结出了我的笔记空行风格，以便 AI 把笔记变得赏心悦目
	7. 高数作业

[!danger] 记得完成数学作业

## 预期事项 TODO

```

再勾一个就继续接 `8.`，并且始终和最新的 DoneItem 同级。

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
| Append completion date | 移动到任务末尾追加 `✅ YYYY-MM-DD` | 关 |
| Task format | 移动后的写法：`Auto` / `Numbered` / `Dash` / `Star` / `Plus` / `Keep checkbox` | `Auto` |
| Path filter mode | `Blacklist`（跳过列表路径）或 `Whitelist`（只在列表路径生效） | `Blacklist` |
| Folders/files | 每行一个 vault 路径，供上面的黑/白名单使用 | 空 |

`Path filter mode` 说明：

- **Blacklist**：列出的路径（含子目录）不自动移动，其余照常
- **Whitelist**：只在这些路径（含子目录）里自动移动；列表为空时不会自动移动
- 只影响**自动模式**；手动命令（命令面板 / 右键菜单）始终可用

`Task format` 说明：

- **Auto**：跟随 Done 区最后一条列表项的标记；编号列表会接着上一条的编号 +1
- **Numbered**：强制写成 `1.`、`2.`…，有上一条编号就接着数
- **Dash / Star / Plus**：分别写成 `- `、`* `、`+ `
- **Keep checkbox**：保留 `- [x] ` 勾选框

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

3. 勾选它。约 0.4 秒后，它会移动到 `DoneList` 的最后一条列表项后面，缩进和格式与最后一条同级。

## 注意

- 只处理 **`- [ ]`** 任务；`* [ ]` 和 `+ [ ]` 不会被识别为待移动的源任务。
- 自动移动依赖编辑视图的 `editor-change`；在 **Reading view** 里勾选可能不会触发。
- 会移动当前笔记里**所有**已完成的 `- [ ]` 任务（包括每日习惯等），不会只限定某一个 section。
- 格式适配只作用于**被移动任务的第一行**；它下面的子任务保持原样，只跟随缩进。
- 目标标题按文本匹配，不区分标题级别；默认 `DoneList`。
- 如果 Done 区没有列表项，会退回到最后一条非空行/标题，格式为 `- 任务`（不带勾选框）。

## 开发

```bash
npm install
npm run build
```

构建产物是 `main.js`，入口是 `main.ts`。

## License

MIT。原项目版权归 [DonnervS](https://github.com/DonnervS)；fork 修改归 SavingPot。详见 [LICENSE](LICENSE)。
