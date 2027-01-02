# 使い方: python3 <このファイル> <穴> <空き> <問題数> <all|step|deep> [種の番号]
#   all  = でたらめに置いた盤（重なり3か所以上）
#   step = all のうち、重なりを減らす手だけでは解けない盤
#   deep = all のうち、2手先まで読む人が8回遊んで1回も最短で解けなかった盤
import sys, random
from statistics import median
M, E, COUNT, KIND = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
N = (M - E) // 2
R = random.Random('-'.join(map(str, ['rope-untangle', M, E, KIND, sys.argv[5] if len(sys.argv) > 5 else 0])))
NODE_CAP = 150000
def crossing(r, s):
    a, b = divmod(r, M); c, d = divmod(s, M)
    return (a < c < b) != (a < d < b)
X = [[crossing(r, s) for s in range(M * M)] for r in range(M * M)]
def norm(s):  # 重ならない2本の上下は区別しない
    left, out = list(s), []
    while left:
        best = -1
        for i, r in enumerate(left):
            if (best < 0 or r < left[best]) and not any(X[r][q] for q in left[:i]): best = i
        out.append(left.pop(best))
    return tuple(out)
NX, CN, VC = {}, {}, {}
def nexts(s):  # {次の盤: (動かしたロープ, 残した端, 行き先)}
    if s in NX: return NX[s]
    used = {h for r in s for h in divmod(r, M)}; free = [h for h in range(M) if h not in used]; out = {}
    for i, r in enumerate(s):
        if any(X[r][q] for q in s[i + 1:]): continue
        rest = s[:i] + s[i + 1:]
        for keep in divmod(r, M):
            for h in free: out[norm(rest + (min(keep, h) * M + max(keep, h),))] = (r, keep, h)
    NX[s] = out; return out
def cnt(s):
    if s not in CN: CN[s] = sum(X[s[i]][s[j]] for i in range(N) for j in range(i))
    return CN[s]
def cover(s):  # 動かさないと重なりが消えないロープの最少の本数（最少手数の下限）
    if s in VC: return VC[s]
    edges = [(1 << i) | (1 << j) for i in range(N) for j in range(i) if X[s[i]][s[j]]]
    VC[s] = min(bin(m).count('1') for m in range(1 << N) if all(m & e for e in edges)) if edges else 0
    return VC[s]
LOW, nodes = {}, 0
class Cap(Exception): pass
def can(s, k):
    global nodes
    if max(cover(s), LOW.get(s, 0)) > k: return False
    if cnt(s) == 0: return True
    nodes += 1
    if nodes > NODE_CAP: raise Cap
    for t in sorted(nexts(s), key=cnt):
        if can(t, k - 1): return True
    LOW[s] = max(LOW.get(s, 0), k + 1); return False
def dist(s):
    k = cover(s)
    while not can(s, k): k += 1
    return k
def keepsFree(s, k):  # ほどけているロープを1回も動かさずに k 手で解けるか
    if cover(s) > k: return False
    if cnt(s) == 0: return True
    return any(keepsFree(t, k - 1) for t, (r, _, _) in nexts(s).items() if any(X[r][q] for q in s) and can(t, k - 1))
def reducing(s, memo):  # 重なりが減る手だけで解く最少手数。解けなければ 99
    if cnt(s) == 0: return 0
    if s not in memo: memo[s] = min([1 + reducing(t, memo) for t in nexts(s) if cnt(t) < cnt(s)], default=99)
    return memo[s]
def value(s, k, memo):  # k 手先までに作れる、重なりの最も少ない盤（同じなら早いほう）
    if k == 0 or cnt(s) == 0: return (cnt(s), 0)
    if (s, k) not in memo:
        b = (cnt(s), 0)
        for t in nexts(s):
            c, d = value(t, k - 1, memo); b = min(b, (c, d + 1))
        memo[s, k] = b
    return memo[s, k]
def play(s, k, memo, limit=60):  # k 手先まで読む人。k=0 はでたらめ。通った盤へはなるべく戻らない
    seen, moves = {s}, 0
    while cnt(s) and moves < limit:
        opts = sorted(t for t in nexts(s) if t not in seen) or sorted(nexts(s))
        if k:
            v = [value(t, k - 1, memo) for t in opts]; opts = [t for t, x in zip(opts, v) if x == min(v)]
        s = R.choice(opts); seen.add(s); moves += 1
    return moves if cnt(s) == 0 else None
