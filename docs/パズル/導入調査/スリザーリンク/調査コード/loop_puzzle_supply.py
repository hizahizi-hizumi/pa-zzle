#!/usr/bin/env python3
"""スリザーリンク（アプリの表示名はループパズル、ゲーム ID loop-puzzle）の問題供給の観点の調査コード。

標準ライブラリだけを使い、seed を固定する。製品のコードではない（`.claude/rules/research-artifacts.md`）。
生成・特徴・分類は `loop_puzzle_difficulty.py`（同じディレクトリ）を import して使い、定義は変えていない。

足したもの:
  shape(rows, sol)      輪の形と 0 の並びの特徴
  Picker                採るときの規則（候補番号の順に見て、採るか、外す理由を返す）
  count_loops(rows)     答えの数を、読みを使わずに数える（点を1つずつ見る動的計画法。時間の上限が盤の広さで決まる）

再現（<F> はこのファイル、<R> はリポジトリのルート。jsonl は一時の場所に置く。2プロセス）:
  timeout 590 python3 <F> pool --out pool.jsonl --deadline 570 --target 1:650,2:650,3:600,4:600,5:600   # 終わるまで繰り返す
  python3 <F> stats --inp pool.jsonl            # 広さごとの一意の割合・収率・時間
  python3 <F> near --inp pool.jsonl [--picked]  # 近い問題（輪・数字）。--picked は規則をかけて採った後
  python3 <F> looks --inp pool.jsonl            # 輪の形・0 の並びの分布と、規則ごとに外れる数
  python3 <F> rules --inp pool.jsonl --n 500    # 規則をかけて各レベル N 問を採る。収率・分布・並び・大きさ
  python3 <F> unique --inp pool.jsonl           # 全問の答えの数を count_loops で確かめる
  python3 <F> dpcheck                           # count_loops の正しさ（輪の総数・無作為の盤で数え上げと比べる）
  python3 <F> show --inp pool.jsonl --level 5 --key zero_group --n 4   # 極端な盤を並べて見る
  python3 <F> newprob ／ poolsize --games-dir <R>/frontend/src/games
  python3 <F> expected --inp pool.jsonl --out <F のディレクトリ>/loop_puzzle_supply.expected.json
"""
from __future__ import annotations

import argparse
import gzip
import json
import multiprocessing
import os
import random
import sys
import time

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import loop_puzzle_difficulty as M  # noqa: E402

