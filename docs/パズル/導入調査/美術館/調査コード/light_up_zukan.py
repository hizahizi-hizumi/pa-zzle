#!/usr/bin/env python3
"""美術館（Light Up, ゲーム ID light-up）の「図鑑と問題の特徴」の観点の調査コード。

`/add-puzzle` の調査で、図鑑の問題の特徴（GAME-009「問題の特徴」。始めたときの盤面で分かるもの）の案を比べるために書いた。
標準ライブラリだけを使い、乱数の seed を固定する。製品のコードではない（`.claude/rules/research-artifacts.md`）。
難易度の分類は `light_up_difficulty.py` の案H を import して使い、定義は変えない。

盤面は文字列の行で表す。'.' は白いマス、'#' は数字の無い黒いマス、'0'〜'4' は数字のある黒いマス。

コマンド:
  measure   候補の JSONL を読み、案H で分類し、特徴の案ごとに3つの計測（分かれ方・重なり・写し）と幅の比較を出す
  expected  採る特徴の値を、難易度の期待値の盤面ごとに移植の期待値へ書き出す

再現（<D> はこのファイルのあるディレクトリ。s3.jsonl は難易度の観点の候補）:
  python3 <D>/light_up_difficulty.py survey --out s3.jsonl --reps 20 --crit human,unique,human0
  python3 <D>/light_up_difficulty.py survey --out s4.jsonl --reps-from 20 --reps 220 --crit human,unique,human0
  python3 <D>/light_up_zukan.py measure --inp s3.jsonl s4.jsonl
  python3 <D>/light_up_zukan.py measure --pool --per-level 500 --inp supply_pool.jsonl   # 問題供給の観点の候補
  python3 <D>/light_up_zukan.py expected --out <D>/light_up_zukan.expected.json
"""
from __future__ import annotations

import argparse
import json
import os
import random
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import light_up_difficulty as D  # noqa: E402

# GAME-009 の絞り込みの実装（frontend/src/features/zukan/zukan-filter.ts）と同じ:
# 1レベルの値が8種類以下なら値ごと、9種類以上で幅があれば floor(値 / 幅) でまとめる。
MAX_EXACT = 8


# ---------------------------------------------------------------------------
# 始めたときの盤面で分かる特徴（解かないと分からない量は入れない）


def runs(rows):
    """白いマスの横と縦の区間（黒いマスか盤の端で区切られた白いマスの並び）の長さの一覧。"""
    H, W = len(rows), len(rows[0])
    out = []
    for r in range(H):
        k = 0
        for c in range(W + 1):
            if c < W and rows[r][c] == '.':
                k += 1
            else:
                if k:
                    out.append(('h', k))
                k = 0
    for c in range(W):
        k = 0
        for r in range(H + 1):
            if r < H and rows[r][c] == '.':
                k += 1
            else:
                if k:
                    out.append(('v', k))
                k = 0
    return out


def black_groups(rows):
    """縦横につながる黒いマスのまとまりの数。"""
    H, W = len(rows), len(rows[0])
    seen = set()
    n = 0
    for r in range(H):
        for c in range(W):
            if rows[r][c] != '.' and (r, c) not in seen:
                n += 1
                st = [(r, c)]
                seen.add((r, c))
                while st:
                    y, x = st.pop()
                    for dy, dx in D.DIRS:
                        yy, xx = y + dy, x + dx
                        if 0 <= yy < H and 0 <= xx < W and rows[yy][xx] != '.' and (yy, xx) not in seen:
                            seen.add((yy, xx))
                            st.append((yy, xx))
    return n


def lonely_cells(rows):
    """横にも縦にも白いマスが隣に無い白いマス（自分しか照らせないので必ず電球）の数。"""
    H, W = len(rows), len(rows[0])
    n = 0
    for r in range(H):
        for c in range(W):
            if rows[r][c] != '.':
                continue
            if all(not (0 <= r + dr < H and 0 <= c + dc < W and rows[r + dr][c + dc] == '.') for dr, dc in D.DIRS):
                n += 1
    return n


def zukan_features(rows):
    """特徴の案。どれも始めたときの盤面から数えられる。"""
    H, W = len(rows), len(rows[0])
    cells = ''.join(rows)
    digits = [int(ch) for ch in cells if ch.isdigit()]
    rl = runs(rows)
    sym = all(rows[r][c] == '.' and rows[H - 1 - r][W - 1 - c] == '.' or
              rows[r][c] != '.' and rows[H - 1 - r][W - 1 - c] != '.'
              for r in range(H) for c in range(W))
    return {
        'board': (H, W),
        'whites': cells.count('.'),                 # 白いマス
        'blacks': len(cells) - cells.count('.'),    # 黒いマス
        'clues': len(digits),                       # 数字のある黒いマス
        'plain': cells.count('#'),                  # 数字の無い黒いマス
        'clue_sum': sum(digits),                    # 数字の合計
        'zeros': digits.count(0),                   # 0 の数字
        'big': sum(1 for d in digits if d >= 3),    # 3・4 の数字
        'runs': len(rl),                            # 白いマスの区間（横と縦）
        'long_runs': sum(1 for _, k in rl if k >= 5),  # 5マス以上の区間
        'max_run': max((k for _, k in rl), default=0),  # 最も長い区間
        'black_groups': black_groups(rows),         # 黒いマスのまとまり
        'lonely': lonely_cells(rows),               # 四方を黒か端に囲まれた白いマス
        'sym': int(sym),                            # 黒いマスの配置が点対称か
    }


