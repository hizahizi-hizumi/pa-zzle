#!/usr/bin/env python3
"""美術館（Light Up, ゲーム ID light-up）の問題供給の観点の調査コード。

`/add-puzzle` の調査で、各レベルの件数を、難易度の観点が採った案H の分類でそろえられるかを確かめるために書いた。
標準ライブラリだけを使い、seed を固定する。製品のコードではない（`.claude/rules/research-artifacts.md`）。
生成・特徴・分類は `light_up_difficulty.py`（同じディレクトリ）を import して使い、定義は変えていない。

コマンド:
  stats     難易度の観点の無作為の候補（survey の JSONL）を、盤面の大きさ・生成条件ごとに集計する
            （一意解の割合・1候補の時間・レベルごとの収率・件数ごとの CPU 時間の見積もり）
  pool      レベルごとの生成条件を巡回し、候補番号の順に案H で分類して、各レベル N 問を同型の重複なしで集める
            （並列。途中から再開できる。採るかどうかは候補番号の順に決めるので、並列の数や止めた位置に依らない）
  poolstats pool の出力を集計する（件数・候補の数・時間・盤面の大きさ・特徴の分布・JSON と gzip の大きさ）
  poolextra pool の出力の追加の集計（レベルの流れの中の盤面の大きさごとの収率・ほかのレベルへの分かれ方・分析し直す時間）
  newprob   ランダム出題で k 回遊んだ後、次の1問が遊んでいない問題である確率（導出）
  poolsize  既存ゲームの問題集の件数と JSON・gzip の大きさ

再現（<D> はこのファイルのあるディレクトリ、<R> はリポジトリのルート。s3.jsonl は難易度の観点の survey の出力）:
  python3 <D>/light_up_difficulty.py survey --out s3.jsonl --reps 20 --crit human,unique,human0
  python3 <D>/light_up_supply.py stats --inp s3.jsonl
  timeout 590 python3 <D>/light_up_supply.py pool --out supply_pool.jsonl --per-level 500 --deadline 570   # 終わるまで繰り返す
  python3 <D>/light_up_supply.py poolstats --inp supply_pool.jsonl --per-level 500
  python3 <D>/light_up_supply.py poolextra --inp supply_pool.jsonl --per-level 500
  python3 <D>/light_up_supply.py newprob
  python3 <D>/light_up_supply.py poolsize --games-dir <R>/frontend/src/games
"""
from __future__ import annotations

import argparse
import gzip
import json
import math
import os
import statistics
import sys
import time

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import light_up_difficulty as D  # noqa: E402

LEVELS = (1, 2, 3, 4, 5)
CRIT_CODE = {'human': 0, 'unique': 1, 'human0': 2}


def tsum(r):
    return r.get('gen_time', 0) + r.get('feat_time', 0)


def pcts(xs, ps=(10, 50, 90)):
    return D.pct(xs, ps)


def level_of(r):
    f = r.get('f')
    if not f:
        return None
    lv = D.plan_H(f)
    return lv if isinstance(lv, int) else None


# ---------------------------------------------------------------------------
# stats: 難易度の観点の無作為の候補から


