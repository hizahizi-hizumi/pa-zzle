"""マッチ棒パズルの図鑑の「問題の特徴」の計測（標準ライブラリだけ。seed 20270102）。

先に同じ場所の matchstick_difficulty.py で、全部の問題を調べた結果を DIR に作る（約6分）。
  python3 matchstick_difficulty.py count --cache DIR --forms 3-2,4-2,4-3,5-2 --sticks 1,2

  python3 matchstick_zukan.py spread  --cache DIR   # レベルの中で値が分かれるか
  python3 matchstick_zukan.py copy    --cache DIR   # 難易度の量との順位相関
  python3 matchstick_zukan.py overlap --cache DIR   # 案どうしの順位相関
  python3 matchstick_zukan.py width   --cache DIR   # 棒の本数をまとめる幅
  python3 matchstick_zukan.py hint    --cache DIR   # 値ごとの答えの偏りと、値から問題が絞れるか
  python3 matchstick_zukan.py options --cache DIR   # 採る特徴の、レベルごとの選択肢と問題数
  python3 matchstick_zukan.py size    --cache DIR   # 問題集の件数を変えたときの、最も多い選択肢の割合

集まりは2つ。--pool all は、レベルに入る問題の全部。--pool mix（既定）は、難易度の資料の混ぜ方
（変わる字の数の割合、式の形を順に回す）で選んだ各レベル --n 問（既定 400）。
問題集そのものではない。問題集が決まったら、--problems に
{"1": ["94-92=1", ...], ...} の形のファイルを渡すと、その問題だけで測る。
"""
import argparse
import importlib
import json
import random
import re
import sys
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
D = importlib.import_module('matchstick_difficulty')

SEED = D.SEED
LEVELS = (1, 2, 3, 4, 5)
MAX_EXACT = 8      # frontend/src/features/zukan/zukan-filter.ts の MAX_EXACT_COUNT_OPTION_COUNT
STICKS = {str(d): bin(m).count('1') for d, m in enumerate(D.DIGIT)} | {'-': 1, '+': 2, '=': 2}


def digits(s):
    return [c for c in s if c.isdigit()]


def sides(s):
    l, r = s.split('=')
    return D.side_value(l), D.side_value(r)


# 始めの式の文字だけで決まる案
FEATURES = {
    '数字の数': lambda s: len(digits(s)),
    '2けたの数': lambda s: sum(len(x) == 2 for x in re.findall(r'\d+', s)),
    '数の個数': lambda s: len(re.findall(r'\d+', s)),
    '棒の本数': lambda s: sum(STICKS[c] for c in s),
    '「−」の数': lambda s: s.count('-'),
    '「＋」の数': lambda s: s.count('+'),
    '最初の記号が−': lambda s: int(re.search(r'[+-]', s)[0] == '-'),
    '数字の種類': lambda s: len(set(digits(s))),
    # いちばん多く使われている数字が何回出るか。同じ数字が2つ以上無ければ 0（アプリでは「なし」になる）
    '同じ数字': lambda s: (lambda m: m if m > 1 else 0)(max(Counter(digits(s)).values())),
    '1の数': lambda s: s.count('1'),
    '8の数': lambda s: s.count('8'),
    '0の数': lambda s: s.count('0'),
    '1と7の数': lambda s: s.count('1') + s.count('7'),
    '069の数': lambda s: sum(s.count(c) for c in '069'),
    '235の数': lambda s: sum(s.count(c) for c in '235'),
    '奇数の数字': lambda s: sum(int(c) % 2 for c in digits(s)),
    '右辺のけた数': lambda s: len(digits(s.split('=')[1])),
    '左右の差': lambda s: abs(sides(s)[0] - sides(s)[1]),
    '右辺が大きい': lambda s: int(sides(s)[1] > sides(s)[0]),
    'いちばん大きい数': lambda s: max(map(int, re.findall(r'\d+', s))),
}
WIDTHS = {'棒の本数': (2, 3, 4, 5), '左右の差': (10, 20), 'いちばん大きい数': (10, 20)}
DIFFICULTY = (('計算の回数', 'think'), ('少ない組から', 'effort'), ('読める式', 'reads'),
              ('変わる字', 'places'), ('記号が変わる', 'sign'), ('読みの得', 'gain'))


def pools(o):
    rows, _ = D.load(o.cache)
    rows = [r for r in rows if r['k'] < 3 and r['form'] in D.SHORT]
    for r in rows:
        r['level'], r['sign'] = D.level_of(r), int(r['kind'] > 0)
    if o.problems:
        named = {(r['k'], r['start']): r for r in rows}
        data = json.loads(Path(o.problems).read_text(encoding='utf-8'))
        return {k: [named[1 if k == 1 else 2, s] for s in data[str(k)]] for k in LEVELS}
    if o.pool == 'all':
        return {k: [r for r in rows if r['level'] == k] for k in LEVELS}
    return {k: D.draw(rows, parts, o.n, random.Random(f'{SEED}/zukan/{k}')) for k, parts in enumerate(D.mixed(), 1)}


def column(rows, name):
    return [FEATURES[name](r['start']) for r in rows]