FEATS = ['board', 'whites', 'blacks', 'clues', 'plain', 'clue_sum', 'zeros', 'big', 'runs', 'long_runs', 'max_run',
         'black_groups', 'lonely', 'sym']
# 盤面は順位相関のために、マスの数（行 × 列）で並べる
def scalar(f, k):
    v = f[k]
    return v[0] * v[1] if k == 'board' else v


# 難易度の観点の読みの量（案H の分類が使う量と記録の量）
READS = ['n_la_r', 'n_chain_r', 'n_c2_r', 'narrow', 'first_fix']


# ---------------------------------------------------------------------------
# 集計


def load_pool(paths):
    """light_up_supply.py pool の出力（レベルごとの生成条件で作った候補。分類 plan_H と読みの量を持つ）を読む。"""
    recs = []
    for path in paths:
        with open(path) as fh:
            for line in fh:
                try:
                    r = json.loads(line)
                except json.JSONDecodeError:  # 書き途中の最後の行
                    continue
                if r.get('rows') and r.get('plan_H') == r.get('lv_target'):
                    recs.append(r)
    recs.sort(key=lambda r: (r['lv_target'], r['k']))
    return recs


def load_classified(paths, pool=False, per_level=0):
    """案H で分類できた候補。pool=True なら問題供給の観点の候補を、候補番号の順に各レベル per_level 問まで採る。"""
    recs = load_pool(paths) if pool else D.load(paths)
    out = []
    seen = set()
    count = {}
    for r in recs:
        lv = r['plan_H'] if pool else D.plan_H(r['f'])
        if not isinstance(lv, int):
            continue
        if per_level and count.get(lv, 0) >= per_level:
            continue
        key = D.canon(r['rows'])
        if key in seen:  # 回転・反転で同じ盤面は1つにする
            continue
        seen.add(key)
        count[lv] = count.get(lv, 0) + 1
        out.append({'lv': lv, 'rows': r['rows'], 'f': r['f'], 'z': zukan_features(r['rows']), 'src': f"{r['crit']}:{r['seed']}"})
    return out


