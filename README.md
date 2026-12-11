# To-Do to Done Mover (Indent)

> 勾选完成，任务立刻进 `DoneList`，和最新那条 DoneItem 同级缩进、同种格式。

一个 Obsidian 插件：把已完成的任务自动收进 `DoneList`，并且放对位置、写对格式。

界面支持 **中文 / English / Deutsch**，跟随 Obsidian 语言自动切换。

## 功能

- **勾选即移动**：点复选框的那一刻触发，毫秒级完成，不做定时扫描
- **同级吸附**：移动后的任务插在 Done 区最后一条列表项后面，缩进沿用它的
- **格式自适应**：DoneList 是编号列表就接着编号（`6.` → `7.`），是 `-` / `*` / `+` 就保持同样的符号；也可手动指定
- **完成日期可选**：需要时在设置里打开，默认不追加
- **整块移动**：任务连同子任务一起移走，子任务保持相对缩进
- **空条目占位**：Done 区最后一条是空列表项（如 `2. `）时，任务直接写进这一条，不再多出一行
- **路径过滤**：黑名单 / 白名单两种模式，自动模式只在你指定的范围内工作
- **不改动视图**：移动只替换变化的两小段，光标和滚动位置保持不动
- **三种界面语言**：中文、English、Deutsch

## 自动模式是怎么工作的

Auto mode **只在你勾选复选框的那一下触发，而且立即移动**，不做定时扫描。

1. 插件记住每个笔记上一次的内容（快照）。
2. 每次编辑（`editor-change`）后，对比编辑前后：只有当某一行从 `- [ ]` 变成 `- [x]`、缩进和文字都没变时，才认定这是一次「勾选」。其他插件追加的 `✅ 日期` 之类后缀不影响判断。
3. 一旦检测到勾选，就在下一个 tick 立刻移动——基本感觉不到等待。
4. 其他编辑一律不触发：打字、删行、粘贴、改文字、取消勾选，都不会移动。

移动条件：

- 必须是 `- [ ]` 形式的顶层任务（`* [ ]`、`+ [ ]` 不识别）
- 根复选框已勾选，**并且**它下面所有子任务也都勾选
- 已经在 Done 区里的任务不会重复移动

几个实际效果：

- 勾选后如果还有子任务没勾，不会移动；等最后一个子任务勾上时立刻移动。
- 移动时会把整篇笔记里**所有**符合条件的任务一起移走（包括每日习惯、其他 section 里的）。
- 阅读视图（Reading view）没有编辑器，不会触发；请在实时预览或源码模式里勾选。
- 关掉 Auto mode 后不再自动移动，但命令面板和右键菜单里的手动命令始终可用，且不受黑/白名单限制。

## 效果

移动前：

```markdown
## DoneList

2. 完成了本周的阅读计划
	1. 写了读书笔记
	6. 整理了归档目录

[!warning] 记得确认明天的安排

## 预期事项 TODO

- [ ] 整理会议记录
```

勾选 `整理会议记录` 后（`Auto` 格式）：

```markdown
## DoneList

2. 完成了本周的阅读计划
	1. 写了读书笔记
	6. 整理了归档目录
	7. 整理会议记录

[!warning] 记得确认明天的安排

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
| 自动模式 | 勾选完成后立即移动已完成任务 | 关 |
| Done 区标题 | 目标标题文本，不含 `##` | `DoneList` |
| 附加完成日期 | 任务末尾追加 `✅ YYYY-MM-DD` | 关 |
| 任务格式 | `Auto` / `Numbered` / `Dash` / `Star` / `Plus` / `Keep checkbox` | `Auto` |
| 路径过滤模式 | `Blacklist`（跳过列表路径）或 `Whitelist`（只在列表路径生效） | `Blacklist` |
| 目录 / 文件 | 每行一个 vault 路径，供上面的黑/白名单使用 | 空 |
| DidaSync 联动 | 把在 DidaSync 里完成的任务复制到 Done 区；取消完成时删除对应条目 | 开 |
| 几点算第二天 | 早于该小时算作前一天（0–23），决定写进哪天的日记与 `✅` 日期 | `3` |
| 保持视口不动 | 任务移入 / 移出 Done 区时，保持当前画面（滚动位置）不变 | 开 |

