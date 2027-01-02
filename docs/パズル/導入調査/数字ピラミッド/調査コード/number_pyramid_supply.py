"""数字ピラミッド 問題供給の調査。標準ライブラリだけ。作り方と分類は number_pyramid_difficulty.py のまま使う。
使い方: python3 number_pyramid_supply.py <コマンド>
  collect <レベル> <下の段> <当たりの目標> [並列=2] [候補の上限]
                 候補を番号順に作り、調べた候補を1行ずつ書き足す。途中で止めても続きから作れる。乱数の種は難易度の調査の supply と同じ
  enum4          下の段4マスの全部の問題(左右反転を除く 1,512 通りの答え × 見せるマスの全部の組)を分類する
  enum5 <答えの数>   下の段5マスで、無作為に選んだ答えごとに見せるマスの全部の組を分類する
  sweep <レベル>      下の段5マスのそのレベルを、ほぼ全部書き出す(enum5 の後)
  count6 <標本の数>  下の段6マスで、空きの数ごとに無作為に標本を取り、作れる問題の総数を見積もる
  floor6 <レベル> <答えの数> 下の段6マスの総数の下限。collect で当たった見せるマスの組だけで数える
  yields         collect の収率と時間、件数の候補ごとに要る時間
  similar        似た問題の数。見せるマスの位置と解く順番の種類
  assemble [割合=51] [件数...] 似た問題を除いて、件数の候補ごとに問題集を組んでみる(足りるか、並び)
  room <下の段> [レベル] enum4・enum5(レベルを付けると sweep)の全部の問題から、似た問題を除いて採れる上限
  size           1問の持ち方と問題集の大きさ
  days           件数の候補ごとの日数と、次が遊んでいない問題である割合(計算)
データの置き場所は環境変数 NP_SUPPLY(既定 /tmp/number-pyramid/supply)
"""
import gzip, itertools, json, math, os, random, sys, time
from collections import Counter, defaultdict
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import number_pyramid_difficulty as D
DIR = os.environ.get('NP_SUPPLY', '/tmp/number-pyramid/supply')
q = D.q

def path(L, n): return f'{DIR}/collect-L{L}-{n}.jsonl'
def describe(G, v, clue):
    """採った問題の、読みの回数・要る解き方・足し引きの数・解く順番"""
    k, a = D.need(G, v, clue); it = iter(a['reads'])
    order = [[next(it)[0] if kind == 'R' else 'S', sorted(cells)] for kind, cells in a['order']]
    return dict(k=k, h=D.hard(a), reads=a['reads'], runs=a['runs'], order=order)
def job(j):
    L, n, i = j; G = D.geo(n); rng = random.Random(f'supply-{n}-{i}-{L}'); t = time.process_time()
    v, c, a, tries = D.make(G, rng, 0); c = D.aim(G, rng, v, c, 300, L); hit = D.passes(G, v, c, L); t = time.process_time()-t
    d = dict(L=L, n=n, i=i, hit=hit, t=round(t, 3), v=v[:n], clue=sorted(c))
    if hit: d.update(describe(G, v, c))
    return d
def load(L, n):
    return [json.loads(l) for l in open(path(L, n))] if os.path.exists(path(L, n)) else []
def collect(L, n, target, jobs=2, limit=10**9):
    R = load(L, n); hits = sum(d['hit'] for d in R); start = len(R); D.geo(n)
    with open(path(L, n), 'a') as f, Pool(jobs) as p:
        for d in p.imap(job, ((L, n, i) for i in itertools.count(start)) if limit > 10**8 else [(L, n, i) for i in range(start, limit)]):
            f.write(json.dumps(d, ensure_ascii=False)+'\n'); f.flush(); hits += d['hit']
            if hits >= target: p.terminate(); break
    print(f'L{L} 下{n} 当たり{hits}', flush=True)

def classify(G, v, c):
    """難易度の調査と同じ条件を全部通るレベル。通らなければ 0"""
    if G.N-len(c) <= G.n or not G.unique(v, c): return 0
    k, a = D.need(G, v, c)
    if k is None: return 0
    L = D.level(k, D.hard(a), a['reads']); h = D.hard(a)
    if not L or not D.light(G, c, a, h, big=sum(v[x] >= 100 for x in range(G.N) if x not in c)): return 0
    return L if all(D.lv(G, v, c, **o) == L for o in D.NEAR) else 0