def cmd_stats(a):
    recs = []
    with open(a.inp) as fh:
        for line in fh:
            recs.append(json.loads(line))
    print(f'試行 {len(recs)}')
    for r in recs:
        r['lv'] = level_of(r)
        r['t'] = tsum(r)

    # 1. 盤面の大きさごと
    print('\n## 盤面の大きさごと（全生成条件・外し方3通り）')
    print('| 盤面 | 試行 | 数字を全部付けて成り立つ | 外した後も一意 | 1候補の秒 平均 / p95 | L1 | L2 | L3 | L4 | L5 | 範囲外 |')
    print('|---|---|---|---|---|---|---|---|---|---|---|')
    sizes = sorted({(r['H'], r['W']) for r in recs}, key=lambda s: (max(s), s))
    for s in sizes:
        rs = [r for r in recs if (r['H'], r['W']) == s]
        ok = [r for r in rs if r['why'] == 'ok']
        uq = [r for r in ok if r['f']['unique']]
        ts = sorted(r['t'] for r in rs)
        lvc = {lv: sum(1 for r in rs if r['lv'] == lv) for lv in LEVELS}
        out = sum(1 for r in uq if r['lv'] is None)
        print(f"| {s[0]}×{s[1]} | {len(rs)} | {len(ok) / len(rs):.2f} | {len(uq) / len(rs):.2f} | "
              f"{statistics.mean(ts) * 1000:.1f}ms / {ts[int(0.95 * (len(ts) - 1))] * 1000:.0f}ms | "
              + ' | '.join(str(lvc[lv]) for lv in LEVELS) + f' | {out} |')

    # 1b. 外し方ごとの、数字を全部付けて成り立つ割合（human・human0 は読むモデルで解けること、unique は一意）
    print('\n## 外し方 × 盤面の大きさ: 数字を全部付けて成り立つ割合 / 外した後も一意の割合')
    for crit in ('human', 'unique', 'human0'):
        cells = []
        for s in sizes:
            rs = [r for r in recs if (r['H'], r['W']) == s and r['crit'] == crit]
            ok = [r for r in rs if r['why'] == 'ok']
            uq = [r for r in ok if r['f']['unique']]
            cells.append(f'{s[0]}×{s[1]} {len(ok) / len(rs):.2f}/{len(uq) / len(rs):.2f}')
        print(f'- {crit}: ' + '、'.join(cells))
    print('\n## 密度ごと: 数字を全部付けて成り立つ割合（全盤面）')
    for d in (0.15, 0.2, 0.25, 0.3):
        rs = [r for r in recs if r['density'] == d]
        print(f"- 密度 {d}: {sum(1 for r in rs if r['why'] == 'ok') / len(rs):.2f}"
              f"（成り立たない理由 {dict((w, sum(1 for r in rs if r['why'] == w)) for w in sorted({r['why'] for r in rs}))}）")

    # 2. レベルごとの収率: (a) 全条件を巡回（難易度の観点の数え方）、(b) そのレベルの規模の範囲の盤面だけ、
    #    (c) (b) のうちそのレベルに1件以上入った (外し方, 数字を残す目安) だけ
    print('\n## レベルごとの1問を得るのに要る候補と CPU 秒')
    print('| L | 件数 | (a) 全条件: 候補/問 · CPU秒/問 | (b) 規模の範囲だけ: 候補/問 · CPU秒/問 | (c) (b) で入った外し方と目安だけ: 候補/問 · CPU秒/問 · 条件 |')
    print('|---|---|---|---|---|')
    tot = {'a': 0.0, 'b': 0.0, 'c': 0.0}
    per_level_c = {}
    for lv in LEVELS:
        hit = [r for r in recs if r['lv'] == lv]
        lo, hi = D.SIZE[lv]
        rb = [r for r in recs if lo <= max(r['H'], r['W']) <= hi]
        cells = {}
        for r in rb:
            cells.setdefault((r['crit'], r['target']), []).append(r)
        good = {k for k, v in cells.items() if any(r['lv'] == lv for r in v)}
        rc = [r for r in rb if (r['crit'], r['target']) in good]
        row = []
        for key, rs in (('a', recs), ('b', rb), ('c', rc)):
            h = sum(1 for r in rs if r['lv'] == lv)
            if h == 0:
                row.append('-')
                continue
            cpp = len(rs) / h
            sec = sum(r['t'] for r in rs) / h
            tot[key] += sec * a.per_level
            row.append(f'{cpp:.0f} · {sec:.2f}')
        per_level_c[lv] = (len(rc), sum(1 for r in rc if r['lv'] == lv), sorted(good))
        print(f'| {lv} | {len(hit)} | {row[0]} | {row[1]} | {row[2]} · '
              + ', '.join(f'{c}/{t}' for c, t in sorted(good)) + ' |')
    for key in 'abc':
        print(f'- 各{a.per_level}問の CPU 時間の見積もり ({key}): {tot[key] / 3600:.2f} 時間（1コア、Python）')

    # 3. Wilson の 95% 区間（c の条件で）
    print('\n## (c) の収率と Wilson の 95% 区間')
    for lv in LEVELS:
        n, h, _ = per_level_c[lv]
        lo_, hi_ = wilson(h, n)
        print(f'- L{lv}: {h}/{n} = {h / n:.4f}（{lo_:.4f}〜{hi_:.4f}）→ 候補/問 {n / h:.0f}（{1 / hi_:.0f}〜{1 / lo_:.0f}）')

    # 4. L5 を作る条件の内訳
    print('\n## L5 に入った候補の生成条件')
    for r in recs:
        if r['lv'] == 5:
            f = r['f']
            print(f"- {r['crit']}:{r['seed']} {r['H']}×{r['W']} 密度 {r['density']} 対称 {r['sym']} 目安 {r['target']} "
                  f"数字の無い {f['unnumbered']:.2f} 2手先以上 {f['n_chain_r']} 3手先 {f['n_c2_r']}")
    # L5 の前段（規模10・2手先以上3）で、帯だけで落ちたもの
    cand5 = [r for r in recs if r.get('f') and D.plan_C(r['f']) == 5]
    print(f"\n案C の L5（帯なし）{len(cand5)} 件のうち、数字の無い割合 0.55 未満で落ちたもの "
          f"{sum(1 for r in cand5 if r['f']['unnumbered'] < 0.55)}。数字の無い割合 {pcts([r['f']['unnumbered'] for r in cand5])}")
    # 盤面の大きさとレベル（L4・L5 に入った盤面の内訳）
    print('\n## レベルごとの盤面の大きさの内訳（無作為の候補）')
    for lv in LEVELS:
        hit = [r for r in recs if r['lv'] == lv]
        cnt = {}
        for r in hit:
            cnt[f"{r['H']}×{r['W']}"] = cnt.get(f"{r['H']}×{r['W']}", 0) + 1
        print(f'- L{lv}: ' + '、'.join(f'{k} {v}' for k, v in sorted(cnt.items())))


