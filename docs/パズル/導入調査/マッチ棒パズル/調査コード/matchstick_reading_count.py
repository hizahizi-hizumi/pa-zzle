"""マッチ棒パズルの計算の回数を、製品のコードとも matchstick_difficulty.py とも別の手順で数える（標準ライブラリだけ）。

  python3 matchstick_reading_count.py 77+7=6/2             # 1問の回数と、紙に書く計算の並び（/ の後は動かす本数）
  python3 matchstick_reading_count.py reference --out FILE # 製品のテストの期待値を作る

棒を1本ずつ動かして式を作り、計算する紙の上の1行を1つずつ集めて数える。
けた数の見当と繰り上がりは、範囲の式を使わず、当てはまる数を全部入れて確かめる。
成り立たない問題の理由と、突き合わせる問題は matchstick_difficulty.expected.json から読み、境目の近くの問題を足す。
"""
import argparse, itertools, json, os, re
from fractions import Fraction
from functools import lru_cache

# 数字の棒は 上, 左上, 右上, 中, 左下, 右下, 下 の順。2つ目からは、書き方が少し違う形
DIGITS = {
    '0': ['1110111'], '1': ['0010010', '0100100'], '2': ['1011101'], '3': ['1011011'], '4': ['0111010'],
    '5': ['1101011'], '6': ['1101111', '0101111'], '7': ['1010010', '1110010'], '8': ['1111111'],
    '9': ['1111011', '1111010'],
}
# 記号の棒は 中の横, 縦, 平行な横 の順
SIGNS = {'-': ['100'], '+': ['110'], '=': ['101']}
READ = {size: {s: c for c, shapes in cells.items() for s in shapes} for size, cells in ((7, DIGITS), (3, SIGNS))}
REASONS = {'fewer': 'solvable-with-fewer-moves', 'none': 'no-answer', 'many': 'several-answers',
           'zero-head': 'zero-led-answer', 'loose-only': 'variant-shape-answer', 'wide': 'other-reading'}
# レベル: 動かす本数, 変わる字の数, 計算の回数, 変わる字が少ない組から確かめるときの回数
LEVELS = {
    '1': (1, (1, 2), (2, 5.5), (2, 12.5)),
    '2': (2, (2, 2), (5, 9.5), (5, 24.5)),
    '3': (2, (2, 3), (10, 17.5), (20, 54.5)),
    '4': (2, (3, 4), (18, 27.5), (35, 84.5)),
    '5': (2, (3, 4), (28, 59.5), (65, 199.5)),
}
# 計算の回数か、変わる字が少ない組から確かめるときの回数が、レベルの範囲の端かすぐ外にある問題と、
# 計算で出す字の端を変えるとレベルが変わる問題
NEAR_BOUNDARIES = """
    25+6=51/1 9+86=77/1 79+3=83/1 91-7=92/1 8-3=2-1/1 56+7=72/1 26+9=19/1 86+7=19/1 50+46=7/2 51-5=41/2
    21-15=1/2 5+13=94/2 37+1=82/2 74+2=23/2 63-24=3/2 70-45=3/2 75+32=9/2 20+6=71/2 6+86=30/2 92-1=81/2
    11-75=3/2 11+5=35/2 99+83=4/2 85-38=2/2 4-68=19/2 56+63=9/2 6-53=54/2 49-3=24/2 36+33=9/2 31-7=49/2
    6-47=45/2 19-65=3/2 5+57=49/2 89-7=39/2 33+2=58/2 65+8=49/2 95-8=52/2 87-6=66/2 90-8=22/2 83-66=8/2
""".split()


@lru_cache(None)
def change_cell(cell):
    """(取る本数, 足す本数) ごとに、読める字"""
    out = {}
    full, empty = ([i for i, x in enumerate(cell) if x == v] for v in '10')
    for r, a in itertools.product(range(3), repeat=2):
        for off in itertools.combinations(full, r):
            for on in itertools.combinations(empty, a):
                s = ''.join('0' if i in off else '1' if i in on else x for i, x in enumerate(cell))
                if s in READ[len(cell)]:
                    out.setdefault((r, a), set()).add(READ[len(cell)][s])
    return out


def readable(start, k):
    """ちょうど k 本を動かして読める式"""
    table = {(0, 0): {''}}
    for c in start:
        grown = {}
        for (r, a), texts in table.items():
            for (dr, da), chars in change_cell((DIGITS.get(c) or SIGNS[c])[0]).items():
                if r + dr <= k and a + da <= k:
                    grown.setdefault((r + dr, a + da), set()).update(t + x for t in texts for x in chars)
        table = grown
    return sorted(t for t in table.get((k, k), ()) if t.count('=') == 1)


def numbers(eq):
    return re.findall(r'\d+', eq)


def balance(eq, values):
    """式の数を values に置きかえたときの、左辺 − 右辺"""
    values, total, side, sign = iter(values), 0, 1, 1
    for token in re.findall(r'\d+|[+\-=]', eq):
        if token.isdigit():
            total += side * sign * next(values)
        else:
            side, sign = (-1, 1) if token == '=' else (side, -1 if token == '-' else 1)
    return total


@lru_cache(None)
def all_balances(shape, pools):
    return frozenset(balance(shape, values) for values in itertools.product(*(range(*p) for p in pools)))


def shape(eq):
    return re.sub(r'\d', '0', eq)


def sizes_can_match(eq):
    """同じけた数の数なら何を入れてもよいとき、両辺が同じになることがあるか"""
    return 0 in all_balances(shape(eq), tuple((0, 10) if len(n) == 1 else (10, 100) for n in numbers(eq)))