def options(values, width):
    """zukan-filter.ts の listCountOptions と同じまとめ方。(最小, 最大, 件数) の一覧。"""
    distinct = sorted(set(values))
    if len(distinct) <= MAX_EXACT or width is None:
        return [(v, v, values.count(v)) for v in distinct]
    groups = {}
    for v in values:
        groups.setdefault(v // width, []).append(v)
    return [(min(g), max(g), len(g)) for _, g in sorted(groups.items())]


def board_options(values):
    distinct = sorted(set(values))
    return [(v, v, values.count(v)) for v in distinct]


def fmt_opts(opts):
    def lab(a, b):
        if isinstance(a, tuple):
            return f'{a[0]}x{a[1]}'
        return f'{a}' if a == b else f'{a}-{b}'
    return ' '.join(f'{lab(a, b)}:{n}' for a, b, n in opts)


def bootstrap_ci(xs, ys, rng, reps=1000):
    n = len(xs)
    vals = []
    for _ in range(reps):
        idx = [rng.randrange(n) for _ in range(n)]
        v = D.spearman([xs[i] for i in idx], [ys[i] for i in idx])
        if v == v:
            vals.append(v)
    vals.sort()
    if not vals:
        return float('nan'), float('nan')
    return vals[int(0.025 * len(vals))], vals[int(0.975 * len(vals)) - 1]


def within_level_rho(data, k1, k2, get1, get2, min_n=8):
    out = {}
    for lv in range(1, 6):
        rs = [d for d in data if d['lv'] == lv]
        if len(rs) < min_n:
            continue
        out[lv] = D.spearman([get1(d, k1) for d in rs], [get2(d, k2) for d in rs])
    return out


def zget(d, k):
    return scalar(d['z'], k)


def fget(d, k):
    return d['f'][k] if d['f'][k] is not None else 0


def cmd_measure(a):
    data = load_classified(a.inp, pool=a.pool, per_level=a.per_level)
    by = {lv: [d for d in data if d['lv'] == lv] for lv in range(1, 6)}
    print('classified (plan H, dedup by rotation/reflection):', {lv: len(v) for lv, v in by.items()}, 'total', len(data))
    if a.pool:
        print('features 2 and 3 use only the fields in the pool records (no stalls)')

    print('\n## 1. レベルの中の値の種類と、最も多い値の割合（値ごと）')
    print('| 特徴 | ' + ' | '.join(f'L{lv}' for lv in range(1, 6)) + ' |')
    for k in FEATS:
        cells = []
        for lv in range(1, 6):
            vs = [d['z'][k] for d in by[lv]]
            if not vs:
                cells.append('-')
                continue
            cnt = {}
            for v in vs:
                cnt[v] = cnt.get(v, 0) + 1
            top = max(cnt.values()) / len(vs)
            if k == 'board':
                cells.append(f'{len(cnt)}種 {top:.0%} ({fmt_opts(board_options(vs))})')
            else:
                q = D.pct(vs)
                cells.append(f'{len(cnt)}種 {top:.0%} [{q}]')
        print(f'| {k} | ' + ' | '.join(cells) + ' |')

    print('\n## 2. 特徴どうしの順位相関（分類済み全体 / レベルの中の平均）')
    keys = FEATS
    print('| | ' + ' | '.join(keys) + ' |')
    for k1 in keys:
        row = []
        for k2 in keys:
            allr = D.spearman([zget(d, k1) for d in data], [zget(d, k2) for d in data])
            wl = within_level_rho(data, k1, k2, zget, zget)
            wm = statistics.mean(v for v in wl.values() if v == v) if wl else float('nan')
            row.append(f'{allr:.2f}/{wm:.2f}')
        print(f'| {k1} | ' + ' | '.join(row) + ' |')

    print('\n## 2b. 候補の特徴どうしの順位相関（レベルごと L1..L5）')
    pick = a.pick.split(',')
    for i, k1 in enumerate(pick):
        for k2 in pick[i + 1:]:
            wl = within_level_rho(data, k1, k2, zget, zget)
            print(f'- {k1} × {k2}: ' + ' '.join(f'{wl.get(lv, float("nan")):.2f}' for lv in range(1, 6)))

    print('\n## 3. 難易度との順位相関（レベル、読みの量）。分類済み全体と、レベルの中')
    rng = random.Random(20261212)
    lvs = [d['lv'] for d in data]
    print('| 特徴 | レベル [95%] | ' + ' | '.join(f'{r} 全体' for r in READS) + ' | n_la_r L1..L5 | n_chain_r L4・L5 | whites L1..L5 |')
    for k in FEATS:
        xs = [zget(d, k) for d in data]
        rl = D.spearman(xs, lvs)
        lo, hi = bootstrap_ci(xs, lvs, rng)
        rr = [D.spearman(xs, [fget(d, r) for d in data]) for r in READS]
        wla = within_level_rho(data, k, 'n_la_r', zget, fget)
        wch = within_level_rho(data, k, 'n_chain_r', zget, fget)
        wwh = within_level_rho(data, k, 'whites', zget, lambda d, kk: d['z'][kk])
        print(f'| {k} | {rl:.2f} [{lo:.2f}, {hi:.2f}] | ' + ' | '.join(f'{v:.2f}' for v in rr) + ' | '
              + ' '.join(f'{wla.get(lv, float("nan")):.2f}' for lv in range(1, 6)) + ' | '
              + ' '.join(f'{wch.get(lv, float("nan")):.2f}' for lv in (4, 5)) + ' | '
              + ' '.join(f'{wwh.get(lv, float("nan")):.2f}' for lv in range(1, 6)) + ' |')

    print('\n## 3b. レベルの中の読みの量との相関の信頼区間（候補の特徴だけ。各レベル、1,000回の再標本）')
    for k in a.pick.split(','):
        parts = []
        for lv in range(1, 6):
            rs = by[lv]
            if len(rs) < 8:
                continue
            for r in ('n_la_r', 'n_chain_r'):
                ys = [fget(d, r) for d in rs]
                if len(set(ys)) < 2:
                    continue
                xs = [zget(d, k) for d in rs]
                v = D.spearman(xs, ys)
                lo, hi = bootstrap_ci(xs, ys, rng)
                parts.append(f'L{lv} {r} {v:.2f} [{lo:.2f}, {hi:.2f}]')
        print(f'- {k}: ' + '; '.join(parts))

    print('\n## 4. まとめる幅（各レベル N 問を、そのレベルの分類済みの値から復元抽出で200回）')
    print('選択肢の数の中央値 / 最も多い選択肢の割合の中央値 / 最も少ない選択肢の問題の数の中央値')
    rng2 = random.Random(20261213)
    for k in a.pick.split(','):
        if k == 'board':
            continue
        for w in (2, 3, 4, 5, 6):
            cells = []
            for lv in range(1, 6):
                vs = [d['z'][k] for d in by[lv]]
                if not vs:
                    cells.append('-')
                    continue
                res = []
                for N in a.n.split(','):
                    N = int(N)
                    nopt, top, low = [], [], []
                    for _ in range(200):
                        s = [rng2.choice(vs) for _ in range(N)]
                        o = options(s, w)
                        nopt.append(len(o))
                        top.append(max(x[2] for x in o) / N)
                        low.append(min(x[2] for x in o))
                    res.append(f'N{N} {statistics.median(nopt):g}/{statistics.median(top):.0%}/{statistics.median(low):g}')
                cells.append(', '.join(res))
            print(f'- {k} 幅{w}: ' + ' | '.join(f'L{lv} {c}' for lv, c in zip(range(1, 6), cells)))
        for lv in range(1, 6):
            vs = [d['z'][k] for d in by[lv]]
            print(f'  {k} L{lv} 分類済み{len(vs)}件 幅3: {fmt_opts(options(vs, 3))} / 幅4: {fmt_opts(options(vs, 4))}')

    print('\n## 5. 盤面の大きさごとの読みの量（レベルの中。中央値）')
    for lv in range(1, 6):
        parts = []
        for b in sorted(set(d['z']['board'] for d in by[lv])):
            rs = [d for d in by[lv] if d['z']['board'] == b]
            parts.append(f'{b[0]}x{b[1]} n={len(rs)} la={D.pct([d["f"]["n_la_r"] for d in rs], (50,))} '
                         f'ch={D.pct([d["f"]["n_chain_r"] for d in rs], (50,))}')
        print(f'- L{lv}: ' + '; '.join(parts))

    print('\n## 6. 候補の特徴の値ごとの読みの量（レベルの中。中央値と件数）')
    for k in a.pick.split(','):
        if k == 'board':
            continue
        for lv in range(1, 6):
            rs = by[lv]
            if not rs:
                continue
            parts = []
            for lo_, hi_, n in options([d['z'][k] for d in rs], 3):
                ss = [d for d in rs if lo_ <= d['z'][k] <= hi_]
                parts.append(f'{lo_}-{hi_}: n={n} la={D.pct([d["f"]["n_la_r"] for d in ss], (50,))} '
                             f'ch={D.pct([d["f"]["n_chain_r"] for d in ss], (50,))}')
            print(f'- {k} L{lv}: ' + '; '.join(parts))


def cmd_expected(a):
    """難易度の移植の期待値の盤面ごとに、採る特徴の値を書く。TS の特徴の関数が同じ値になることを確かめる。"""
    here = os.path.dirname(os.path.abspath(__file__))
    src = json.load(open(os.path.join(here, 'light_up_difficulty.expected.json')))
    boards = [(f"gen:{c['seed']}", c['rows']) for c in src['cases'] if c.get('rows')]
    boards += [(f"analysis:{c['source']}", c['rows']) for c in src['analysis_cases']]
    # 端の形: 1×1 の白、全部白、数字と数字の無い黒が混ざる長方形
    boards += [('edge:single-white', ['.']), ('edge:all-white-3x3', ['...', '...', '...']),
               ('edge:mixed-3x4', ['1.0#', '....', '#.2.'])]
    keep = a.pick.split(',')
    meaning = {'board': '[行の数, 列の数]', 'clues': '数字のある黒いマスの数（0 の数字も数える）',
               'plain': '数字の無い黒いマスの数', 'zeros': '0 の数字の数', 'max_run': '白いマスが横か縦に続く最も長い並び'}
    out = {'source': 'light_up_difficulty.expected.json の cases（盤面のあるもの）と analysis_cases、端の形3つ',
           'features': {k: meaning.get(k, k) for k in keep},
           'cases': []}
    for name, rows in boards:
        z = zukan_features(rows)
        out['cases'].append({'source': name, 'rows': rows,
                             'features': {k: (list(z[k]) if k == 'board' else z[k]) for k in keep}})
    with open(a.out, 'w') as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    print('wrote', a.out, len(out['cases']))


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    m = sp.add_parser('measure')
    m.add_argument('--inp', required=True, nargs='+')
    m.add_argument('--pick', default='board,clues,plain,zeros,max_run,black_groups,lonely')
    m.add_argument('--n', default='100,500')
    m.add_argument('--pool', action='store_true', help='入力を light_up_supply.py pool の出力として読む')
    m.add_argument('--per-level', type=int, default=0, help='--pool のとき、各レベルで候補番号の順に採る数（0 は全部）')
    e = sp.add_parser('expected')
    e.add_argument('--out', required=True)
    e.add_argument('--pick', default='board,clues')
    a = ap.parse_args()
    {'measure': cmd_measure, 'expected': cmd_expected}[a.cmd](a)


if __name__ == '__main__':
    main()