def wilson(h, n, z=1.96):
    if n == 0:
        return 0.0, 1.0
    p = h / n
    den = 1 + z * z / n
    c = (p + z * z / (2 * n)) / den
    w = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
    return max(c - w, 1e-9), min(c + w, 1.0)


# ---------------------------------------------------------------------------
# pool: レベルごとの生成条件を巡回して、候補番号の順に集める

# レベルごとの生成条件。規模はそのレベルの範囲の盤面だけ（長方形は横長 H<W）。外し方と数字を残す目安は stats の (c)
# （そのレベルに1件以上入った組み合わせ）から決めた。密度 0.15〜0.3 と点対称の有無はすべて巡回する。
SIZES_BY_LEVEL = {
    1: [(6, 6), (7, 7)],
    2: [(7, 7), (8, 8)],
    3: [(8, 8), (9, 9)],
    4: [(9, 9), (10, 10), (7, 10), (8, 10)],
    5: [(10, 10), (7, 10), (8, 10)],
}


def default_conds(lv):
    """stats の (c) とほぼ同じ決め方: そのレベルに入った (外し方, 目安)。

    L4・L5 は human0 を除く（1手先までで解けるときだけ数字を外すので、2手先が要る盤面を作らない。導出）。
    L4・L5 は目安 0.6 を除く。黒いマスの数を n とすると、外すのは数字が 0.6n 以下になるまでなので、数字の無い割合は
    0.4 + 1/n 未満になる（導出）。L5 の帯 0.55〜には n ≤ 6 でしか入らず、L4 の帯 0.45〜には n < 20 でだけ入りうる
    （無作為の候補の L4 で目安 0.6 は 0 件。計測）。
    L5 の unique/0.0 は無作為の候補で 0 件だったが、外し方が最も強い組み合わせなので残す。
    """
    ct = {
        1: [(c, t) for c in ('human', 'unique', 'human0') for t in (0.0, 0.3, 0.6)],
        2: [(c, t) for c in ('human', 'unique', 'human0') for t in (0.0, 0.3, 0.6)],
        3: [(c, t) for c in ('human', 'unique', 'human0') for t in (0.0, 0.3, 0.6)],
        4: [(c, t) for c in ('human', 'unique') for t in (0.0, 0.3)],
        5: [(c, t) for c in ('human', 'unique') for t in (0.0, 0.3)],
    }[lv]
    out = []
    for (H, W) in SIZES_BY_LEVEL[lv]:
        for density in (0.15, 0.2, 0.25, 0.3):
            for sym in (True, False):
                for crit, target in ct:
                    out.append((H, W, density, sym, target, crit))
    return out


SEED_BASE = 20_000_000  # survey（〜10^6 未満）・climb（10^6〜）と重ならない


def cand_seed(lv, k):
    return SEED_BASE + lv * 1_000_000 + k


