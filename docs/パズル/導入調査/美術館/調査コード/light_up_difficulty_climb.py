#!/usr/bin/env python3
"""美術館の天井（検査 D2）の確かめ: 10×10 などで、盤面を少しずつ変えて読みの重い問題をどこまで作れるか。

`light_up_difficulty.py` の読むモデルと同じものを使う。標準ライブラリだけ、seed 固定。

1歩: 白いマスを1つ黒に（または黒を白に）変え、解（電球の置き方）を直し、数字を付け直してから、
読むモデル（連鎖の先読みは深さ max_chain まで）で解ける間だけ数字を外す。点が下がらなければ受け入れる。
点 = 3 × 連鎖の先読みの手詰まり + 2 × 照らしの先読みの手詰まり + 数字の先読みの手詰まり
     + 一か所の気づき（1〜2マスだけ決まる先読みの手詰まり）。
"""
from __future__ import annotations

import argparse
import json
import os
import random
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import light_up_difficulty as m  # noqa: E402


def score(f):
    if f['status'] != 'solved':
        return -1
    return 3 * f['n_chain'] + 2 * f['n_l0'] + f['n_k0'] + f['sharp_la']


def rebuild(g, rng, keep_numbered, max_chain):
    """g: 黒 '#' と白 '.' の格子（数字は付け直す）。keep_numbered: 数字を付ける黒の位置の集合（新しい黒は半分の確率で入れる）。"""
    H, W = len(g), len(g[0])
    rows = [''.join('#' if ch != '.' else '.' for ch in r) for r in g]
    bd = m.Board(rows)
    if bd.n == 0:
        return None
    order = list(range(bd.n))
    rng.shuffle(order)
    B = L = 0
    for i in order:
        if not (L >> i) & 1:
            B |= 1 << i
            L |= bd.sight[i]
    gg = [list(r) for r in rows]
    nums = []
    for r in range(H):
        for c in range(W):
            if gg[r][c] == '#':
                k = 0
                for dr, dc in m.DIRS:
                    rr, cc = r + dr, c + dc
                    if (rr, cc) in bd.idx and (B >> bd.idx[(rr, cc)]) & 1:
                        k += 1
                gg[r][c] = str(k)
                nums.append((r, c))
    if m.human_solve(m.Board([''.join(x) for x in gg]), max_chain=max_chain)['status'] != 'solved':
        return None
    # 数字を外す: 前の盤面で数字の無かった黒を先に試し、次に残りを無作為に
    first = [p for p in nums if p not in keep_numbered]
    rest = [p for p in nums if p in keep_numbered]
    rng.shuffle(first)
    rng.shuffle(rest)
    for r, c in first + rest:
        old = gg[r][c]
        gg[r][c] = '#'
        if m.human_solve(m.Board([''.join(x) for x in gg]), max_chain=max_chain)['status'] != 'solved':
            gg[r][c] = old
    return [''.join(x) for x in gg]


def climb(H, W, density, seed, steps, max_chain, sym):
    rng = random.Random(seed)
    cur = None
    while cur is None:
        cur, _ = m.generate(H, W, density, sym, 0.0, 'human', rng.randrange(10 ** 9), max_chain=max_chain)
    fcur = m.features(cur, max_chain=max_chain)
    s = score(fcur)
    hist = [s]
    for step in range(steps):
        g = [list(r) for r in cur]
        r, c = rng.randrange(H), rng.randrange(W)
        cells = [(r, c)] + ([(H - 1 - r, W - 1 - c)] if sym else [])
        to_black = g[r][c] == '.'
        for rr, cc in cells:
            g[rr][cc] = '#' if to_black else '.'
        keep = {(rr, cc) for rr in range(H) for cc in range(W) if cur[rr][cc].isdigit()}
        nxt = rebuild(g, rng, keep, max_chain)
        if nxt is None:
            continue
        fn = m.features(nxt, max_chain=max_chain)
        if not fn['unique']:
            continue
        sn = score(fn)
        if sn >= s:
            cur, fcur, s = nxt, fn, sn
        hist.append(s)
    return cur, fcur, hist


def worker(args):
    H, W, density, seed, steps, max_chain, sym = args
    t0 = time.time()
    rows, f, hist = climb(H, W, density, seed, steps, max_chain, sym)
    f = {k: v for k, v in f.items() if k != 'stalls'} | {'stalls': f['stalls']}
    return {'H': H, 'W': W, 'density': density, 'seed': seed, 'steps': steps, 'max_chain': max_chain, 'sym': sym,
            'rows': rows, 'score': score(f), 'f': f, 'time': time.time() - t0,
            'hist': hist[:: max(1, len(hist) // 20)]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--size', default='10x10')
    ap.add_argument('--runs', type=int, default=8)
    ap.add_argument('--steps', type=int, default=300)
    ap.add_argument('--max-chain', type=int, default=3)
    ap.add_argument('--procs', type=int, default=4)
    ap.add_argument('--sym', type=int, default=0)
    ap.add_argument('--seed0', type=int, default=0)
    a = ap.parse_args()
    H, W = map(int, a.size.split('x'))
    from multiprocessing import Pool
    jobs = [(H, W, (0.15, 0.2, 0.25, 0.3)[i % 4], a.seed0 + i, a.steps, a.max_chain, bool(a.sym)) for i in range(a.runs)]
    with Pool(a.procs) as pool, open(a.out, 'a') as fh:
        for rec in pool.imap_unordered(worker, jobs):
            fh.write(json.dumps(rec) + '\n')
            fh.flush()
            f = rec['f']
            print(rec['seed'], rec['density'], 'score', rec['score'], 'k0', f['n_k0'], 'l0', f['n_l0'],
                  'chain', f['n_chain'], 'depth', f['max_depth'], 'sharp', f['sharp_la'], 'clues', f['clues'],
                  'blacks', f['blacks'], 'first_fix %.2f' % f['first_fix'], 't %.0fs' % rec['time'])
            print('\n'.join(rec['rows']))


if __name__ == '__main__':
    main()
