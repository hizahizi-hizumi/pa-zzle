#!/usr/bin/env python3
"""スリザーリンク（アプリの表示名はループパズル、ゲーム ID loop-puzzle）の「図鑑と問題の特徴」の観点の調査コード。

図鑑の問題の特徴（GAME-009「問題の特徴」。始めたときの盤面で分かるもの）の案を比べるために書いた。
標準ライブラリだけを使い、乱数の seed を固定する。製品のコードではない（`.claude/rules/research-artifacts.md`）。
問題の生成・分析・分類は loop_puzzle_difficulty.py の案C を import して使い、定義は変えない。

盤面は文字列の行で表す。'.' は数字なし、'0'〜'3' は数字。

コマンド:
  pool      難易度の観点の生成の流れ（candidate → generate → analyze → classify）を番号順に見て、各レベル n 問ためる（途中から再開できる）
  measure   ためた問題で、特徴の案ごとに3つの計測（分かれ方・重なり・写し）と幅の比較を出す
  expected  採る特徴（盤面と 3 の数）と別案（0 の数）の値を、難易度の期待値の盤面と端の形について、移植の期待値へ書き出す

再現（<F> はこのファイル。jsonl は一時の場所に置く。2プロセス）:
  python3 <F> pool --out z.jsonl --n 500 --deadline 580     # 「done」が出るまで繰り返す
  python3 <F> measure --inp z.jsonl
  python3 <F> expected --out <F のディレクトリ>/loop_puzzle_zukan.expected.json
"""
from __future__ import annotations

import argparse
import json
import multiprocessing
import os
import random
import statistics
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import loop_puzzle_difficulty as D  # noqa: E402

LEVELS = (1, 2, 3, 4, 5)
# GAME-009 の絞り込みの実装（frontend/src/features/zukan/zukan-filter.ts）と同じ:
# 1レベルの値が8種類以下なら値ごと、9種類以上で幅があれば floor(値 / 幅) でまとめる。
MAX_EXACT = 8
SIDES = ((0, 1), (1, 0), (0, -1), (-1, 0))


# --- 始めたときの盤面で分かる特徴（解かないと分からない量は入れない） ---


def groups(cells, steps):
    """steps の向きにつながるまとまりの大きさの一覧"""
    left, out = set(cells), []
    while left:
        st, n = [left.pop()], 0
        while st:
            r, c = st.pop()
            n += 1
            for dr, dc in steps:
                p = r + dr, c + dc
                if p in left:
                    left.remove(p)
                    st.append(p)
        out.append(n)
    return out


def zukan_features(rows):
    H, W = len(rows), len(rows[0])
    at = {(r, c): rows[r][c] for r in range(H) for c in range(W)}
    of = lambda ch: [p for p, v in at.items() if v == ch]
    blank, clue = of('.'), [p for p, v in at.items() if v != '.']
    three = set(of('3'))
    corners = [(0, 0), (0, W - 1), (H - 1, 0), (H - 1, W - 1)]
    pair = lambda a, b, steps: sum((r + dr, c + dc) in b for r, c in a for dr, dc in steps)
    return {
        'board': (H, W),
        'clues': len(clue),                                    # 数字
        'n0': len(of('0')), 'n1': len(of('1')), 'n2': len(of('2')), 'n3': len(three),
        'sum': sum(int(at[p]) for p in clue),                  # 数字の合計
        'pair33': pair(three, three, ((0, 1), (1, 0), (1, 1), (1, -1))),  # 隣り合うか斜めに並ぶ 3 の組
        'pair03': pair(of('0'), three, SIDES + ((1, 1), (1, -1), (-1, 1), (-1, -1))),  # 0 と 3 が隣か斜め
        'corner': sum(at[p] != '.' for p in corners),          # 盤の四隅にある数字
        'edge': sum(r in (0, H - 1) or c in (0, W - 1) for r, c in clue),  # 盤の端のマスにある数字
        'gap': max(groups(blank, SIDES), default=0),           # 数字の無いマスの、縦横に続く最も大きいまとまり
        'lines': sum(set(x) == {'.'} for x in list(rows) + list(zip(*rows))),  # 数字が1つも無い行と列
    }


FEATS = ('board', 'clues', 'n0', 'n1', 'n2', 'n3', 'sum', 'pair33', 'pair03', 'corner', 'edge', 'gap', 'lines')
PICK = ('n0', 'n3', 'clues', 'n1', 'n2', 'pair33', 'gap', 'edge')  # 幅を比べる特徴