def pool_worker(args):
    lv, k, cond = args
    H, W, density, sym, target, crit = cond
    seed = cand_seed(lv, k)
    t0 = time.time()
    rows, why = D.generate(H, W, density, sym, target, crit, seed)
    gen_t = time.time() - t0
    rec = {'lv_target': lv, 'k': k, 'seed': seed, 'H': H, 'W': W, 'density': density, 'sym': sym,
           'target': target, 'crit': crit, 'why': why, 'gen_time': gen_t}
    if rows is None:
        return rec
    t1 = time.time()
    f = D.features(rows)
    rec['feat_time'] = time.time() - t1
    rec['rows'] = rows
    lvh = D.plan_H(f)
    rec['plan_H'] = lvh
    keep = ('unique', 'status', 'bulbs', 'whites', 'blacks', 'clues', 'unnumbered', 'n_la_r', 'n_k0_r', 'n_l0_r',
            'n_chain_r', 'n_c2_r', 'max_depth', 'entry', 'first_fix', 'narrow', 'exact_nodes')
    rec['f'] = {x: f[x] for x in keep}
    return rec


def read_jsonl(path):
    out = []
    if os.path.exists(path):
        with open(path) as fh:
            for line in fh:
                line = line.strip()
                if line:
                    out.append(json.loads(line))
    return out


def select(recs, per_level, levels=LEVELS):
    """候補番号の順に、そのレベルに分類され、同型（回転・反転）が問題集にまだ無い候補を採る。レベルは 1 から順に見る。"""
    by = {}
    for r in recs:
        by.setdefault(r['lv_target'], {})[r['k']] = r
    seen = set()
    chosen = {}
    scanned = {}
    for lv in levels:
        got = []
        rs = by.get(lv, {})
        k = 0
        dup = 0
        while len(got) < per_level and k in rs:
            r = rs[k]
            if r.get('plan_H') == lv:
                c = D.canon(r['rows'])
                if c in seen:
                    dup += 1
                else:
                    seen.add(c)
                    got.append(r)
            k += 1
        chosen[lv] = got
        scanned[lv] = (k, dup)
    return chosen, scanned


def cmd_pool(a):
    from multiprocessing import Pool
    recs = read_jsonl(a.out)
    have = {(r['lv_target'], r['k']) for r in recs}
    levels = [int(x) for x in a.levels.split(',')]
    conds = {lv: default_conds(lv) for lv in levels}
    t0 = time.time()
    with Pool(a.procs) as pool, open(a.out, 'a') as fh:
        while True:
            chosen, scanned = select(recs, a.per_level, levels)
            todo = []
            for lv in levels:
                if len(chosen[lv]) >= a.per_level:
                    continue
                # 足りない数と収率の見込みから、次に流す候補番号の幅を決める
                k0 = scanned[lv][0]
                n_have = len([r for r in recs if r['lv_target'] == lv])
                hits = sum(1 for r in recs if r['lv_target'] == lv and r.get('plan_H') == lv)
                rate = max(hits, 1) / max(n_have, 1)
                need = a.per_level - len(chosen[lv])
                width = int(min(max(need / rate * 1.1, a.block), a.max_block))
                for k in range(k0, k0 + width):
                    if (lv, k) not in have:
                        todo.append((lv, k, conds[lv][k % len(conds[lv])]))
            if not todo:
                break
            stop = False
            for rec in pool.imap(pool_worker, todo, chunksize=8):
                fh.write(json.dumps(rec, ensure_ascii=False) + '\n')
                recs.append(rec)
                have.add((rec['lv_target'], rec['k']))
                if a.deadline and time.time() - t0 > a.deadline:
                    stop = True
                    break
            fh.flush()
            if stop:
                pool.terminate()
                break
    chosen, scanned = select(recs, a.per_level, levels)
    print(f'elapsed {time.time() - t0:.1f}s', {lv: (len(chosen[lv]), scanned[lv][0]) for lv in levels}, file=sys.stderr)


