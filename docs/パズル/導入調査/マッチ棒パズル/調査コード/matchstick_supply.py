"""マッチ棒パズルの問題供給の調査コード（標準ライブラリだけ。seed matchstick-pool-1）。

先に matchstick_difficulty.py の count で、3-2,4-2,4-3,5-2 の1本と2本を調べておく（約6分、4並列）。
レベル5の別案を比べる levers だけは、4-2 の3本、5-3 と 6-2 の2本も使う。

  python3 matchstick_supply.py check --cache DIR    # 難易度の調査と件数が同じか
  python3 matchstick_supply.py near --cache DIR     # 似た問題を続けて解くと、どれだけ早く答えに当たるか
  python3 matchstick_supply.py rules --cache DIR    # 似た問題を除く規則ごとに、残る件数
  python3 matchstick_supply.py bias --cache DIR     # 選び方と件数ごとの、同じ変わり方が続く割合
  python3 matchstick_supply.py levers --cache DIR   # レベル5の式の長さと計算の重さを変える案
  python3 matchstick_supply.py play --cache DIR     # 集める日数、初めての問題に当たる割合、台紙の高さ
  python3 matchstick_supply.py order --cache DIR    # 並べ方ごとの、隣の問題が似ている割合
  python3 matchstick_supply.py size --cache DIR     # 問題集のファイルの大きさ
  python3 matchstick_supply.py examples --cache DIR # 遊び方とチュートリアルの例に使える問題
  python3 matchstick_supply.py expected --cache DIR --out matchstick_supply.expected.json
"""
import argparse, gzip, heapq, json, math, os, re, sys, time
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import matchstick_difficulty as D

SEED = 'matchstick-pool-1'
COUNTS = (100, 200, 300, 500, 800)
LEVELS = (1, 2, 3, 4, 5)
POOL = 500


# ---- 製品の frontend/src/games/problem-seed.ts と同じ乱数 ----
def seeded(text):
    def imul(a, b):
        return (a * b) & 0xffffffff
    h = 0x811c9dc5
    for c in text:
        h = imul(h ^ ord(c), 0x01000193)
    state = h

    def draw():
        nonlocal state
        state = (state + 0x6d2b79f5) & 0xffffffff
        v = imul(state ^ (state >> 15), state | 1)
        v ^= (v + imul(v ^ (v >> 7), v | 61)) & 0xffffffff
        return ((v ^ (v >> 14)) & 0xffffffff) / 0x100000000
    return draw


def shuffled(items, name):
    out, draw = list(items), seeded(f'{SEED}/{name}')
    for i in range(len(out) - 1, 0, -1):
        j = math.floor(draw() * (i + 1))
        out[i], out[j] = out[j], out[i]
    return out


# ---- 問題どうしの近さ ----
def sides(t):
    return [sorted(re.findall(r'[+-]?\d+', x if x[0] in '+-' else '+' + x)) for x in t.split('=')]


def norm(t):
    """足し引きする数の順と、「＝」の左右を入れ替えただけの式を同じとみなす鍵"""
    return '='.join(''.join(s) for s in sorted(sides(t)))


def sums(t):
    """15−8＝7 と 7＋8＝15 を、同じ計算とみなす鍵"""
    l, r = sides(t)
    p = sorted([x[1:] for x in l if x[0] == '+'] + [x[1:] for x in r if x[0] == '-'])
    q = sorted([x[1:] for x in r if x[0] == '+'] + [x[1:] for x in l if x[0] == '-'])
    return '='.join('+'.join(s) for s in sorted((p, q)))


def changes(start, text):
    return tuple(sorted(a + b for a, b in zip(start, text) if a != b))


def carries(t):
    """一の位を足すと10以上になるか（引き算なら、上の位から借りるか）"""
    p, q = (s.split('+') for s in sums(t).split('='))
    return sum(int(x) % 10 for x in (p if len(p) > len(q) else q)) >= 10


def operator_change(r):
    """記号の変わり方: なし、＋が−に、−が＋に、＝の場所が変わる、"""
    if r['kind'] != 1:
        return ('なし', '', '＝の場所')[r['kind']]
    x = {c for c in r['changes'] if c[0] in '+-'}
    return '＋→−' if x == {'+-'} else '−→＋' if x == {'-+'} else '両方'


