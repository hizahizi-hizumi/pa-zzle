# Problem pools

アプリに同梱する問題集を作る・確かめる・調べる道具。ゲームごとのディレクトリに置き、手元でだけ動かす。配信物には入らない。

## コマンド

依存はリポジトリ直下の `README.md` の「セットアップ」に従って入れる。

```sh
bun run --cwd problem-pools generate <名前> # 問題集を作り直して上書きする
bun run --cwd problem-pools generate <名前> --verify # 同梱の問題集を作り直さずに確かめる
bun run --cwd problem-pools analyze <名前> # 問題の分布や難易度の境目を調べる
```

- 名前は、ゲームのディレクトリ名。`minesweeper/analyze-supply.ts` のように1つのゲームに2つ目の分析があるときは、`minesweeper-supply` のように主題を付ける。
- 選べる名前は、名前を付けずに実行すると一覧で出る。
- 引数は `--help` を付けると出る。
  - `slide-puzzle` と `water-sort` の `generate` には `--help` と `--verify` が無く、付けても問題集を作り直して上書きする。
  - `slide-puzzle` と `skyscrapers` の `analyze` は、`--help` を付けても計測を始める。引数はスクリプトを読んで確かめる。
- 出力先などの相対パスは `problem-pools/` を起点に決まる。
- 作り直すのに数分以上かかるゲームがある。

`tsume-shogi/compare-oracle.ts` は、詰将棋の判定を外部の solver と照合する。solver を手元に用意したときだけ、`bun run --cwd problem-pools tsume-shogi/compare-oracle.ts --help` で使い方を見て直接動かす。

## 参照

問題のルール・解法器・生成器・難易度の分類は `frontend/src/games/<game>/` にあるものをそのまま使い、作った問題集もそこの `problem/` に書き出す。

`frontend` のうち使ってよいのは、画面以外の層だけにする。画面を作り直しても道具が動くようにするためで、`biome.json` の検査で止める。ナンバースネークの遊び方の図の盤面だけは例外で、図と同じ問題を問題集から除くのに要るが、画面の層にあるため、`biome.json` で許している。