LEVELS = (1, 2, 3, 4, 5)
N8 = [(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b]


def q(x, ps=(.1, .5, .9), nd=2):
    x = sorted(x)
    return '/'.join(f'{round(x[min(len(x) - 1, int(p * len(x)))], nd):g}' for p in ps) if x else '-'


# --- 集める ---------------------------------------------------------------


def job(a):
    level, i = a
    t = time.process_time()
    d = M.generate(*M.candidate(level, i))
    t1 = time.process_time()
    d.update(level=level, i=i, t_gen=round(t1 - t, 4))
    if d['why'] == 'ok':
        d['f'] = M.analyze(d['rows'])
        d['cls'] = M.classify(d['f'])
        d['t_an'] = round(time.process_time() - t1, 4)
    return d


def cmd_pool(a):
    """候補番号の順に全部の候補を書き出す。途中から再開できる。並列の数や止めた位置で中身は変わらない"""
    t0, target = time.time(), {int(x.split(':')[0]): int(x.split(':')[1]) for x in a.target.split(',')}
    done, got = dict.fromkeys(LEVELS, 0), dict.fromkeys(LEVELS, 0)
    if os.path.exists(a.out):
        for s in open(a.out):
            d = json.loads(s)
            assert d['i'] == done[d['level']]
            done[d['level']] += 1
            got[d['level']] += d.get('cls') == d['level']
    with open(a.out, 'a') as fo:
        for lv, n in target.items():
            if got[lv] >= n:
                continue
            with multiprocessing.Pool(2) as p:
                for d in p.imap(job, ((lv, i) for i in range(done[lv], done[lv] + 50000))):
                    fo.write(json.dumps(d, ensure_ascii=False) + '\n')
                    fo.flush()
                    got[lv] += d.get('cls') == lv
                    if got[lv] >= n or time.time() - t0 > a.deadline:
                        break
            print(lv, got[lv], round(time.time() - t0), flush=True)
            if time.time() - t0 > a.deadline:
                sys.exit(1)


def read(path):
    """{レベル: 候補の一覧（候補番号の順）}"""
    R = {k: [] for k in LEVELS}
    for s in open(path):
        if s.endswith('\n'):
            d = json.loads(s)
            R[d['level']].append(d)
    return R


def hits(R):
    return {k: [d for d in v if d.get('cls') == k] for k, v in R.items()}


def cmd_stats(a):
    R = read(a.inp)
    print('レベルの流れ: 候補・一意（数字を全部付けて、そのレベルの読みで解ける）・当たり・候補/問・CPU秒/問・候補の時間 平均/p95(ms)')
    size = {}
    for k, v in R.items():
        if not v:
            continue
        ok, h = [d for d in v if d['why'] == 'ok'], [d for d in v if d.get('cls') == k]
        T = [d['t_gen'] + d.get('t_an', 0) for d in v]
        print(f"L{k} {len(v)} {len(ok) / len(v):.2f} {len(h)} {len(v) / len(h):.2f} {sum(T) / len(h):.2f} "
              f"{1000 * sum(T) / len(T):.0f}/{1000 * sorted(T)[int(.95 * len(T))]:.0f} 合計CPU {sum(T):.0f}秒"
              f" 分類 { {c: sum(str(d['cls']) == c for d in ok) for c in sorted({str(d['cls']) for d in ok})} }")
        for d in v:
            size.setdefault((k, d['W'], d['H']), []).append(d)
    print('広さごと: 候補・一意・当たり・候補/問・CPU秒/問・候補の時間 平均(ms)')
    for (k, W, H), v in size.items():
        ok, n = sum(d['why'] == 'ok' for d in v), sum(d.get('cls') == k for d in v)
        T = sum(d['t_gen'] + d.get('t_an', 0) for d in v)
        print(f'L{k} {W}x{H} {len(v)} {ok / len(v):.2f} {n} {len(v) / max(n, 1):.2f} {T / max(n, 1):.2f} {1000 * T / len(v):.0f}')
    print('答えが1つの割合（読みを使わずに数える。数字を全部付けた盤。rejected も含む各広さ120候補）')
    for (k, W, H), v in size.items():
        n = u = 0
        for d in v[:360]:
            if n >= 120:
                break
            full = full_rows(d)
            if full:
                n += 1
                u += count_loops(full)[0] == 1
        print(f'L{k} {W}x{H} {u}/{n}')


def full_rows(d):
    """候補の輪に数字を全部付けた盤（4 が入る輪は None）"""
    W, H = d['W'], d['H']
    ins = M.region(M.Geo(W, H), random.Random(d['seed']), d['dens'])
    n = [[sum(((r, c) in ins) != (x in ins) for x in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)))
          for c in range(W)] for r in range(H)]
    return None if max(map(max, n)) > 3 else [''.join(map(str, r)) for r in n]


# --- 輪の形と 0 の並び ------------------------------------------------------


def inside(rows, sol):
    """輪の内側のマスの 0/1 の表"""
    H, W = len(rows), len(rows[0])
    g, L, out = M.Geo(W, H), int(sol, 16), []
    for r in range(H):
        v, row = 0, []
        for c in range(W):
            v ^= L >> g.CE[r * W + c][3] & 1
            row.append(v)
        out.append(row)
    return out


def group(cells):
    """縦・横・斜めにつながったマスの、いちばん大きい固まり"""
    best, left = 0, set(cells)
    while left:
        st, n = [left.pop()], 0
        while st:
            r, c = st.pop()
            n += 1
            for a, b in N8:
                if (r + a, c + b) in left:
                    left.discard((r + a, c + b))
                    st.append((r + a, c + b))
        best = max(best, n)
    return best


