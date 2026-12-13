# コメント規約の全件棚卸し

## 目的と範囲

既存の `.claude/rules/self-documenting-code.md` への適合を、リポジトリの全ファイルについて確認する。規約を増やさず、違反の有無と根拠をコメント単位で残す。棚卸しと修正は分ける。このPRは棚卸しの結果と一時作業ツールを確定する場所であり、製品コードの修正は後続のスタックPRで行う。

## 基準と初回抽出

- 基準: main `dc73a1b6039a3adf9827d98b073d80b38afc6c48`
- Repository Snapshot: [run 48950237752](https://github.com/hizahizi-hizumi/pa-zzle/actions/runs/48950237752)、artifact 16605799889。取得時に最新 main と SHA が一致。
- 全2,935ファイル。規約paths対象2,350、対象外585。対象のうち抽出候補あり1,542、候補なし808。
- 抽出候補11,512件（JSDoc 6,264件）。行コメントは1行、ブロックコメント・JSDoc・docstringは1ブロックで数えた。
- 件数は基準SHAの初回抽出値であり、正確な総数は抽出精度の確認後に確定する。

## 台帳と分担

- [台帳.csv](台帳.csv): 1行1作業枠。30区分・96枠。`work_id` は担当枠、`group` は対象区分、`first_file` / `last_file` は区分内の1始まりの両端を含むファイル番号、`file_count` は対象ファイル数、`initial_candidate_count` は初回抽出候補数、`status` は未着手・作業中・要追加確認・完了、`notes` は残件など。集約担当が状態を更新する。
- [09-01.csv](09-01.csv) などの担当枠別CSV: 1行1コメント候補またはファイル単位の確認記録。判定件数は各CSVから集計し、台帳に重複して持たない。未作成の枠は未着手。
- 各区分のファイルは固定SHAのパスのUnicode順（Pythonの sorted）で並べる。1枠を1セッションの上限とせず、残りの位置を明記して引き継ぐ。大きな単独ファイルは行範囲で分けてもよい。

区分のパス: games は frontend/src/games/（common は直下ファイルのみ）、src は frontend/src/（other は games/app/components/features/lib/views 以外）、frontend/other は frontend の src/scripts 以外、docs/other は docs/パズル 以外、semantic-lint は .semantic-lint と tools/（基準SHAでは tools/semantic-lint のみ）。その他は表記どおり。規約pathsに一致するファイルだけを各区分で並べる。

### 個別判定CSVの列

| 列 | 意味 |
|---|---|
| `record_type` | `comment`（コメント候補）または `file`（候補なし・適用範囲等のファイル確認） |
| `path` | リポジトリ相対パス |
| `line` / `column` | 基準SHA上の開始行・列（1始まり）。列が不明な既存記録やファイル確認では空欄可 |
| `candidate_id` | 初回抽出の参考ID。新規発見は空欄可 |
| `verdict` | 判定（下記参照）。未確認、候補なしも明示する |
| `reason_and_action` | 根拠・処置・未確認事項 |

CSVはUTF-8、ヘッダーありとし、カンマ・改行・引用符を含む値はCSVの引用規則に従う。

### 担当の再現

固定SHAのRepository Snapshotを展開したディレクトリで実行する。PRブランチのファイル一覧で番号を振り直さない。出力は区分内の1始まりの番号とファイル名。台帳.csv の各区分のファイル数と一致することを確認する。

```python
from pathlib import Path

exts = {".py", ".sh", ".toml", ".yaml", ".yml", ".ts", ".tsx",
        ".cjs", ".mjs", ".css", ".jsonc", ".svg", ".html"}
def group(path):
    s = path.split("/")
    if s[:3] == ["frontend", "src", "games"]:
        return "games/" + (s[3] if len(s) > 4 else "common")
    if s[:2] == ["frontend", "src"]:
        return "src/" + (s[2] if len(s) > 3 and s[2] in
                         ("app", "components", "features", "lib", "views") else "other")
    if s[:2] == ["frontend", "scripts"]:
        return "frontend/scripts"
    if s[0] == "frontend":
        return "frontend/other"
    if s[:2] == ["docs", "パズル"]:
        return "docs/パズル"
    if s[0] == "docs":
        return "docs/other"
    if s[0] in (".semantic-lint", "tools"):
        return "semantic-lint"
    return s[0] if s[0] in (".claude", ".github", "backend", "scripts") else "other"

root = Path(".")
files = sorted(str(p.relative_to(root)) for p in root.rglob("*") if p.is_file())
groups = {}
for path in files:
    if Path(path).suffix in exts or path == "frontend/tsconfig.json":
        groups.setdefault(group(path), []).append(path)
for name, paths in sorted(groups.items()):
    print(name, len(paths))
    for i, path in enumerate(paths, 1):
        print(i, path)
```

## 各セッションの作業

1. PRの最新本文・コメントとブランチの本ディレクトリを確認する。未担当の枠をPRコメントで宣言し、重複を避ける。現行製品コードを優先し、台帳で未完了の範囲を確認する。複数枠の並行作業は可能だが、同じ枠を同時に担当しない。
2. AGENTS.md、適用される rules と必要な仕様・テストを読む。固定SHAの対象ファイルを全て確認する。コメントがないファイルも記録する。
3. コメント候補を構文に沿って抽出し、各コメントについて周辺の実装・名前・型・テスト・文書を読み、意味で判定する。コメント内の文が複数ある場合は部分ごとの処置を明示する。連続する行コメントが一つの理由を成す場合も、各行の確認が追跡できるようにする。
4. 判定を `<区分>-<枝番>.csv` に保存する。上記の列定義に従い、各候補とコメントのないファイルの確認結果を記録する。候補番号Cxxxxxは初回抽出の参考で、今後はファイル・行・列を正とする。未確認、抽出漏れ、誤検出、候補なし、対象外理由も記録する。
5. 同じPRブランチの最新HEADから自分の結果ファイルだけを追加・更新して反映する。別担当のファイル・既存結果を上書きしない。担当の開始・中断・完了と件数はPRコメントに残し、集約担当が台帳の状態を更新する。途中でセッションを終える場合は最後の確定判定と次のファイル・行を明記する。計画・結果以外を変更しない。
6. 担当範囲で判断しきれない場合は要追加確認の根拠と参照先を残し、適合と数えない。基準SHA以降のmainの変更は最終集約時に差分を別途確認し、判定を失わない。

## 判定

規約に書かれた順序（コード・テスト、プロダクトの決まりと意図を置く文書、残るコメント）で判定する。

- 違反: 名前・型・実装・テストの言い換え、文書に置くべき決まり、根拠のない理由、過去の経緯・予定、説明対象から離れた配置など。処置は削除、名前・型・テストで表現、正本に移す、理由だけ残す、適切な行へ移すなどを特定する。
- 一部違反: 残す理由と削除・移動する部分が混在する。
- 適合: 実装の選択理由・非自明な制約等が実際に必要で、根拠があり、当てはまる行に置かれている。
- 対象外: 規約paths外、コメントではない指令・文字列等、適用除外の根拠があるもの。生成物、上流コード、意図的な違反fixtureは出所と必要性を確認し、形式だけで除外しない。
- 要追加確認: 参照先・根拠・適用範囲の確認不足。未確認とは別に集計する。

抽出はTS/TSX/JS系の構文木のトークン間、Python tokenizeとASTのdocstring、その他は構文に合う方法を使う。初回はCSS、HTML/SVG、シェル・YAML・TOML等で正規表現を使った候補抽出のため、文字列や埋込みコードの誤検出・漏れを再確認する。Semantic lintは停止中につき実行・保守しない。調査コードの規約整備は research-artifacts.md に従い、過去の判断の再現資産を一律に修正しない。区分05・24はその点を先に確認する。

## 確定結果と後続作業

2026-12-13、96枠のCSVが揃った時点で棚卸しを確定する。集計基準は `81866fd654817c3ef3ac0f48d55beb5549f44f38`。コメント記録11,699件（違反6,086、一部違反1,606、適合1,421、対象外2,542、要追加確認44、未確認0）。ファイル単位の保留も残るため、全件の網羅性が証明されたという意味ではない。

- 製品・テストのTS/TSXは [一時作業ツール](comment-cleanup/README.md) で一括削除し、削除直前のコミットとの一致を確認する。
- 適合は復元、一部違反は必要部分を復元・移行、違反は台帳の処置に従う。対象外は維持する。
- 要追加確認・未確認・台帳未記録は原文を復元する。保留を適合と見なさない。設定・調査・運用資産は一括削除しない。
- 削除コミットは復元の起点であり、後続の復元・移行と検証を終えるまでマージしない。

## 棚卸しの当初完了条件

- 基準SHAの全ファイルの適用範囲を説明できる。paths外のファイルも対象外理由を確認する（最終集約担当）。
- 規約対象ファイルのすべてについて、コメントの有無・抽出の妥当性・各コメントの判定が追跡できる。
- 台帳の全作業枠に重複・抜けがなく、各枠の件数差分と理由を集約できる。未確認・要追加確認は解消するか、ユーザーが残す判断を明示する。
- 最終結果を違反の種類と担当別に集計し、修正の優先度・範囲を提示する。コード修正は別途指示を受ける。main更新時の追加・変更コメントを再確認する。
- 初回の棚卸し記録は一時的な検証資料。完了時にPR内の証跡として残すか、mainへ含める資料を絞るかを判断する。ユーザーの確定判断と、後続の復元・移行の完了を経てマージする。
