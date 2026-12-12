# 送迎パーキング 中断時点の引き継ぎ（2026-12-12）

## 状態
- 試作ブランチ shuttle-parking/alt-scale は 6d524d94 で push 済み。L1〜L5 各5問（カード30の関門: 下の段で鍛えた C ＋名前付きの方針 < 0.3、d* 帯 L1 2〜3 / L2 4〜5 / L3 6〜7 / L4 8〜9 / L5 10〜11）。
- 320×568 で全盤 288px。verify は Biome・TypeScript・build PASS、Vitest 11 件 FAIL（500問前提と difficulty.ts の旧判定。10件は以前から）。
- 難易度設計は PO と合意済み扱い（「そのまま続けて」）。

## 未解決
- L3〜L5 の台数・人数がほぼ同じ（18〜22台、48〜56人）。320幅で列を2行に収めるため人数を58人までに抑えたのが原因。PO の「段ごとに規模を上げる」に沿っていない。列の見せ方を変えて L4・L5 の規模を上げる直しが要る。
- 作る側・遊ぶ側のレビュー（r31）は開始直後に中断。やり直す。

## 次の手順
1. r31 の作る側・遊ぶ側のレビューを文脈なしのエージェントで並列に走らせる。
2. 規模の問題とレビューの指摘を直す。
3. Workers Builds のプレビュー（https://shuttle-parking-alt-scale-pa-zzle.hizahizihizumi.workers.dev）を PO に渡す。
4. 合意後に本作り直し（問題集の量、difficulty.ts、テスト、PZL-015・難易度文書・ADR、コミットメッセージ修正、層に切り直して PR #989〜#993 へ force-with-lease、alt-scale ブランチ削除）。

## 中身
- cards/: 実装カード（最新 impl-30-adversary-and-ladder.md）
- m22/: 探索・判定の道具（fam30.ts, anneal31.ts, verify31.ts, report31.txt, ens*.json, lib31*.json, p31-L*.jsonl）
- review/, playtest/: 過去のレビュー報告
- research/: ジャンル調査
