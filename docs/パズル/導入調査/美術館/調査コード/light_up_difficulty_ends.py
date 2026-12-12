#!/usr/bin/env python3
"""美術館の難易度: 先読みの結論を「同時に当てる」端と「1つずつ当てる」端の両方でレベルがそろう問題だけを分類したとき、
各レベルにどれだけ残るか（検査 A3 の対策の費用）。`light_up_difficulty.py compare --dump` の出力を読む。標準ライブラリだけ。
"""
import argparse
import json
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import light_up_difficulty as m  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dump', required=True)
    ap.add_argument('--plan', default='G')
    ap.add_argument('--seeds', type=int, default=3)
    a = ap.parse_args()
    data = json.load(open(a.dump))
    fn = m.PLANS[a.plan]
    kept = {}
    total = {}
    for d in data:
        lv = d['lv'].get(a.plan)
        if not isinstance(lv, int):
            continue
        total[lv] = total.get(lv, 0) + 1
        same = True
        for t in range(a.seeds):
            f2 = m.variant_features(d['rows'], 'one_per_stall', seed=d['seed'] * 10 + t)
            f2['unique'] = True
            if fn(f2) != lv:
                same = False
                break
        if same:
            kept[lv] = kept.get(lv, 0) + 1
    for lv in sorted(total):
        print(f'L{lv}: classified {total[lv]}  both ends agree {kept.get(lv, 0)}  ({kept.get(lv, 0) / total[lv]:.2f})')


if __name__ == '__main__':
    main()