def shape(rows, sol):
    H, W = len(rows), len(rows[0])
    I, g, L = inside(rows, sol), M.Geo(W, H), int(sol, 16)
    at = lambda r, c: I[r][c] if 0 <= r < H and 0 <= c < W else 0
    cells = [(r, c) for r in range(H) for c in range(W)]
    ins, n = [x for x in cells if at(*x)], L.bit_count()
    pts = turns = 0
    for m in g.PM:
        x = list(M.bits(L & m))
        if x:
            pts += 1
            turns += (x[0] < W * (H + 1)) != (x[1] < W * (H + 1))
    run = 0
    for lines in ([[at(r - 1, c) != at(r, c) for c in range(W)] for r in range(H + 1)],
                  [[at(r, c - 1) != at(r, c) for r in range(H)] for c in range(W + 1)]):
        for ln in lines:
            k = 0
            for v in ln:
                k = k + 1 if v else 0
                run = max(run, k)
    near = lambda r, c: at(r - 1, c) + at(r + 1, c) + at(r, c - 1) + at(r, c + 1)
    thick = lambda r, c: any(at(r + a, c) and at(r, c + b) and at(r + a, c + b) for a in (-1, 1) for b in (-1, 1))
    rr, cc = [r for r, _ in ins], [c for _, c in ins]
    zero = [x for x in cells if rows[x[0]][x[1]] == '0']
    dig = [sum(r.count(d) for r in rows) for d in '0123']
    blank, h = 0, [0] * W
    for r in range(H):
        h = [h[c] + 1 if rows[r][c] == '.' else 0 for c in range(W)]
        blank = max(blank, max((min(h[c:e + 1]) * (e - c + 1) for c in range(W) for e in range(c, W)), default=0))
    return {
        'inside': len(ins) / len(cells),                          # 輪が囲むマスの割合
        'turns': turns / n,                                       # 曲がりの数 ÷ 線の長さ
        'run': run,                                               # まっすぐな辺の最長
        'points': pts / len(g.PM),                                # 輪が通る点の割合
        'tips': sum(near(*x) == 1 for x in ins) / len(ins),       # 囲んだマスのうち、枝の先（隣が1つ）の割合
        'thin': sum(not thick(*x) for x in ins) / len(ins),       # 囲んだマスのうち、2×2 の固まりに入らない（1マス幅の）割合
        'margin': max(min(rr), H - 1 - max(rr), min(cc), W - 1 - max(cc)),  # 盤の端から輪までの空いた列（段）の最大
        'zeros': len(zero), 'zero_share': len(zero) / sum(dig),
        'zero_group': group(zero),                                # 0 の最大の固まり（斜めも隣とみなす）
        'zero_square': sum(all((r + a, c + b) in zero for a in (0, 1) for b in (0, 1)) for r, c in cells),  # 0 だけの 2×2
        'top_digit': max(dig) / sum(dig),                         # いちばん多い数字の割合
        'blank': blank / len(cells),                              # 数字の無い長方形の最大の面積 ÷ マスの数
    }


# --- 近い問題と採るときの規則 -------------------------------------------------


def turns_of(W, H):
    """左右反転・上下反転・180度回転（広さがどれも縦長なので、90度の回転は同じ広さにならない）のマスの並べ替え"""
    return [[r2 * W + c2 for r in range(H) for c in range(W)
             for r2, c2 in [((H - 1 - r) if v else r, (W - 1 - c) if h else c)]] for v in (0, 1) for h in (0, 1)]


def masks(rows, sol):
    """向きごとの (囲んだマス, 数字 0〜3 のマス) のビット"""
    W, H = len(rows[0]), len(rows)
    I, s = [v for r in inside(rows, sol) for v in r], ''.join(rows)
    out = []
    for p in turns_of(W, H):
        out.append((sum(I[k] << i for i, k in enumerate(p)),
                    tuple(sum((s[k] == d) << i for i, k in enumerate(p)) for d in '0123')))
    return out


def distance(m1, m2, cells):
    """(囲むマスの違い ÷ マスの数, 同じ場所に同じ数字がある割合)。向きをそろえて最も近いもの。割合は数字の少ないほうを分母にする"""
    a, da = m1[0]
    loop = min((a ^ b).bit_count() for b, _ in m2) / cells
    n = min(sum(x.bit_count() for x in da), sum(x.bit_count() for x in m2[0][1]))
    return loop, max(sum((x & y).bit_count() for x, y in zip(da, db)) for _, db in m2) / n


