"""調査で使う2字熟語と漢字の読みの一覧を作る。

- wado_kaichin_words.tsv.gz: 常用漢字だけの2字の言葉。列は 表記、頻度の値（wordfreq の Zipf。0 は一覧に無い）、読み（「・」区切り）、品詞（「・」区切り）。
- wado_kaichin_readings.tsv: 常用漢字とその読み。列は 漢字、学年（1〜6 は小学校、8 は中学校以上）、1字での読み、送りがなを付けた読み（どちらも「・」区切り）。

一覧を作り直すときだけ使う。ほかの調査コードはこの2つのファイルだけを読み、標準ライブラリで動く。

要るもの:
- SudachiDict の small_lex.csv と core_lex.csv（版 20260428、Apache-2.0）
  https://sudachi.s3.ap-northeast-1.amazonaws.com/sudachidict-raw/20260428/ の small_lex.zip と core_lex.zip
- pip の wordfreq 3.1.1（頻度データは CC BY-SA 4.0）
- 常用漢字と学年の一覧: https://github.com/davidluzgouveia/kanji-data の kanji.json（grade だけを使う）

使い方: python3 wado_kaichin_build_words.py <kanji.json> <CSV>...
"""
import csv
import gzip
import json
import math
import re
import sys
from pathlib import Path

from wordfreq import get_frequency_dict

KANA = re.compile(r"[ぁ-ゔー]+")
WORD_POS = ("名詞", "形状詞", "副詞")
OKURIGANA_POS = ("動詞", "形容詞", "名詞", "形状詞", "副詞")


def hiragana(text):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヴ" else c for c in text)


def rows(paths):
    for path in paths:
        with open(path, encoding="utf-8", newline="") as file:
            for r in csv.reader(file):
                yield r[4], r[5], r[6], r[10], hiragana(r[11])


def main():
    kanji = json.load(open(sys.argv[1], encoding="utf-8"))
    grade = {k: v["grade"] for k, v in kanji.items() if v.get("grade") and v["grade"] <= 8}
    zipf = {w: math.log10(f) + 9 for w, f in get_frequency_dict("ja").items() if len(w) == 2}
    words, single, okurigana = {}, {}, {}
    for surface, pos, pos2, form, kana in rows(sys.argv[2:]):
        if pos2 in ("固有名詞", "数詞") and len(surface) != 1 or not KANA.fullmatch(kana):
            continue
        if len(surface) == 2 and surface[0] in grade and surface[1] in grade and pos in WORD_POS:
            readings, poses = words.setdefault(surface, (set(), set()))
            readings.add(kana)
            poses.add(pos)
        if surface[:1] not in grade:
            continue
        tail = surface[1:]
        if not tail and pos2 != "固有名詞":
            single.setdefault(surface, set()).add(kana)
        elif tail and KANA.fullmatch(tail) and len(tail) <= 3 and pos in OKURIGANA_POS and kana.endswith(tail):
            if pos in ("動詞", "形容詞") and not form.startswith("終止形-一般"):
                continue
            if len(kana) > len(tail):
                okurigana.setdefault(surface[0], set()).add(kana)
    here = Path(__file__).parent
    lines = ["word\tzipf\treadings\tpos"]
    for w, (r, p) in sorted(words.items(), key=lambda x: (-zipf.get(x[0], 0), x[0])):
        lines.append(f"{w}\t{zipf.get(w, 0):.2f}\t{'・'.join(sorted(r))}\t{'・'.join(sorted(p))}")
    (here / "wado_kaichin_words.tsv.gz").write_bytes(gzip.compress(("\n".join(lines) + "\n").encode(), mtime=0))
    out = ["kanji\tgrade\tsingle\tokurigana"]
    for k in sorted(grade, key=lambda k: (grade[k], k)):
        out.append(f"{k}\t{grade[k]}\t{'・'.join(sorted(single.get(k, ())))}\t{'・'.join(sorted(okurigana.get(k, ())))}")
    (here / "wado_kaichin_readings.tsv").write_text("\n".join(out) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
