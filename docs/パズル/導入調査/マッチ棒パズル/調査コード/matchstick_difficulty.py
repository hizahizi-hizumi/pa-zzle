"""マッチ棒パズルの難易度の調査コード（標準ライブラリだけ。seed 20270102）。

  python3 matchstick_difficulty.py count --cache DIR --forms 3-2,4-2,4-3,5-2 --sticks 1,2   # 全部を調べる（約6分）
  python3 matchstick_difficulty.py count --cache DIR --forms 4-2 --sticks 3                 # 全部を調べる（約1分）
  python3 matchstick_difficulty.py count --cache DIR --forms 6-2,5-3 --sticks 1,2 --sample 40000
  python3 matchstick_difficulty.py count --cache DIR --forms 5-2 --sticks 3 --sample 20000
  python3 matchstick_difficulty.py forms --cache DIR     # 式の形・本数ごとの収率と読みの量
  python3 matchstick_difficulty.py compare --cache DIR   # 難易度の分け方の案を比べる
  python3 matchstick_difficulty.py sizes --cache DIR     # レベルごとの式の長さの割り当てを比べる
  python3 matchstick_difficulty.py detail --cache DIR    # 採る案の検査、供給の上限、代表と端の問題
  python3 matchstick_difficulty.py expected --cache DIR --out matchstick_difficulty.expected.json

count の結果は DIR に残り、あるものは飛ばす。ほかの命令は DIR を読む。
式の形は「数字の数-記号の数」（「＝」も記号に数える）。
数字は棒の場所が7か所（0上 1左上 2右上 3中 4左下 5右下 6下）、記号は「−」「＋」「＝」。
動かす本数 k は「問題の形から無くなった棒の本数 = 増えた棒の本数 = k」で数える。
"""
import argparse, itertools, json, math, os, random, sys, time
from collections import Counter, defaultdict
from multiprocessing import Pool

SEED = 20270102
SEG = ['012456', '25', '02346', '02356', '1235', '01356', '013456', '025', '0123456', '012356']
DIGIT = [sum(1 << int(c) for c in s) for s in SEG]
# 書き方が少し違う数字: 上の棒が無い6、下の棒が無い9、左上に棒がある7、左側の2本の1
LOOSE = {6: [DIGIT[6] & ~1], 9: [DIGIT[9] & ~64], 7: [DIGIT[7] | 2], 1: [0b0010010]}
# アプリは認めないが、人がそう読むかもしれない形。答えが1つの確かめだけに使う
WIDE = {'': [0], '11': [0b0110110], '-': [1, 8, 64], '=': [9, 72, 65]}
OPS = '+-='
OPMASK = {'-': [0b001, 0b010], '+': [0b101, 0b110], '=': [0b011], '': [0]}


def diff(a, b):
    return bin(a & ~b).count('1'), bin(b & ~a).count('1')


def build(wide):
    """始めの字 → [(読める字, 無くなる本数, 増える本数)]"""
    t = {}
    for d in range(10):
        s = set()
        for e in range(10):
            for m in [DIGIT[e]] + LOOSE.get(e, []):
                s.add((str(e),) + diff(DIGIT[d], m))
        if wide:
            for e, ms in WIDE.items():
                for m in ms:
                    s.add((e,) + diff(DIGIT[d], m))
        t[str(d)] = sorted(s, key=lambda x: (x[1] + x[2], x))
    for o in OPS:
        s = set()
        for e, ms in OPMASK.items():
            if e == '' and not wide:
                continue
            # 「−」の横棒を隣の横の場所へずらすだけの動きは、同じ字のままなので数えない
            s.add((e,) + min((diff(OPMASK[o][0], m) for m in ms), key=sum))
        t[o] = sorted(s, key=lambda x: (x[1] + x[2], x))
    return t


NARROW_T, WIDE_T = build(False), build(True)
STRICT = {(a, b): diff(DIGIT[int(a)], DIGIT[int(b)]) for a in '0123456789' for b in '0123456789'}
for a_ in OPS:
    for b_ in OPS:
        STRICT[a_, b_] = min((diff(OPMASK[a_][0], m) for m in OPMASK[b_]), key=sum)
LIM = {(c, k): [x for x in NARROW_T[c] if x[1] <= k and x[2] <= k] for c in NARROW_T for k in (1, 2, 3)}
LIMW = {(c, k): [x for x in WIDE_T[c] if x[1] <= k and x[2] <= k] for c in WIDE_T for k in (1, 2, 3)}


