# ことば当ての調査コードと語彙データ

- 調査コードの使い方は、それぞれのファイルの冒頭にある。
- `kotoba_ate_vocabulary.tsv.gz`・`kotoba_ate_vocabulary_full.tsv.gz`・`kotoba_ate_answer_candidates.tsv`・`kotoba_ate_answer_candidates_4.tsv`・`kotoba_ate_answers.tsv`・`kotoba_ate_answers_4.tsv` は、次の2つから作った。
  - SudachiDict（版 20260428、Works Applications Co., Ltd.）の読み・表記・品詞。Apache License 2.0（`SudachiDict.LICENSE-2.0.txt`）。UniDic と NEologd の部分を含む（`SudachiDict.LEGAL`）。
  - wordfreq 3.1.1（Robyn Speer）の頻度の値。データは CC BY-SA 4.0（https://creativecommons.org/licenses/by-sa/4.0/ ）。Zipf 値に直し、小数2桁に丸めた。
- `kotoba_ate_answers_4.tsv`（4文字、候補3312語）と `kotoba_ate_answers.tsv`（5文字、候補3996語）は、候補を、互いの判定を見ない2人（どちらも AI）が1語ずつ読んで判定した結果。`o` は残す、`m` は意味が広く知られていない、`r` はふつうの読みでない、`u` は1つの言葉として使わない、`k` は書き方がゆれる、`g` は重い題材・下品・固有名詞。
