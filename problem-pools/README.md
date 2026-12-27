# Problem pools

アプリに同梱する問題集を作る・確かめる・調べる道具。手元でだけ動かす。配信物には入らない。

- ゲームのディレクトリ: そのゲームの問題集を作る・確かめる・調べるスクリプト。候補の作り方・選び方・検査はゲームごとに書く。
- `toolkit/`: どのゲームのスクリプトも使う道具。引数の読み取り、子プロセスでの並列実行、問題集・JSONL・CSV の書き出し、統計の計算だけを持ち、解法・難易度・選別は持たない。

## コマンド

依存はリポジトリ直下の `README.md` の「セットアップ」に従って入れる。

```sh
bun run --cwd problem-pools generate <名前> # 問題集を作り直して上書きする
bun run --cwd problem-pools generate <名前> --verify # 同梱の問題集を作り直さずに確かめる
bun run --cwd problem-pools analyze <名前> # 問題の分布や難易度の境目を調べる
```

- 名前は、ゲームのディレクトリ名。`minesweeper/analyze-supply.ts` のように1つのゲームに2つ目の分析があるときは、`minesweeper-supply` のように主題を付ける。
- 選べる名前は、名前を付けずに実行すると一覧で出る。
- 引数は `--help` を付けると出る。受け付けない引数を付けると、何もせずにエラーで終わる。
- 出力先などの相対パスは `problem-pools/` を起点に決まる。
- 作り直すのに数分以上かかるゲームがある。

`tsume-shogi/compare-oracle.ts` は、詰将棋の判定を外部の solver と照合する。solver を手元に用意したときだけ、`bun run --cwd problem-pools tsume-shogi/compare-oracle.ts --help` で使い方を見て直接動かす。

## 参照

問題のルール・解法器・生成器・難易度の分類は `frontend/src/games/<game>/` にあるものをそのまま使い、作った問題集もそこの `problem/` に書き出す。

`frontend` のうち使ってよいのは、画面以外の層だけにする。画面を作り直しても道具が動くようにするためで、`biome.json` の検査で止める。
