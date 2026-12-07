# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## オンライン利用とダウンロード

Pages のデプロイ成功後：[Studio を開く](https://jamitzky.github.io/fjson/web/) · [単体 HTML](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [ダウンロードページ](https://jamitzky.github.io/fjson/)。

[設計マニフェスト](DESIGN-MANIFEST.md) は、FJ@ プログラムにホストの権限を与えない、オフラインの単一 HTML ファイルを要求します。[GitHub Actions](../.github/workflows/studio-pages.yml) がモジュール化されたソースから IDE を再構築し、インタープリター、モジュール、例題、IDE をテストし、ネットワークを無効にした Chromium で独立したファイルを開きます。main の成功したビルドだけが公開されます。成果物 `fjson-studio-offline` には HTML、ライセンス、対応するソース ZIP が含まれます。[Settings → Pages](https://github.com/jamitzky/fjson/settings/pages) の Source で GitHub Actions を選択してください。

## FJSON と fjnice

**New** で作成できるのは `json-data`、`fjson`、`fjnice`、`fjson-shell`、`fjnice-shell`、`Doku` の6種類です。狭い画面では1つのタブ、広い画面では420 CSSピクセルごとに1つのパネルが横に並びます（開いているタブ数が上限）。結果は下の1つのパネルに表示されます。1100 CSSピクセル以上ではグローバル定義一覧が結果の隣に表示されます。水平・垂直の境界線（結果と定義の間も含む）はポインターや矢印キーで調整できます。メニューは1行で、Run、New、Layout、Format、File、Help、Misc の順です。Layout は Auto と1〜12ウィンドウを選択でき、画面幅と開いているタブ数によって制限されます。Format は fjson2fjnice、fjnice2fjson、format-fjson、format-fjnice を提供し、既定の目標行幅は88文字です。File は Load、Save、Load data、Save data、Help は Examples、Shell snippets、Tutorials、Doku、Handbook を含みます。Misc には Settings（文字サイズ、整形幅、パネル幅のリセット）、Reset session、Dark/Light テーマがあります。Load data は選択中または新規データタブ、Save data は選択中または直近のデータタブを使用します。**Run**（Ctrl/⌘+Enter）は選択したコードまたは Shell タブを実行します。データタブでは JSON を評価せず検証して束縛します。初期タブは fjson、json-data、fjson-shell です。全タブは同一セッションを共有します。データタブは順に `@data`、`@data2`、`@data3` などに束縛され、閉じると束縛が解除されます。実行前に開いているデータを再束縛します。Format は選択タブを整形し、変換ボタンは新しいコードまたは Shell タブを開きます。ファイル操作は選択タブの種類に従います。`.fjn` と `.fjnice` は fjnice、データは JSON です。Ctrl/⌘+S で保存、リセットでセッションと結果を消去します。ファイル操作はブラウザーを介し、FJ@ にホスト権限を与えません。

FJSON 73 レッスン、fjnice 59 例題、チュートリアル 43 ステップ、Shell 11 例、Doku と Handbuch はオフラインで利用できます。Shell の例は実行せずタブに読み込みます。例題は `@data` を Fred または参照データで置き換える場合があります。共通レジストリと Python コンパイラーは [fjnice ガイド](../studio/README.md) を参照してください。Core 0.3 は変更されません。

```text
{"x": 1 .+. 1}
```

`{"x": 2}`

[fjson-studio.html](fjson-studio.html) · [README](README.md) · [SHOWCASE](../SHOWCASE.md)

## ソースファイルと開発

[index.html](index.html)、[app.mjs](app.mjs)、[showcase.mjs](showcase.mjs)、[tutorial.mjs](tutorial.mjs)、[style.css](style.css) がモジュール版を構成し、[../js/fjson.mjs](../js/fjson.mjs) を使用します。変更後は単体ファイルを再生成します。

```sh
node web/build-standalone.mjs
node js/test-pages.mjs
```

モジュール版と [ブラウザーテストページ](../js/browser-test.html) は、リポジトリのルートからサーバーを起動します。

```sh
python -m http.server 8000
```

http://localhost:8000/web/ または http://localhost:8000/js/browser-test.html を開きます。単一ファイル版にはサーバーが不要です。評価はブラウザー内でローカルに実行され、IDE は FJ@ プログラムにファイル、プロセス、ネットワークの権限を与えません。現在の IDE とチュートリアルはドイツ語です。このファイルはドキュメントのみの翻訳です。

メニュー順は **Run | File | New | Format | Misc | Help** です。Layout は Misc 内にあります。FJ@nice は `+ - * / ^`、比較、`.op.`、`let([bindings], body)`、`letrec([bindings], body)` に対応します。ライブラリには `type` と完全一致・ワイルドカードによる二項 `dispatch` があります。従来の演算子も有効です。[構文ガイド](../studio/README.md) を参照してください。