def leaves(start, k):
    """読める式を全部並べる。[(字の並び, 無くなる, 増える, 正しいか)]。0で始まる2桁も読めるとする"""
    n = len(start)
    opts = [LIM[c, k] for c in start]
    out = []

    def go(i, text, r, a, total, side, sign, cur, eqs):
        if i == n:
            if eqs == 1 and abs(r - a) <= 1:
                out.append((text, r, a, total + side * sign * cur == 0))
            return
        for e, dr, da in opts[i]:
            nr, na = r + dr, a + da
            if nr > k or na > k:
                continue
            if e in OPS:
                t2 = total + side * sign * cur
                if e == '=':
                    if eqs:
                        continue
                    go(i + 1, text + e, nr, na, t2, -1, 1, 0, 1)
                else:
                    go(i + 1, text + e, nr, na, t2, side, 1 if e == '+' else -1, 0, eqs)
            else:
                go(i + 1, text + e, nr, na, total, side, sign, cur * 10 + int(e), eqs)
    go(0, '', 0, 0, 0, 1, 1, 0, 0)
    return out


def side_value(s):
    """先頭の符号も許して計算する。読めなければ None"""
    if not s or s[-1] in '+-':
        return None
    total, sign, cur, have = 0, 1, 0, False
    for i, c in enumerate(s):
        if c in '+-':
            if not have and i > 0:
                return None
            total += sign * cur
            sign, cur, have = (1 if c == '+' else -1), 0, False
        else:
            cur, have = cur * 10 + int(c), True
    return total + sign * cur


def wide_solutions(start, k):
    """字が消える、記号が消えて数がつながる、＝が2つ並ぶなども読めるとしたときの、正しい式"""
    n = len(start)
    found = set()
    opts = [LIMW[c, k] for c in start]

    def go(i, text, r, a):
        if i == n:
            if r == a and r > 0 and '=' in text:
                v = [side_value(s) for s in text.split('=')]
                if None not in v and len(set(v)) == 1:
                    found.add(text)
            return
        for e, dr, da in opts[i]:
            if r + dr <= k and a + da <= k:
                go(i + 1, text + e, r + dr, a + da)
    go(0, '', 0, 0)
    return found


def correct(text):
    l, _, r = text.partition('=')
    return side_value(l) == side_value(r)


def numbers(text):
    return text.replace('+', ' ').replace('-', ' ').replace('=', ' ').split()


def dull(answer):
    """考えがいの無い答え。当たった規則の名前を返す"""
    l, r = answer.split('=')
    terms = []
    for s, sd in ((l, 0), (r, 1)):
        for i, x in enumerate(s.replace('-', '+-').split('+')):
            if x:
                terms.append((sd, x))
    if any(x.lstrip('-') == '0' for _, x in terms):
        return '0が入る' if sum(1 for _ in terms) > 2 else None
    left = sorted(x for s, x in terms if s == 0)
    right = sorted(x for s, x in terms if s == 1)
    if set(left) & set(right):
        return '両辺に同じ数'
    if any(('-' + x) in left for x in left) or any(('-' + x) in right for x in right):
        return '足して引く'
    return None


def kind(start, answer):
    so = [c for c in start if c in OPS]
    ao = [c for c in answer if c in OPS]
    if so == ao:
        return 0
    return 2 if so.index('=') != ao.index('=') else 1


def analyze(args):
    """1つの始めの式を調べる。答えが1つでなければ状態だけを返す"""
    start, k = args
    lv = leaves(start, k)
    if any(ok and r == a and r < k for _, r, a, ok in lv):
        return 'fewer' if any(ok and r == a and 0 < r < k for _, r, a, ok in lv) else 'true', None
    full = {}
    for text, r, a, ok in lv:
        if r == a == k:
            full[text] = ok
    sol = [t for t, ok in full.items() if ok]
    if not sol:
        return 'none', None
    if len(sol) > 1:
        return 'many', None
    ans = sol[0]
    if any(len(x) > 1 and x[0] == '0' for x in numbers(ans)):
        return 'zero-head', None
    if tuple(map(sum, zip(*(STRICT[p, q] for p, q in zip(start, ans))))) != (k, k):
        return 'loose-only', None
    if len(wide_solutions(start, k)) > 1:
        return 'wide', None
    return 'ok', features(start, k, ans, full, lv)