def cmd_poolstats(a):
    recs = read_jsonl(a.inp)
    chosen, scanned = select(recs, a.per_level)
    by = {}
    for r in recs:
        by.setdefault(r['lv_target'], {})[r['k']] = r
    print('## 集めた結果（候補番号の順に、採り終えた位置まで）')
    print('| L | 件数 | 見た候補 | 候補/問 | 同型の重複で落とした | 数字を全部付けて成り立つ | 一意 | ほかのレベル | 範囲外 | CPU 秒（合計） | CPU 秒/問 | 1候補 平均 / p95 |')
    print('|---|---|---|---|---|---|---|---|---|---|---|---|')
    total = 0.0
    for lv in LEVELS:
        k, dup = scanned[lv]
        rs = [by[lv][i] for i in range(k)] if k else []
        if not rs:
            continue
        ok = sum(1 for r in rs if r['why'] == 'ok')
        uq = sum(1 for r in rs if r.get('f', {}).get('unique'))
        other = sum(1 for r in rs if isinstance(r.get('plan_H'), int) and r['plan_H'] != lv)
        out = sum(1 for r in rs if r.get('plan_H') is not None and not isinstance(r.get('plan_H'), int)
                  and r.get('f', {}).get('unique'))
        ts = sorted(tsum(r) for r in rs)
        sec = sum(ts)
        total += sec
        n = len(chosen[lv])
        print(f'| {lv} | {n} | {k} | {k / max(n, 1):.1f} | {dup} | {ok / k:.2f} | {uq / k:.2f} | {other} | {out} | '
              f'{sec:.0f} | {sec / max(n, 1):.2f} | {statistics.mean(ts) * 1000:.1f}ms / {ts[int(0.95 * (len(ts) - 1))] * 1000:.0f}ms |')
    print(f'- 合計 CPU {total:.0f} 秒（{total / 60:.1f} 分、1コア相当の和）。記録した候補 {len(recs)}')
    # 盤面の大きさと生成条件
    print('\n## 採った問題の盤面の大きさ・外し方・密度')
    for lv in LEVELS:
        g = chosen[lv]
        if not g:
            continue
        sz, cr, de = {}, {}, {}
        for r in g:
            sz[f"{r['H']}×{r['W']}"] = sz.get(f"{r['H']}×{r['W']}", 0) + 1
            cr[f"{r['crit']}/{r['target']}"] = cr.get(f"{r['crit']}/{r['target']}", 0) + 1
            de[r['density']] = de.get(r['density'], 0) + 1
        print(f'- L{lv} 盤面: ' + '、'.join(f'{x} {y}' for x, y in sorted(sz.items())))
        print(f'  外し方/目安: ' + '、'.join(f'{x} {y}' for x, y in sorted(cr.items())))
        print(f'  密度: ' + '、'.join(f'{x} {y}' for x, y in sorted(de.items())))
    # 盤面の大きさごとの一意解の割合（集めた流れの全候補）
    print('\n## 盤面の大きさごと（pool の全候補）: 数字を全部付けて成り立つ / 一意 / 1候補 平均')
    sizes = sorted({(r['H'], r['W']) for r in recs}, key=lambda s: (max(s), s))
    for s in sizes:
        rs = [r for r in recs if (r['H'], r['W']) == s]
        print(f"- {s[0]}×{s[1]}: 候補 {len(rs)}、成り立つ {sum(1 for r in rs if r['why'] == 'ok') / len(rs):.2f}、"
              f"一意 {sum(1 for r in rs if r.get('f', {}).get('unique')) / len(rs):.2f}、"
              f"1候補 {statistics.mean(tsum(r) for r in rs) * 1000:.1f}ms")
    # 特徴の分布
    print('\n## 採った問題の特徴（10/50/90）')
    print('| L | 白いマス | 電球 | 数字の無い割合 | 先読み | 2手先以上 | 3手先 | 入口 |')
    print('|---|---|---|---|---|---|---|---|')
    for lv in LEVELS:
        g = chosen[lv]
        if not g:
            continue
        col = lambda key: pcts([r['f'][key] for r in g])  # noqa: E731
        print(f"| {lv} | {col('whites')} | {col('bulbs')} | {col('unnumbered')} | {col('n_la_r')} | "
              f"{col('n_chain_r')} | {col('n_c2_r')} | {col('entry')} |")
    # 並び: 候補番号の順に採ったとき、番号の前半と後半で特徴が偏らないか
    print('\n## 並び: 前半250問と後半250問の比べ（中央値）')
    for lv in LEVELS:
        g = chosen[lv]
        if len(g) < 2:
            continue
        h = len(g) // 2
        A, B = g[:h], g[h:]
        md = lambda xs, key: statistics.median(r['f'][key] for r in xs)  # noqa: E731
        print(f"- L{lv}: 先読み {md(A, 'n_la_r')} / {md(B, 'n_la_r')}、2手先以上 {md(A, 'n_chain_r')} / {md(B, 'n_chain_r')}、"
              f"白いマス {md(A, 'whites')} / {md(B, 'whites')}、数字の無い {md(A, 'unnumbered'):.2f} / {md(B, 'unnumbered'):.2f}")
    # 大きさ
    print('\n## 問題集の大きさ（JSON は区切りなし、gzip は level 9）')
    forms = {
        '盤面の文字列（行を / でつなぐ）': lambda r: '/'.join(r['rows']),
        '盤面の文字列＋小さな整数4つ': lambda r: ['/'.join(r['rows']), r['f']['bulbs'], r['f']['n_la_r'],
                                                r['f']['n_chain_r'], r['f']['whites']],
        '幅・高さ＋行をつないだ文字列＋小さな整数4つ': lambda r: [r['W'], r['H'], ''.join(r['rows']), r['f']['bulbs'],
                                                       r['f']['n_la_r'], r['f']['n_chain_r'], r['f']['whites']],
        '生成条件と seed（再生成する形）＋小さな整数4つ': lambda r: [r['seed'], r['H'], r['W'], r['density'], int(r['sym']),
                                                         r['target'], CRIT_CODE[r['crit']], r['f']['bulbs'],
                                                         r['f']['n_la_r'], r['f']['n_chain_r'], r['f']['whites']],
    }
    n_all = sum(len(chosen[lv]) for lv in LEVELS)
    for name, fn in forms.items():
        doc = {'generatorVersion': 1, 'levels': {str(lv): [fn(r) for r in chosen[lv]] for lv in LEVELS}}
        b = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode()
        print(f'- {name}: {n_all} 問で JSON {len(b) / 1000:.0f} KB / gzip {len(gzip.compress(b, 9)) / 1000:.0f} KB'
              f'（1問 {len(b) / max(n_all, 1):.0f} B）')
    if a.dump:
        with open(a.dump, 'w') as fh:
            json.dump({str(lv): [{'seed': r['seed'], 'k': r['k'], 'rows': r['rows'], 'f': r['f']} for r in chosen[lv]]
                       for lv in LEVELS}, fh, ensure_ascii=False)
        print('wrote', a.dump)