# 難易度の観点の読みの量。手詰まりの回数と先読みの回数が主（資料 §3・§11 で採点と図鑑に渡した量）
READS = {n: D.FEATS[n] for n in ('stalls', 'nG', 'depth', 'nP', 'nR', 'narrow', 'first')}
READS['rounds'] = lambda f: f['rounds']
READS['length'] = lambda f: f['length']


def scalar(z, k):
    """順位相関のために、盤面はマスの数で並べる"""
    return z[k][0] * z[k][1] if k == 'board' else z[k]


# --- 問題をためる --------------------------------------------------------


def pool_job(job):
    lv, i = job
    d = D.survey_job(D.candidate(lv, i))
    lab = D.classify(d['f']) if d['why'] == 'ok' else d['why']
    out = {'lv': lv, 'i': i, 'c': lab}
    if lab == lv:
        out.update(rows=d['rows'], f=d['f'])
    return out


def read(paths):
    """(レベルごとの問題, レベルごとの見た候補の数)。回転・反転で同じ盤面は1つにする"""
    by, seen, keys = {k: [] for k in LEVELS}, dict.fromkeys(LEVELS, 0), set()
    for d in D.read(paths):
        seen[d['lv']] = max(seen[d['lv']], d['i'] + 1)
        if d['c'] != d['lv']:
            continue
        r = d['rows']
        key = min(tuple(x) for x in (r, r[::-1], [y[::-1] for y in r], [y[::-1] for y in r[::-1]]))
        if key not in keys:
            keys.add(key)
            by[d['lv']].append(d)
    return by, seen


def cmd_pool(a):
    t0 = time.time()
    by, seen = read([a.out]) if os.path.exists(a.out) else ({k: [] for k in LEVELS}, dict.fromkeys(LEVELS, 0))
    got = {k: len(v) for k, v in by.items()}
    with open(a.out, 'a') as o:
        for lv in LEVELS:
            if got[lv] >= a.n:
                continue
            with multiprocessing.Pool(a.jobs) as p:
                for d in p.imap(pool_job, ((lv, i) for i in range(seen[lv], 10 ** 6)), 1):
                    o.write(json.dumps(d, ensure_ascii=False) + '\n')
                    got[lv] += d['c'] == lv
                    seen[lv] += 1
                    if got[lv] >= a.n or time.time() - t0 > a.deadline:
                        break
                p.terminate()
            if time.time() - t0 > a.deadline:
                break
    print('done' if all(got[k] >= a.n for k in LEVELS) else 'part', 'got', got, 'seen', seen, flush=True)


# --- 計測 ----------------------------------------------------------------