def tens_can_match(eq):
    """十の位を変えずに、一の位をどう選んでもよいとき、両辺が同じになることがあるか"""
    tens = [int(n) // 10 * 10 for n in numbers(eq)]
    return -balance(eq, tens) in all_balances(shape(eq), ((0, 10),) * len(tens))


def changed(a, b):
    return sum(x != y for x, y in zip(a, b))


def equations_to_calculate(start, k):
    return [e for e in readable(start, k)
            if e != start and not any(len(n) > 1 and n[0] == '0' for n in numbers(e)) and sizes_can_match(e)]


def lines_for(eq, start, way, end):
    """その式を確かめるときに、紙に書く計算。計算で出す端の1字は書かない"""
    cut = (lambda s: s[:-1]) if end == 'last' else (lambda s: s[1:])
    if way == 'changes':
        places = [i for i, c in enumerate(eq) if c != start[i]]
        i = places[-1 if end == 'last' else 0]
        return [eq[:i] + '_' + eq[i + 1:]]
    signs = re.sub(r'\d', '', eq)
    ones = ''.join(n[-1] for n in numbers(eq))
    tens = ''.join(n[0] for n in numbers(eq) if len(n) > 1)
    if way == 'ones':
        fits = balance(eq, [int(n[-1]) for n in numbers(eq)]) % 10 == 0
        return [f'一の位 {cut(ones)} {signs}'] + [f'一の位 {ones}・十の位 {cut(tens)} {signs}'] * bool(tens and fits)
    return [f'十の位 {cut(tens)} {signs}'] + [f'十の位 {tens}・一の位 {cut(ones)} {signs}'] * tens_can_match(eq)


def worksheet(equations, start, way, end):
    """変わる字の数ごとに、初めて書く計算"""
    written, pages = set(), {}
    for eq in sorted(equations, key=lambda e: changed(start, e)):
        for line in lines_for(eq, start, way, end):
            if line not in written:
                written.add(line)
                pages.setdefault(changed(start, eq), []).append(line)
    return pages


def average(pages, answer_changes):
    """答えより変わる字が少ない組を全部書き、同じ字数の組の真ん中で答えに当たる"""
    before = sum(len(lines) for n, lines in pages.items() if n < answer_changes)
    return float(before + Fraction(len(pages.get(answer_changes, [])) + 1, 2))


def measure(start, k):
    equations = equations_to_calculate(start, k)
    [answer] = [e for e in equations if balance(e, map(int, numbers(e))) == 0]
    n = changed(start, answer)
    ways = ['changes', 'ones'] + ['tens'] * bool(re.search(r'\d\d', start))
    sheets = {(way, end): worksheet(equations, start, way, end) for way in ways for end in ('first', 'last')}
    counts = {key: average(pages, n) for key, pages in sheets.items()}
    first, last = (min(v for (_, end), v in counts.items() if end == x) for x in ('first', 'last'))
    return dict(answer=answer, changed=n, reads=len(readable(start, k)), first=first, last=last,
                unfiltered=min(counts['changes', 'first'], counts['changes', 'last']), counts=counts, sheets=sheets)


def sign_change(start, answer):
    a, b = (re.sub(r'\d', '', e) for e in (start, answer))
    return 'none' if a == b else 'operator' if start.index('=') == answer.index('=') else 'equals-position'


def plain_answer(answer):
    sides = [[int(t) for t in re.findall(r'[+-]?\d+', side)] for side in answer.split('=')]
    if 0 in sides[0] + sides[1]:
        return 'zero-term'
    if set(sides[0]) & set(sides[1]):
        return 'same-number-on-both-sides'
    return 'added-and-subtracted' if any(-t in side for side in sides for t in side) else None


def level(k, m, count):
    for name, (sticks, *ranges) in LEVELS.items():
        if sticks == k and all(lo <= v <= hi for v, (lo, hi) in zip((m['changed'], count, m['unfiltered']), ranges)):
            return name
    return None


def reference_row(start, k):
    m = measure(start, k)
    count, plain = min(m['first'], m['last']), plain_answer(m['answer'])
    offered = plain is None and (m['reads'] + 1) / 2 / count >= 1.5
    name = level(k, m, count)
    return [start, k, m['answer'], m['changed'], sign_change(start, m['answer']), m['reads'], m['first'], m['last'],
            m['unfiltered'], plain, name if offered else None, all(level(k, m, m[end]) == name for end in ('first', 'last'))]


def cmd_reference(out):
    here = os.path.dirname(os.path.abspath(__file__))
    with open(f'{here}/matchstick_difficulty.expected.json') as f:
        expected = json.load(f)
    invalid, rows = [], []
    for case in expected['cases']:
        if case['state'] == 'ok':
            rows.append(reference_row(case['start'], case['sticks']))
        else:
            invalid.append([case['start'], case['sticks'], REASONS[case['state']]])
    for target in NEAR_BOUNDARIES:
        start, k = target.split('/')
        rows.append(reference_row(start, int(k)))
    with open(out, 'w') as f:
        json.dump(dict(invalid=invalid, analyzed=rows), f, ensure_ascii=False)
    print(f'成り立たない {len(invalid)}問、成り立つ {len(rows)}問、端で変わる {sum(not r[-1] for r in rows)}問')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('targets', nargs='+')
    parser.add_argument('--out')
    options = parser.parse_args()
    if options.targets == ['reference']:
        cmd_reference(options.out)
    else:
        for target in options.targets:
            start, k = target.split('/')
            result = measure(start, int(k))
            print(target, {key: v for key, v in result.items() if key not in ('counts', 'sheets')})
            for key, pages in result['sheets'].items():
                print('  ', *key, result['counts'][key], pages)