# 採るときの規則の値
MARGIN = 1       # 盤の端から輪まで空いてよい段・列
ZERO_GROUP = 4   # 0 の固まりの上限（斜めも隣とみなす）
LOOP_DIFF = .1   # 同じ広さの採った問題と、囲むマスがこの割合以下しか違わなければ外す


class Picker:
    """候補番号の順に見て、採るなら None、外すなら理由を返す。採った問題は全レベルを通して覚える"""

    def __init__(self, margin=MARGIN, zero_group=ZERO_GROUP, loop_diff=LOOP_DIFF):
        self.margin, self.zero_group, self.loop_diff, self.kept = margin, zero_group, loop_diff, {}

    def __call__(self, d):
        rows, s = d['rows'], shape(d['rows'], d['sol'])
        if s['margin'] > self.margin:
            return 'margin'
        if s['zero_group'] > self.zero_group:
            return 'zero-group'
        size, m = (d['W'], d['H']), masks(rows, d['sol'])
        cells = d['W'] * d['H']
        old = self.kept.setdefault(size, [])
        if any(min((m[0][0] ^ b).bit_count() for b, _ in o) <= self.loop_diff * cells for o in old):
            return 'similar'
        old.append(m)
        return None


def cmd_near(a):
    R, S = read(a.inp), {}
    P = pick_all(R, a.n)[0] if a.picked else hits(R)
    for k, v in P.items():
        for d in v[:a.n]:
            S.setdefault((d['W'], d['H']), []).append((k, d, masks(d['rows'], d['sol'])))
    for (W, H), v in sorted(S.items()):
        cells, D, same = W * H, [], []
        best = [[1, 0] for _ in v]
        exact = loops = 0
        for i in range(len(v)):
            for j in range(i):
                x, y = distance(v[i][2], v[j][2], cells)
                exact += y == 1 and x == 0 and any(v[i][2][0][1] == t[1] for t in v[j][2])
                loops += x == 0
                D.append(x)
                same.append(y)
                for t in (i, j):
                    best[t] = [min(best[t][0], x), max(best[t][1], y)]
        print(f'{W}x{H} {len(v)}問 全部同じ {exact}組・輪が同じ {loops}組 | 任意の2問の輪の違い 最小/1/10/50% '
              f'{q(D, (0, .01, .1, .5))}、同じ数字の割合 50/99/最大 {q(same, (.5, .99, 1))} | '
              f'最も近い問題まで 輪 10/50/90 {q([b[0] for b in best])}・数字 {q([b[1] for b in best], (.5, .9, 1))} | '
              f'輪の違いが5%以下 {sum(x <= .05 for x in D)}組・10%以下 {sum(x <= .1 for x in D)}組・15%以下 {sum(x <= .15 for x in D)}組、'
              f'同じ数字が半分以上 {sum(y >= .5 for y in same)}組')


def cmd_looks(a):
    P = hits(read(a.inp))
    for k, v in P.items():
        v = v[:a.n]
        if not v:
            continue
        F = [shape(d['rows'], d['sol']) for d in v]
        print(f'L{k} {len(v)}問（最小/10/50/90/最大）')
        for key in F[0]:
            print(f'   {key:12s} {q([f[key] for f in F], (0, .1, .5, .9, 1))}')
        n = len(F)
        for name, t in {'輪が端から2列以上離れる': lambda f: f['margin'] > 1, '0の固まり5つ以上': lambda f: f['zero_group'] > 4,
                        '0の固まり4つ以上': lambda f: f['zero_group'] > 3, '0だけの2x2': lambda f: f['zero_square'],
                        '0が数字の1/3超': lambda f: f['zero_share'] > 1 / 3, '曲がりが線の0.45未満': lambda f: f['turns'] < .45,
                        '1マス幅だけの輪': lambda f: f['thin'] == 1, '1マス幅が0.2未満': lambda f: f['thin'] < .2,
                        '枝の先が1/3超': lambda f: f['tips'] > 1 / 3, '空白の長方形が0.2以上': lambda f: f['blank'] >= .2,
                        '同じ数字が半分超': lambda f: f['top_digit'] > .5}.items():
            print(f'   外れる割合 {name}: {sum(bool(t(f)) for f in F) / n:.3f}')