def options(values, width):
    """zukan-filter.ts の listCountOptions と同じまとめ方。(最小, 最大, 件数)"""
    distinct = sorted(set(values))
    if len(distinct) <= MAX_EXACT or not width:
        return [(v, v, values.count(v)) for v in distinct]
    g = {}
    for v in values:
        g.setdefault(v // width, []).append(v)
    return [(min(x), max(x), len(x)) for _, x in sorted(g.items())]


def show(opts):
    return ' '.join((f'{a}' if a == b else f'{a}〜{b}') + f':{n}' for a, b, n in opts)


def ci(xs, ys, rng, reps=500):
    n, out = len(xs), []
    for _ in range(reps):
        k = [rng.randrange(n) for _ in range(n)]
        v = D.rank_corr([xs[i] for i in k], [ys[i] for i in k])
        if v == v:
            out.append(v)
    out.sort()
    return (out[int(.025 * len(out))], out[int(.975 * len(out)) - 1]) if out else (float('nan'),) * 2


def cmd_measure(a):
    by, seen = read(a.inp)
    for k in LEVELS:
        by[k] = by[k][:a.n]
        for d in by[k]:
            d['z'] = zukan_features(d['rows'])
    print('問題', {k: len(v) for k, v in by.items()}, '見た候補', seen)
    Z = lambda v, k: [scalar(d['z'], k) for d in v]
    Y = lambda v, r: [READS[r](d['f']) for d in v]
    al = [d for k in LEVELS for d in by[k]]
    corr = lambda x, y: '%.2f' % D.rank_corr(x, y)

    print('\n§1 レベルの中の値の種類・最も多い値の割合・10/50/90（盤面は値ごとの件数）')
    for k in FEATS:
        out = []
        for lv in LEVELS:
            vs = [d['z'][k] for d in by[lv]]
            top = max(map(vs.count, set(vs))) / len(vs)
            tail = ' '.join(f'{h}行×{w}列:{vs.count((h, w))}' for h, w in sorted(set(vs))) if k == 'board' else \
                D.q(vs, fmt='%d') + f' ({min(vs)}〜{max(vs)})'
            out.append(f'L{lv} {len(set(vs))}種 {top:.0%} {tail}')
        print(f'- {k}: ' + ' | '.join(out))

    print('\n§2 特徴どうしの順位相関（L1/L2/L3/L4/L5）')
    for i, k in enumerate(FEATS):
        for m in FEATS[i + 1:]:
            print(f'- {k} × {m}: ' + ' '.join(corr(Z(by[lv], k), Z(by[lv], m)) for lv in LEVELS))

    print('\n§3 難易度との順位相関。レベル（全体）と、レベルの中の読みの量（L1/L2/L3/L4/L5。量が1種類なら nan）')
    for k in FEATS:
        print(f'- {k}: レベル {corr(Z(al, k), [d["lv"] for d in al])} | ' +
              ' | '.join(f'{r} ' + ' '.join(corr(Z(by[lv], k), Y(by[lv], r)) for lv in LEVELS) for r in READS))

    print('\n§3b 読みの量との順位相関の 95% 区間（ブートストラップ500回）')
    rng = random.Random(20261223)
    for k in ('board',) + PICK:
        out = []
        for r in ('stalls', 'nG', 'depth'):
            for lv in LEVELS:
                x, y = Z(by[lv], k), Y(by[lv], r)
                if len(set(y)) > 1:
                    out.append(f'L{lv} {r} {corr(x, y)}［%.2f, %.2f］' % ci(x, y, rng))
        print(f'- {k}: ' + ' '.join(out))

    print('\n§3c 同じ盤面の大きさの中だけでの、手詰まりの回数・先読みの回数との順位相関')
    for k in PICK:
        out = []
        for lv in LEVELS:
            for b in sorted({d['z']['board'] for d in by[lv]}):
                v = [d for d in by[lv] if d['z']['board'] == b]
                out.append(f'L{lv} {b[0]}行×{b[1]}列 {corr(Z(v, k), Y(v, "stalls"))}/{corr(Z(v, k), Y(v, "nG"))}')
        print(f'- {k}: ' + ' | '.join(out))

    print('\n§4 まとめる幅。実際の問題での選択肢の数 / 最多の割合 / 最少の件数')
    for k in PICK:
        for w in (0, 2, 3, 4, 5):
            out = []
            for lv in LEVELS:
                o = options([d['z'][k] for d in by[lv]], w)
                n = [x[2] for x in o]
                out.append(f'L{lv} {len(o)}個 {max(n) / sum(n):.0%} {min(n)}')
            print(f'- {k} 幅{w or "なし"}: ' + ' | '.join(out))
        for w in (2, 3):
            print(f'    幅{w} の選択肢: ' + ' | '.join(f'L{lv} ' + show(options([d['z'][k] for d in by[lv]], w)) for lv in LEVELS))

    print('\n§4b 件数を変えて抜き出したとき（復元なし。N=100・300 を200回）の選択肢の数 / 最多の割合の中央値')
    rng = random.Random(20261224)
    for k in PICK[:3]:
        for w in (2, 3):
            for N in (100, 300):
                out = []
                for lv in LEVELS:
                    vs = [d['z'][k] for d in by[lv]]
                    os_ = [options(rng.sample(vs, min(N, len(vs))), w) for _ in range(200)]
                    out.append(f'L{lv} {statistics.median(len(o) for o in os_):g}個 '
                               f'{statistics.median(max(x[2] for x in o) / sum(x[2] for x in o) for o in os_):.0%}')
                print(f'- {k} 幅{w} N={N}: ' + ' | '.join(out))

    print('\n§5 選択肢ごとの読みの量の中央値（件数: 手詰まり/先読み/入口）')
    for k in ('board', 'n0', 'n3'):
        for lv in LEVELS:
            out = []
            vs = [d['z'][k] for d in by[lv]]
            for lo, hi, n in options(vs, 0 if k == 'board' else 2):
                v = [d for d in by[lv] if lo <= d['z'][k] <= hi]
                med = [statistics.median(Y(v, r)) for r in ('stalls', 'nG', 'first')]
                out.append(f'{lo}〜{hi} {n}問 {med[0]:g}/{med[1]:g}/{med[2]:.2f}')
            print(f'- {k} L{lv}: ' + ' | '.join(out))

    print('\n§6 0 の数と 3 の数を組で選んだとき、選択肢（幅2）の組のうち問題がある組と、組ごとの件数')
    for lv in LEVELS:
        v = by[lv]
        o0, o3 = options([d['z']['n0'] for d in v], 2), options([d['z']['n3'] for d in v], 2)
        n = [sum(a0 <= d['z']['n0'] <= b0 and a3 <= d['z']['n3'] <= b3 for d in v) for a0, b0, _ in o0 for a3, b3, _ in o3]
        full = sorted(x for x in n if x)
        print(f'- L{lv}: {len(full)}/{len(n)}組、件数の中央値 {statistics.median(full):g}、最多 {max(full)}')

    print('\n§7 0 の多い盤を問題集から外したとき（仮の2通り。外す規則は問題供給の観点で決める）の、採る特徴の分布と読みの量との相関')
    eight = SIDES + ((1, 1), (1, -1), (-1, 1), (-1, -1))
    zeros = lambda d: {(r, c) for r, x in enumerate(d['rows']) for c, y in enumerate(x) if y == '0'}
    for name, ok in (('0 が縦横斜めに3つ以上続く盤を外す', lambda d: max(groups(zeros(d), eight), default=0) < 3),
                     ('0 が数字の4分の1を超える盤を外す', lambda d: d['z']['n0'] * 4 <= d['z']['clues'])):
        for lv in LEVELS:
            v = [d for d in by[lv] if ok(d)]
            out = []
            for k in ('n0', 'n3'):
                o = options([d['z'][k] for d in v], 2)
                out.append(f'{k} {len(o)}個 最多{max(x[2] for x in o) / len(v):.0%} 手詰まり{corr(Z(v, k), Y(v, "stalls"))} 先読み{corr(Z(v, k), Y(v, "nG"))}')
            print(f'- {name} L{lv} 残り{len(v)}/{len(by[lv])}: ' + ' | '.join(out) + f' | n0×n3 {corr(Z(v, "n0"), Z(v, "n3"))}')



# --- 移植の期待値 --------------------------------------------------------


EDGE = (('1×1 の 0', ['0']), ('数字なし', ['...', '...', '...']), ('0〜3 が1つずつの横長', ['0.1', '2.3']))
MEANING = {'board': '[行の数, 列の数]', 'n0': '0 の数字の数（別案。採る特徴ではない）', 'n3': '3 の数字の数', 'clues': '数字の数（0 も数える）'}


def cmd_expected(a):
    with open(os.path.join(HERE, 'loop_puzzle_difficulty.expected.json')) as fh:
        src = [(f"seed {c['seed']}", c['rows']) for c in json.load(fh)['cases'] if c.get('rows')]
    keep = a.pick.split(',')
    cases = []
    for name, rows in src + list(EDGE):
        z = zukan_features(rows)
        cases.append({'source': name, 'rows': rows, 'features': {k: z[k] for k in keep}})
    head = {'generator': 'loop_puzzle_zukan.py zukan_features', 'source': 'loop_puzzle_difficulty.expected.json の盤面と、端の形',
            'features': {k: MEANING[k] for k in keep}}
    with open(a.out, 'w') as fh:
        fh.write(json.dumps(head, ensure_ascii=False)[:-1] + ',\n"cases": [\n')
        fh.write(',\n'.join(json.dumps(c, ensure_ascii=False) for c in cases) + '\n]}\n')
    print(len(cases), '件')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    c = sp.add_parser('pool')
    c.add_argument('--out', required=True)
    c.add_argument('--n', type=int, default=500)
    c.add_argument('--jobs', type=int, default=2)
    c.add_argument('--deadline', type=float, default=580)
    c = sp.add_parser('measure')
    c.add_argument('--inp', nargs='+', required=True)
    c.add_argument('--n', type=int, default=500)
    c = sp.add_parser('expected')
    c.add_argument('--out', required=True)
    c.add_argument('--pick', default='board,n3,n0')
    args = ap.parse_args()
    {'pool': cmd_pool, 'measure': cmd_measure, 'expected': cmd_expected}[args.cmd](args)