### 任务格式

- **Auto**：跟随 Done 区最后一条列表项的标记；编号列表会接着上一条的编号 +1
- **Numbered**：强制写成 `1.`、`2.`…，有上一条编号就接着数
- **Dash / Star / Plus**：分别写成 `- `、`* `、`+ `
- **Keep checkbox**：保留 `- [x] ` 勾选框

### 路径过滤模式

- **Blacklist**：列出的路径（含子目录）不自动移动，其余照常
- **Whitelist**：只在这些路径（含子目录）里自动移动；列表为空时不会自动移动
- 只影响自动模式；手动命令（命令面板 / 右键菜单）始终可用

## DidaSync 联动

开启「DidaSync 联动」（默认开）后，在 DidaSync（滴答清单同步插件）里勾选完成的任务会被复制一份到 Done 区。没安装 DidaSync 也不会报错，只是不会触发。

- **写到哪里**：有打开的笔记就写进当前笔记；否则写进当天日记（不存在时按核心日记插件「打开今天的日记」的规则创建）
- **来源标记**：迁移过来的**根任务标题**会加上 `【Dida】` 前缀，方便识别与计番茄积分；子任务和介绍行不加
- **几点算第二天**：默认 3，凌晨 1 点完成的任务会记到前一天的日记，`✅` 日期同理
- **介绍**：任务有介绍时，先写一行 `介绍：…`，再写子任务
- **子任务**：可多层，缩进逐级递进；Done 区是 `- [ ]` 勾选框格式时保留完成状态，否则一律按普通列表项写入
- **取消完成**：在 DidaSync 里取消完成，会删掉之前写入的整块条目
- **远端完成**（在滴答里完成）：知道完成时间且在 24 小时内，自动写入完成当天的日记；不知道完成时间时弹窗询问是否写入

联动只改动 Done 区那一小段（最小编辑），不会重写整篇笔记，也不会移动视角。

## 使用

1. 在笔记里准备一个 Done 区，例如：

```markdown
## DoneList

1. 已完成的事
```

2. 在任意位置写一个 `- [ ]` 任务：

```markdown
- [ ] 整理会议记录
```

3. 勾选它，任务会立刻移动到 `DoneList` 的最后一条列表项后面，缩进和格式与最后一条同级。

## 注意

- 只处理 **`- [ ]`** 任务；`* [ ]` 和 `+ [ ]` 不会被识别为待移动的源任务。
- 自动移动依赖编辑视图的 `editor-change`；在 **阅读视图** 里勾选可能不会触发。
- 会移动当前笔记里**所有**已完成的 `- [ ]` 任务（包括每日习惯等），不会只限定某一个 section。
- 格式适配只作用于**被移动任务的第一行**；它下面的子任务保持原样，只跟随缩进。
- 目标标题按文本匹配，不区分标题级别；默认 `DoneList`。
- 如果 Done 区最后一条是空列表项（`2. `、`- `、`- [ ] `），任务会直接填进这一条。
- 如果 Done 区没有列表项，会退回到最后一条非空行/标题，格式为 `- 任务`（不带勾选框）。

## 开发

```bash
npm install
npm run build
npm test
```

构建产物是 `main.js`，入口是 `main.ts`。

## 许可证

本项目以 **GNU General Public License v3.0 only** 发布，全文见 [LICENSE](LICENSE)。

第三方代码的版权与许可声明见 [NOTICE](NOTICE)。

## English

An Obsidian plugin that moves completed tasks into `DoneList` the moment their checkbox is checked. Moved tasks are inserted after the latest list item, inherit its indentation, and adopt its list format (numbered lists continue counting; `-` / `*` / `+` are kept). Path filtering supports blacklist and whitelist modes. It can also copy tasks completed in DidaSync into the Done section (with their introduction and sub-tasks) and remove them again when un-completed. UI is available in Chinese, English and German.

Licensed under GPL-3.0-only. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