def odd_looking(t):
    """計算しなくても、数の大きさから間違いと分かる形（1けた−2けた＝2けた など）"""
    return re.sub(r'\d', 'd', t) in ('d-dd=dd', 'd-dd=d', 'd-d=dd', 'dd+dd=d', 'dd+d=d', 'd+dd=d')


def candidates(cache):
    """難易度の調査の規則でレベルに入る問題。計算で出す字を右にしても左にしても同じレベルになるものに stable"""
    rows, _ = D.load(cache)
    out = {l: [] for l in LEVELS}
    for r in rows:
        if r['k'] > 2 or r['form'] not in D.SHORT:
            continue
        l = D.level_of(r)
        if l is None:
            continue
        r.update(level=l, stable=D.level_of(r, 'thinkLast') == l == D.level_of(r, 'thinkFirst'),
                 changes=changes(r['start'], r['answer']), ns=norm(r['start']), na=norm(r['answer']),
                 sums=sums(r['answer']), carry=carries(r['answer']), shape=re.sub(r'\d', 'd', r['start']))
        r['op'] = operator_change(r)
        out[l].append(r)
    for l in LEVELS:
        out[l] = shuffled(sorted(out[l], key=lambda r: r['start']), f'candidates/{l}')
    return out


def neighbours(t):
    for i, c in enumerate(t):
        for x in '0123456789' if c.isdigit() else '+-' if c != '=' else '':
            if x != c:
                yield t[:i] + x + t[i + 1:]


# ---- 選び方 ----
RULES = ('stable', 'swap', 'answer', 'near')      # 採る規則


