# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## オンライン利用とダウンロード

Pages のデプロイ成功後：[Studio を開く](https://jamitzky.github.io/fjson/web/) · [単体 HTML](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [ダウンロードページ](https://jamitzky.github.io/fjson/)。

[設計マニフェスト](DESIGN-MANIFEST.md) は、FJ@ プログラムにホストの権限を与えない、オフラインの単一 HTML ファイルを要求します。[GitHub Actions](../.github/workflows/studio-pages.yml) がモジュール化されたソースから IDE を再構築し、インタープリター、モジュール、例題、IDE をテストし、ネットワークを無効にした Chromium で独立したファイルを開きます。main の成功したビルドだけが公開されます。成果物 `fjson-studio-offline` には HTML、ライセンス、対応するソース ZIP が含まれます。[Settings → Pages](https://github.com/jamitzky/fjson/settings/pages) の Source で GitHub Actions を選択してください。

## FJSON と fjnice

**＋ FJSON** と **＋ fjnice** でコードタブ、**＋ Daten** でデータタブを作成します。両方の構文は同じインタープリターセッションを共有します。Shell には独立した言語選択があります。**Formatieren** はコードを整形し、**FJSON → fjnice** と **fjnice → FJSON** は元の内容を保持して新しいタブに変換します。`.fjn` と `.fjnice` は fjnice ファイルで、データは JSON のままです。

画面幅が 800 CSS ピクセル未満の場合、コード、データ、Shell、結果のパネルはスクロール可能なページに縦並びになります。**Doku** と **Handbuch** は検索可能なドキュメントとオフラインのハンドブックを提供します。

従来の FJSON 73 レッスンに、計算可能な JSON オブジェクト、パイプライン、自己記述などの fjnice 59 例題が加わりました。チュートリアル 43 ステップと Shell の 11 例も利用できます。

```text
{"x": 1 .+. 1}
```

`{"x": 2}`

共通の[関数レジストリ](../fjson/function_registry.json) は 59 個のコア形式とライブラリ関数を記述します。`doku()`、`doku("map")`、`doku("suche", "liste")` は両ランタイムで動作します。新しい関数には `sum`、`product`、`at`、`fold1`、`textlength`、`divexact` があります。Python コンパイラーと 44 個の共通適合性テストは [fjnice ガイド](../studio/README.md) を参照してください。Core 0.3 は変更されません。メタデータは権限の付与や形式的証明ではありません。

## オフライン用の単一ファイル

[fjson-studio.html](fjson-studio.html) に JavaScript インタープリター、IDE、CSS のすべてが含まれます。このファイルだけをダウンロードし、ブラウザーでローカルに開いてください。サーバーもインターネット接続も不要です。

作業画面は左にコード、右にデータを同時に表示し、境界線をドラッグできます。コードタブは左のエディターだけを、データタブは右だけを切り替えます。実行では表示中のコードとすべての開いているデータタブを使用します。ファイルの開閉・保存操作は最後に選択したタブが対象です。

最初のタブは Input と Daten（データ）です。＋ FJSON、＋ fjnice、＋ Daten で追加のタブを作成します。最初のデータタブは `@data`、以降は `@data2`、`@data3` などで参照できます。名前はタブに固定され、タブを閉じると束縛が削除されます。データを貼り付けるか、ローカル JSON ファイルを読み込めます。実行時には開いているすべてのデータタブが再束縛されます。

データが `{"answer": 41}` の場合：

```json
["@plus", ["@get", "@data", "answer"], 1]
```

結果は 42 です。`@get` はオブジェクトのキーまたは配列のインデックスを読み取り、`@length` は要素数を数えます。不正な JSON データはエラーとなり、評価を中止します。構文強調で識別子、文字列、数値、JSON の記号を区別できます。

入れ子データの問い合わせには `@matcho`、`@membero`、`@patho` が使えます。[LOGIC_JSON.md](../LOGIC_JSON.md) の例題は `@data` に読み込んだデータで実行できます。

Beispiele メニューには、JSON 基礎、関数、制御フロー、算術、範囲とリスト、論理、グラフ問い合わせ、J 合成の 8 分野に 73 レッスンがあります。Shell-Snippets は 11 個の短い式を実行せずに挿入します。Tutorial は基礎、関数、データ、関係問い合わせ、グラフ、モジュール、J 関数合成の 43 ステップを案内します。各ステップは説明、ナビゲーション、例題の読み込みと実行を提供します。テキストもオフライン HTML に含まれています。

J の例題は実行時に [J ライブラリ](../J_MODULE.md) を共有セッションに読み込み、セッションのリセット後も再度読み込みます。[SHOWCASE.md](../SHOWCASE.md) は算術・リスト演算を説明します。長い例題には実行可能な `@kommentar` 宣言が含まれます。単純なリストやオブジェクトは 1 行、入れ子の式はインデントされます。

Fred と参照の例題ではデータセットが自動的に `@data` に読み込まれます。[fred.json](../examples/fred.json) と [graph_refs.json](../examples/graph_refs.json) もオフライン HTML に埋め込まれています。必要に応じてデータタブの変更を先に保存してください。

Code ausführen または Ctrl/⌘+Enter で左のコードを右のデータとともに実行します。左下の Shell には専用の実行ボタンと Ctrl/⌘+Enter があります。結果やエラーは右下に表示されます。水平と垂直の境界線で下部の高さ、Shell と結果の幅を変更でき、ドラッグや矢印キーで操作できます。ツールバーからローカル JSON をアクティブタブに開く、ファイルとして保存する、セッションをリセットする操作ができます。Ctrl/⌘+S でもアクティブタブを保存できます。グローバル宣言はリセットまで保持されます。ファイル操作はブラウザー UI 経由であり、FJ@ プログラムにファイル権限を与えません。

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
