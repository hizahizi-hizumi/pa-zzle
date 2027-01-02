"""マッチ棒パズルの計算の回数を、製品のコードとも matchstick_difficulty.py とも別の手順で数える（標準ライブラリだけ）。

  python3 matchstick_reading_count.py 77+7=6/2             # 1問の回数と、計算する式の並び（/ の後は動かす本数）
  python3 matchstick_reading_count.py reference --out FILE # 製品のテストの期待値を作る

数え方（マッチ棒パズル難易度.md の「読むモデル」）
1. ちょうど決められた本数を動かして、ふつうの形の字だけで書ける式を全部並べる。0で始まる数の入った式は除く。
2. 十の位と記号をそのままにして、一の位をどう変えても両辺が同じにならない式を捨てる。
3. 残った式を1つずつ計算して確かめる。変わる字のうち端の1つは、計算して出すので、そこだけが違う式は1回で済む。
4. 変わる字が少ない組から順に確かめるのと、順を気にせずに確かめるのの、答えに当たるまでの平均が少ない方を採る。
変わる字が少ない組から確かめるときの回数は、2 の代わりに、けた数と記号だけで両辺が同じにならない式を捨てて数える。

2 は範囲の式を使わず、当てはまる数を全部入れて確かめる。平均は、組の中で答えが何番目にあるかを全部の場合で足して出す。
成り立たない問題の理由と、突き合わせる問題は matchstick_difficulty.expected.json から読み、境目の近くの問題を足す。
ただし、アプリが認めない読み方（WIDE）で別の答えが出るかは、ここで棒を1組ずつ動かして調べ、出る問題を外す。
"""
import argparse, itertools, json, os, re
from functools import lru_cache

# 数字の棒は 上, 左上, 右上, 中, 左下, 右下, 下 の順。2つ目からは、書き方が少し違う形
DIGITS = {
    '0': ['1110111'], '1': ['0010010', '0100100'], '2': ['1011101'], '3': ['1011011'], '4': ['0111010'],
    '5': ['1101011'], '6': ['1101111', '0101111'], '7': ['1010010', '1110010'], '8': ['1111111'],
    '9': ['1111011', '1111010'],
}
# 記号の棒は 中の横, 縦, 平行な横 の順
SIGNS = {'-': ['100'], '+': ['110'], '=': ['101']}
# 数字の場所の、アプリは認めないが人がそう読みそうな形。字が消える、11・−・＝、半分の大きさの 0・1・7
WIDE = {'0000000': '', '0110110': '11', '1000000': '-', '0001000': '-', '0000001': '-', '1001000': '=',
        '0001001': '=', '1000001': '=', '1111000': '0', '0001111': '0', '0100000': '1', '0010000': '1',
        '0000100': '1', '0000010': '1', '1010000': '7', '0001010': '7'}
READ = {size: {s: c for c, shapes in cells.items() for s in shapes} for size, cells in ((7, DIGITS), (3, SIGNS))}
REASONS = {'fewer': 'solvable-with-fewer-moves', 'none': 'no-answer', 'many': 'several-answers',
           'zero-head': 'zero-led-answer', 'loose-only': 'variant-shape-answer', 'wide': 'other-reading'}
# レベル: 動かす本数, 変わる字の数, 計算の回数, 変わる字が少ない組から確かめるときの回数
LEVELS = {
    '1': (1, (1, 2), (1.5, 3), (1.5, 12)),
    '2': (2, (2, 2), (2.5, 4), (3.5, 20)),
    '3': (2, (2, 3), (4.5, 6), (13, 42)),
    '4': (2, (3, 4), (6.5, 8.5), (24, 62)),
    '5': (2, (3, 4), (9, 29.5), (44, 199.5)),
}
# 計算の回数か、変わる字が少ない組から確かめるときの回数が、レベルの範囲の端かすぐ外にある問題と、
# 計算で出す字の端を変えるとレベルが変わる問題
NEAR_BOUNDARIES = """
    48-9=30/1 62+6=87/1 12-7=3/1 91-2=96/1 78-3=13/1 54-9=86/1 59-94=9/1 73+9=65/1 39-77=7/2 24+8=56/2
    42+39=3/2 44+5=29/2 64-5=42/2 62-46=3/2 24+9=49/2 28-5=99/2 3-53=85/2 9-65=99/2 4-33=31/2 39-77=4/2
    34+38=7/2 63-40=1/2 2-88=61/2 7-54=59/2 4-38=86/2 3-65=83/2 11-75=5/2 40+3=60/2 89-0=14/2 9-65=82/2
    85-3=26/2 91+89=4/2 79-5=26/2 20+3=36/2 28+9=80/2 60-8=93/2 59-6=38/2 65-98=5/2 82-0=97/2 52-0=67/2
""".split()


@lru_cache(None)
def change_cell(cell, plain):
    """(取る本数, 足す本数) ごとに、読める字"""
    out = {}
    ordinary = {shapes[0] for shapes in (*DIGITS.values(), *SIGNS.values())}
    full, empty = ([i for i, x in enumerate(cell) if x == v] for v in '10')
    for r, a in itertools.product(range(3), repeat=2):
        for off in itertools.combinations(full, r):
            for on in itertools.combinations(empty, a):
                s = ''.join('0' if i in off else '1' if i in on else x for i, x in enumerate(cell))
                if s in READ[len(cell)] and (s in ordinary or not plain):
                    out.setdefault((r, a), set()).add(READ[len(cell)][s])
    return out


