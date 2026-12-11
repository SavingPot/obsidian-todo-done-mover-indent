# To-Do to Done Mover (Indent)

> 勾选完成，任务自动进 `DoneList`，和最新那条 DoneItem 同级缩进、同种格式。

这是 [DonnervS/obsidian-todo-done-mover](https://github.com/DonnervS/obsidian-todo-done-mover) 的 fork，只改了两件事：

1. 移动后的任务插在 `DoneList` **最后一条列表项**后面，并**沿用它的缩进**，所以会和最新那条 DoneItem 同级，而不是顶格跑到 `[!danger]` 之类的尾巴后面。
2. 任务格式**自动适配** DoneList 已有的写法：编号列表接着编号，`-` / `*` / `+` 保持一致；也可以在设置里手动指定。

界面支持 **中文 / English / Deutsch**，跟随 Obsidian 语言自动切换。

## 和原版的区别

原版：

- 插到 Done 区「最后一条非空行」后面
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

## 自动模式是怎么工作的

Auto mode 不是「监听你点了复选框」，而是「编辑停手后扫一遍整篇笔记」。

1. 插件监听编辑器的内容变化（`editor-change`），每次改动都会重置一个 **400 ms** 的计时器。
2. 停手 400 ms 后，插件取当前 Markdown 编辑视图，检查文件路径是否被黑/白名单拦下。
3. 没被拦，就把整篇笔记解析一遍，找出**可以移动的任务块**：
   - 必须是 `- [ ]` 形式的顶层任务（`* [ ]`、`+ [ ]` 不识别）
   - 根复选框已勾选，**并且**它下面所有子任务也都勾选
   - 已经在 Done 区里的任务不会重复移动
4. 有可移动的任务就一次性全移走，并弹一条提示；没有就什么都不做。

几个由此产生的实际效果：

- 触发条件是「停手」，不是「勾选」。改错别字、粘贴内容都可能触发扫描。
- 勾选后如果马上继续打字，计时器会不断重置，直到你停手 400 ms 才会移动。
- 一次会移走**整篇笔记里所有**符合条件任务，包括每日习惯；Done 区以外的位置都算。
- 根任务勾了、但还有子任务没勾，就不会移动，等子任务补齐后才走。
- 阅读视图（Reading view）没有编辑器，不会触发；请在实时预览或源码模式里勾选。
- 关掉 Auto mode 后不再自动移动，但命令面板和右键菜单里的手动命令始终可用，且不受黑/白名单限制。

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

勾选 `高数作业` 后（`Auto` 格式）：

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

3. 重载 Obsidian，在「设置 → 第三方插件」启用 **To-Do to Done Mover (Indent)**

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
| 自动模式 | 编辑停手后自动移动已完成任务 | 关 |
| Done 区标题 | 目标标题文本，不含 `##` | `DoneList` |
| 附加完成日期 | 任务末尾追加 `✅ YYYY-MM-DD` | 关 |
| 任务格式 | `Auto` / `Numbered` / `Dash` / `Star` / `Plus` / `Keep checkbox` | `Auto` |
| 路径过滤模式 | `Blacklist`（跳过列表路径）或 `Whitelist`（只在列表路径生效） | `Blacklist` |
| 目录 / 文件 | 每行一个 vault 路径，供上面的黑/白名单使用 | 空 |

### 任务格式

- **Auto**：跟随 Done 区最后一条列表项的标记；编号列表会接着上一条的编号 +1
- **Numbered**：强制写成 `1.`、`2.`…，有上一条编号就接着数
- **Dash / Star / Plus**：分别写成 `- `、`* `、`+ `
- **Keep checkbox**：保留 `- [x] ` 勾选框

### 路径过滤模式

- **Blacklist**：列出的路径（含子目录）不自动移动，其余照常
- **Whitelist**：只在这些路径（含子目录）里自动移动；列表为空时不会自动移动
- 只影响自动模式；手动命令（命令面板 / 右键菜单）始终可用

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

3. 勾选它，停手约 0.4 秒后，它会移动到 `DoneList` 的最后一条列表项后面，缩进和格式与最后一条同级。

## 注意

- 只处理 **`- [ ]`** 任务；`* [ ]` 和 `+ [ ]` 不会被识别为待移动的源任务。
- 自动移动依赖编辑视图的 `editor-change`；在 **阅读视图** 里勾选可能不会触发。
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

## English

A fork of [DonnervS/obsidian-todo-done-mover](https://github.com/DonnervS/obsidian-todo-done-mover). Completed tasks are inserted after the latest list item in `DoneList`, inherit its indentation, and adopt its list format (numbered lists continue counting; `-` / `*` / `+` are kept). Auto mode scans the whole note 400 ms after you stop typing and moves every fully completed `- [ ]` task. Path filtering supports blacklist and whitelist modes. UI is available in Chinese, English and German.