def record(d):
    """問題集の1問（盤面の文字列と、図鑑・採点が読みそうな小さな整数4つ）"""
    f = d['f']
    return {'w': d['W'], 'h': d['H'], 'c': ''.join(d['rows']),
            'm': [f['length'], len(f['stalls']), sum(s[0] == 'G' for s in f['stalls']), f['depth']]}


def pick_all(R, n, **kw):
    """規則をかけて各レベル n 問を採る。(採った問題, レベルごとの理由の数, 見た候補の数)"""
    p, out, why, seen = Picker(**kw), {}, {}, {}
    for k in LEVELS:
        out[k], why[k], seen[k] = [], {}, 0
        for d in R[k]:
            if len(out[k]) >= n:
                break
            seen[k] += 1
            if d.get('cls') != k:
                continue
            r = p(d)
            why[k][r or 'ok'] = why[k].get(r or 'ok', 0) + 1
            if r is None:
                out[k].append(d)
    return out, why, seen


FEATS = {'マス': lambda f: f['cells'], '線の長さ': lambda f: f['length'], '数字の割合': lambda f: f['share'],
         '入口': lambda f: f['first'], '手詰まり': lambda f: len(f['stalls']), '先読み': lambda f: M.n_stalls(f, 'G'),
         '深さ': lambda f: f['depth']}


def cmd_rules(a):
    R = read(a.inp)
    base = {k: v[:a.n] for k, v in hits(R).items()}
    for name, kw in {'輪の位置だけ': dict(zero_group=99, loop_diff=-1), '0の固まりだけ': dict(margin=99, loop_diff=-1),
                     '近い輪だけ': dict(margin=99, zero_group=99), '近い輪だけ15%': dict(margin=99, zero_group=99, loop_diff=.15),
                     '全部': {}}.items():
        out, why, seen = pick_all(R, a.n, **kw)
        print(name, {k: f"{len(out[k])}問 候補/問 {seen[k] / max(len(out[k]), 1):.2f} {why[k]}" for k in LEVELS if R[k]})
    out, why, seen = pick_all(R, a.n)
    for k in LEVELS:
        if not out[k]:
            continue
        T = sum(d['t_gen'] + d.get('t_an', 0) for d in R[k][:seen[k]])
        print(f'L{k} 採った {len(out[k])}・見た候補 {seen[k]}・CPU {T:.0f}秒（{T / len(out[k]):.2f}秒/問）')
        sizes = {}
        for d in out[k]:
            sizes[f"{d['W']}x{d['H']}"] = sizes.get(f"{d['W']}x{d['H']}", 0) + 1
        print('   広さ', sizes, '目安', {t: sum(d['target'] == t for d in out[k]) for t in M.GEN[k][1]},
              '内側', {t: sum(d['dens'] == t for d in out[k]) for t in M.DENS})
        for name, fn in FEATS.items():
            h = len(out[k]) // 2
            print(f"   {name}: 規則なし {q([fn(d['f']) for d in base[k]])} → 規則あり {q([fn(d['f']) for d in out[k]])}"
                  f"、前半 {q([fn(d['f']) for d in out[k][:h]], (.5,))}・後半 {q([fn(d['f']) for d in out[k][h:]], (.5,))}")
        s = [f"{d['W']}x{d['H']}" for d in out[k]]
        run = best = 1
        for x, y in zip(s, s[1:]):
            run = run + 1 if x == y else 1
            best = max(best, run)
        print('   同じ広さが続く最長', best)
    problems = [[record(d) for d in out[k]] for k in LEVELS]
    n = sum(map(len, problems))
    size = lambda o: (len(b := json.dumps(o, separators=(',', ':')).encode()) / 1024, len(gzip.compress(b, 9, mtime=0)) / 1024)
    f = lambda fn: '%.0f KB / gzip %.0f KB' % size([[fn(p) for p in v] for v in problems])
    print(f"大きさ {n}問: 文字列 {f(lambda p: [p['w'], p['c']])}、＋整数4つ {f(lambda p: [p['w'], p['c'], *p['m']])}、"
          f"名前つき {f(lambda p: p)}、＋答えの線 " +
          '%.0f KB / gzip %.0f KB' % size([[[d['W'], ''.join(d['rows']), d['sol'], *record(d)['m']] for d in out[k]] for k in LEVELS]) +
          '、生成条件と seed ' + '%.0f KB / gzip %.0f KB' % size([[[d['i'], *record(d)['m']] for d in out[k]] for k in LEVELS]))