def cmd_poolextra(a):
    """pool の出力の追加の集計: レベルの流れの中の盤面の大きさごとの収率、ほかのレベルへの分かれ方、分析し直す時間。"""
    recs = read_jsonl(a.inp)
    chosen, scanned = select(recs, a.per_level)
    by = {}
    for r in recs:
        by.setdefault(r['lv_target'], {})[r['k']] = r
    print('## レベルの流れの中の、盤面の大きさごとの収率（採り終えた位置まで）')
    print('| L | 盤面 | 候補 | 当たり | 候補/問 | 1候補 平均 | CPU 秒/問 | 採った問題の白いマス 10/50/90 |')
    print('|---|---|---|---|---|---|---|---|')
    for lv in LEVELS:
        k, _ = scanned[lv]
        rs = [by[lv][i] for i in range(k)]
        for s in SIZES_BY_LEVEL[lv]:
            ss = [r for r in rs if (r['H'], r['W']) == s]
            h = sum(1 for r in ss if r.get('plan_H') == lv)
            t = sum(tsum(r) for r in ss)
            g = [r for r in chosen[lv] if (r['H'], r['W']) == s]
            print(f"| {lv} | {s[0]}×{s[1]} | {len(ss)} | {h} | {len(ss) / max(h, 1):.0f} | "
                  f"{t / max(len(ss), 1) * 1000:.1f}ms | {t / max(h, 1):.2f} | {pcts([r['f']['whites'] for r in g])} |")
    print('\n## 採った問題の盤面の大きさごとの特徴（10/50/90）')
    for lv in LEVELS:
        for s in SIZES_BY_LEVEL[lv]:
            g = [r for r in chosen[lv] if (r['H'], r['W']) == s]
            if g:
                print(f'- L{lv} {s[0]}×{s[1]}（{len(g)}問）: ' + '、'.join(
                    f"{k} {pcts([r['f'][k] for r in g])}"
                    for k in ('n_la_r', 'n_chain_r', 'n_c2_r', 'unnumbered', 'bulbs', 'entry')))
    print('\n## レベルの流れから出た、ほかのレベルの問題（採り終えた位置まで、同型の重複を数えない）')
    for lv in LEVELS:
        k, _ = scanned[lv]
        cnt = {}
        for i in range(k):
            x = by[lv][i].get('plan_H')
            if isinstance(x, int) and x != lv:
                cnt[x] = cnt.get(x, 0) + 1
        print(f'- L{lv} の流れ: ' + '、'.join(f'L{x} {y}' for x, y in sorted(cnt.items())))
    print('\n## 採った問題を分析し直す時間（特徴と一意性。feat_time。1プロセスに4並列で流した値）')
    allt = []
    for lv in LEVELS:
        ts = [r['feat_time'] for r in chosen[lv]]
        allt += ts
        print(f'- L{lv}: 平均 {statistics.mean(ts) * 1000:.1f}ms、最大 {max(ts) * 1000:.0f}ms、合計 {sum(ts):.1f}秒')
    print(f'- 全 {len(allt)} 問: 合計 {sum(allt):.1f}秒')
    print('\n## 近い問題: 黒いマスの置き方（数字を無視）が回転・反転で同じになる組')
    for lv in LEVELS:
        cnt = {}
        for r in chosen[lv]:
            m = D.canon([''.join('#' if ch != '.' else '.' for ch in row) for row in r['rows']])
            cnt[m] = cnt.get(m, 0) + 1
        print(f'- L{lv}: 黒の置き方 {len(cnt)} 通り / {len(chosen[lv])} 問、2問以上で同じ置き方 '
              f'{sum(1 for v in cnt.values() if v > 1)} 組（最大 {max(cnt.values())} 問）')
    print('\n## 一意性の探索の局面数（採った問題。上限 20万）')
    for lv in LEVELS:
        print(f"- L{lv}: {pcts([r['f']['exact_nodes'] for r in chosen[lv]], (50, 90, 100))}（50/90/最大）")


