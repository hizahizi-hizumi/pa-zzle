"""数字ピラミッド「図鑑と問題の特徴」の計測。標準ライブラリだけ。2並列。乱数は候補番号で固定。
問題の作り方・採る条件・読みの数え方は number_pyramid_difficulty.py をそのまま使う(候補番号が同じなら同じ問題になる)。

  python3 number_pyramid_zukan.py pool <置き場所> [秒]   問題を作る。秒で区切り、続きから再開する
  python3 number_pyramid_zukan.py measure <置き場所>     分かれ方・重なり・難易度との相関・まとめる幅
  python3 number_pyramid_zukan.py values                 難易度の期待値の 100 問の、採る特徴の値を出す(移植の突き合わせ用)
"""
import json, os, random, sys, time
from collections import Counter
from multiprocessing import Pool
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import number_pyramid_difficulty as D  # noqa: E402

# (レベル, 下の段のマス数, 候補の数)
PLAN = ((1, 4, 200), (1, 5, 450), (3, 5, 460), (2, 4, 5600), (2, 5, 3500), (4, 5, 1300), (4, 6, 900), (5, 5, 1000), (5, 6, 2000))
MAX_EXACT = 8  # frontend/src/features/zukan/zukan-filter.ts の MAX_EXACT_COUNT_OPTION_COUNT
NONE = -1      # その特徴が無い(頂上の数が見えていない、など)

def job(j):
    L, n, i = j; G = D.geo(n); rng = random.Random(f'supply-{n}-{i}-{L}')
    v, c, _, _ = D.make(G, rng, 0); c = D.aim(G, rng, v, c, 300, L)
    if not D.passes(G, v, c, L): return dict(L=L, n=n, i=i, ok=False)
    d = D.record(G, v, c); assert d['L'] == L and D.fits(d)
    return dict(d, i=i, ok=True)
def pool(path, limit):
    os.makedirs(path, exist_ok=True); f = os.path.join(path, 'pool.jsonl'); done = set()
    if os.path.exists(f):
        rows = [x for x in open(f).read().split('\n') if x.endswith('}')]
        open(f, 'w').write(''.join(r+'\n' for r in rows)); done = {(d['L'], d['n'], d['i']) for d in map(json.loads, rows)}
    jobs = [(L, n, i) for L, n, N in PLAN for i in range(N) if (L, n, i) not in done]; end = time.time()+limit
    with Pool(2) as p, open(f, 'a') as o:
        for d in p.imap(job, jobs, 4):
            o.write(json.dumps(d, ensure_ascii=False)+'\n'); o.flush()
            if time.time() > end: p.terminate(); break
    got = [json.loads(x) for x in open(f)]
    print(f'{len(got)}/{sum(N for _, _, N in PLAN)} 候補', dict(sorted(Counter((d['L'], d['n']) for d in got if d['ok']).items())), flush=True)

def features(n, v, clue):
    """v は全部のマスの数(下の段の左から、次に1つ上)。見せるマスの数だけを使う"""
    G = D.geo(n, False); S = set(clue); val = {c: v[c] for c in S}; row = [[c for c in range(G.N) if G.row[c] == r] for r in range(n)]; top = G.N-1
    def empty_tri():
        best = 0
        for c in range(G.N):     # c を頂上にした、数が1つも無い三角形の段の数
            r, i = G.cells[c]; k = 0
            while k <= r and not any(G.ix[r-k, i+x] in S for x in range(k+1)): k += 1
            best = max(best, k)
        return best
    side = [{G.ix[r, 0] for r in range(n)}, {G.ix[r, n-1-r] for r in range(n)}, set(row[0])]
    return {
        'size': n, 'shown': len(S), 'blank': G.N-len(S), 'bottom': sum(c < n for c in S), 'second': sum(G.row[c] == 1 for c in S),
        'low2': sum(G.row[c] <= 1 for c in S), 'top': int(top in S), 'topval': val.get(top, NONE), 'max': max(val.values()), 'min': min(val.values()),
        'd1': sum(x < 10 for x in val.values()), 'd2': sum(10 <= x < 100 for x in val.values()), 'd3': sum(x >= 100 for x in val.values()),
        'rows': len({G.row[c] for c in S}), 'norow': n-len({G.row[c] for c in S}), 'highest': max(G.row[c] for c in S)+1, 'lowest': min(G.row[c] for c in S)+1,
        'corners': sum(c in S for c in (0, n-1, top)), 'rim': sum(c in S for c in set().union(*side)), 'inside': sum(c not in set().union(*side) for c in S),
        'even': sum(x % 2 == 0 for x in val.values()), 'emptytri': empty_tri(), 'touch': sum(len(S & set(t)) == 2 for t in G.tri),
        'uneven': abs(sum(1 if 2*G.cells[c][1] < n-1-G.cells[c][0] else -1 if 2*G.cells[c][1] > n-1-G.cells[c][0] else 0 for c in S))}