# --- 答えの数を、読みを使わずに数える -------------------------------------------


def count_loops(rows, cap=2):
    """数字に合う1つの輪の数（cap まで。0 なら全部）と、同時に持った状態の最大。
    点を左上から1つずつ見て、右と下へ線を出すかを決める。状態は、下へ出ている線のつながり方（列ごとに 0 なし・1 開く・2 閉じる）、
    右へ出ている線、数字のあるマスの上の辺、輪が閉じたかの印。同じ状態はまとめて数える"""
    H, W = len(rows), len(rows[0])
    cl = [[-1 if ch == '.' else int(ch) for ch in r] for r in rows] + [[-1] * W]
    sh = 2 * (W + 1)
    top0, plugs = sh + 2, (1 << sh) - 1
    done = 1 << (top0 + W)
    cur, peak = {0: 1}, 1
    for r in range(H + 1):
        for c in range(W + 1):
            nxt = {}
            nup = cl[r - 1][c] if r and c < W else -1  # この点の右上のマス。4辺がここで決まる
            keep = c < W and r < H and cl[r][c] >= 0
            for s, k in cur.items():
                p, lf, up = s & plugs, s >> sh & 3, s >> 2 * c & 3
                tb = s >> (top0 + c) & 1 if c < W else 0
                base = p & ~(3 << 2 * c)
                rest = s & ~plugs & ~(3 << sh)
                if c < W:
                    rest &= ~(1 << (top0 + c))
                out = []  # (下へ出ている線, 右へ出る線, 完成の印)
                if s & done:
                    out.append((0, 0, 0))
                elif lf == 0 and up == 0:
                    out.append((base, 0, 0))
                    if c < W and r < H:
                        out.append((base | 1 << 2 * c, 2, 0))
                elif lf == 0 or up == 0:
                    if r < H:
                        out.append((base | (lf | up) << 2 * c, 0, 0))
                    if c < W:
                        out.append((base, lf | up, 0))
                elif lf == 1 and up == 2:  # 同じ線の両端。ほかに線が無いときだけ閉じてよい
                    if base == 0:
                        out.append((0, 0, done))
                elif lf == 2 and up == 1:
                    out.append((base, 0, 0))
                else:  # 開く・開く／閉じる・閉じる: 残る端の開く・閉じるを入れ替える
                    j, step, n = c, 1 if lf == 1 else -1, 0
                    if lf == 2:
                        j, n = c, -1
                    while True:
                        if lf == 1 or j != c:
                            v = p >> 2 * j & 3
                            n += (v == 1) - (v == 2)
                            if n == 0:
                                break
                        j += step
                    out.append((base ^ 3 << 2 * j, 0, 0))
                for b, h, fin in out:
                    if nup >= 0 and tb + (up > 0) + (p >> 2 * (c + 1) & 3 > 0) + (h > 0) != nup:
                        continue
                    t = b | h << sh | rest | fin
                    if keep and h:
                        t |= 1 << (top0 + c)
                    n = nxt.get(t, 0) + k
                    nxt[t] = min(n, cap) if cap else n
            cur = nxt
            peak = max(peak, len(cur))
    return sum(k for s, k in cur.items() if s & done), peak


def unique_job(a):
    k, rows = a
    t = time.process_time()
    n, peak = count_loops(rows)
    return k, n, peak, time.process_time() - t