def choose(group, level, count=None, rules=RULES, taken=None, balance=True, mix=None):
    """似た問題を除きながら、変わり方・式の形・記号の変わり方・繰り上がりが偏らないように1問ずつ選ぶ。
    件数を増やしても、先に選んだ問題は変わらない。count が無ければ、混ぜ方の割合を守れる所まで選ぶ。
    taken は、レベルをまたいで使えない答えの式と並べ替えの鍵の集まり"""
    mix = mix or D.MIX[level - 1]
    group = [r for r in group if 'stable' not in rules or r['stable']]
    taken = taken if taken is not None else set()
    kinds = {p: len({r['changes'] for r in group if r['places'] == p}) for p in mix}
    shapes = len({r['shape'] for r in group})
    for r in group:
        r['digits'] = [c for c in r['changes'] if c[0].isdigit()]      # 記号の変わり方は op で数える
    letters = len({c for r in group for c in r['digits']})
    used = Counter()

    def cost(r):
        """これまでに何回使ったか ÷ 目標の割合、の合計（12倍して整数にする）。小さいほど、まだ出ていない"""
        if not balance:
            return 0
        n = len(r['digits'])
        return (12 * (used['all', r['changes']] * kinds[r['places']] + used['shape', r['shape']] * shapes +
                      used['op', r['op']] * (2 if r['op'] == 'なし' else 6) + used['carry', r['carry']] * 2)
                + (12 // n * sum(used['one', c] for c in r['digits']) * letters if n else 0))

    heaps = {p: [(0, i) for i, r in enumerate(group) if r['places'] == p] for p in mix}
    picked, pairs, answers, starts, got = [], set(), set(), {}, Counter()
    while count is None or len(picked) < count:
        p = max(mix, key=lambda q: (round(mix[q] * 10) * (len(picked) + 1) - 10 * got[q], -q))
        heap, r = heaps[p], None
        while heap:
            old, i = heapq.heappop(heap)
            r = group[i]
            if ('swap' in rules and ((r['ns'], r['na']) in pairs or ('pair', r['ns'], r['na']) in taken)
                    or 'answer' in rules and r['na'] in answers
                    or 'sums' in rules and r['sums'] in answers
                    or 'answer-all' in rules and ('answer', r['na']) in taken
                    or 'near' in rules and any(starts.get(t) == r['changes'] for t in neighbours(r['start']))
                    or 'near-all' in rules and any(t in starts for t in neighbours(r['start']))
                    or ('start', r['start']) in taken):
                r = None
                continue
            now = cost(r)
            if now > old:
                heapq.heappush(heap, (now, i))
                r = None
                continue
            break
        if r is None:
            break
        picked.append(r)
        got[p] += 1
        pairs.add((r['ns'], r['na']))
        answers |= {r['na'], r['sums']} if 'sums' in rules else {r['na']}
        starts[r['start']] = r['changes']
        taken |= {('pair', r['ns'], r['na']), ('answer', r['na'])}
        used.update([('all', r['changes']), ('shape', r['shape']), ('op', r['op']), ('carry', r['carry'])] +
                    [('one', c) for c in r['digits']])
    return picked


def make_pool(cand, counts=(POOL,) * 5, examples=(), **kw):
    """少ないレベルから先に選び、並べ替えただけの問題をレベルをまたいでも1問だけにする。
    examples は [(始めの式, 答えの式)]。例と同じ始めの式・同じ答えの式の問題は、どのレベルにも入れない"""
    bad_start, bad_answer = {norm(s) for s, _ in examples}, {norm(a) for _, a in examples}
    cand = {l: [r for r in g if r['ns'] not in bad_start and r['na'] not in bad_answer] for l, g in cand.items()}
    taken, out = set(), {}
    for l in (5, 2, 3, 4, 1):
        out[l] = choose(cand[l], l, counts[l - 1], taken=taken, **kw)
    return {l: out[l] for l in LEVELS}


# ---- 並べ方 ----
def clash(r, before):
    """すぐ前の問題と似ている理由の重さ"""
    n = 0
    for back, q in enumerate(reversed(before[-10:])):
        n += 20 * (q['changes'] == r['changes']) + 10 * (q['sums'] == r['sums'])
        if back < 3:
            n += 3 * bool(set(q['changes']) & set(r['changes'])) // (back + 1)
        if back < 2:
            n += 2 * (q['shape'] == r['shape']) + 2 * (q['op'] == r['op'] != 'なし')
    return n


def arrange(picked, level, look=40):
    """混ぜてから、先頭の look 問のうち、すぐ前と最も似ていない問題を次に置く"""
    rest, out = shuffled(sorted(picked, key=lambda r: r['start']), f'order/{level}'), []
    while rest:
        i = min(range(min(look, len(rest))), key=lambda j: (clash(rest[j], out), j))
        out.append(rest.pop(i))
    return out


# ---- 命令 ----
def share(v):
    """でたらめに2問引いたとき、同じ値になる割合"""
    c = Counter(v)
    return sum(n * (n - 1) for n in c.values()) / (len(v) * (len(v) - 1))


def cmd_check(o):
    cand = candidates(o.cache)
    want = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'matchstick_difficulty.expected.json')))
    print('件数', {l: len(g) for l, g in cand.items()}, '難易度の調査と同じ', all(len(g) == want['levels'][str(l)] for l, g in cand.items()))
    starts = Counter(r['start'] for g in cand.values() for r in g)
    print('同じ始めの式が2つのレベルに入る', sum(n > 1 for n in starts.values()))
    for l, g in cand.items():
        c = Counter(r['changes'] for r in g)
        print(f'L{l} 境目から離れた問題 {sum(r["stable"] for r in g)} 変わり方の種類 {len(c)}',
              '変わる字の数ごと', {p: len({r['changes'] for r in g if r['places'] == p}) for p in D.MIX[l - 1]},
              '答えの式', len({r['na'] for r in g}), '計算', len({r['sums'] for r in g}),
              '5・2 %.0f%%' % (100 * sum(r['form'] == '5-2' for r in g) / len(g)))


def tries(r, test):
    """test に当たる読める式を先に全部確かめる人が、答えに当たるまでの計算の回数。最後の1字は計算で出す"""
    full = {t for t, a, b, _ in D.leaves(r['start'], r['k']) if a == b == r['k'] and test(changes(r['start'], t))}
    calc = D.reading(r['start'], full)
    return (sum(calc.values()) + 1) / 2


