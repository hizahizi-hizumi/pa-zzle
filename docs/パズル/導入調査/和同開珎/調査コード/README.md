# 和同開珎の調査コードとデータ

- 調査コードの使い方は、それぞれのファイルの冒頭にある。
- `wado_kaichin_words.tsv.gz`・`wado_kaichin_readings.tsv` は、次から作った（`wado_kaichin_build_words.py`）。
  - SudachiDict（版 20260428、Works Applications Co., Ltd.）の表記・読み・品詞。Apache License 2.0（`SudachiDict.LICENSE-2.0.txt`）。UniDic と NEologd の部分を含む（`SudachiDict.LEGAL`）。
  - wordfreq 3.1.1（Robyn Speer）の頻度の値。データは CC BY-SA 4.0（https://creativecommons.org/licenses/by-sa/4.0/ ）。Zipf 値に直し、小数2桁に丸めた。
  - 常用漢字と学年の一覧（https://github.com/davidluzgouveia/kanji-data の grade）。常用漢字2,136字は、Unihan の kJoyoKanji と字体の違う4字（𠮟・填・剝・頬）を除いて一致した。
- `wado_kaichin_common_words.tsv`: 9,128語を1語ずつ読んで判定した結果（`wado_kaichin_vocabulary.py`）。判定したのは AI。
- `wado_kaichin_accepted_words.txt`: 正解と認める 17,529語。上の 9,128語から同じ字を重ねた語を除いたものに、頻度の値2.0以上3.0未満の 8,476語を1語ずつ読んで残した語を足した。外した74語と理由は `wado_kaichin_rejected_words.tsv`。判定したのは AI。
- `wado_kaichin_added_words.tsv`: 調査の後に、正解と認める語へ足した 3,908語。頻度の値が無いか低くて読む範囲から外れていた辞書の 48,336語を読んで選んだ 3,737語と、問題集に近い言葉として出た4語、送りがなを省いて書くことがある 167語。判定したのは AI。「並べる目安」のある語は、思い浮かべる語にも足す。目安は頻度の値の代わりに置いた仮の値で、測ったものではない。
- `wado_kaichin_kanji_readings.tsv`: アプリに入れる漢字の読みの一覧の案。SudachiDict から作り、足りない読みを手で足した。
- `wado_kaichin_ten_strokes.tsv`: 常用漢字の画数が10以上か。Unicode 15.1 の Unihan の kTotalStrokes（Unicode License）から作った。kTotalStrokes は中国の字形で数えた値があるので、10画の境目で日本の画数とずれる20字（院・勉・庭・残・骨・鬼・差・修・既・除・降・将・陣・姫・陛・郡・陥は10画、海・臭・悔は9画）を直した。
- `wado_kaichin_product.py`: 製品の生成が読む一覧と、製品のテストが読む期待値を、上のデータと、製品にある見慣れない熟語の一覧（`wide-words.txt`）から書き出す。ほかの調査コードは、足した語を使わない。頻度の値は書き出さない。製品の問題集を、頻度の値を使う量で測る。
- `wado_kaichin_score.py`: 製品の採点の式を写し、仮定した遊び方の模型で、代表の解き方の点を比べる。