def readable(start, k, plain=False):
    """ちょうど k 本を動かして読める式。plain なら、ふつうの形の字だけで書ける式"""
    table = {(0, 0): {''}}
    for c in start:
        grown = {}
        for (r, a), texts in table.items():
            for (dr, da), chars in change_cell((DIGITS.get(c) or SIGNS[c])[0], plain).items():
                if r + dr <= k and a + da <= k:
                    grown.setdefault((r + dr, a + da), set()).update(t + x for t in texts for x in chars)
        table = grown
    return sorted(t for t in table.get((k, k), ()) if t.count('=') == 1)


@lru_cache(None)
def change_widely(cell, taken, put):
    """棒を taken 本取って put 本足したとき、人が読みそうな字"""
    full, empty = ([i for i, x in enumerate(cell) if x == v] for v in '10')
    seen = set()
    for off in itertools.combinations(full, taken):
        for on in itertools.combinations(empty, put):
            s = ''.join('0' if i in off else '1' if i in on else x for i, x in enumerate(cell))
            wide = WIDE if len(cell) == 7 else {'000': ''}
            seen |= {text for text in (READ[len(cell)].get(s), wide.get(s)) if text is not None}
    return seen


def splits(total, size):
    """total 本を size 個の字に分ける分け方"""
    if size == 0:
        return [()] if total == 0 else []
    return [(n, *rest) for n in range(total + 1) for rest in splits(total - n, size - 1)]


def looks_correct(text):
    """0で始まる数と符号で始まる辺も計算し、「＝」が2つ以上なら全部が等しいか"""
    sides = text.split('=')
    if len(sides) < 2 or not all(re.fullmatch(r'[+-]?\d+([+-]\d+)*', side) for side in sides):
        return False
    return len({sum(int(t) for t in re.findall(r'[+-]?\d+', side)) for side in sides}) == 1


def wide_answers(start, k):
    """k 本まで動かして、人が正しい式と読みそうな並び"""
    cells = [(DIGITS.get(c) or SIGNS[c])[0] for c in start]
    found = set()
    for n in range(1, k + 1):
        for taken in splits(n, len(cells)):
            for put in splits(n, len(cells)):
                texts = [change_widely(*change) for change in zip(cells, taken, put)]
                if all(texts):
                    found |= {t for t in map(''.join, itertools.product(*texts)) if looks_correct(t)}
    return found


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


def possible(start, k):
    return [e for e in readable(start, k, plain=True)
            if not any(len(n) > 1 and n[0] == '0' for n in numbers(e)) and sizes_can_match(e)]


def write_line(eq, start, end):
    """その式を確かめるときに計算する式。端の1字は、計算して出すので _ と書く"""
    places = [i for i, c in enumerate(eq) if c != start[i]]
    i = places[-1 if end == 'last' else 0]
    return eq[:i] + '_' + eq[i + 1:]


def work_through(groups, answer, start, end):
    """組の順に計算を書いていき、答えの計算を書いた所で止める。組の中の順は決まらないので、答えの計算が
    何番目に来るかを全部の場合で平均する"""
    written = []
    for group in groups:
        lines = list(dict.fromkeys(write_line(e, start, end) for e in group))
        if answer in group:
            places = [len(written) + 1 + i for i in range(len(lines))]
            return sum(places) / len(places), written, lines
        written += lines
    raise ValueError(answer)


def by_changes(equations, start):
    return [[e for e in equations if changed(start, e) == n] for n in range(1, len(start) + 1)]


def measure(start, k):
    equations = possible(start, k)
    [answer] = [e for e in equations if balance(e, map(int, numbers(e))) == 0]
    narrowed = [e for e in equations if tens_can_match(e)]
    ways = {'字の少ない順': by_changes(narrowed, start), '順を気にしない': [narrowed]}
    sheets = {(name, end): work_through(groups, answer, start, end)
              for name, groups in ways.items() for end in ('first', 'last')}
    first, last = (min(v[0] for (_, end), v in sheets.items() if end == x) for x in ('first', 'last'))
    unfiltered = {end: work_through(by_changes(equations, start), answer, start, end) for end in ('first', 'last')}
    sheets.update({('十の位で絞らない', end): sheet for end, sheet in unfiltered.items()})
    return dict(answer=answer, changed=changed(start, answer), reads=len(readable(start, k)), first=first, last=last,
                unfiltered=min(sheet[0] for sheet in unfiltered.values()), sheets=sheets)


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
    targets = [(case['start'], case['sticks']) for case in expected['cases'] if case['state'] == 'ok']
    targets += [(start, int(k)) for start, k in (target.split('/') for target in NEAR_BOUNDARIES)]
    for case in expected['cases']:
        if case['state'] != 'ok':
            invalid.append([case['start'], case['sticks'], REASONS[case['state']]])
    for start, k in targets:
        if len(wide_answers(start, k)) > 1:
            invalid.append([start, k, REASONS['wide']])
        else:
            rows.append(reference_row(start, k))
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
            print(target, {key: v for key, v in result.items() if key != 'sheets'})
            for (name, end), (count, written, lines) in result['sheets'].items():
                print(f'  {name}・{end}を計算で出す {count}回: 先に全部 {written} / 答えの組 {lines}')