def half(n): return [b for b in itertools.permutations(range(1, 10), n) if b < b[::-1]]
def enum_job(j):
    n, b = j; G = D.geo(n); v = G.build(b); out = []; t = time.process_time()
    for m in range(1, 1 << G.N):
        if G.N-m.bit_count() <= n: continue
        c = {x for x in range(G.N) if m >> x & 1}; L = classify(G, v, c)
        if L: out.append((L, m))
    return b, out, time.process_time()-t
def enum4(jobs=1):
    with Pool(jobs) as p, open(f'{DIR}/enum4.jsonl', 'w') as f:
        tot = Counter(); has = Counter(); T = 0
        for b, out, t in p.imap(enum_job, [(4, b) for b in half(4)], 8):
            f.write(json.dumps([b, out])+'\n'); T += t; tot.update(L for L, _ in out); has.update({L for L, _ in out})
    print('下4 全部 答え', len(half(4)), '問題', dict(sorted(tot.items())), 'そのレベルが作れる答え', dict(sorted(has.items())), f'{T:.0f}秒')
def enum5(N, jobs=1):
    B = random.Random('enum5').sample(half(5), N); f = f'{DIR}/enum5.jsonl'; done = len(open(f).readlines()) if os.path.exists(f) else 0
    with Pool(jobs) as p, open(f, 'a') as o:
        for r in p.imap(enum_job, [(5, b) for b in B[done:]]): o.write(json.dumps(r)+'\n'); o.flush()
    R = [json.loads(l) for l in open(f)][:N]; N = len(R)
    for L in range(1, 6):
        x = [sum(l == L for l, _ in r[1]) for r in R]; m = sum(x)/N; sd = (sum((y-m)**2 for y in x)/(N-1))**.5
        print(f'下5 L{L}: 調べた答え{N} 答え1つあたり{m:.2f}問(標準誤差{sd/N**.5:.2f}) 1問でも作れる答え{pct(sum(y > 0 for y in x)/N)} 総数の見積もり{m*len(half(5)):.0f}')
    print(f'1つの答えを調べる時間{sum(r[2] for r in R)/N:.2f}秒')
def sweep_job(j):
    b, L, ms = j; G = D.geo(5); v = G.build(b); t = time.process_time()
    return b, [(L, m) for m in ms if classify(G, v, {x for x in range(G.N) if m >> x & 1}) == L], time.process_time()-t
def sweep(L, jobs=1):
    """下の段5マスのレベル L を、ほぼ全部書き出す。enum5 でそのレベルになった見せるマスの組(と、その左右の裏返し)を、全部の答えに当てる"""
    G = D.geo(5); M = Counter(m for l in open(f'{DIR}/enum5.jsonl') for x, m in json.loads(l)[1] if x == L)
    ms = sorted(set(M) | {sum(1 << G.mir[x] for x in range(G.N) if m >> x & 1) for m in M}); tot = 0; T = 0; has = 0
    with Pool(jobs) as p, open(f'{DIR}/sweep{L}.jsonl', 'w') as f:
        for r in p.imap(sweep_job, [(b, L, ms) for b in half(5)], 8): f.write(json.dumps(r)+'\n'); tot += len(r[1]); has += bool(r[1]); T += r[2]
    print(f'下5 L{L}: 見せるマスの組{len(ms)}(標本で1回だけ出た組{sum(c == 1 for c in M.values())}/{len(M)}) 問題{tot} 答え{has} {T:.0f}秒')
def count6_job(j):
    bl, i, M = j; G = D.geo(6); rng = random.Random(f'count6-{bl}-{i}'); out = Counter()
    for _ in range(M):
        v = G.build(rng.choice(G.bots)); c = set(rng.sample(range(G.N), G.N-bl)); out[classify(G, v, c)] += 1
    return bl, out
