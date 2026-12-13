# 台帳に基づくコメントの選択的削除（一時作業用）

棚卸しで確定したCSVを使い、製品・テストのコメントのうち `違反` と判定されたものを機械的に削除する。移行・書き換え等の後続作業には、処置欄と削除前のGit履歴を使用する。

## 対象と判断

- Git管理下の `frontend/src/` のTS/TSX（テストを含む）。設定、生成物、上流コード、調査・運用資産、CSS・SVGは対象外。
- 処理系指令、著作権、セキュリティ関連の明示語句、シェーダー言語識別用コメントそのものは保護する。隣接する説明コメントは個別の台帳判定に従い、CSSの `@theme`・`@container` への言及を指令と見なさない。保護判定は構文・語句によるもので、未知の指令やすべての意味的な制約を検出する保証はない。
- 削除直前のコミットに含まれる `台帳.csv` と担当枠別CSVの集合を照合し、全レコードを読み込む。棚卸し基準コミットとファイルのGit blobが一致する場合にのみ、そのファイルのコメント座標を使用する。
- 同一座標の判定が `違反` で一致するコメントはすべて削除する。同じ判定の重複記録は一つのコメントとして処理する。処置欄の自由記述は削除可否に使用せず、後続作業の根拠として保持する。
- 適合、対象外、保留、未記録、一部違反、判定が衝突するコメントは維持する。棚卸し時点とのblob不一致があればファイルを維持する。ファイル単位の保留や照合できない座標は、それとは独立して確定したコメント判定を無効にしない。埋込みGLSLのコメントはTSの文字列トークン内にあるため自動処理せず、未照合の記録として出力する。

## 実行

Node.js、Git、TypeScript 5.8.3 の構文解析APIが必要。プロジェクトのTypeScriptを置き換えず、リポジトリ外のパッケージを指定する。最新HEADとSHAが一致するRepository Snapshotと同じ実行のGit Bundleを使用し、棚卸し基準コミットを参照可能にする。スクリプトと `ledger.cjs` は同じリポジトリ外のディレクトリに置く。

```sh
# 必要な場合のみ
npm install --prefix /tmp/pa-comment-tools --no-save --package-lock=false typescript@5.8.3
TS=/tmp/pa-comment-tools/node_modules/typescript
TOOL=/absolute/path/to/comment-cleanup.cjs
BASE=$(git rev-parse HEAD)
AUDIT=dc73a1b6039a3adf9827d98b073d80b38afc6c48

# dry-run: 変更せず全対象を検証して計画を出力
node "$TOOL" strip --base "$BASE" --audit-base "$AUDIT" --typescript "$TS" --json > /tmp/comment-cleanup-plan.json

# 計画を確認し実行の認可を得た後だけ書き込む
node "$TOOL" strip --base "$BASE" --audit-base "$AUDIT" --typescript "$TS" --apply

# 選択的削除の直後に、削除前のBASEから再計算して確認
node "$TOOL" verify --base "$BASE" --audit-base "$AUDIT" --typescript "$TS" --json > /tmp/comment-cleanup-result.json
```

`--root` でリポジトリルートを指定できる。`strip` は削除前HEADとクリーンな作業ツリーを要求する。CSVの形式・集合が不正なら中止し、全対象の計画と構文一致を確認するまで書き込まない。ファイル単位で置換するため、他の編集と並行して実行しない。

JSONの `files[].decisions` は元の行・列、判定理由、対応する棚卸しレコード、維持したコメントの新しい行・列を持つ。`unmatched` は対応できない台帳レコード、`outOfScope` と `excluded` は自動処理範囲外の記録。削除済みの違反も含め、処置欄に基づき個別対応を集計し、変更先の所有者ごとに分担する。原文は削除前の `BASE` から取得できる。`pending` は削除・適合等の維持以外の理由で残したコメント数であり、後続作業件数とは一致しない。

## 検証

TypeScriptの構文木（JSDocノードを除く）と各トークンの原文、維持コメントの原文・順序を比較する。`verify` は削除前のGit blobと確定CSVから期待結果を再計算し、全対象のバイト列、変更ファイル集合、ファイルモードを照合する。削除以外の修正を始める前に実施する。構文一致は型検査・テスト・ビルドを代替しない。

```sh
node /absolute/path/to/test-ledger.cjs
node /absolute/path/to/test-cleanup.cjs "$TS"
```

2026-12-13、#1085の `fa36fcb434941c8bfb750f9c3fc625e9a222cbad` と一致するSnapshot（artifact 16680352719）およびGit Bundle（artifact 16680931708）で試行。1,940ファイル確認、1,127ファイル変更対象、5,273件削除、2,516件維持（保護41件）。違反の全6,086記録は次のように対応する。

| 内訳 | 記録数 | 実コメント数 |
|---|---:|---:|
| 削除（同一座標の重複138記録を含む） | 5,411 | 5,273 |
| 違反と一部違反・適合の判定衝突 | 16 | 16 |
| 埋込みGLSLのコメント（TS構文解析対象外） | 2 | 2 |
| 自動処理範囲外 | 657 | — |
| 合計 | 6,086 | — |

複製環境での適用と再計算による一致検証、`git diff --check`、上記のテストは成功。保護対象41件の原文・行・列は維持された。実ブランチの製品コードには未適用。独立レビューと、実際の削除PRの全品質検証は後続工程で行う。