def reading(start, texts, last=True):
    """同時に変わる字の数ごとの、計算の回数。変わる字のうち最後の1つ（last=False なら最初の1つ）は、
    計算で出す。棒の数え合わせで成り立たない組は、表で先に除けるものとして数えない"""
    groups = defaultdict(set)
    for t in texts:
        ch = [i for i in range(len(start)) if t[i] != start[i]]
        if ch:
            i = ch[-1] if last else ch[0]
            groups[len(ch)].add((tuple(ch), t[:i] + '?' + t[i + 1:]))
    return {q: len(s) for q, s in groups.items()}


def until(calc, places):
    """変わる字が少ない組から順に確かめ、答えに当たるまでの平均の回数"""
    return sum(v for q, v in calc.items() if q < places) + (calc.get(places, 0) + 1) / 2


def by_column(texts, drop_last=True):
    """一の位（または十の位）が合う組だけを先に残してから、残りの位を確かめるときの計算の回数。少ない方"""
    ones_a, ones_b, tens_a, tens_b = set(), set(), set(), set()
    rest = (lambda x: x[:-1]) if drop_last else (lambda x: x[1:])
    for t in texts:
        nums, ops, sign, side, so, st = [], [], 1, 1, 0, 0
        for x in t.replace('+', ' + ').replace('-', ' - ').replace('=', ' = ').split():
            if x in '+-=':
                ops.append(x)
                if x == '=':
                    side, sign = -1, 1
                else:
                    sign = 1 if x == '+' else -1
            else:
                v = int(x)
                so += side * sign * (v % 10)
                st += side * sign * (v // 10)
                nums.append(x)
        o = tuple(x[-1] for x in nums)
        h = tuple(x[0] for x in nums if len(x) > 1)
        ops = ''.join(ops)
        ones_a.add((ops, rest(o)))
        if so % 10 == 0 and h:
            ones_b.add((ops, o, rest(h)))
        if h:
            tens_a.add((ops, rest(h)))
            if abs(st) <= 1:
                tens_b.add((ops, h, rest(o)))
    one = len(ones_a) + len(ones_b)
    return min(one, len(tens_a) + len(tens_b)) if tens_a else one


def features(start, k, ans, full, lv):
    steps = [STRICT[x, y] for x, y in zip(start, ans)]
    changed = {t: sum(x != y for x, y in zip(start, t)) for t in full}
    signed = {t: kind(start, t) for t in full}
    places, kd = changed[ans], signed[ans]
    calc, calc_first = reading(start, full), reading(start, full, False)
    # 記号は変わらないと決めてかかり、数字だけの組を全部確かめてから記号を疑う人
    plain = reading(start, [t for t in full if not signed[t]])
    with_op = reading(start, [t for t in full if signed[t]])
    sign_last = until(plain, places) if kd == 0 else sum(plain.values()) + until(with_op, places)
    same_kind = until(with_op if kd else plain, places)
    below_t, upto_t = [t for t in full if changed[t] < places], [t for t in full if changed[t] <= places]
    col_last, col_first = (by_column(below_t, x) + (by_column(upto_t, x) - by_column(below_t, x) + 1) / 2
                          for x in (True, False))
    eff_last, eff_first = until(calc, places), until(calc_first, places)
    effort, column = min(eff_last, eff_first), min(col_last, col_first)
    sticks = sum(bin(DIGIT[int(c)] if c not in OPS else OPMASK[c][0]).count('1') for c in start)
    slots = sum(7 if c not in OPS else 3 for c in start)
    hist = Counter((changed[t], signed[t]) for t in full)
    return dict(start=start, k=k, answer=ans, places=places, kind=kd,
                inner=sum(1 for r, a in steps if r and a),      # 取るのも足すのも起きる字の数
                reads=len(full),                                 # 本数ちょうどで読める式の数
                calcAll=sum(calc.values()),
                # レベル分けに使う「計算の回数」。2つの進め方 × 右か左のどちらを計算で出すか、の4通りの最小
                think=min(effort, column),
                thinkLast=min(eff_last, col_last), thinkFirst=min(eff_first, col_first),
                thinkSign=min(sign_last, column),                # 記号を後回しにする人
                effort=effort,                                   # 変わる字が少ない組から
                signLast=sign_last,
                column=column,                                   # 位ごとに先に絞る
                knowPlace=(min(calc[places], calc_first[places]) + 1) / 2,                # 変わる字の数を先に知っているとき
                knowKind=same_kind,                              # 記号が変わるかを先に知っているとき
                near=len({t for t, r, a, ok in lv if ok and r != a and max(r, a) <= k}),
                sources=sum(1 for c in start if any(x[1] == 1 and x[2] == 0 for x in LIM[c, 1])),
                raw=math.comb(sticks, k) * math.comb(slots - sticks, k),  # 棒の置き方の総数
                hist=[[p, q, n] for (p, q), n in sorted(hist.items())],
                dull=dull(ans))


TEMPLATES = {
    '3-2': ['d.d=d'], '4-2': ['dd.d=d', 'd.d=dd', 'd.dd=d'], '5-2': ['dd.d=dd', 'd.dd=dd', 'dd.dd=d'],
    '6-2': ['dd.dd=dd'], '4-3': ['d.d.d=d', 'd.d=d.d'], '5-3': ['d.d.d=dd', 'dd.d.d=d', 'dd.d=d.d'],
}


def starts(form):
    for tpl in TEMPLATES[form]:
        pools = []
        for i, c in enumerate(tpl):
            if c == 'd':
                head = (i == 0 or tpl[i - 1] != 'd') and i + 1 < len(tpl) and tpl[i + 1] == 'd'
                pools.append('123456789' if head else '0123456789')
            else:
                pools.append('+-' if c == '.' else '=')
        for t in itertools.product(*pools):
            yield ''.join(t)


def canonical(start, ans):
    """1つめと2つめの数を入れ替えただけの問題を同じとみなす鍵"""
    import re
    def swap(t):
        m = re.fullmatch(r'(\d+)\+(\d+)(.*)', t)
        return m and m[2] + '+' + m[1] + m[3]
    a, b = swap(start), swap(ans)
    return min((start, ans), (a, b)) if a and b else (start, ans)


def cmd_count(o):
    os.makedirs(o.cache, exist_ok=True)
    for form in o.forms.split(','):
        for k in map(int, o.sticks.split(',')):
            path = f'{o.cache}/{form}_{k}.json'
            if os.path.exists(path):
                continue
            pool = [s for s in starts(form) if not correct(s)]
            total = len(pool)
            if o.sample and total > o.sample:
                pool = random.Random(f'{SEED}/{form}/{k}').sample(pool, o.sample)
            t0 = time.time()
            states, rows = Counter(), []
            with Pool(4) as p:
                for s, f in p.imap(analyze, ((x, k) for x in pool), chunksize=200):
                    states[s] += 1
                    if f:
                        rows.append(f)
            json.dump(dict(form=form, k=k, total=total, tried=len(pool), states=states, rows=rows,
                           seconds=round(time.time() - t0, 1)), open(path, 'w'), ensure_ascii=False)
            print(form, k, total, len(pool), dict(states), round(time.time() - t0, 1), flush=True)


def gain(r):
    """読める式を片端から試すときの平均の回数が、考えて絞るときの計算の回数の何倍か"""
    return (r['reads'] + 1) / 2 / r['think']


def load(cache):
    """調べ終えた問題を全部読む。考えがいの無い答えと、2つの数を入れ替えただけの重複を除く"""
    rows, seen, info = [], set(), {}
    for name in sorted(os.listdir(cache)):
        d = json.load(open(f'{cache}/{name}'))
        info[d['form'], d['k']] = d
        for r in d['rows']:
            key = (r['k'],) + canonical(r['start'], r['answer'])
            if r['dull'] or key in seen:
                continue
            seen.add(key)
            r['form'] = d['form']
            r['gain'] = gain(r)
            r['scale'] = d['total'] / d['tried']
            rows.append(r)
    return rows, info


def pct(v, f='{:g}'):
    v = sorted(v)
    return '/'.join(f.format(v[min(len(v) - 1, int(len(v) * p))]) for p in (.1, .5, .9)) if v else '-'


def rank(v):
    o = sorted(range(len(v)), key=lambda i: v[i])
    r, i = [0] * len(v), 0
    while i < len(o):
        j = i
        while j < len(o) and v[o[j]] == v[o[i]]:
            j += 1
        for q in range(i, j):
            r[o[q]] = (i + j - 1) / 2
        i = j
    return r


def spearman(a, b):
    a, b = rank(a), rank(b)
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    va, vb = sum((x - ma) ** 2 for x in a), sum((x - mb) ** 2 for x in b)
    return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / math.sqrt(va * vb) if va and vb else float('nan')


def higher(lo, hi):
    """上のレベルの1問の方が、下のレベルの1問より値が大きい割合（同じなら半分）"""
    return sum((h > l) + (h == l) / 2 for l in lo for h in hi) / (len(lo) * len(hi))


def draw(rows, parts, n, rnd):
    """parts は [(割合, 条件)]。式の形を順に回して n 問を選ぶ"""
    out = []
    for w, cond in parts:
        by = defaultdict(list)
        for r in rows:
            if cond(r):
                by[r['form']].append(r)
        for v in by.values():
            rnd.shuffle(v)
        pools, want = [by[f] for f in sorted(by)], round(n * w)
        while want and any(pools):
            for p in pools:
                if p and want:
                    out.append(p.pop())
                    want -= 1
    return out


SHORT = ('3-2', '4-2', '4-3', '5-2')


def kp(k, ps, forms=SHORT, kinds=(0, 1, 2), lo=0, hi=1e9, by='think'):
    return lambda r: (r['k'] in (k if isinstance(k, tuple) else (k,)) and r['places'] in ps and r['form'] in forms and r['kind'] in kinds
                      and lo <= r[by] < hi)


ALL = (1, 2, 3, 4, 5, 6)


def plans(by='think'):
    share = lambda k, w: [x for x in ((1 - w, kp(k, ALL, kinds=(0,))), (w, kp(k, ALL, kinds=(1, 2)))) if x[0]]
    one = lambda c: [(1, c)]
    return {
        'A1 記号が変わる割合（1本）': [share(1, w) for w in (0, .25, .5, .75, 1)],
        'A2 記号が変わる割合（2本）': [share(2, w) for w in (0, .25, .5, .75, 1)],
        'B 式の長さ（1本）': [one(kp(1, ALL, (f,))) for f in ('3-2', '4-2', '4-3', '5-2', '6-2')],
        'C 動かす本数と式の長さ': [one(kp(1, ALL, ('3-2', '4-2'))), one(kp(1, ALL, ('4-3', '5-2'))),
                          one(kp(2, ALL, ('3-2', '4-3'))), one(kp(2, ALL, ('4-2', '5-2'))),
                          one(kp(3, ALL, ('4-2', '5-2')))],
        'D 一度に変わる字の数': [one(kp(1, (1,))), one(kp(1, (2,))), one(kp(2, (1, 2))), one(kp(2, (3,))),
                         one(kp(2, (4,)))],
        'E 惜しい式の数（2本）': [one(lambda r, n=n: r['k'] == 2 and r['form'] in SHORT and
                               (r['near'] == n if n < 4 else r['near'] >= 4)) for n in range(5)],
        'F 計算の回数だけ': [one(lambda r, a=a, b=b: r['k'] < 3 and r['form'] in SHORT and a <= r[by] < b)
                      for a, b in BAND],
        'G 1本をレベル1と2に使う': [one(c) for c in level_rules(by)],
        'H 3本をレベル5に使う': mixed(by)[:4] + [one(worth(kp(3, (4, 5), lo=35, hi=70, by=by)))],
        'M 本数・変わる字の数・計算の回数': mixed(by),
    }


BAND = ((0, 5), (5, 10), (10, 20), (20, 35), (35, 70))


def worth(c):
    """考えて絞る方が、読める式を片端から試すより1.5倍以上少なく済む問題に限る"""
    return lambda r: c(r) and gain(r) >= 1.5


def adopted(by='think', forms=(SHORT,) * 5):
    """採る案 M のレベルごとの条件。条件は (変わる字の数, 条件) の並び"""
    def part(level, k, p, lo, hi, both=0):
        c = worth(kp(k, (p,), forms[level - 1], lo=lo, hi=hi, by=by))
        return p, lambda r: c(r) and r['effort'] >= both
    return [[part(1, 1, 1, 0, 6), part(1, 1, 2, 0, 6)],
            [part(2, 2, 2, 5, 12)],
            [part(3, 2, 2, 12, 20), part(3, 2, 3, 12, 20)],
            [part(4, 2, 3, 20, 35), part(4, 2, 4, 20, 35)],
            # レベル5: もう1つの進め方でも、レベル4の軽い側より少なくならない問題に限る
            [part(5, 2, 3, 35, 70, 65), part(5, 2, 4, 35, 70, 65)]]


# 問題集での混ぜ方: レベルごとの、変わる字の数の割合
MIX = [{1: .5, 2: .5}, {2: 1}, {2: .3, 3: .7}, {3: .8, 4: .2}, {3: .3, 4: .7}]


def mixed(by='think', forms=(SHORT,) * 5):
    return [[(mix[p], c) for p, c in parts] for mix, parts in zip(MIX, adopted(by, forms))]


def level_of(r, by='think'):
    return next((i + 1 for i, parts in enumerate(adopted(by)) if any(c(r) for _, c in parts)), None)


def level_rules(by='think', forms=(SHORT,) * 5):
    """2番手の案 G の条件"""
    return [kp(1, (1, 2), forms[0], lo=0, hi=5, by=by), kp(1, (2,), forms[1], lo=5, hi=15, by=by),
            kp(2, (2, 3), forms[2], lo=8, hi=20, by=by), kp(2, (3, 4), forms[3], lo=20, hi=35, by=by),
            kp(2, (3, 4), forms[4], lo=35, hi=70, by=by)]


def report(rows, name, levels, n=400):
    print(f'\n### {name}')
    got = [draw(rows, parts, n, random.Random(f'{SEED}/{name}/{i}')) for i, parts in enumerate(levels)]
    for i, (g, parts) in enumerate(zip(got, levels)):
        supply = sum(r['scale'] for r in rows if any(c(r) for _, c in parts))
        if not g:
            print(f'L{i + 1} 問題なし')
            continue
        m = len(g)
        kinds = Counter(r['kind'] for r in g)
        size = [len(r['start']) for r in g]
        line = [f'L{i + 1} n={m} 全部で約{supply:.0f}'] + [
            f'{lab} {pct([r[key] for r in g])}' for lab, key in
            (('回数', 'think'), ('少ない組から', 'effort'), ('位ごと', 'column'), ('記号は後', 'signLast'),
             ('読める式', 'reads'))]
        line.append('でたらめ30回 %.0f%%' % (100 * sum(min(1, 30 / r['raw']) for r in g) / m))
        line.append('読める式10回 %.0f%% 30回 %.0f%%' % tuple(
            100 * sum(min(1, t / r['reads']) for r in g) / m for t in (10, 30)))
        line.append('表と計算30回 %.0f%%' % (100 * sum(r['think'] <= 30 for r in g) / m))
        line.append('記号 %s' % '/'.join('%.0f' % (100 * kinds[q] / m) for q in (0, 1, 2)))
        line.append('字 %s' % dict(sorted(Counter(r['places'] for r in g).items())))
        line.append('長さと回数 %.2f' % spearman(size, [r['think'] for r in g]))
        for lab, key in (('字の数', 'knowPlace'), ('記号', 'knowKind')):
            line.append('%sを先に知ると回数は %.0f%%' % (lab, 100 * sum(r[key] / r['effort'] for r in g) / m))
        line.append('形 %s' % dict(sorted(Counter(r['form'] for r in g).items())))
        print(' | '.join(line))
    for key in ('think', 'effort', 'signLast', 'column'):
        print('上のレベルの方が回数が多い割合', key, [
            round(higher([r[key] for r in a], [r[key] for r in b]), 2) if a and b else None
            for a, b in zip(got, got[1:])])
    flat = [(i, len(r['start'])) for i, g in enumerate(got) for r in g]
    print('レベルと長さの順位相関 %.2f' % spearman(*map(list, zip(*flat))))
    return got


def cmd_compare(o):
    rows, _ = load(o.cache)
    for name, levels in plans().items():
        report(rows, name, levels)
    print('\n### 数え方を変えるとレベルが変わる割合（案F・M、全問から2万問）')
    some = random.Random(SEED).sample(rows, min(20000, len(rows)))
    for name, rules in (('F', lambda by: [p[0][1] for p in plans(by)['F 計算の回数だけ']]), ('M', lambda by: [
            (lambda parts: lambda r: any(c(r) for _, c in parts))(x) for x in adopted(by)])):
        for by in ('thinkLast', 'thinkFirst', 'thinkSign', 'column', 'effort'):
            pick = lambda r, cs: next((i for i, c in enumerate(cs) if c(r)), None)
            pa, pb = rules('think'), rules(by)
            both = [(x, y) for x, y in ((pick(r, pa), pick(r, pb)) for r in some) if x is not None]
            print(name, by, '隣のレベルへ %.1f%% 2段以上 %.1f%% どのレベルにも入らなくなる %.1f%%' % tuple(
                100 * sum(c) / len(both) for c in (
                    [y is not None and abs(x - y) == 1 for x, y in both],
                    [y is not None and abs(x - y) > 1 for x, y in both], [y is None for _, y in both])))
    print('\n### 1つの字が、k本以内で何種類の字に化けるか（10種類のうち、もとの字を除く）')
    for k in (1, 2, 3):
        print(k, round(sum(len({e for e, r, a in LIM[str(d), k]} - {str(d)}) for d in range(10)) / 10, 1))


def cmd_sizes(o):
    """採る案 M の条件のまま、レベルごとの式の長さの割り当てを比べる"""
    rows, _ = load(o.cache)
    for name, f in {'全レベル 4-2 と 5-2': [('4-2', '5-2')] * 5, '4つの形を全レベルで混ぜる': [SHORT] * 5,
                    '上のレベルほど長い': [('3-2', '4-2'), ('4-2', '4-3'), ('4-2', '4-3'), ('4-2', '5-2'), ('5-2',)]}.items():
        report(rows, name, mixed(forms=f), 300)


def cmd_forms(o):
    """式の形・本数・変わる字の数ごとの収率と読みの量"""
    rows, info = load(o.cache)
    for (form, k), d in info.items():
        st = d['states']
        g = [r for r in rows if r['form'] == form and r['k'] == k]
        kinds = Counter(r['kind'] for r in g)
        print(f'{form} {k}本 調べた{d["tried"]}/{d["total"]}', st, '考えがいの無い答え',
              dict(Counter(r['dull'] for r in d['rows'] if r['dull'])), '残り', len(g),
              '答えの式', len({r['answer'] for r in g}), '記号%',
              [round(100 * kinds[q] / max(1, len(g))) for q in (0, 1, 2)], f'{d["seconds"]}秒')
        for p in sorted({r['places'] for r in g}):
            x = [r for r in g if r['places'] == p]
            print('   変わる字', p, len(x), *(f'{lab} {pct([r[key] for r in x])}' for lab, key in (
                ('回数', 'think'), ('少ない組から', 'effort'), ('位ごと', 'column'), ('読める式', 'reads'), ('惜しい式', 'near'))))


def cmd_detail(o):
    """採る案の検査"""
    rows, _ = load(o.cache)
    rows = [r for r in rows if r['k'] < 3 and r['form'] in SHORT]
    for r in rows:
        r['level'] = level_of(r)
    print('どのレベルにも入らない', sum(r['level'] is None for r in rows), '/', len(rows),
          Counter((r['k'], r['places']) for r in rows if r['level'] is None).most_common())
    norm = lambda a: canonical(a, a)[0]
    by = {l: [r for r in rows if r['level'] == l] for l in range(1, 6)}
    where = defaultdict(set)
    for r in rows:
        if r['level']:
            where[norm(r['answer'])].add(r['level'])
    share = Counter()
    for a in sorted(where, key=lambda a: (len(where[a]), a)):
        share[min(where[a], key=lambda l: (share[l], l))] += 1
    print('答えの式は全部で', len(where), 'どの答えも1回だけ使い、レベルで分け合うとき', sorted(share.items()))
    for l in range(1, 6):
        g = by[l]
        print(f'\nL{l} 問題 {len(g)} 形', dict(Counter(r['form'] for r in g)), '変わる字と記号',
              dict(sorted(Counter((r['places'], r['kind']) for r in g).items())))
        print('  答えの式', len({norm(r['answer']) for r in g}), '変わる字の数ごとの答えの式',
              {p: len({norm(r['answer']) for r in g if r['places'] == p}) for p in (1, 2, 3, 4)})
    got = [draw(rows, parts, 400, random.Random(f'{SEED}/detail/{i}')) for i, parts in enumerate(mixed())]
    print('\n混ぜ方どおりに400問ずつ')
    for l, g in enumerate(got, 1):
        v = sorted(r['think'] for r in g)
        print(f'L{l}', *(f'{lab} 最小{min(r[key] for r in g):g} {pct([r[key] for r in g])} 最大{max(r[key] for r in g):g}'
                         for lab, key in (('回数', 'think'), ('少ない組から', 'effort'), ('読める式', 'reads'),
                                          ('棒を取れる字', 'sources'), ('惜しい式', 'near'), ('読みで何倍減るか', 'gain'))),
              '変わる字と回数の相関 %.2f' % spearman([r['places'] for r in g], [r['think'] for r in g]),
              '取るのも足すのもする字がある %d%%' % (100 * sum(r['inner'] > 0 for r in g) / len(g)),
              '記号 %s' % [round(100 * sum(r['kind'] == q for r in g) / len(g)) for q in (0, 1, 2)])
    for form in SHORT:
        m = [[r for r in by[l] if r['form'] == form] for l in range(1, 6)]
        print('同じ形', form, [len(x) for x in m], '真ん中の回数', [sorted(r['think'] for r in x)[len(x) // 2] if x else None for x in m],
              '少ない組から', [round(higher([r['effort'] for r in a[:800]], [r['effort'] for r in b[:800]]), 2) if a and b else None for a, b in zip(m, m[1:])])
    print('読みで1.5倍も減らない問題', {l: sum(r['gain'] < 1.5 for r in by[l]) for l in by}, '2倍',
          {l: sum(r['gain'] < 2 for r in by[l]) for l in by})
    show = lambda r: (r['start'], r['answer'], f"変わる字{r['places']} 回数{r['think']:g}/{r['effort']:g} 読める式{r['reads']}")
    for l, g in enumerate(got, 1):
        t = sorted(r['think'] for r in g)[len(g) // 2]
        e = sorted(r['effort'] for r in g)[len(g) // 2]
        mid = sorted(g, key=lambda r: abs(r['think'] - t) / t + abs(r['effort'] - e) / e)
        weak = sorted(g, key=lambda r: (r['think'] + r['effort'], r['reads']))
        print(f'L{l} 代表', *map(show, mid[:5]))
        print(f'L{l} いちばん軽い', *map(show, weak[:3]), 'いちばん重い', *map(show, weak[-2:]))


def cmd_expected(o):
    """移植の期待値。式の形と本数ごとに、始めの式を seed で選び、状態・特徴・レベルを書き出す"""
    cases, full = [], []
    for form in SHORT:
        pool = [s for s in starts(form) if not correct(s)]
        for k in (1, 2):
            d = json.load(open(f'{o.cache}/{form}_{k}.json'))
            full.append(dict(form=form, sticks=k, wrongEquations=d['total'], states=d['states']))
            rnd = random.Random(f'{SEED}/expected/{form}/{k}')
            pick = rnd.sample(pool, 30)
            pick += [r['start'] for r in rnd.sample(d['rows'], 30)]
            for s in pick:
                state, f = analyze((s, k))
                c = dict(form=form, sticks=k, start=s, state=state)
                if f:
                    f['form'] = form
                    c |= {q: f[q] for q in ('answer', 'places', 'kind', 'reads', 'think', 'effort', 'column', 'dull')}
                    c['level'] = None if f['dull'] else level_of(f)
                cases.append(c)
    rows, _ = load(o.cache)
    levels = Counter(level_of(r) for r in rows if r['k'] < 3 and r['form'] in SHORT)
    out = dict(seed=SEED, note='全部の誤った式を調べた件数 full、レベルごとの件数 levels（数を入れ替えただけの重複と考えがいの無い答えを除く）、始めの式ごとの結果 cases',
               full=full, levels={str(q): levels[q] for q in (1, 2, 3, 4, 5, None)}, cases=cases)
    json.dump(out, open(o.out, 'w'), ensure_ascii=False, indent=1)
    print(len(cases), out['levels'])


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('cmd')
    ap.add_argument('--cache', required=True)
    ap.add_argument('--forms', default='3-2,4-2,4-3,5-2,6-2,5-3')
    ap.add_argument('--sticks', default='1,2,3')
    ap.add_argument('--sample', type=int, default=0)
    ap.add_argument('--out')
    o = ap.parse_args()
    globals()['cmd_' + o.cmd](o)