def cmd_near(o):
    cand = candidates(o.cache)
    for l in LEVELS:
        g = [r for r in shuffled(cand[l], 'near') if r['stable']]
        some = g[:300]
        base = [r['think'] for r in some]
        same = [min(r['think'], tries(r, lambda c, r=r: c == r['changes'])) for r in some]
        one = [min(r['think'], tries(r, lambda c, r=r: r['changes'][0] in c)) for r in some]
        mean = lambda v: sum(v) / len(v)
        print(f'L{l} 計算の回数の平均: ふつう {mean(base):.1f} 変わり方が全部同じ {mean(same):.1f} 1つだけ同じ {mean(one):.1f} 答えの式が同じ 1')
        by = {r['start']: r for r in cand[l]}
        n = Counter()
        for r in cand[l]:
            for t in neighbours(r['start']):
                q = by.get(t)
                if q and t > r['start']:
                    n['組'] += 1
                    n['変わり方が全部同じ'] += q['changes'] == r['changes']
                    n['答えの式が同じ'] += q['na'] == r['na']
                    n['変わり方も答えも違う'] += q['changes'] != r['changes'] and q['na'] != r['na']
        print('   始めの式が1字違い', n['組'], {k: f'{100 * v / n["組"]:.0f}%' for k, v in n.items() if k != '組'})
        pairs = Counter((r['ns'], r['na']) for r in cand[l])
        print('   並べ替えただけの問題', sum(v - 1 for v in pairs.values()))


def cmd_rules(o):
    cand = candidates(o.cache)
    sets = {'割合を守るだけ': (), '＋境目から離れた問題': ('stable',), '＋並べ替え': ('stable', 'swap'),
            '＋答えの式は1回（採る）': RULES,
            '変わり方が同じ1字違いは残す': ('stable', 'swap', 'answer'),
            '境目の近くも使う': ('swap', 'answer', 'near'),
            '同じ計算も1回（15−8 と 7＋8）': RULES + ('sums',),
            '1字違いを全部除く': ('stable', 'swap', 'answer', 'near-all')}
    for name, rules in sets.items():
        print(name, {l: len(choose(cand[l], l, rules=rules)) for l in LEVELS}, flush=True)
    for n in (300, 400, 500):
        pool = make_pool(cand, (n,) * 5, rules=RULES + ('answer-all',))
        print('5レベル全体で答えの式を1回だけ', n, {l: len(g) for l, g in pool.items()}, flush=True)


def describe(g):
    c = Counter(r['changes'] for r in g)
    op = Counter(r['op'] for r in g)
    one = Counter(x for r in g for x in set(r['changes']))
    forms = Counter(r['form'] for r in g)
    m = len(g)
    runs = sum((op[x] / m) ** 3 for x in op if x != 'なし')
    return ' | '.join([
        f'n={m}', '変わり方 %d種 最多%d問 次も同じ %.1f%%' % (len(c), max(c.values()), 100 * share([r['changes'] for r in g])),
        'いちばん多い字の変わり方 %s %.0f%%' % (one.most_common(1)[0][0], 100 * one.most_common(1)[0][1] / m),
        '記号 %s 3問続けて同じ変わり方 %.1f%%' % ({k: round(100 * v / m) for k, v in op.most_common()}, 100 * runs),
        '形 %s' % {k: round(100 * v / m, 1) for k, v in sorted(forms.items())},
        '始めの形 最多%.0f%%' % (100 * Counter(r['shape'] for r in g).most_common(1)[0][1] / m),
        '繰り上がり %.0f%%' % (100 * sum(r['carry'] for r in g) / m),
        '見て間違いと分かる %.0f%%' % (100 * sum(odd_looking(r['start']) for r in g) / m),
        '回数 %s 少ない組から %s' % (D.pct([r['think'] for r in g]), D.pct([r['effort'] for r in g]))])


def cmd_bias(o):
    cand = candidates(o.cache)
    for name, balance in (('割合だけ守って混ぜる', False), ('偏らないように選ぶ', True)):
        t0 = time.time()
        most = make_pool(cand, (max(COUNTS),) * 5, balance=balance)
        print(f'\n{name} {time.time() - t0:.1f}秒')
        for n in COUNTS:
            for l in LEVELS:
                print(f'{n} L{l}', describe(most[l][:n]))
            for key in ('think', 'effort', 'signLast', 'column'):
                print('   上のレベルの方が多い割合', key, [round(D.higher([r[key] for r in most[l][:n]], [r[key] for r in most[l + 1][:n]]), 2)
                                              for l in (1, 2, 3, 4)])


