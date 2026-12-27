# ChatGPT環境での画面確認

ChatGPT実行環境で `pa-zzle` のVite開発サーバーをPlaywright / Chromiumから確認するための環境固有手順。

画面レビューの観点と確認工程は `画面レビュー手順.md` を正とする。

## 前提

この環境では次の制約がある。

- Chromiumには管理ポリシー `URLBlocklist: ["*"]` が適用されており、`page.goto("http://127.0.0.1:3000/")` は `net::ERR_BLOCKED_BY_ADMINISTRATOR` になる。
- 外部パッケージレジストリへ依存せず、Repository SnapshotとOffline Dependenciesを使う。
- Playwrightは `/opt/pyvenv`、Chromiumは `/usr/bin/chromium` にある。

Chromiumの管理ポリシーは変更しない。ViteへのHTTP通信をPython側で行い、Playwrightの要求中継でブラウザへ返す。

## 1. Repository SnapshotとOffline Dependenciesを用意する

Repository Snapshot Artifactは対象refの最新HEADとSHAが一致するものを使う。

対象Snapshotと同じRepository Snapshot workflow runにある `repository-environment-<target>-<sha>.json` を取得する。`snapshot.sha` が対象refの最新HEADと一致することを確認し、`offline_dependencies.artifact_id` でOffline Dependenciesを取得する。過去のworkflow runから依存Artifactを探索しない。

Offline Dependenciesの `manifest.env` の `INPUT_KEY` と環境マニフェストの `offline_dependencies.key`、対象Snapshotから計算したkeyが一致することを確認する。

```sh
python3 .github/actions/offline-dependencies/scripts/artifact_state.py key --repo-root .
tar --zstd -xOf /path/to/offline-dependencies.tar.zst ./manifest.env
```

Offline Dependenciesの `node_modules` をリポジトリの直下に展開する。`node_modules/@pa-zzle/` のリンクは `node_modules` からの相対パスでリポジトリの `backend` と `shared` を指すため、別の場所に展開して `node_modules` ごとリンクすると切れる。

```sh
tar --zstd -xf /path/to/offline-dependencies.tar.zst -C . ./node_modules
```

## 2. APIサーバーとViteを起動する

画面は開いたときから `/api/` へ送信する。APIサーバーが無いと `/api/` への送信が502になり、ブラウザエラーとして残る。

APIサーバーは `backend/` で起動する。依存ArtifactはBunを含まないため、`node --run` を使う。起動時に `workers.cloudflare.com` へ接続できない警告が出るが、外部のネットワークが無くても8787番で動く。

```sh
cd backend
node --run dev
```

Viteはリポジトリの直下で、別のプロセスとして起動する。

```sh
node_modules/.bin/vite \
  --config frontend/vite.chatgpt.config.ts \
  --host 127.0.0.1 \
  --port 3000 \
  --strictPort
```

`vite.chatgpt.config.ts` は実行時の `src` モジュールを依存最適化の入口として指定する。これにより、新しい実行環境でもViteの起動中に依存最適化を完了させ、Playwright描画中の再最適化によるページ再読み込みを防ぐ。

`curl` では開発サーバーへ直接到達できることを確認できる。

```sh
curl --fail http://127.0.0.1:3000/
```

Chromiumの `page.goto()` は管理ポリシーで失敗するため、画面確認には使わない。

## 3. Playwrightで開く

`scripts/chatgpt_playwright.py` の `ChatGPTBrowser` を使う。

```python
import sys

sys.path.insert(0, "scripts")
from chatgpt_playwright import ChatGPTBrowser

with ChatGPTBrowser(path="/") as browser:
    page = browser.page

    page.get_by_role(
        "heading",
        name="パズル選択",
    ).wait_for()
    page.get_by_role(
        "link",
        name="ウォーターソートを開く",
    ).click()
    page.get_by_role(
        "heading",
        name="ウォーターソート",
    ).wait_for()

    page.screenshot(path="/tmp/pa-zzle.png", full_page=True)
    browser.assert_no_browser_errors()
```

