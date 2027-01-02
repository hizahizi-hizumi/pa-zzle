# 和同開珎の調査コードとデータ

- 調査コードの使い方は、それぞれのファイルの冒頭にある。
- `wado_kaichin_words.tsv.gz`・`wado_kaichin_readings.tsv` は、次から作った（`wado_kaichin_build_words.py`）。
  - SudachiDict（版 20260428、Works Applications Co., Ltd.）の表記・読み・品詞。Apache License 2.0（`SudachiDict.LICENSE-2.0.txt`）。UniDic と NEologd の部分を含む（`SudachiDict.LEGAL`）。
  - wordfreq 3.1.1（Robyn Speer）の頻度の値。データは CC BY-SA 4.0（https://creativecommons.org/licenses/by-sa/4.0/ ）。Zipf 値に直し、小数2桁に丸めた。
  - 常用漢字と学年の一覧（https://github.com/davidluzgouveia/kanji-data の grade）。常用漢字2,136字は、Unihan の kJoyoKanji と字体の違う4字（𠮟・填・剝・頬）を除いて一致した。
- `wado_kaichin_common_words.tsv`: 9,128語を1語ずつ読んで判定した結果（`wado_kaichin_vocabulary.py`）。判定したのは AI。
- `wado_kaichin_accepted_words.txt`: 正解と認める 17,529語。上の 9,128語から同じ字を重ねた語を除いたものに、頻度の値2.0以上3.0未満の 8,476語を1語ずつ読んで残した語を足した。外した74語と理由は `wado_kaichin_rejected_words.tsv`。判定したのは AI。
- `wado_kaichin_kanji_readings.tsv`: アプリに入れる漢字の読みの一覧の案。SudachiDict から作り、足りない読みを手で足した。
- `wado_kaichin_ten_strokes.tsv`: 常用漢字の画数が10以上か。Unicode 15.1 の Unihan の kTotalStrokes（Unicode License）から作った。kTotalStrokes は中国の字形で数えた値があるので、10画の境目で日本の画数とずれる20字（院・勉・庭・残・骨・鬼・差・修・既・除・降・将・陣・姫・陛・郡・陥は10画、海・臭・悔は9画）を直した。
- `wado_kaichin_product.py`: 製品の生成が読む一覧と、製品のテストが読む期待値を、上のデータから書き出す。頻度の値は書き出さない。製品の問題集を、頻度の値を使う量で測る。