def cmd_unique(a):
    P = hits(read(a.inp))
    jobs = [(k, d['rows']) for k, v in P.items() for d in v]
    t0 = time.time()
    with multiprocessing.Pool(2) as p:
        res = p.map(unique_job, jobs, 8)
    for k in LEVELS:
        x = [r for r in res if r[0] == k]
        if x:
            print(f'L{k} {len(x)}問 答えの数 { {n: sum(r[1] == n for r in x) for n in sorted({r[1] for r in x})} } 状態の最大 '
                  f'{q([r[2] for r in x], (.5, .9, 1))} CPU ミリ秒 {q([1000 * r[3] for r in x], (.5, .9, 1), 1)}')
    print(f'{len(res)}問 CPU {sum(r[3] for r in res):.1f}秒 経過 {time.time() - t0:.1f}秒')


def cmd_dpcheck(a):
    print('数字の無い n×n の盤の輪の総数（n=1〜6）', [count_loops(['.' * n] * n, 0) for n in range(1, 7)])
    rng, bad, hist = random.Random(7), 0, {}
    for _ in range(a.n):
        W, H = rng.choice([(3, 3), (4, 3), (3, 4), (4, 4), (5, 4), (5, 5), (5, 6)])
        d = {'W': W, 'H': H, 'seed': rng.random(), 'dens': rng.choice([.4, .55, .65])}
        full = full_rows(d)
        if not full:
            continue
        rows = [''.join(ch if rng.random() < .5 else '.' for ch in r) for r in full]
        if rng.random() < .2:
            r, c = rng.randrange(H), rng.randrange(W)
            rows[r] = rows[r][:c] + str(rng.randrange(4)) + rows[r][c + 1:]
        g, cl = M.parse(rows)
        x, y = M.count(g, cl, lim=5), count_loops(rows, 5)[0]
        hist[x] = hist.get(x, 0) + 1
        bad += x != y
    print(f'無作為の盤 {sum(hist.values())}: 食い違い {bad}、答えの数（5で打ち切り） {dict(sorted(hist.items()))}')
    for W, H in ((7, 9), (8, 10)):
        t = time.process_time()
        n, peak = count_loops(['.' * W] * H)
        print(f'{W}x{H} 数字なし（状態がいちばん増える盤の1つ）: 状態の最大 {peak} CPU {time.process_time() - t:.1f}秒')


def cmd_show(a):
    v = hits(read(a.inp))[a.level]
    A = sorted(((shape(d['rows'], d['sol'])[a.key], d['i'], d) for d in v), key=lambda x: (x[0], -x[1]), reverse=not a.low)[a.skip:a.skip + a.n]
    print([(round(x, 2), i) for x, i, _ in A])
    S = [[' '.join(r) + '   ' + ''.join('#' if v else '.' for v in w) for r, w in zip(d['rows'], inside(d['rows'], d['sol']))] for _, _, d in A]
    for r in range(max(map(len, S))):
        print('  |  '.join(s[r] if r < len(s) else ' ' * len(s[0]) for s in S))


def cmd_newprob(a):
    for N in (300, 500, 1000):
        print(N, {k: round((1 - 1 / N) ** k, 2) for k in (50, 100, 300, 500)})


def cmd_poolsize(a):
    for g in sorted(os.listdir(a.games_dir)):
        p = os.path.join(a.games_dir, g, 'problem', 'problem-pool.json')
        if not os.path.exists(p):
            continue
        b = open(p, 'rb').read()
        print(f'{g:16s} {len(b) / 1024:.0f} KB / gzip {len(gzip.compress(b, 9, mtime=0)) / 1024:.0f} KB', counts(json.loads(b)))


def counts(o):
    """難易度ごとの件数らしき並び（問題集の形はゲームごとに違うので、5つに分かれている最初の入れ物の長さを見る）"""
    if isinstance(o, dict):
        v = list(o.values())
        if len(v) == 5 and all(isinstance(x, (list, dict)) for x in v):
            return [len(x) for x in v]
        return next((r for x in v if (r := counts(x))), None)
    if isinstance(o, list):
        if len(o) == 5 and all(isinstance(x, list) for x in o):
            return [len(x) for x in o]
        if o and isinstance(o[0], dict):
            key = next((k for k in ('difficulty', 'level') if k in o[0]), None)
            if key:
                c = {}
                for x in o:
                    c[str(x[key])] = c.get(str(x[key]), 0) + 1
                return c
        return f'{len(o)}件' if len(o) > 5 else None
    return None