def cmd_newprob(a):
    print('| N | k=50 | k=100 | k=200 | k=300 | k=500 |')
    print('|---|---|---|---|---|---|')
    for n in (200, 300, 500, 1000):
        print(f'| {n} | ' + ' | '.join(f'{(1 - 1 / n) ** k:.2f}' for k in (50, 100, 200, 300, 500)) + ' |')


def cmd_poolsize(a):
    for g in sorted(os.listdir(a.games_dir)):
        p = os.path.join(a.games_dir, g, 'problem', 'problem-pool.json')
        if not os.path.exists(p):
            continue
        b = open(p, 'rb').read()
        d = json.loads(b)
        lv = d.get('levels', {})
        counts = '/'.join(str(len(lv[k])) for k in sorted(lv))
        print(f'- {g}: {counts}、JSON {len(b) / 1000:.0f} KB / gzip {len(gzip.compress(b, 9)) / 1000:.0f} KB')


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    s = sp.add_parser('stats')
    s.add_argument('--inp', required=True)
    s.add_argument('--per-level', type=int, default=500)
    p = sp.add_parser('pool')
    p.add_argument('--out', required=True)
    p.add_argument('--per-level', type=int, default=500)
    p.add_argument('--levels', default='1,2,3,4,5')
    p.add_argument('--procs', type=int, default=4)
    p.add_argument('--block', type=int, default=200)
    p.add_argument('--max-block', type=int, default=20000)
    p.add_argument('--deadline', type=float, default=0)
    q = sp.add_parser('poolstats')
    q.add_argument('--inp', required=True)
    q.add_argument('--per-level', type=int, default=500)
    q.add_argument('--dump')
    x = sp.add_parser('poolextra')
    x.add_argument('--inp', required=True)
    x.add_argument('--per-level', type=int, default=500)
    sp.add_parser('newprob')
    z = sp.add_parser('poolsize')
    z.add_argument('--games-dir', required=True)
    a = ap.parse_args()
    {'stats': cmd_stats, 'pool': cmd_pool, 'poolstats': cmd_poolstats, 'poolextra': cmd_poolextra, 'newprob': cmd_newprob,
     'poolsize': cmd_poolsize}[a.cmd](a)


if __name__ == '__main__':
    main()
