# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## 在线使用和下载

Pages 部署成功后：[打开 Studio](https://jamitzky.github.io/fjson/web/) · [独立 HTML](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [下载首页](https://jamitzky.github.io/fjson/)。

[设计清单](DESIGN-MANIFEST.md) 要求 IDE 为单个离线 HTML 文件，不向 FJ@ 程序授予宿主权限。[GitHub Actions](../.github/workflows/studio-pages.yml) 从模块化源码重新构建 IDE，测试解释器、模块、示例和 IDE，并在禁用网络的 Chromium 中打开独立文件。仅发布 main 分支的成功构建。构建产物 `fjson-studio-offline` 包含 HTML、许可证及对应源码 ZIP。在 [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages) 中将 Source 设为 GitHub Actions。

## FJSON 与 fjnice

**＋ FJSON** 和 **＋ fjnice** 创建代码标签页，**＋ Daten** 创建数据标签页。两种语法共用同一个解释器会话。Shell 可独立选择语言。**Formatieren** 格式化代码；**FJSON → fjnice** 和 **fjnice → FJSON** 在新标签页中转换代码，保留原始内容。`.fjn` 和 `.fjnice` 文件包含 fjnice 代码，数据文件仍为 JSON。

屏幕宽度小于 800 CSS 像素时，代码、数据、Shell 和结果面板会在可滚动页面中纵向排列。**Doku** 和 **Handbuch** 提供离线可搜索文档及手册。

原有 73 节 FJSON 课程之外增加了 59 个 fjnice 示例，包括可计算 JSON 对象、管道和自描述。43 个教程步骤及 11 个 Shell 片段继续保留。

```text
{"x": 1 .+. 1}
```

`{"x": 2}`

共享[函数注册表](../fjson/function_registry.json) 描述 59 个核心形式及库函数。`doku()`、`doku("map")` 和 `doku("suche", "liste")` 在两个运行时中均可使用。新增库函数包括 `sum`、`product`、`at`、`fold1`、`textlength` 和 `divexact`。Python 编译器及 44 个共用一致性测试见 [fjnice 指南](../studio/README.md)。Core 0.3 保持不变；元数据不代表权限授予或形式化证明。

## 离线使用的单文件版本

[fjson-studio.html](fjson-studio.html) 包含完整的 JavaScript 解释器、IDE 和 CSS。只需下载这个文件，在本地浏览器打开即可。无需服务器或互联网连接。

工作区左侧显示代码，右侧显示数据，两者同时可见，中间分隔线可拖动。代码标签页仅切换左侧编辑器，数据标签页仅切换右侧。运行时使用当前可见代码及所有已打开的数据标签页。打开和保存针对最后选中的标签页。

初始标签页为 Input 和 Daten（数据）。＋ FJSON、＋ fjnice 和 ＋ Daten 按钮可创建更多标签页。第一个数据标签页绑定为 `@data`，后续为 `@data2`、`@data3` 等。名称与标签页绑定，关闭标签页时移除相应绑定。可粘贴数据或加载本地 JSON 文件。每次执行时重新绑定所有打开的数据标签页。

对于数据 `{"answer": 41}`，执行：

```json
["@plus", ["@get", "@data", "answer"], 1]
```

结果为 42。`@get` 读取对象键或数组索引，`@length` 统计条目数。无效 JSON 数据会报错并停止求值。语法高亮区分标识符、字符串、数字和 JSON 符号。

可以使用 `@matcho`、`@membero` 和 `@patho` 查询嵌套数据。[LOGIC_JSON.md](../LOGIC_JSON.md) 中的示例可使用加载到 `@data` 标签页的数据执行。

Beispiele 菜单包含 73 节课程，分为八个可展开主题：JSON 基础、函数、控制流、算术、范围与列表、逻辑、图查询和 J 组合。Shell-Snippets 插入 11 个短表达式而不立即执行。Tutorial 提供 43 个步骤，涵盖基础、函数、数据、关系查询、图、模块和 J 函数组合。每个步骤提供说明、导航以及加载并执行示例的功能。文本也包含在离线 HTML 中。

J 示例执行时将 [J 库](../J_MODULE.md) 加载到共享会话中，重置会话后会再次加载。[SHOWCASE.md](../SHOWCASE.md) 介绍算术和列表操作。较长的示例包含可执行的 `@kommentar` 声明。简单列表和对象以单行显示，嵌套表达式保留缩进。

Fred 和引用示例自动将数据集加载到 `@data`。[fred.json](../examples/fred.json) 与 [graph_refs.json](../examples/graph_refs.json) 均嵌入离线 HTML。必要时请先保存数据标签页中原有的修改。

点击 Code ausführen 或 Ctrl/⌘+Enter，使用右侧数据运行左侧代码。左下角 Shell 有独立运行按钮及 Ctrl/⌘+Enter 快捷键。结果和错误显示在右下角。水平分隔线调整下方区域高度，垂直分隔线调整 Shell 与结果的宽度；可拖动或使用方向键。工具栏支持在活动标签页打开本地 JSON、将标签页保存为文件以及重置解释器会话。Ctrl/⌘+S 同样保存活动标签页。全局声明保留至重置。文件读写通过浏览器界面完成，不会向 FJ@ 程序授予文件系统权限。

## 源文件与开发

[index.html](index.html)、[app.mjs](app.mjs)、[showcase.mjs](showcase.mjs)、[tutorial.mjs](tutorial.mjs) 和 [style.css](style.css) 构成模块化版本，使用 [../js/fjson.mjs](../js/fjson.mjs)。修改后重新生成单文件：

```sh
node web/build-standalone.mjs
node js/test-pages.mjs
```

如需使用模块化版本和 [浏览器测试页](../js/browser-test.html)，在仓库根目录启动服务器：

```sh
python -m http.server 8000
```

打开 http://localhost:8000/web/ 或 http://localhost:8000/js/browser-test.html。单文件版本无需此服务器。所有求值均在浏览器本地执行；IDE 不向 FJ@ 程序提供文件、进程或网络权限。当前 IDE 和教程为德语；这里只翻译文档。