def cmd_expected(a):
    """形の特徴・採否・答えの数。採否は、並べた順に Picker へ渡したときの値"""
    P, cases, p = hits(read(a.inp)), [], Picker()
    for k in LEVELS:
        full, kept, seen, n = Picker(), [], set(), 0
        for d in P[k]:  # 採る問題3つと、外す理由ごとに最初の1つ（similar は、似ている相手も先に入れる）
            r = full(d)
            if r is None:
                kept.append(d)
                n += 1
                if n <= 3:
                    cases.append(d)
            elif r not in seen:
                seen.add(r)
                if r == 'similar':
                    size, m = (d['W'], d['H']), masks(d['rows'], d['sol'])
                    cases.append(min((x for x in kept if (x['W'], x['H']) == size and x not in cases),
                                     key=lambda x: distance(m, masks(x['rows'], x['sol']), d['W'] * d['H'])[0]))
                cases.append(d)
    a0 = cases[0]  # 左右反転した同じ問題は similar になる
    cases.append(dict(a0, rows=[r[::-1] for r in a0['rows']], sol=mirror_sol(a0)))
    out = []
    for d in cases:
        s = shape(d['rows'], d['sol'])
        out.append({'rows': d['rows'], 'sol': d['sol'], 'shape': {k: round(v, 6) for k, v in s.items()},
                    'reject': p(d), 'solutions': count_loops(d['rows'])[0]})
    many = [{'rows': r, 'solutions': count_loops(r)[0]} for r in (['.....'] * 6, ['3.3', '...', '3.3'], ['0000'] * 4)]
    json.dump({'note': 'cases は並べた順に採否を決める（similar は前に採った問題と比べる）。solutions は 2 で打ち切り',
               'rules': {'margin': MARGIN, 'zeroGroup': ZERO_GROUP, 'loopDiff': LOOP_DIFF}, 'cases': out, 'counts': many},
              open(a.out, 'w'), ensure_ascii=False, indent=1)
    print(len(out), [c['reject'] for c in out], [c['solutions'] for c in many])


def mirror_sol(d):
    """左右反転した輪の線"""
    W, H = d['W'], d['H']
    g, L, out = M.Geo(W, H), int(d['sol'], 16), 0
    for k in range(g.NC):
        r, c = divmod(k, W)
        for i, j in ((0, 0), (1, 3), (2, 2), (3, 1)):
            if L >> g.CE[k][i] & 1:
                out |= 1 << g.CE[r * W + W - 1 - c][j]
    return format(out, 'x')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(dest='cmd', required=True)
    for name, fn in (('pool', cmd_pool), ('stats', cmd_stats), ('near', cmd_near), ('looks', cmd_looks), ('rules', cmd_rules),
                     ('unique', cmd_unique), ('dpcheck', cmd_dpcheck), ('show', cmd_show), ('newprob', cmd_newprob),
                     ('poolsize', cmd_poolsize), ('expected', cmd_expected)):
        x = s.add_parser(name)
        x.set_defaults(fn=fn)
        x.add_argument('--inp')
        x.add_argument('--out')
        x.add_argument('--n', type=int, default={'dpcheck': 3000, 'show': 4}.get(name, 500))
        x.add_argument('--target', default='1:500,2:500,3:500,4:500,5:500')
        x.add_argument('--deadline', type=float, default=570)
        x.add_argument('--level', type=int, default=1)
        x.add_argument('--key', default='zero_group')
        x.add_argument('--low', action='store_true')
        x.add_argument('--picked', action='store_true')
        x.add_argument('--skip', type=int, default=0)
        x.add_argument('--games-dir')
    a = p.parse_args()
    a.fn(a)


if __name__ == '__main__':
    main()