q = lambda a, p: sorted(a)[min(len(a) - 1, int(len(a) * p))]
pct = lambda a: f'{100 * sum(a) / max(1, len(a)):.0f}%'
opts, covers, needUp, needFree, legal, good, same, bad = [], [], [], [], [], 0, 0, 0
over = {k: [] for k in (0, 1, 2, 3)}; lucky = {k: [] for k in over}; retryBest, retryTotal = [], []
made = capped = checked = 0
while len(opts) < COUNT:
    holes = R.sample(range(M), 2 * N)
    s = norm(tuple(min(a, b) * M + max(a, b) for a, b in zip(holes[::2], holes[1::2]))); made += 1
    if cnt(s) < 3: continue
    for d in (NX, CN, VC, LOW): d.clear()
    red = reducing(s, {})
    if KIND == 'step' and red < 99: continue
    nodes = 0
    try:
        best = dist(s)
        free = not keepsFree(s, best)
        # 最短の道の上の盤ごとに、打てる手を「近づく・変わらない・遠のく」に分ける
        g = sm = b = 0; lg = []; t = s; k = best
        while k:
            cs = [(u, can(u, k - 1)) for u in nexts(t)]; near = [u for u, ok in cs if ok]
            lg.append(len(cs)); g += len(near)
            for u, ok in cs:
                if not ok:
                    if can(u, k): sm += 1
                    else: b += 1
            t = R.choice(sorted(near)); k -= 1
    except Cap: capped += 1; continue
    memo = {}
    if KIND == 'deep' and any(play(s, 2, memo) == best for _ in range(8)): continue
    opts.append(best); covers.append(best - cover(s)); needUp.append(red > best); needFree.append(free); legal += lg; good += g; same += sm; bad += b
    for u, (r, keep, h) in nexts(s).items():  # 逆にたどれるか。続けて同じ端を動かすと1手にまとまるか
        assert s in nexts(u); checked += 1
        moved = min(keep, h) * M + max(keep, h)
        assert all(v == s or v in nexts(s) for v, (r2, keep2, _) in nexts(u).items() if r2 == moved and keep2 == keep)
    for k in over:
        for _ in range(6):
            m = play(s, k, memo); over[k].append(999 if m is None else m - best); lucky[k].append(m == best)
    for _ in range(3):  # 1手先だけ見て進め、最短の2倍まで進んで駄目なら最初から。5回のうちいちばん短い回
        runs = [play(s, 1, memo, 2 * best + 1) for _ in range(5)]
        done = [m for m in runs if m is not None]; retryBest.append(min(done) - best if done else 999)
        retryTotal.append(sum(2 * best + 1 if m is None else m for m in runs) - best)
tot = good + same + bad
print(f'## 穴{M} 空き{E} ロープ{N} {KIND}: {COUNT}問（作った盤 {made}、打ち切り {capped}）')
print(f'最短手数 中央{median(opts)} 1割{q(opts,.1)} 9割{q(opts,.9)} 最大{max(opts)} / 動かす必要のあるロープの数との差 中央{median(covers)} 9割{q(covers,.9)}')
print(f'どの最短の解き方にも、重なりが減らない手が入る {pct(needUp)} / どの最短の解き方でも、ほどけているロープを動かす {pct(needFree)}')
print(f'打てる手 中央{median(legal)} 1割{q(legal,.1)} 9割{q(legal,.9)} / 近づく {100*good/tot:.0f}% 変わらない {100*same/tot:.0f}% 遠のく {100*bad/tot:.0f}%')
for k in over: print(f'{"でたらめ" if k==0 else str(k)+"手先まで読む"}: 余分な手 中央{median(over[k])} 1割{q(over[k],.1)} 9割{q(over[k],.9)} / 最短ちょうど {pct(lucky[k])} / 60手で解けず {pct([o == 999 for o in over[k]])}')
print(f'5回やり直してよい回を採る: 最後の道だけの余分 中央{median(retryBest)} 最短ちょうど {pct([x==0 for x in retryBest])} / 全部の手の余分 中央{median(retryTotal)}')
print(f'逆にたどれる・同じ端の続けての移動は1手と同じ盤: {checked}手で例外なし')
