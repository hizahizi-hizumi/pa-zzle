# Backend

`/api/` を受ける Cloudflare Worker。ほかのパスは Worker を起動せずに、`frontend/` をビルドした静的ファイルを返す。配信の仕組みはリポジトリ直下の `README.md` の「PRプレビュー」に従う。

## 開発

依存はリポジトリ直下の `README.md` の「セットアップ」に従って入れる。この文書のコマンドは、断りがなければ `backend/` で実行する。

```sh
bun run dev
```

`dev` は、手元の DB に表を作り、API サーバーを 8787 番で起動する。`localhost` からの送信だけを仮の利用者として扱い、`127.0.0.1` で開いた画面からの送信は断る。動いたことは、`frontend/` の開発サーバーも起動し、画面を `localhost` で開いて確かめる。

## API と記録の DB

記録と不具合は D1 に保存する。預かる記録と本人の扱いは `docs/プロダクト/仕様/SPEC-010-記録の預かり.md` に従う。人の記録を消す・利用者をまとめる・集計する・書き出すときは、`docs/開発/記録DBの運用手順.md` に従う。

### 接続先

本番とプレビューは同じ Worker の別の版で、使う DB は版を作るときの設定で決まる。どちらの設定も、リポジトリ直下の `wrangler.jsonc` に置く。

- 環境を指定しないとプレビューの設定、`--env production` で本番の設定になる。指定を忘れたときに本番の DB につながらないよう、本番のほうを明示させる。
- `API_HOST` は、その設定の API を呼べるホスト。本番の設定で作った版にもプレビューの URL が付くので、ほかのホストから本番の DB を使えないようにする。ドメインを変えるときは、ここも変える。
- `ACCESS_TEAM_DOMAIN` と `ACCESS_AUD` は、Cloudflare Access のチームのドメインと、その設定のホストを守る Access アプリケーションの AUD タグ。1つのアプリケーションで本番とプレビューの両方を守るときは、同じ値になる。
  - API はログインの証明を Access から受け取るので、プレビューだけでなく本番のホストも Access で守る。
  - どちらかの値が違うと、API はすべての送受信を断る。
- `SYNC_EPOCH` は、DB を過去の時点に戻したことを端末に知らせる値。戻したら1つ上げる。
- プレビューの DB は全ブランチで共用する。

### 表を変える

- 本番に入れる前に、`docs/開発/記録DBの運用手順.md` の「書き出す」を行う。当てる移行は配信と一緒に走り、止めて確かめる間が無いため。
- `migrations/` に番号付きの SQL を足す。配信のコマンドが、版を作る前に未適用の分を当てる。
- push した移行ファイルは書き換えず、番号を進めたファイルを足す。`main` に入る前でも、push した時点で全ブランチ共用のプレビューの DB に当たっていて、書き換えた分は反映されないため。
- 前の版の Worker でも動くよう、足す変更だけにする。Worker を前の版に戻しても、DB は戻らない。
  - 列の制約を変えるためでも、表を作り直さない。親の表を消すと、参照している行も消える。

### DB を過去の時点に戻す

1. 戻す前に、`users` と `identities` の中身を書き出す。
2. DB を戻し、戻した時点より後に消した利用者を消し直す。戻した DB にあって、書き出した `users` に無い利用者が、それに当たる。
   - 入れ直すより先に消す。消した後に同じ人が作り直した利用者がいると、その `identities` の行が、戻った古い行とぶつかって入らないため。
3. 書き出した中身のうち、無くなった行を入れ直す。戻した時点より後に作られた利用者は、入れ直さないと別の利用者 ID になり、その人の端末は持ち主の食い違いとして断られ続ける。
4. 戻した時点より後にまとめた利用者を、まとめ直す。書き出した `users` と `merged_into` の違う利用者が、それに当たる。
5. その DB の `SYNC_EPOCH` を1つ上げて配信する。

### 不具合を調べる

画面で起きた不具合は `error_reports`、端末の種類は `clients` に残る。残すものと期間は `docs/プロダクト/仕様/SPEC-011-不具合の報告.md` に従う。開発サーバーで起きた例外は、位置が配信したスクリプトの中ではないので、ほとんど残らない。

次は本番の DB を見る。プレビューの DB を見るときは `--env=production` を `--env=` にする。

```sh
bunx wrangler d1 execute DB --remote --env=production --command "SELECT datetime(e.occurred_at / 1000, 'unixepoch', '+9 hours') AS occurred, e.viewport_width || 'x' || e.viewport_height AS viewport, e.* FROM error_reports e ORDER BY e.received_at DESC LIMIT 20"
```

- 端末の種類と画面の大きさは、`error_reports` の列で見る。`clients` は最後に開いたときのものなので、起きたときと違うことがある。
- 知っている文でなければ、`message` は空になる。`stack` があれば、先頭の位置から投げた行をたどる。
- プレイ画面で起きたものは、`play_attempts` か `play_records` を同じ `user_id`・`game_id`・`problem_id` で引くと、遊んでいたプレイが分かる。

`stack` の位置を元のコードの行に直すには、`app_revision` のコミットに切り替え、`frontend/` で次を実行する。ビルドしたファイルの名前が `stack` と同じなら、同じ配信物になっている。プレビューで起きたものは、ビルドに `WORKERS_CI_BRANCH=preview` も渡す。

```sh
bun install --frozen-lockfile
WORKERS_CI_COMMIT_SHA=<app_revision> bunx vite build --sourcemap hidden
node -e '
const { readFileSync } = require("node:fs");
const { SourceMap } = require("node:module");
const [file, line, column] = process.argv[1].split(":");
const map = new SourceMap(JSON.parse(readFileSync(`dist${file}.map`, "utf8")));
console.log(map.findOrigin(Number(line), Number(column)));
' '<stack の1行>'
```

`app_revision` が、`frontend/bun.lock` のあったころのコミットなら、元のブランチに戻った後に `frontend/node_modules` を消す。残すと、直下の依存より優先して使われる。

## 検証

```sh
bun run check
bun run typecheck
bun run test
```