def options(values, width=None):
    """アプリの絞り込みと同じまとめ方。[(最小, 最大, 問題数)]"""
    count = Counter(values)
    if len(count) <= MAX_EXACT or width is None:
        return [(v, v, count[v]) for v in sorted(count)]
    groups = defaultdict(list)
    for v in sorted(count):
        groups[v // width].append(v)
    return [(g[0], g[-1], sum(count[v] for v in g)) for g in groups.values()]


def cell(values, width=None):
    o = options(values, width)
    n = [c for *_, c in o]
    return f'{len(o)}択 最多{max(n) / sum(n):.0%} 最少{min(n)}問'


def rho(a, b):
    r = D.spearman(a, b)
    return '  ―  ' if r != r else f'{r:+.2f}'


def cmd_spread(o, pool):
    print('問題数', {k: len(pool[k]) for k in LEVELS}, '式の形', {k: dict(Counter(r['form'] for r in pool[k])) for k in LEVELS})
    for name in FEATURES:
        for w in (None, *WIDTHS.get(name, ())):
            print(name, f'幅{w}' if w else '値ごと', '|', ' | '.join(cell(column(pool[k], name), w) for k in LEVELS))


def cmd_copy(o, pool):
    every = [r for k in LEVELS for r in pool[k]]
    for name in FEATURES:
        print(name, '| レベル', rho(column(every, name), [r['level'] for r in every]), end='')
        for label, key in DIFFICULTY:
            print(f' | {label}', ' '.join(rho(column(pool[k], name), [r[key] for r in pool[k]]) for k in LEVELS), end='')
        print()


def cmd_overlap(o, pool):
    for a, b in combinations(FEATURES, 2):
        print(f'{a} × {b} |', ' '.join(rho(column(pool[k], a), column(pool[k], b)) for k in LEVELS))


def cmd_width(o, pool):
    for w in (None, 2, 3, 4, 5, 6):
        print('棒の本数', f'幅{w}' if w else '値ごと', '|', ' | '.join(cell(column(pool[k], '棒の本数'), w) for k in LEVELS))
    for k in LEVELS:
        v = sorted(column(pool[k], '棒の本数'))
        print(f'L{k} 最小{v[0]} 中央{v[len(v) // 2]} 最大{v[-1]}', D.pct(v))


def cmd_hint(o, pool):
    for name in o.features.split(','):
        for k in LEVELS:
            by = defaultdict(list)
            for r, (lo, hi) in zip(pool[k], grouped(column(pool[k], name), o.width if name == '棒の本数' else None)):
                by[lo, hi].append(r)
            base = sum(r['sign'] for r in pool[k]) / len(pool[k])
            print(name, f'L{k} 全体で記号が変わる {base:.0%} |', ' / '.join(
                f"{a}{'' if a == b else f'〜{b}'}: {sum(r['sign'] for r in g) / len(g):.0%} 回数{sorted(r['think'] for r in g)[len(g) // 2]:g} ({len(g)}問)"
                for (a, b), g in sorted(by.items())))
    names = o.features.split(',')
    for k in LEVELS:
        size = Counter(tuple(FEATURES[n](r['start']) for n in names) for r in pool[k])
        mates = sorted(n for n in size.values() for _ in range(n))
        print(f'L{k} 特徴の値が全部同じ問題の数の中央 {mates[len(mates) // 2]}、1問に決まる {sum(m == 1 for m in mates) / len(mates):.1%}')


def grouped(values, width):
    table = options(values, width)
    return [next((a, b) for a, b, _ in table if a <= v <= b) for v in values]


def cmd_options(o, pool):
    for name in o.features.split(','):
        for k in LEVELS:
            t = options(column(pool[k], name), o.width if name == '棒の本数' else None)
            print(name, f'L{k}', ' '.join(f"{a}{'' if a == b else f'〜{b}'}:{n}({n / len(pool[k]):.0%})" for a, b, n in t))


def cmd_size(o, _):
    """でたらめに 100 回選び直し、件数ごとに、最も多い選択肢の割合と選択肢の数の幅を見る"""
    o.pool = 'all'
    full = pools(o)
    rng = random.Random(f'{SEED}/zukan/size')
    for name in o.features.split(','):
        w = o.width if name == '棒の本数' else None
        for n in (100, 200, 300, 500):
            out = []
            for k in LEVELS:
                top, kinds = [], []
                for _ in range(100):
                    t = options(column(rng.sample(full[k], min(n, len(full[k]))), name), w)
                    top.append(max(c for *_, c in t) / n)
                    kinds.append(len(t))
                top.sort()
                out.append(f'L{k} 最多{top[50]:.0%}（95%点{top[95]:.0%}） {min(kinds)}〜{max(kinds)}択')
            print(name, f'{n}問 |', ' | '.join(out))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('cmd')
    ap.add_argument('--cache', required=True)
    ap.add_argument('--pool', choices=('mix', 'all'), default='mix')
    ap.add_argument('--n', type=int, default=400)
    ap.add_argument('--problems')
    ap.add_argument('--width', type=int, default=3)
    ap.add_argument('--features', default='「−」の数,同じ数字')
    o = ap.parse_args()
    globals()['cmd_' + o.cmd](o, None if o.cmd == 'size' else pools(o))