実行には環境組み込みのPlaywrightを使う。画面確認全体が30秒を超えたら打ち切る。個々のPlaywrightやHTTP通信のタイムアウトだけでは要求中継の待ち時間が直列に積み上がる場合があるため、必ずプロセス全体にも上限を設ける。

```sh
timeout --signal=TERM --kill-after=5s 30s /opt/pyvenv/bin/python /tmp/check_page.py
```

`timeout` の終了コードが `124` の場合は画面確認の失敗として扱い、同じ実行を無制限に繰り返さずViteまたは要求中継の待機状態を調査する。

任意のルートから確認したい場合は `path` を指定する。

```python
with ChatGPTBrowser(path="/puzzles/nanpure") as browser:
    browser.page.get_by_role("heading", name="ナンプレ").wait_for()
```

レスポンシブ確認では、同じ `page` の画面の大きさを `画面レビュー手順.md` の端末に合わせて変更する。次は iPhone 16 相当のビューポート。タッチは再現しない。

```python
page.set_viewport_size({"width": 393, "height": 659})
page.screenshot(path="/tmp/pa-zzle-mobile.png", full_page=True)
```

## 仕組み

Viteは `vite.chatgpt.config.ts` により依存最適化を起動時に完了させる。その後、`ChatGPTBrowser` は次の処理を行う。

1. PythonからViteのHTMLを取得し、`page.set_content()` で `about:blank` に描画する。
2. `<base>` をViteへ向け、JS・CSS・画像などの要求を `page.route()` で捕捉する。
3. 捕捉した要求をPythonからViteへ送り、`route.fulfill()` でブラウザへ返す。
4. `about:blank` では `createBrowserRouter` が正しいURLを得られないため、ブラウザへ返す `/src/app/navigation/app-router.ts` のルーター生成を `createMemoryRouter` に差し替える。
5. React Router のURL解決が `about:blank` を基準にしないよう、依存モジュールの応答でViteの `<base>` のURLを使用する。画面を移すときに行き先のURLを解決する `/src/app/shell/screen-transitions.ts` も、同じURLを使用する。
6. `ChatGPTBrowser(path=...)` の値をMemory Routerの初期ルートとして使う。
7. `about:blank` からの送信は `Origin` が `null` になり、APIに断られる。GETとHEADのほかの要求には、Viteを開いたURL（`http://localhost:3000`）の `Origin` を付ける。APIは `localhost` からの送信だけを受け付けるため、`127.0.0.1` を `target` にしない。

リポジトリのソースやChromiumの管理ポリシーは変更しない。差し替えは画面確認中のPlaywright応答だけに適用される。

このため `page.url` はアプリのルートを表さず `about:blank` のままになる。ルート確認は表示内容、リンク操作後の状態、または `ChatGPTBrowser(path=...)` で行う。

Memory Routerへ差し替えているため、アドレスバーのURL、画面の行き来で額やピースを運ぶ動き、ブラウザの戻る・進む、`window.history` / `window.location` に依存する挙動は本手順では忠実に検証できない。それらは別のテストで確認し、この手順では画面描画・アプリ内遷移・操作結果を検証する。

## レビュー項目

画面変更で何を確認するかは `画面レビュー手順.md` に従う。この環境では `browser.assert_no_browser_errors()` で `pageerror`、意図しない `console.error`、失敗した要求を確認する。

## 失敗したとき

`App browser router was not found` か `Screen transition destination was not found` が出た場合、差し替える箇所の書き方またはViteの出力形式が変わっている。`Failed to construct 'URL': Invalid URL` が出て、白画面になるか画面を移れない場合、React Routerかアプリの中のURL解決で `about:blank` が基準として使われていないか確認する。どちらも `scripts/chatgpt_playwright.py` の要求中継を現行の実装に合わせ、直接 `page.goto()` へ戻さない。