def cmd_levers(o):
    """レベル5で、5・2 でない式を増やす手と、計算の軽い問題を増やす手"""
    cand = candidates(o.cache)
    rows, _ = D.load(o.cache)
    ok = [r for r in rows if r['gain'] >= 1.5 and r['places'] >= 3]
    for lo, both in ((35, 65), (30, 65), (30, 50), (25, 50)):
        g = [r for r in ok if r['k'] == 2 and r['form'] in ('3-2', '4-2', '4-3') and lo <= r['think'] < 70 and r['effort'] >= both]
        print(f'2本で、計算の回数{lo}以上・少ない組から{both}以上の短い式', len(g), '答えの式', len({norm(r['answer']) for r in g}),
              D.pct([r['think'] for r in g]), D.pct([r['effort'] for r in g]))
    for form, k in (('4-2', 3), ('5-3', 2), ('6-2', 2)):
        g = [r for r in ok if r['form'] == form and r['k'] == k and 35 <= r['think'] < 70 and r['effort'] >= 65]
        print(f'{form} {k}本 約{sum(r["scale"] for r in g):.0f}問 見つけた答えの式', len({norm(r['answer']) for r in g}),
              '回数', D.pct([r['think'] for r in g]), '読める式', D.pct([r['reads'] for r in g]), '変わる字', dict(Counter(r['places'] for r in g)))
    for l in (4, 5):
        g = [r for r in cand[l] if r['stable']]
        for lab, t in (('繰り上がりあり', lambda r: r['carry']), ('繰り上がりなし', lambda r: not r['carry']),
                       ('見て間違いと分かる', lambda r: odd_looking(r['start'])), ('計算しないと分からない', lambda r: not odd_looking(r['start']))):
            h = [r for r in g if t(r)]
            print(f'L{l} {lab} {len(h)}問 {100 * len(h) / len(g):.0f}% 答えの式 {len({r["na"] for r in h})} 回数 {D.pct([r["think"] for r in h])} 少ない組から {D.pct([r["effort"] for r in h])}')