NAME = {'size': '下の段のマス数', 'shown': '見えている数の個数', 'blank': '空きの個数', 'bottom': '下の段に見えている数', 'second': '下から2段目に見えている数',
        'low2': '下の2段に見えている数', 'top': '頂上が見えているか', 'topval': '頂上の数の大きさ', 'max': '見えている最大の数', 'min': '見えている最小の数', 'd1': '1けたの数の個数', 'd2': '2けたの数の個数',
        'd3': '3けたの数の個数', 'rows': '数がある段の数', 'norow': '数が1つも無い段の数', 'highest': 'いちばん上の数がある段', 'lowest': 'いちばん下の数がある段',
        'corners': '3つの角に見えている数', 'rim': '外まわりに見えている数', 'inside': '内側に見えている数', 'even': '見えている偶数の個数', 'emptytri': '数の無い三角形の大きさ(段)',
        'touch': 'すぐ足し引きできる所', 'uneven': '左右の片寄り'}
LOAD = {'読み': lambda d: d['h'], '解き方': lambda d: d['k'], '試して戻す': lambda d: d['naive']['fail'], '足し引き': lambda d: sum(d['runs']),
        '絞り直し': lambda d: max(r[1] for r in d['reads']), '並べる': lambda d: max(r[2] for r in d['reads'])}
