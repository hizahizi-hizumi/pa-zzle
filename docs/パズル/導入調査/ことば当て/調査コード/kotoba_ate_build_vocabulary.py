"""調査で使う語彙を作る。

- kotoba_ate_vocabulary.tsv.gz: small だけから作る。「冷蔵庫」「自転車」のような日常の複合語が抜けている。
- kotoba_ate_vocabulary_full.tsv.gz: small と core から作る。答えと受け付ける言葉の範囲を測るのはこちら。

語彙を作り直すときだけ使う。ほかの調査コードはこのファイルだけを読み、標準ライブラリで動く。

要るもの:
- SudachiDict の small_lex.csv と core_lex.csv（版 20260428、Apache-2.0。UniDic（BSD）などを元にする）
  https://sudachi.s3.ap-northeast-1.amazonaws.com/sudachidict-raw/20260428/ の small_lex.zip と core_lex.zip
- pip の wordfreq 3.1.1（頻度データは CC BY-SA 4.0）

使い方: python3 kotoba_ate_build_vocabulary.py <出力の名前> <CSV>...

列: 読み（ひらがな。長音は「ー」のまま）、文字数、品詞、頻度の値（wordfreq の Zipf。0 は一覧に無い）、
その読みでいちばん頻度の高い表記、同じ読みの表記の数。頻度の値の高い順。
"""
import csv
import gzip
import math
import re
import sys
from pathlib import Path

from wordfreq import get_frequency_dict

KANA = re.compile(r"[ぁ-ゔー]+")
POS = {"名詞": "名詞", "動詞": "動詞", "形容詞": "形容詞", "形状詞": "形状詞", "副詞": "副詞", "感動詞": "感動詞"}


def hiragana(text):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヴ" else c for c in text)


def main():
    # 一覧にある表記だけを引く。分かち書きで推定した頻度は使わない
    zipf_of = {w: math.log10(f) + 9 for w, f in get_frequency_dict("ja").items()}
    rows = {}
    for name in sys.argv[2:]:
        for r in csv.reader(open(name, encoding="utf-8", newline="")):
            surface, pos, pos2, form, reading = r[4], r[5], r[6], r[10], r[11]
            if pos not in POS or pos2 in ("固有名詞", "数詞"):
                continue
            # 活用する語は辞書に載る形（終止形）だけを言葉として数える
            if pos in ("動詞", "形容詞") and not form.startswith("終止形-一般"):
                continue
            kana = hiragana(reading)
            if not KANA.fullmatch(kana) or not 3 <= len(kana) <= 7:
                continue
            rows.setdefault(kana, {}).setdefault(surface, POS[pos])
    out = []
    for kana, surfaces in rows.items():
        scored = sorted(((zipf_of.get(s, 0.0), s, p) for s, p in surfaces.items()), key=lambda x: (-x[0], x[1]))
        zipf, surface, pos = scored[0]
        out.append((kana, len(kana), pos, f"{zipf:.2f}", surface, len(surfaces)))
    out.sort(key=lambda x: (-float(x[3]), x[0]))
    path = Path(__file__).with_name(sys.argv[1])
    lines = ["kana\tlength\tpos\tzipf\tsurface\tsurfaces"] + ["\t".join(map(str, row)) for row in out]
    # 時刻を入れず、同じ入力から同じバイト列になるようにする
    path.write_bytes(gzip.compress(("\n".join(lines) + "\n").encode(), mtime=0))
    print(len(out), path)


if __name__ == "__main__":
    main()