def cmd_play(o):
    pool = make_pool(candidates(o.cache))
    print('1問の秒数 = 計算の回数 × 2.5 ＋ 棒を動かす 1.5（1本）か 3（2本）＋ 次へ移る 5。1日10分。')
    for lab, key in (('位で先に絞る人', 'think'), ('変わる字が少ない組から確かめる人', 'effort')):
        sec = {l: sum(r[key] * 2.5 + 1.5 * r['k'] + 5 for r in g) / len(g) for l, g in pool.items()}
        print(lab, '1問', {l: round(s) for l, s in sec.items()}, '秒 1日', {l: round(600 / s, 1) for l, s in sec.items()}, '問')
        for n in COUNTS + (1000,):
            print('  ', n, '問を集める日数', {l: math.ceil(n * s / 600) for l, s in sec.items()})
    for n in COUNTS + (1000,):
        new = {t: round(100 * (1 - 1 / n) ** t) for t in (20, 50, 100, 300)}
        again = {t: round(100 * (1 - math.prod(1 - i / n for i in range(t)))) for t in (20, 50)}
        # frontend/src/features/zukan/ui/zukan-sheet-layout.ts の式。画面の幅 375px と 393px
        rows = []
        for w in (375, 393):
            square = 30 if n <= 250 else 24
            rows.append(math.ceil(n / ((w - 24 - int(w / 7.6)) // square)) * square)
        print(n, '問 次の1問が初めての割合（何回遊んだ後か）', new, 'その回数までに同じ問題に1度は当たる', again,
              '10問で埋まる %.1f%%' % (1000 / n), '台紙の高さ px', rows)


def cmd_order(o):
    pool = make_pool(candidates(o.cache))
    where = Counter(a for g in pool.values() for a in {r['na'] for r in g})
    print('答えの式が2つ以上のレベルに出る', sum(n > 1 for n in where.values()), '/', len(where))
    for l, g in pool.items():
        n = Counter(r['sums'] for r in g)
        print(f'L{l} 同じ計算の相手がいる問題 {sum(v for v in n.values() if v > 1)} 最多{max(n.values())}問')
    def near(seq):
        back = lambda k, t: 100 * sum(any(t(q, r) for q in seq[max(0, i - k):i]) for i, r in enumerate(seq)) / len(seq)
        return '直前10問に同じ変わり方 %.0f%% | 直前10問に同じ計算 %.0f%% | 隣と1字以上同じ変わり方 %.0f%% | 隣と同じ形 %.0f%% | 隣と同じ記号の変わり方 %.0f%%' % (
            back(10, lambda q, r: q['changes'] == r['changes']), back(10, lambda q, r: q['sums'] == r['sums']),
            back(1, lambda q, r: bool(set(q['changes']) & set(r['changes']))), back(1, lambda q, r: q['shape'] == r['shape']),
            back(1, lambda q, r: q['op'] == r['op'] != 'なし'))
    for l, g in pool.items():
        print(f'L{l} 式の小さい順 ', near(sorted(g, key=lambda r: r['start'])))
        print(f'L{l} やさしい順   ', near(sorted(g, key=lambda r: (r['think'], r['start']))))
        print(f'L{l} 混ぜるだけ   ', near(shuffled(sorted(g, key=lambda r: r['start']), f'order/{l}')))
        print(f'L{l} 似せずに並べる', near(arrange(g, l)))


def pool_json(pool, entry):
    body = ',\n'.join(f'    "{l}": [\n' + ',\n'.join('      ' + json.dumps(entry(r), separators=(',', ':')) for r in g) + '\n    ]'
                      for l, g in pool.items())
    return f'{{\n  "generatorVersion": "1",\n  "levels": {{\n{body}\n  }}\n}}\n'


def cmd_size(o):
    cand = candidates(o.cache)
    kinds = {'始めの式だけ': lambda r: r['start'], '始めの式と答え': lambda r: [r['start'], r['answer']],
             '始めの式・答え・計算の回数2つ': lambda r: [r['start'], r['answer'], r['think'], r['effort']]}
    most = make_pool(cand, (max(COUNTS),) * 5)
    for n in COUNTS:
        pool = {l: arrange(g[:n], l) for l, g in most.items()}
        for lab, f in kinds.items():
            b = pool_json(pool, f).encode()
            print(n, lab, f'{len(b) / 1024:.1f}KB gzip {len(gzip.compress(b, 9)) / 1024:.1f}KB')


def cmd_examples(o):
    cand = candidates(o.cache)
    pool = make_pool(cand)
    starts = {r['start'] for g in pool.values() for r in g}
    answers = {r['na'] for g in pool.values() for r in g}
    for l, g in cand.items():
        free = [r for r in g if r['start'] not in starts and r['na'] not in answers]
        print(f'L{l} 選ばれず、答えの式も問題集に無い', len(free), dict(Counter(r['form'] for r in free)),
              [(r['start'], r['answer']) for r in sorted(free, key=lambda r: (len(r['start']), r['think'], r['start'])) if r['stable']][:6])
    short = [r for r in cand[1] if len(r['start']) <= 6][:20]
    for n in (10, 20):
        again = make_pool(cand, examples=[(r['start'], r['answer']) for r in short[:n]])
        same = {l: len({r['start'] for r in again[l]} & {r['start'] for r in pool[l]}) for l in LEVELS}
        most = {l: len(choose([r for r in cand[l] if r['na'] not in {x['na'] for x in short[:n]}], l)) for l in LEVELS}
        print(f'短いレベル1の問題 {n}問を例に先に取ると、そろう件数', {l: len(g) for l, g in again.items()}, 'そろう上限', most, '前と同じ問題', same)


def cmd_expected(o):
    pool = {l: arrange(g, l) for l, g in make_pool(candidates(o.cache)).items()}
    out = dict(seed=SEED, note='各レベル500問。levels は問題集の並びどおりの [始めの式, 答えの式, 計算の回数, 変わる字が少ない組から確かめるときの計算の回数]',
               counts={str(l): len(g) for l, g in pool.items()})
    text = json.dumps(out, ensure_ascii=False, indent=1)[:-2] + ',\n "levels": {\n' + ',\n'.join(
        f'  "{l}": [\n' + ',\n'.join('   ' + json.dumps([r['start'], r['answer'], r['think'], r['effort']]) for r in g) + '\n  ]'
        for l, g in pool.items()) + '\n }\n}\n'
    json.loads(text)
    open(o.out, 'w').write(text)
    print(out['counts'])


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('cmd')
    ap.add_argument('--cache', required=True)
    ap.add_argument('--out')
    o = ap.parse_args()
    globals()['cmd_' + o.cmd](o)