def options(vals, width, exact=True):
    """図鑑の絞り込みと同じまとめ方(zukan-filter.ts の listCountOptions)。[(最小, 最大, 問題数)]"""
    c = Counter(vals)
    if not width or (exact and len(c) <= MAX_EXACT): return [(x, x, c[x]) for x in sorted(c)]
    g = {}
    for x in sorted(c): g.setdefault(x//width, []).append(x)
    return [(x[0], x[-1], sum(c[y] for y in x)) for x in g.values()]
def show(o):
    t = sum(x[2] for x in o); return f'{len(o)}個 最多{max(x[2] for x in o)/t:.0%} '+' '.join((f'{a}' if a == b else f'{a}〜{b}')+f':{k/t:.0%}' for a, b, k in o)
def load(path):
    R = [json.loads(x) for x in open(os.path.join(path, 'pool.jsonl'))]; seen = set(); P = []
    for d in R:
        if not d['ok'] or D.key(d) in seen: continue
        seen.add(D.key(d)); G = D.geo(d['n'], False); v = G.build(d['v']); d['f'] = features(d['n'], v, d['clue'])
        m = features(d['n'], [v[x] for x in G.mir], [G.mir[c] for c in d['clue']]); assert m == d['f']; P.append(d)   # 左右を裏返しても値は同じ
    return R, P
def rho(x, y):
    r = D.rho(x, y); return float('nan') if r is None else r
def ci(x, y, rng, B=1000):
    n = len(x); s = []
    for _ in range(B): k = [rng.randrange(n) for _ in range(n)]; r = D.rho([x[i] for i in k], [y[i] for i in k]); s += [] if r is None else [r]
    s.sort(); return f'[{s[len(s)*25//1000]:+.2f}, {s[len(s)*975//1000-1]:+.2f}]' if s else '-'
def measure(path):
    R, P = load(path); K = [k for k in NAME]
    print('候補', len(R), '採った問題', len(P), dict(sorted(Counter((d['L'], d['n']) for d in P).items())))
    lay = {L: len({(d['n'], min(tuple(d['clue']), tuple(sorted(D.geo(d['n'], False).mir[c] for c in d['clue'])))) for d in P if d['L'] == L}) for L in range(1, 6)}
    print('見せるマスの置き方の種類(左右の裏返しは同じ)', lay)
    S = {f'L{L}下{n}': [d for d in P if d['L'] == L and d['n'] == n] for L in range(1, 6) for n in (4, 5, 6)}; S = {k: z for k, z in S.items() if len(z) >= 30}
    LV = {f'L{L}': [d for d in P if d['L'] == L] for L in range(1, 6)}
    print('\n(1) 値の種類と割合(まとめない)')
    for k in K:
        print(f'{NAME[k]}')
        for s, Z in S.items():
            o = options([d['f'][k] for d in Z], 0); print(f'  {s} {len(Z)}問', show(o) if len(o) <= 12 else f"{len(o)}種 最多{max(x[2] for x in o)/len(Z):.0%} {D.q([d['f'][k] for d in Z])}")
    print('\n(2) 特徴どうしの順位相関(同じレベル・同じ大きさの中での、絶対値の最大)')
    for a in K:
        out = []
        for b in K:
            if a != b:
                r = [(abs(x), x, s) for s, Z in S.items() if (x := rho([d['f'][a] for d in Z], [d['f'][b] for d in Z])) == x]
                if r and max(r)[0] >= .3: out.append((max(r)[0], f'{NAME[b]}{max(r)[1]:+.2f}'))
        print(f'{NAME[a]}:', ' / '.join(x for _, x in sorted(out, reverse=True)[:8]) or '0.3未満')
    print('\n(3) 難易度との順位相関')
    for k in K:
        print(f"{NAME[k]}: レベルと{rho([d['f'][k] for d in P], [d['L'] for d in P]):+.2f} 下5だけ{rho([d['f'][k] for d in P if d['n'] == 5], [d['L'] for d in P if d['n'] == 5]):+.2f}")
        for m, g in LOAD.items(): print(f'   {m}', ' '.join(f"{s}{rho([d['f'][k] for d in Z], [g(d) for d in Z]):+.2f}" for s, Z in {**LV, **S}.items()))
def more(path):
    """採る候補にしぼった表: まとめる幅、問題集の件数と大きさの混ぜ方、相関の区間、組み合わせたときの分かれ方"""
    _, P = load(path); rng = random.Random('more')
    mixes = {'L1 4・5を半分ずつ': (1, {4: .5, 5: .5}), 'L2 5だけ': (2, {5: 1}), 'L2 4を1割': (2, {4: .1, 5: .9}), 'L2 半分ずつ': (2, {4: .5, 5: .5}), 'L3': (3, {5: 1}), 'L4 6だけ': (4, {6: 1}),
             'L4 5を1割': (4, {5: .1, 6: .9}), 'L4 半分ずつ': (4, {5: .5, 6: .5}), 'L5 6だけ': (5, {6: 1})}
    cells = {(L, n): [d for d in P if d['L'] == L and d['n'] == n] for L in range(1, 6) for n in (4, 5, 6)}
    print('(4) まとめる幅。復元抽出で問題集を200回作り、選択肢の数(10%/中央/90%)と、最も多い選択肢の割合(中央)')
    for k, ws in (('shown', (0, 2)), ('bottom', (0, 2)), ('low2', (0, 2)), ('max', (0, 10, 20, 25, 30, 50)), ('topval', (0, 20, 50)), ('blank', (0, 2)), ('even', (0, 2)), ('emptytri', (0, 2))):
        for name, (L, mix) in mixes.items():
            out = []
            for N in (100, 300, 500):
                for w in ws:
                    a, b = [], []
                    for _ in range(200):
                        v = [rng.choice(cells[L, n])['f'][k] for n, s in mix.items() for _ in range(round(N*s))]
                        o = options(v, w); a.append(len(o)); b.append(max(x[2] for x in o)/len(v))
                    out.append(f"{N}問{'幅'+str(w) if w else '幅なし'} {D.q(a)}・{sorted(b)[100]:.0%}")
            print(f'  {NAME[k]} {name}:', ' | '.join(out))
    print('\n(5) 相関の95%区間(再標本1000回)')
    big = {f'L{L}下{n}': Z for (L, n), Z in cells.items() if len(Z) >= 30}
    for k in ('shown', 'bottom', 'low2', 'max', 'emptytri', 'even', 'norow'):
        for m, g in LOAD.items():
            r = {s: ([d['f'][k] for d in Z], [g(d) for d in Z]) for s, Z in big.items()}
            r = {s: f'{rho(x, y):+.2f}{ci(x, y, rng)}' for s, (x, y) in r.items() if rho(x, y) == rho(x, y)}
            if r: print(f'  {NAME[k]} × {m}:', ' '.join(f'{s} {t}' for s, t in r.items()))
    print('\n(6) 2つの特徴の組で、問題がいくつの組に分かれるか(まとめない)。種類と、最も多い組の割合')
    for a, b in (('shown', 'bottom'), ('shown', 'max'), ('bottom', 'max'), ('shown', 'top'), ('shown', 'emptytri'), ('bottom', 'top'), ('bottom', 'emptytri'), ('shown', 'even')):
        print(f'  {NAME[a]}×{NAME[b]}:', ' '.join(f"{s} {len(c := Counter((d['f'][a], d['f'][b]) for d in Z))}・{max(c.values())/len(Z):.0%}・相関{rho([d['f'][a] for d in Z], [d['f'][b] for d in Z]):+.2f}" for s, Z in big.items()))
    print('\n(7) 値ごとの、試して戻す回数と足し引きの数の中央')
    for k in ('shown', 'bottom'):
        for s, Z in big.items():
            g = {}
            for d in Z: g.setdefault(d['f'][k], []).append(d)
            print(f'  {NAME[k]} {s}:', ' '.join(f"{x}個({len(z)}問) 戻す{sorted(LOAD['試して戻す'](d) for d in z)[len(z)//2]:g} 足し引き{sorted(LOAD['足し引き'](d) for d in z)[len(z)//2]}" for x, z in sorted(g.items())))
def picked(path):
    """採る3つ(大きさ・見えている数の個数・見えている最大の数)を、大きさの混ざったレベルのまま見る"""
    _, P = load(path); rng = random.Random('picked'); T = ('size', 'shown', 'max')
    print('(8) レベルの中(大きさを混ぜたまま)の順位相関。大きさ×個数、大きさ×最大、個数×最大')
    for L in range(1, 6):
        Z = [d for d in P if d['L'] == L]; r = lambda a, b: f"{rho([d['f'][a] for d in Z], [d['f'][b] for d in Z]):+.2f}"
        print(f"  L{L} {len(Z)}問 {dict(sorted(Counter(d['n'] for d in Z).items()))}", r('size', 'shown'), r('size', 'max'), r('shown', 'max'))
    print('(9) 見えている最大の数の幅。500問の問題集を200回作り、大きさの割合ごとに、選択肢の数(中央)と最多の割合(中央)。括弧は、大きさを選んだ後')
    for L, mix in ((1, {4: .5, 5: .5}), (2, {5: 1}), (3, {5: 1}), (4, {6: 1}), (4, {5: .1, 6: .9}), (4, {5: .5, 6: .5}), (5, {6: 1})):
        out = []
        for w in (20, 25, 30, 40, 50):
            a, b, c = [], [], {n: [] for n in mix}
            for _ in range(200):
                v = {n: rng.choices([d['f']['max'] for d in P if d['L'] == L and d['n'] == n], k=round(500*x)) for n, x in mix.items()}
                al = sum(v.values(), []); o = options(al, w); a.append(len(o)); b.append(max(x[2] for x in o)/len(al))
                for n in mix: g = options(v[n], w, False); c[n].append(max(x[2] for x in g)/len(v[n]))
            m = lambda x: sorted(x)[len(x)//2]; out.append(f"幅{w} {m(a)}個・{m(b):.0%}({' '.join(f'{n}段{m(c[n]):.0%}' for n in mix)})")
        print(f'  L{L} {mix}:', ' | '.join(out))
    print('(10) 幅30のときの選択肢の例')
    for L in range(1, 6): print(f'  L{L}', show(options([d['f']['max'] for d in P if d['L'] == L], 30)))
    print('(11) 3つの組(最大の数は幅30)で分けたときの組の数と、いちばん多い組の問題の割合。頂上が見えていない問題の割合')
    for L in range(1, 6):
        Z = [d for d in P if d['L'] == L]; c = Counter((d['f']['size'], d['f']['shown'], d['f']['max']//30) for d in Z); print(f"  L{L} {len(c)}組 最多{max(c.values())/len(Z):.0%} 頂上が見えない{sum(not d['f']['top'] for d in Z)/len(Z):.0%}")
def values():
    """採る特徴の値。難易度の期待値と同じ順で、レベル・下の段の答え・見せるマスに、3つの値を並べる"""
    for p in json.load(open(os.path.join(HERE, 'number_pyramid_difficulty.expected.json')))['problems']:
        n = len(p['bottom']); f = features(n, D.geo(n, False).build(p['bottom']), p['clues'])
        print(json.dumps(dict(level=p['level'], bottom=p['bottom'], clues=p['clues'], rows=f['size'], givenCount=f['shown'], largestGiven=f['max'])))
if __name__ == '__main__':
    m = sys.argv[1]
    if m == 'pool': pool(sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 540)
    elif m == 'measure': measure(sys.argv[2]); print(); more(sys.argv[2]); print(); picked(sys.argv[2])
    else: values()
