# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## 在线使用和下载

Pages 部署成功后：[打开 Studio](https://jamitzky.github.io/fjson/web/) · [独立 HTML](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [下载首页](https://jamitzky.github.io/fjson/)。

[设计清单](DESIGN-MANIFEST.md) 要求 IDE 为单个离线 HTML 文件，不向 FJ@ 程序授予宿主权限。[GitHub Actions](../.github/workflows/studio-pages.yml) 从模块化源码重新构建 IDE，测试解释器、模块、示例和 IDE，并在禁用网络的 Chromium 中打开独立文件。仅发布 main 分支的成功构建。构建产物 `fjson-studio-offline` 包含 HTML、许可证及对应源码 ZIP。在 [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages) 中将 Source 设为 GitHub Actions。

## FJSON 与 fjnice

**New** 提供六种标签页类型：`json-data`、`fjson`、`fjnice`、`fjson-shell`、`fjnice-shell`、`Doku`。窄屏显示一个标签页，宽屏每420 CSS像素并排显示一个面板，数量不超过打开的标签页。结果始终显示在下方的单一面板。宽度达到1100 CSS像素时，全局定义列表显示在结果旁边。水平和垂直分隔线（包括结果与定义之间）均可用指针或方向键调整。菜单栏只有一行，顺序为 Run、New、Layout、Format、File、Help、Misc。Layout 提供 Auto 和1–12个窗口，受可用宽度和已打开标签页数量限制。Format 提供 fjson2fjnice、fjnice2fjson、format-fjson、format-fjnice，默认目标行宽为88字符。File 包含 Load、Save、Load data、Save data；Help 包含 Examples、Shell snippets、Tutorials、Doku、Handbook；Misc 包含 Settings（字体大小、格式宽度、重置面板宽度）、Reset session 和 Dark/Light 主题。Load data 使用活动或新建数据标签页，Save data 使用活动或最近使用的数据标签页。**Run**（Ctrl/⌘+Enter）运行活动代码或 Shell 标签页；数据标签页只验证并绑定 JSON，不执行其中的表达式。初始标签页为 fjson、json-data 和 fjson-shell。所有标签页共享同一会话。数据标签页依次绑定为 `@data`、`@data2`、`@data3` 等；关闭时移除绑定。执行程序前重新绑定所有打开的数据。Format 格式化活动标签页；转换按钮打开新的代码或 Shell 标签页。打开和保存按活动标签页类型处理；`.fjn`、`.fjnice` 包含 fjnice，数据仍为 JSON。Ctrl/⌘+S 保存活动标签页，重置清空会话和输出。文件操作由浏览器完成，不向 FJ@ 授予宿主权限。

73 节 FJSON 课程、72 个 fjnice 示例、43 个教程步骤、11 个 Shell 片段、Doku 和 Handbuch 均可离线使用。Shell 片段载入 Shell 标签页但不立即执行。示例可能用 Fred 或引用数据替换 `@data`。共享注册表和 Python 编译器见 [fjnice 指南](../studio/README.md)。Core 0.3 保持不变。

```text
{"x": 1 .+. 1}
```

`{"x": 2}`

[fjson-studio.html](fjson-studio.html) · [README](README.md) · [SHOWCASE](../SHOWCASE.md)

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

菜单顺序为 **Run | File | New | Format | Misc | Help**，Layout 位于 Misc 中。FJ@nice 支持 `+ - * / ^`、比较、命名二元运算符 `.op.`、`let({bindings}, body)` 和 `letrec({bindings}, body)`。库提供 `type` 和精确签名及通配符的二元 `dispatch`。旧运算符仍有效。参见[语法指南](../studio/README.md)。