def count6(M, jobs=1):
    tot = defaultdict(Counter); BL = range(10, 20); part = 20
    with Pool(jobs) as p:
        for bl, o in p.imap_unordered(count6_job, [(b, i, M//part) for b in BL for i in range(part)]): tot[bl].update(o)
    for L in range(1, 6):
        est = var = 0
        for bl in BL:
            n = sum(tot[bl].values()); W = 30240*math.comb(21, bl); x = tot[bl][L]/n; est += W*x; var += W*W*x*(1-x)/n
        print(f'下6 L{L}: 総数の見積もり {est:.3g}(標準誤差 {var**.5:.2g}) 当たり', {bl: tot[bl][L] for bl in BL if tot[bl][L]})
def floor6(L, K, jobs=2):
    """下の段6マスの総数の下限。collect で当たった見せるマスの組だけについて、無作為な K 個の答えに当てて見積もる"""
    G = D.geo(6); ms = sorted({tuple(d['clue']) for d in load(L, 6) if d['hit']})
    with Pool(jobs) as p: F = p.starmap(floor_job, [(m, L, K) for m in ms])
    n = sum(F); W = math.perm(9, 6)/K; print(f'下6 L{L}: 見せるマスの組{len(ms)}種類だけで {W*n/2:.3g}問(標準誤差 {W/2*n**.5:.2g}) 当たり{n}/{len(ms)*K}')
def floor_job(m, L, K):
    G = D.geo(6); rng = random.Random(f'floor-{m}'); return sum(classify(G, G.build(rng.choice(G.bots)), set(m)) == L for _ in range(K))
PLANS = ((1, 4), (1, 5), (2, 5), (3, 5), (4, 5), (4, 6), (5, 5), (5, 6))
def hits(L, n): return [d for d in load(L, n) if d['hit']]
def pct(x): return f'{100*x:.0f}%'
def face(G, d, flip=False):
    """始めに見えている数。{マス: 数}。flip は左右を裏返した向き"""
    v = G.build(d['v']); return {(G.mir[c] if flip else c): v[c] for c in d['clue']}
def answer(d): return min(tuple(d['v']), tuple(d['v'][::-1]))
def filled(G, clue):
    """見せる数と、始めの足し引きだけで埋まるマス。見せるマスが違っても、ここが同じなら同じ問題になる"""
    f = set(clue)
    while True:
        new = {x for t in G.tri if sum(y in f for y in t) == 2 for x in t if x not in f}
        if not new: return f
        f |= new
SPOT = {}
def spots(G, d):
    """始めの足し引きの後に埋まっている位置。左右の裏返しは同じとみなす"""
    k = (G.n, tuple(d['clue']))
    if k not in SPOT: f = filled(G, d['clue']); SPOT[k] = min(tuple(sorted(f)), tuple(sorted(G.mir[c] for c in f)))
    return SPOT[k]
def steps(G, d):
    """見せるマスの位置と、数が決まっていく順番。左右の裏返しは同じとみなす"""
    f = lambda m: json.dumps([sorted(m[c] for c in d['clue']), [[k, sorted(m[c] for c in cs)] for k, cs in d['order']]])
    return min(f(list(range(G.N))), f(G.mir))
def near(G, a, b):
    """始めの盤面の違い: (見え方が違うマスの数, 同じマスに同じ数が見えている割合)。似て見える向きで比べる"""
    best = (99, 0)
    for flip in (False, True):
        x, y = face(G, a), face(G, b, flip); diff = sum(x.get(c) != y.get(c) for c in x.keys() | y.keys())
        best = min(best, (diff, -sum(y.get(c) == w for c, w in x.items())/max(len(x), len(y))))
    return best[0], -best[1]
def rows():
    for L, n in PLANS:
        H = hits(L, n)
        if H: yield L, n, D.geo(n, False), H
def yields():
    for L, n in PLANS:
        R = load(L, n); H = [d for d in R if d['hit']]; T = sum(d['t'] for d in R); t = sorted(d['t'] for d in R)
        if not H: continue
        one = T/len(H); print(f'L{L} 下{n}: 候補{len(R)} 当たり{len(H)}({100*len(H)/len(R):.1f}%) 1候補の平均{T/len(R):.2f}秒 95%{t[len(t)*95//100]:.2f}秒 1問あたり{one:.2f}秒', ' '.join(f'{N}問{one*N/60:.1f}分' for N in (100, 300, 500, 1000)))
def similar():
    for L, n, G, H in rows():
        H = H[:500]; M = Counter(spots(G, d) for d in H); S = Counter(steps(G, d) for d in H); A = Counter(map(answer, H)); N = len(H)
        P = [near(G, a, b)+(answer(a) == answer(b), spots(G, a) == spots(G, b)) for a, b in itertools.combinations(H, 2)]
        hit = lambda f: f'{sum(map(f, P))}組'
        print(f'L{L} 下{n} {N}問 見せる数{q([len(d["clue"]) for d in H])} | 同じ問題{N-len({(spots(G, d), tuple(sorted(face(G, d).items()))) for d in H})} 答えの種類{len(A)}(最多{max(A.values())}問) | 位置の種類{len(M)} 最多{M.most_common(3)[0][1]}問 上位10で{pct(sum(c for _, c in M.most_common(10))/N)} 続けて2問が同じ位置{100*sum(c*(c-1) for c in M.values())/(N*(N-1)):.1f}% | 位置と順番の種類{len(S)} 最多{max(S.values())}問'
              f' | 違うマス2以下{hit(lambda p: p[0] <= 2)} 3以下{hit(lambda p: p[0] <= 3)} 半分以上同じ{hit(lambda p: p[1] >= .5)} 位置が同じで違い1{hit(lambda p: p[3] and p[0] == 1)} 2以下{hit(lambda p: p[3] and p[0] <= 2)} 答えが同じ{hit(lambda p: p[2])}', flush=True)
def pick(G, H, want, used, cap, share=.5, kept=()):
    """番号順に採る。答えは全レベルで1度だけ使う。同じ大きさの問題と、見えている数の share 以上が同じなら除く。始めの足し引きの後の位置が同じ問題は cap 問まで"""
    got = []; M = Counter(); why = Counter(); seen = 0
    for d in H:
        if len(got) == want: break
        seen += 1; a = (d['n'], answer(d)); m = spots(G, d)
        if a in used: why['答え'] += 1; continue
        if M[m] >= cap: why['位置'] += 1; continue
        if any(near(G, d, x)[1] >= share for x in itertools.chain(got, kept)): why['見た目'] += 1; continue
        used.add(a); M[m] += 1; got.append(d)
    return got, why, seen, M
def every(n, file=None):
    """enum4・enum5・sweep で書き出した全部の問題。レベルごとに、無作為な順"""
    out = defaultdict(list)
    for l in open(f'{DIR}/{file or f"enum{n}"}.jsonl'):
        b, o = json.loads(l)[:2]
        for L, m in o: out[L].append(dict(n=n, v=b, clue=[x for x in range(n*(n+1)//2) if m >> x & 1]))
    for x in out.values(): random.Random('every').shuffle(x)
    return out
SHARE = {1: {4: .5, 5: .5}, 2: {5: 1}, 3: {5: 1}, 4: {5: .2, 6: .8}, 5: {6: 1}}   # 大きさの割合
def assemble(share=51, *NS):
    """件数の候補ごとに、規則を通して問題集を組む。レベル2は sweep、レベル4の5マスは enum5 の全部、ほかは collect の当たりから。
    少ないレベルから先に、レベル2は珍しい位置から採る。同じ位置の上限は、その大きさの件数の何%で足りるかを小さいほうから試す"""
    for N in NS or (100, 300, 500, 1000):
        used = set(); kept = defaultdict(list); pool = defaultdict(dict); print(f'各{N}問')
        for L, n in ((2, 5), (4, 5), (1, 5), (1, 4), (3, 5), (4, 6), (5, 6)):
            G = D.geo(n, False); want = round(N*SHARE[L][n]); H = every(5, 'sweep2')[2] if L == 2 else every(5)[4] if (L, n) == (4, 5) else hits(L, n)
            if L == 2: C = Counter(spots(G, d) for d in H); H.sort(key=lambda d: C[spots(G, d)])
            for pc in (5, 7, 10, 15, 20, 30, 100):
                u = set(used); g, why, seen, M = pick(G, H, want, u, max(1, want*pc//100), share/100, kept[n])
                if len(g) == want: break
            used |= u; kept[n] += g; pool[L][n] = g; same = 100*sum(c*(c-1) for c in M.values())/max(1, len(g)*(len(g)-1))
            cost = ''
            if L != 2 and (L, n) != (4, 5): i = H[seen-1]['i']; T = sum(d['t'] for d in load(L, n) if d['i'] <= i); cost = f' 採れた1問あたり{T/len(g):.2f}秒'
            print(f'  L{L} 下{n} 要る{want} 採れた{len(g)} 使った当たり{seen}/{len(H)} 同じ位置の上限{pc}% 位置{len(M)}種類 最多{max(M.values())}問 続けて同じ位置{same:.1f}% 除いた{dict(why)}{cost}', flush=True)
        for L in range(1, 6):
            o = mix(pool[L]); sz = [d['n'] for d in o]; sp = [(d['n'], spots(D.geo(d['n'], False), d)) for d in o]
            print(f'  L{L} 並べると: 同じ大きさが続く最長{max(len(list(g)) for _, g in itertools.groupby(sz))} 隣と同じ位置{sum(a == b for a, b in zip(sp, sp[1:]))}組 続けて同じ位置(大きさ込み){100*sum(c*(c-1) for c in Counter(sp).values())/(len(o)*(len(o)-1)):.1f}%')
def mix(P):
    """大きさごとに固定の種で並べ替え、件数の比で均等に混ぜる。前の問題と大きさも位置も同じなら、後ろ(無ければ前)の、同じ大きさで入れ替えても隣と重ならない問題と入れ替える"""
    Q = []
    for n, H in P.items():
        H = H[:]; random.Random(f'mix-{n}').shuffle(H); Q += [((i+.5)/len(H), n, d) for i, d in enumerate(H)]
    o = [d for _, _, d in sorted(Q, key=lambda x: x[:2])]; K = [(d['n'], spots(D.geo(d['n'], False), d)) for d in o]; N = len(o)
    ok = lambda i: (i == 0 or K[i] != K[i-1]) and (i == N-1 or K[i] != K[i+1])
    for i in range(1, N):
        if K[i] != K[i-1]: continue
        for j in [*range(i+1, N), *range(i-2, -1, -1)]:
            if K[j][0] != K[i][0]: continue
            K[i], K[j] = K[j], K[i]; o[i], o[j] = o[j], o[i]
            if ok(i) and ok(j): break
            K[i], K[j] = K[j], K[i]; o[i], o[j] = o[j], o[i]
    return o
def room(n, sweep=0, share=50):
    """全部の問題(enum)から、規則を通して採れる上限の見当。珍しい位置から順に採る"""
    G = D.geo(n, False); f = f'sweep{sweep}' if sweep else f'enum{n}'; E = every(n, f); A = len(open(f'{DIR}/{f}.jsonl').readlines())
    for L in sorted(E):
        H = E[L]; C = Counter(spots(G, d) for d in H); H = sorted(H, key=lambda d: C[spots(G, d)])
        print(f'下{n} L{L}: 調べた答え{A} 問題{len(H)} 位置{len(C)}種類 上位{[c for _, c in C.most_common(5)]} 答え{len({answer(d) for d in H})}')
        for cap in (10, 25, 50, 10**6):
            g, why, _, M = pick(G, H[:20000], 10**6, set(), cap, share/100); print(f'   位置ごとに{cap if cap < 10**6 else "上限なし"}まで: {len(g)}問 位置{len(M)}種類 除いた{dict(why)}', flush=True)
def size():
    """1問の持ち方ごとの大きさ。JSON / gzip(1問あたりバイト)"""
    E = []
    for L, n, G, H in rows(): E += [(G, d) for d in H[:100]]
    def b36(x):
        o = ''
        while x: o = '0123456789abcdefghijklmnopqrstuvwxyz'[x % 36]+o; x //= 36
        return o
    bot = lambda d: ''.join(map(str, d['v'])); msk = lambda d: b36(sum(1 << c for c in d['clue'])); work = lambda d: [d['k'], d['h'], sum(d['runs'])]
    for name, f in (('答えの下の段と見せるマス', lambda G, d: f'{bot(d)}-{msk(d)}'), ('同じ文字列と作業の量3つ', lambda G, d: [f'{bot(d)}-{msk(d)}']+work(d)),
                    ('下の段:マスの番号 と作業の量4つ', lambda G, d: [f"{bot(d)}:{','.join(map(str, d['clue']))}"]+work(d)+[G.N-len(d['clue'])]),
                    ('見えている数だけを並べる', lambda G, d: ','.join(str(face(G, d).get(c, '')) for c in range(G.N))), ('見えている数と作業の量3つ', lambda G, d: [','.join(str(face(G, d).get(c, '')) for c in range(G.N))]+work(d))):
        s = json.dumps([f(G, d) for G, d in E], separators=(',', ':')).encode(); z = len(gzip.compress(s, 9)); N = len(E)
        print(f'{name}: 1問 {len(s)/N:.1f} / {z/N:.1f} バイト', ' '.join(f'各{k}問 {len(s)/N*k*5/1000:.0f} / {z/N*k*5/1000:.0f} KB' for k in (100, 300, 500, 1000)))
def days():
    for N in (100, 200, 300, 500, 1000):
        print(f'各{N}問: 1日1/3/5/10問で {N} / {-(-N//3)} / {-(-N//5)} / {-(-N//10)} 日。30 / 100回遊んだ後、次が初めて {pct((1-1/N)**30)} / {pct((1-1/N)**100)}。全部に当たる期待回数 {N*sum(1/k for k in range(1, N+1)):.0f}')
if __name__ == '__main__':
    cmd, *a = sys.argv[1:]; globals()[cmd](*map(int, a))
