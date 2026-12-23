"""ましゅ（pearl-loop）スマホ操作の調査。

ブラウザは使わず、今のプレイ画面の骨格（Tailwind のクラスと定数）からマスの大きさを計算し、
手ぶれを入れたタップとなぞりを模擬して、境目の決め方・なぞりの判定・消し方・×の付け方を比べる。
標準ライブラリだけで動き、seed は固定。

    python3 pearl_loop_mobile.py layout   # マスの大きさ、既存ゲームとの比較、一画面に収まる上限
    python3 pearl_loop_mobile.py taps     # 境目を押し分けられる割合、何もしない範囲、壁ぎわの境目
    python3 pearl_loop_mobile.py trace    # なぞりの判定の比較
    python3 pearl_loop_mobile.py begin    # 途中から延ばす・なぞり直して消す、の見分け
    python3 pearl_loop_mobile.py split    # タップとなぞりの見分け、短いなぞり
    python3 pearl_loop_mobile.py marks    # 糸と×の付け方ごとの手数
    python3 pearl_loop_mobile.py scroll   # 一画面に収まらない盤を動かす回数
    python3 pearl_loop_mobile.py all

盤の大きさは横×縦。長さの単位は、断りが無ければマスの大きさを 1 とし、左上のマスの中心を原点にする。
σ は一筆パズル・橋をかけろ・美術館・スリザーリンクの調査と同じ 4px と 8px で、人の指で測った値ではない。
既存ゲームの式と、手ぶれのあるなぞりの模型は、スリザーリンクの loop_puzzle_mobile.py から写した。
手数を数える盤は、でたらめな輪に置ける丸を置いた（または半分に減らした）試作で、答えが1つとは限らない。
丸・糸の続き・早く閉じる輪から決まる所を順に決め、止まったら答えの糸を1本もらって進む。本番の問題集ではない。
"""

from __future__ import annotations

import argparse
import math
import random
import statistics

SEED = 20261223
DEVICES = [("iPhone 6 相当", 375, 667), ("iPhone 16 相当", 393, 659), ("320×568（参考）", 320, 568)]
BRAND, HEADER, BOTTOM, FOOTER = 28, 72, 12, 112
FRAME = 4  # 盤の外枠の線（両側で 2px ずつ）
DIRS = [(-1, 0), (0, 1), (1, 0), (0, -1)]

# ---------------------------------------------------------------- 寸法


def play_area(w, h, px, footer):
    return w - 2 * px, h - BRAND - HEADER - 16 - footer - BOTTOM


def cell_size(w, h, cols, rows, px=16, footer=FOOTER):
    cw, ch = play_area(w, h, px, footer)
    a, b = (cw - FRAME) / cols, (ch - FRAME) / rows
    return min(a, b), "幅" if a <= b else "高さ"


def smallest(cols, rows):
    """確かめる2つのスマートフォンのうち、小さい方のマス。"""
    return min(cell_size(w, h, cols, rows)[0] for _, w, h in DEVICES[:2])


def existing_cells(w, h):
    out = {"マインスイーパー12列": (min(w - 16, 512) - 60) / 12}
    out["リフレクション10×10"] = min(*play_area(w, h, 4, 60), 704) / 12
    out["橋をかけろ10×10"] = min(play_area(w, h, 8, FOOTER)) / 10.4
    area = min(*play_area(w, h, 12, FOOTER), 672)
    out["美術館10×10"], out["タクズ8×8"] = (area - 4) / 10, (area - 28) / 8
    out["一筆8×8"] = min(*play_area(w, h, 16, FOOTER), 640) / 8
    a, b = play_area(w, h, 16, FOOTER)
    out["スリザーリンク8×10（作業中、点の間隔）"] = min(a / 8.6, b / 10.6)
    return out


def cell_hit(size, sigma):
    return math.erf(size / 2 / (sigma * math.sqrt(2))) ** 2


def border_hit(size, sigma):
    """境目の真ん中を狙い、いちばん近い境目を選ぶときに当たる割合。押せる範囲は、対角線がマスの大きさの正方形。"""
    return math.erf(size * math.sqrt(2) / 4 / (sigma * math.sqrt(2))) ** 2


BOARDS = [(5, 5), (6, 6), (6, 8), (7, 7), (7, 9), (8, 8), (8, 10), (9, 9), (9, 11), (10, 10), (10, 12), (11, 13), (12, 12), (12, 14)]


def cmd_layout():
    print("## マスの大きさ（px）: main px-4 py-2、外枠 2px、待ったの帯 112。σ4・σ8 は小さい方の端末で境目の真ん中を狙って当たる割合（式）")
    print("| 盤 | iPhone 6 相当 | iPhone 16 相当 | 320×568（参考） | 境目 σ4 | 境目 σ8 |\n|---|---|---|---|---|---|")
    for c, r in BOARDS:
        row = [cell_size(w, h, c, r) for _, w, h in DEVICES]
        s = smallest(c, r)
        print(f"| {c}×{r} | " + " | ".join(f"{v:.1f}（{by}）" for v, by in row) + f" | {border_hit(s, 4) * 100:.1f}% | {border_hit(s, 8) * 100:.1f}% |")
    print("\n## 既存ゲームの最も細かい盤のマス（px）と、σ8 で当たる割合（マスの中心を狙う。スリザーリンクは辺の真ん中）")
    for name, w, h in DEVICES[:2]:
        for k, v in existing_cells(w, h).items():
            p = border_hit(v, 8) if "スリザー" in k else cell_hit(v, 8)
            print(f"- {name} {k}: {v:.1f}px、{p * 100:.1f}%")
    print("\n## 列ごとに入る行数の上限（2つの端末の両方で、マスが目安以上）")
    for t in (44, 42, 40, 38, 36, 34, 32, 30, 28):
        got = []
        for c in range(5, 15):
            r = 0
            while smallest(c, r + 1) >= t:
                r += 1
            if r:
                got.append(f"{c}×{r}")
        print(f"- {t}px 以上: 境目 σ4 {border_hit(t, 4) * 100:.1f}% / σ6 {border_hit(t, 6) * 100:.1f}% / σ8 {border_hit(t, 8) * 100:.1f}%: " + ("、".join(got[-4:]) or "無し"))
    print("\n## 骨格を変えたとき（iPhone 6 相当 / iPhone 16 相当）")
    for c, r in ((8, 10), (9, 11), (10, 12)):
        for label, px, footer in (("推奨 px-4・帯112", 16, 112), ("px-3・帯112", 12, 112), ("px-2・帯112", 8, 112), ("px-4・帯160（切り替えの行を足す）", 16, 160), ("px-4・帯64", 16, 64)):
            print(f"- {c}×{r} {label}: " + " / ".join(f"{cell_size(w, h, c, r, px, footer)[0]:.1f}" for _, w, h in DEVICES[:2]))
    print("\n## PC 1280×800（帯 112、main の幅は制限しない）: " + "、".join(f"{c}×{r} {cell_size(1280, 800, c, r, 24)[0]:.1f}px" for c, r in ((6, 6), (8, 10), (10, 12))))


# ---------------------------------------------------------------- 境目を決める


def clamp(v, lo, hi):
    return min(max(v, lo), hi)


def nearest_cell(x, y, cols, rows):
    return clamp(math.floor(y + 0.5), 0, rows - 1), clamp(math.floor(x + 0.5), 0, cols - 1)


def edge_of(p, q):
    return (p, q) if p < q else (q, p)


def pick_border(x, y, cols, rows, dead=0.0, corner=0.0, walls="飛ばす", outside=0.5):
    """押した所から境目を選ぶ。walls は、いちばん近いのが盤の壁だったときに「何もしない」か、壁を「飛ばす」か。"""
    if not (-0.5 - outside <= x <= cols - 0.5 + outside and -0.5 - outside <= y <= rows - 0.5 + outside):
        return None
    r, c = nearest_cell(x, y, cols, rows)
    dx, dy = clamp(x - c, -0.5, 0.5), clamp(y - r, -0.5, 0.5)
    if max(abs(dx), abs(dy)) < dead or math.hypot(0.5 - abs(dx), 0.5 - abs(dy)) < corner:
        return None
    # 4つの境目への近さ。大きいほど近い
    for near, (dr, dc) in sorted([(-dy, (-1, 0)), (dx, (0, 1)), (dy, (1, 0)), (-dx, (0, -1))], reverse=True):
        p = (r + dr, c + dc)
        if 0 <= p[0] < rows and 0 <= p[1] < cols:
            return edge_of((r, c), p)
        if walls == "何もしない":
            return None
    return None


TAP_RULES = [
    ("いつも選ぶ", 0.0, 0.0),
    ("マスの中央 0.10 角は選ばない", 0.10, 0.0),
    ("マスの中央 0.15 角は選ばない", 0.15, 0.0),
    ("マスの中央 0.22 角は選ばない（見本）", 0.22, 0.0),
    ("マスの中央 0.30 角は選ばない", 0.30, 0.0),
    ("マスの角 0.10 以内は選ばない", 0.0, 0.10),
    ("中央 0.15 角と、角 0.10 以内は選ばない", 0.15, 0.10),
]


def tally_taps(edge, size, sigma, n, spread=0.0, down=0.0, **rule):
    rng = random.Random(SEED)
    (r1, c1), (r2, c2) = edge
    mx, my = (c1 + c2) / 2, (r1 + r2) / 2
    ok = bad = 0
    for _ in range(n):
        along = (rng.random() - 0.5) * spread
        x = mx + (along if c1 == c2 else 0) + rng.gauss(0, sigma) / size
        y = my + (along if r1 == r2 else 0) + (rng.gauss(0, sigma) + down) / size
        got = pick_border(x, y, 8, 10, **rule)
        ok += got == edge
        bad += got is not None and got != edge
    return f"{ok / n * 100:.1f} / {bad / n * 100:.1f} / {(n - ok - bad) / n * 100:.1f}"


def cmd_taps(n=40000):
    # いちばん近い境目の計算を、全部の境目への距離の総当たりと比べる
    rng, wrong = random.Random(SEED), 0
    every = [edge_of((r, c), (r + dr, c + dc)) for r in range(10) for c in range(8) for dr, dc in ((0, 1), (1, 0)) if r + dr < 10 and c + dc < 8]

    def gap(e, x, y):
        (r1, c1), (r2, c2) = e
        mx, my = (c1 + c2) / 2, (r1 + r2) / 2
        return math.hypot(x - mx, max(0, abs(y - my) - 0.5)) if r1 == r2 else math.hypot(max(0, abs(x - mx) - 0.5), y - my)

    for _ in range(5000):
        x, y = rng.uniform(0, 7), rng.uniform(0, 9)  # 壁が最寄りにならない所
        wrong += abs(gap(pick_border(x, y, 8, 10), x, y) - min(gap(e, x, y) for e in every)) > 1e-9
    print(f"確かめ: 総当たりと違う 5000点中 {wrong}点")
    inner = ((5, 3), (5, 4))
    for size in (41.5, 37.7, 33.9, 28.2):
        print(f"\n## 盤の内側の境目を狙う（マス {size}px、{n}回ずつ。狙いどおり / 別の境目 / 何も起きない、%）")
        print("| 決め方 | σ4・真ん中 | σ8・真ん中 | σ4・境目の中ほど6割 | σ8・同 | σ8・真ん中から下へ4px |\n|---|---|---|---|---|---|")
        for name, dead, corner in TAP_RULES if size in (41.5, 33.9) else (TAP_RULES[0], TAP_RULES[2], TAP_RULES[3]):
            args = dict(dead=dead, corner=corner)
            row = [tally_taps(inner, size, 4, n, **args), tally_taps(inner, size, 8, n, **args), tally_taps(inner, size, 4, n, 0.6, **args),
                   tally_taps(inner, size, 8, n, 0.6, **args), tally_taps(inner, size, 8, n, 0, 4, **args)]
            print(f"| {name} | " + " | ".join(row) + " |")
    print("\n## 壁ぎわの境目（いちばん上の行の、左右のマスの境目）を狙う。マスの中央 0.15 角は選ばない")
    print("| マス | 扱い | σ4 | σ8 |\n|---|---|---|---|")
    for size in (41.5, 33.9):
        for walls, outside in (("何もしない", 0.0), ("飛ばす", 0.0), ("飛ばす", 0.5)):
            args = dict(dead=0.15, walls=walls, outside=outside)
            print(f"| {size}px | 壁が最寄りなら{walls}・盤の外 {outside} まで受ける | " + " | ".join(tally_taps(((0, 3), (0, 4)), size, s, n, **args) for s in (4, 8)) + " |")
    print("\n## マスの真ん中（丸の上）を押したとき、×が付いてしまう割合")
    for size in (41.5, 33.9):
        for dead in (0.0, 0.15, 0.22, 0.30):
            row = []
            for s in (4, 8):
                rng = random.Random(SEED)
                row.append(sum(pick_border(3 + rng.gauss(0, s) / size, 5 + rng.gauss(0, s) / size, 8, 10, dead) is not None for _ in range(n)) / n * 100)
            print(f"- {size}px・中央 {dead:.2f} 角: σ4 {row[0]:.1f}% / σ8 {row[1]:.1f}%")


# ---------------------------------------------------------------- 輪と問題


class Grid:
    def __init__(self, cols, rows):
        self.cols, self.rows, self.edges, self.idx = cols, rows, [], {}
        for r in range(rows):
            for c in range(cols):
                for dr, dc in ((0, 1), (1, 0)):
                    if r + dr < rows and c + dc < cols:
                        self.idx[(r, c), (r + dr, c + dc)] = len(self.edges)
                        self.edges.append(((r, c), (r + dr, c + dc)))
        self.full = (1 << len(self.edges)) - 1
        self.around = {}
        for r in range(rows):
            for c in range(cols):
                self.around[r, c] = [self.edge(r, c, d) for d in range(4)]
        self.mid = [((a[1] + b[1]) / 2, (a[0] + b[0]) / 2) for a, b in self.edges]

    def edge(self, r, c, d):
        p, q = (r, c), (r + DIRS[d][0], c + DIRS[d][1])
        return self.idx.get(edge_of(p, q), -1)


def make_loop(g, rng, density=0.55):
    """マスの中心を頂点とみなし、くっつかないように広げた面の縁を輪にする。輪が通るマスを順に返す。"""
    cols, rows = g.cols - 1, g.rows - 1
    inside, fail = {(rng.randrange(rows), rng.randrange(cols))}, 0
    while len(inside) < int(cols * rows * density) and fail < 3000:
        r, c = cand = (rng.randrange(rows), rng.randrange(cols))
        ring = [(r - 1, c - 1), (r - 1, c), (r - 1, c + 1), (r, c + 1), (r + 1, c + 1), (r + 1, c), (r + 1, c - 1), (r, c - 1)]
        v = [p in inside for p in ring]
        touch = sum(v[i] for i in (1, 3, 5, 7))
        if cand in inside or sum(v[i] != v[(i + 1) % 8] for i in range(8)) != 2 or not touch or (touch >= 2 and rng.random() < 0.75):
            fail += 1
            continue
        inside.add(cand)
    nxt = {}
    for (r, c) in inside:
        for dr, dc, a, b in ((-1, 0, (r, c), (r, c + 1)), (1, 0, (r + 1, c), (r + 1, c + 1)), (0, -1, (r, c), (r + 1, c)), (0, 1, (r, c + 1), (r + 1, c + 1))):
            if (r + dr, c + dc) not in inside:
                nxt.setdefault(a, []).append(b)
                nxt.setdefault(b, []).append(a)
    start = min(nxt)
    path, prev, cur = [start], None, start
    while (step := next(q for q in nxt[cur] if q != prev)) != start:
        path.append(step)
        prev, cur = cur, step
    return path


def all_pearls(loop):
    n = len(loop)
    turn = [(loop[i - 1][0] - loop[(i + 1) % n][0]) * (loop[i - 1][1] - loop[(i + 1) % n][1]) != 0 for i in range(n)]
    out = {}
    for i, p in enumerate(loop):
        a, b = turn[i - 1], turn[(i + 1) % n]
        if turn[i] and not a and not b:
            out[p] = "B"
        elif not turn[i] and (a or b):
            out[p] = "W"
    return out


WAYS = [(), (0, 2), (1, 3), (0, 1), (1, 2), (2, 3), (3, 0)]


def cell_ways(g, r, c, kind):
    """そのマスの通り方を（糸になる境目, 糸にならない境目）のビットの組で並べる。"""
    out = []
    for way in WAYS:
        straight = bool(way) and (way[0] - way[1]) % 2 == 0
        if kind and (not way or straight != (kind == "W")):
            continue
        on = [g.around[r, c][d] for d in way]
        off = [g.around[r, c][d] for d in range(4) if d not in way]
        ahead = [g.edge(r + DIRS[d][0], c + DIRS[d][1], d) for d in way]
        options = [(on + ahead, off)] if kind == "B" else [(on, off + [a]) for a in ahead] if kind == "W" else [(on, off)]
        out += [(sum(1 << e for e in x), sum(1 << e for e in y if e >= 0)) for x, y in options if -1 not in x]
    return out


class Puzzle:
    def __init__(self, g, pearls):
        self.g, self.pearls = g, pearls
        self.ways = {p: cell_ways(g, *p, pearls.get(p)) for p in g.around}

    def forced(self, p, on, off):
        """マス p から決まる境目。矛盾していれば None。"""
        a = b = -1
        for x, y in self.ways[p]:
            if not (x & off or y & on):
                a, b = a & x, b & y
        return None if a == -1 else (a & ~on, b & ~off)

    def early_loops(self, on, off):
        """全部の丸を通る前に輪を閉じてしまう境目。矛盾していれば None。"""
        up = {}

        def find(p):
            while up.setdefault(p, p) != p:
                up[p] = up[up[p]]
                p = up[p]
            return p

        closed = []
        for e in bits_of(on):
            p, q = map(find, self.g.edges[e])
            if p == q:
                closed.append(p)
            up[p] = q
        roots = {find(p) for p in list(up)}
        joined = len(roots) == 1 and all(p in up for p in self.pearls)
        if closed:
            return 0 if len(closed) == 1 and joined else None
        ban = 0
        if not joined:
            for e in bits_of(self.g.full & ~on & ~off):
                p, q = self.g.edges[e]
                if p in up and q in up and find(p) == find(q):
                    ban |= 1 << e
        return ban


def bits_of(v):
    while v:
        low = v & -v
        yield low.bit_length() - 1
        v ^= low


def make_problem(cols, rows, seed, share):
    """輪が盤の半分以上のマスを通る盤。share は、置ける丸のうち残す割合。"""
    rng, g = random.Random(seed), Grid(cols, rows)
    loop = make_loop(g, rng)
    if len(loop) < cols * rows * 0.5:
        return None
    pearls = all_pearls(loop)
    left = rng.sample(sorted(pearls), round(len(pearls) * share))
    return Puzzle(g, {p: pearls[p] for p in left}), loop


def solving_order(z, loop):
    """直前に決めた所にいちばん近い所から順に決める人を模して、(見て分かるか, 糸か, 境目の一覧) と、止まった回数を返す。"""
    g, on, off, log, at, stuck = z.g, 0, 0, [], (0.0, 0.0), 0
    answer = sum(1 << g.idx[e] for e in edges_of(loop + loop[:1]))
    while on | off != g.full:
        found = []
        for p in z.ways:
            x, y = z.forced(p, on, off)
            full = sum(e >= 0 and on >> e & 1 for e in g.around[p]) == 2
            if x:
                found.append((False, True, list(bits_of(x))))
            if y:
                found.append((full, False, list(bits_of(y))))
        if not found and on != answer:
            ban = z.early_loops(on, off)
            stuck += not ban
            found = [(False, not ban, [e]) for e in bits_of(ban or answer & ~on)]
        elif not found:
            found = [(True, False, list(bits_of(g.full & ~on & ~off)))]  # 輪ができた後の残り
        seen, line, es = min(found, key=lambda f: (min(math.dist(at, g.mid[e]) for e in f[2]), not f[1]))
        es.sort(key=lambda e: math.dist(at, g.mid[e]))
        for e in es:
            on, off = (on | 1 << e, off) if line else (on, off | 1 << e)
        at = g.mid[es[-1]]
        log.append((seen, line, es))
        if on == answer:  # クリアすると終わる
            break
    assert on == answer and not on & off  # 決めた糸と×が、作った輪と食い違わない
    return log, stuck


# ---------------------------------------------------------------- なぞり


def finger_path(cells, sigma, cut, rng, speed=6.0, hz=60):
    """マス cells を結ぶ折れ線を、角を内側へ削り（長さ cut の移動平均）、手ぶれを足して 1/60 秒ごとに返す。

    手ぶれは、なぞる間ずっと続くずれと、揺れ（時定数 約0.1秒）に半分ずつ分け、合わせた標準偏差を sigma にする。
    """
    pts = [(c, r) for r, c in cells]
    total = len(pts) - 1

    def ideal(s):
        i = min(int(s), total - 1)
        t = s - i
        return pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t

    part = sigma / math.sqrt(2)
    off = (rng.gauss(0, part), rng.gauss(0, part))
    keep = math.exp(-1 / (0.1 * hz))
    wob = [rng.gauss(0, part), rng.gauss(0, part)]
    out = []
    steps = math.ceil(total / speed * hz)
    for i in range(steps + 1):
        s = total * i / steps
        half = min(cut / 2, s, total - s)
        near = [ideal(clamp(s + half * j / 4, 0, total)) for j in range(-4, 5)] if half > 0 else [ideal(s)]
        out.append((sum(p[0] for p in near) / len(near) + off[0] + wob[0], sum(p[1] for p in near) / len(near) + off[1] + wob[1]))
        wob = [w * keep + rng.gauss(0, part * math.sqrt(1 - keep * keep)) for w in wob]
    return out


def follow(path, cols, rows, advance=0.65, release=0.5, fill=True):
    """今のマスの中心から、縦横の大きい方へ advance 進んだら隣のマスへ移る。直前のマスへ戻れば1つ取り消す。通ったマスを返す。"""
    trail = [nearest_cell(*path[0], cols, rows)]

    def go(x, y, th):
        x, y = clamp(x, 0, cols - 1), clamp(y, 0, rows - 1)
        while True:
            r, c = trail[-1]
            dx, dy = x - c, y - r
            if max(abs(dx), abs(dy)) <= th:
                return
            p = (r, c + (1 if dx > 0 else -1)) if abs(dx) >= abs(dy) else (r + (1 if dy > 0 else -1), c)
            if len(trail) >= 2 and trail[-2] == p:
                trail.pop()
            else:
                trail.append(p)

    for (ax, ay), (bx, by) in zip(path, path[1:]):
        n = max(1, math.ceil(math.hypot(bx - ax, by - ay) * 6)) if fill else 1
        for i in range(1, n + 1):
            go(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, advance)
    if release < advance:
        go(*path[-1], release)
    return trail


def edges_of(trail):
    return [edge_of(p, q) for p, q in zip(trail, trail[1:])]


TRACE_RULES = [
    ("指のあるマスへ移る（見本。0.50）", 0.50, 0.50),
    ("0.55 進んだら移る", 0.55, 0.55),
    ("0.65 進んだら移る（一筆と同じ）", 0.65, 0.65),
    ("0.65・離すとき 0.50", 0.65, 0.50),
    ("0.75・離すとき 0.50", 0.75, 0.50),
]


def make_loops(cols, rows, n=40):
    rng, g, out = random.Random(SEED), Grid(cols, rows), []
    while len(out) < n:
        loop = make_loop(g, rng)
        if len(loop) >= cols * rows * 0.5:
            out.append(loop if rng.random() < 0.5 else loop[::-1])
    return out


def cmd_trace(n=2000):
    print(f"## なぞりの判定（輪の 3〜12 本続き、{n}回ずつ、1秒に6マス、60Hz）。狙いどおりの糸だけが引けた割合")
    print("| 盤とマス | 判定 | ぶれ0 | σ4・角どおり | σ4・角を丸める1.0 | σ8・角どおり | σ8・角を丸める1.0 |\n|---|---|---|---|---|---|---|")
    for cols, rows in ((7, 9), (8, 10), (9, 11), (10, 12), (12, 14)):
        size, loops = smallest(cols, rows), make_loops(cols, rows)
        ok = {name: [] for name, *_ in TRACE_RULES}
        for sg, cut in ((0, 0), (4, 0), (4, 1), (8, 0), (8, 1)):
            rng, hit = random.Random(SEED + 1), dict.fromkeys(ok, 0)
            for _ in range(n):
                loop = rng.choice(loops)
                k, s = rng.randint(3, 12), rng.randrange(len(loop))
                go = [loop[(s + i) % len(loop)] for i in range(k + 1)]
                path = finger_path(go, sg / size, cut, rng)
                for name, adv, rel in TRACE_RULES:
                    hit[name] += set(edges_of(follow(path, cols, rows, adv, rel))) == set(edges_of(go))
            for name in ok:
                ok[name].append(f"{hit[name] / n * 100:.1f}%")
        for name, row in ok.items():
            print(f"| {cols}×{rows} {size:.1f}px | {name} | " + " | ".join(row) + " |")
    print("\n## 続ける長さと速さ（0.65・離すとき 0.50、σ8・角を丸める1.0）")
    for cols, rows in ((8, 10), (10, 12)):
        size, loops = smallest(cols, rows), make_loops(cols, rows)
        for label, lens, speed in (("1〜2本", (1, 2), 6), ("3〜5本", (3, 5), 6), ("6〜12本", (6, 12), 6), ("13〜24本", (13, 24), 6), ("3〜12本・1秒に3マス", (3, 12), 3), ("3〜12本・1秒に12マス", (3, 12), 12)):
            rng, hit = random.Random(SEED + 2), 0
            for _ in range(n):
                loop = rng.choice(loops)
                k, s = min(rng.randint(*lens), len(loop) - 1), rng.randrange(len(loop))
                go = [loop[(s + i) % len(loop)] for i in range(k + 1)]
                hit += set(edges_of(follow(finger_path(go, 8 / size, 1, rng, speed), cols, rows))) == set(edges_of(go))
            print(f"- {cols}×{rows} {size:.1f}px {label}: {hit / n * 100:.1f}%")
    print("\n## 始めるマスの取り違え（マスの真ん中を狙って押す）")
    for size in (47.2, 41.5, 37.7, 33.9, 28.2):
        print(f"- {size}px: σ4 {(1 - cell_hit(size, 4)) * 100:.2f}% / σ8 {(1 - cell_hit(size, 8)) * 100:.1f}%")


# ---------------------------------------------------------------- 引く・消すの見分け


def by_first(before, trail):
    es = edges_of(trail)
    return (before - set(es) if es[0] in before else before | set(es)) if es else before


def by_flip(before, trail):
    now = set(before)
    for e in edges_of(trail):
        now ^= {e}
    return now


def by_all(before, trail):
    es = set(edges_of(trail))
    return before - es if es <= before else before | es


def by_all_but_last(erased):
    """引いた糸を erased 本以上なぞった後に1本だけ行き過ぎたときは、消すまま。"""

    def rule(before, trail):
        es = edges_of(trail)
        if len(es) > erased and set(es[:-1]) <= before:
            return before - set(es)
        return by_all(before, trail)

    return rule


def by_most(before, trail):
    es = set(edges_of(trail))
    return before - es if len(es & before) > len(es - before) else before | es


BEGIN_RULES = [
    ("最初の1本が糸なら消す、違えば引く（見本）", by_first),
    ("1本ずつ反対にする", by_flip),
    ("いつも引く（スリザーリンク）", lambda before, trail: before | set(edges_of(trail))),
    ("全部が引いた糸の上なら消す、1本でも新しければ引く", by_all),
    ("同上。ただし2本以上なぞった後の行き過ぎ1本は、消すまま", by_all_but_last(2)),
    ("同上。ただし3本以上なぞった後の行き過ぎ1本は、消すまま", by_all_but_last(3)),
    ("引いた糸の上の方が多ければ消す", by_most),
]


def begin_cases(loop, rng):
    """引いてある糸（輪の一部 4〜8本）に対する、なぞり方と、望む結果。"""
    n, s, size = len(loop), rng.randrange(len(loop)), rng.randint(4, 8)
    at = lambda i: loop[(s + i) % n]
    line = set(edges_of([at(i) for i in range(size + 1)]))
    run = lambda a, b: [at(i) for i in range(a, b + (1 if b >= a else -1), 1 if b >= a else -1)]
    k, m = rng.randint(1, 5), rng.randint(1, 2)
    back, mid = rng.randint(2, size - 1), rng.randrange(1, size - 1)
    yield "端から延ばす", line, run(size, size + k), line | set(edges_of(run(size, size + k)))
    yield "1〜2マス手前から延ばす", line, run(size - m, size + k), line | set(edges_of(run(size, size + k)))
    yield "離れた所から引いてつなぎ、1本行き過ぎる", line, run(size + k, size - 1), line | set(edges_of(run(size, size + k)))
    yield "端から2本以上なぞって消す", line, run(size, size - back), line - set(edges_of(run(size, size - back)))
    yield "全部なぞって消し、1本行き過ぎる", line, run(0, size + 1), set()
    yield "途中の1本だけなぞって消す", line, run(mid, mid + 1), line - set(edges_of(run(mid, mid + 1)))


def cmd_begin(n=2000):
    for cols, rows in ((8, 10), (10, 12)):
        size, loops = smallest(cols, rows), [l for l in make_loops(cols, rows) if len(l) >= 24]
        for sg in (0, 4, 8):
            rng = random.Random(SEED + 3)
            good, lost, names = {}, {}, []
            for _ in range(n if sg else 300):
                for case, before, go, want in begin_cases(rng.choice(loops), rng):
                    if case not in names:
                        names.append(case)
                    trail = follow(finger_path(go, sg / size, 1.0 if sg else 0, rng), cols, rows)
                    for name, rule in BEGIN_RULES:
                        got = rule(before, trail)
                        good[name, case] = good.get((name, case), 0) + (got == want)
                        lost[name, case] = lost.get((name, case), 0) + bool((before & want) - got)
            count = n if sg else 300
            print(f"\n## {cols}×{rows} {size:.1f}px・σ{sg}（{count}回ずつ、角を丸める）。望んだ盤になった割合 / 残したい糸が消えた割合（%）")
            print("| 決め方 | " + " | ".join(names) + " |\n|" + "---|" * (len(names) + 1))
            for name, _ in BEGIN_RULES:
                print(f"| {name} | " + " | ".join(f"{good[name, c] / count * 100:.0f} / {lost[name, c] / count * 100:.0f}" for c in names) + " |")


# ---------------------------------------------------------------- タップとなぞりの見分け


def release_result(a, b, size, how, cols=8, rows=10):
    """押した所 a から b へまっすぐ動いて離したときの結果。("糸", 境目の組) / ("×", 境目) / None。"""
    if how == "見本":  # 指のあるマスが変わったら引く。変わらなければ×
        trail = follow([a, b], cols, rows, 0.5, 0.5)
        if len(trail) > 1:
            return "糸", tuple(edges_of(trail))
        e = pick_border(*a, cols, rows, 0.22, walls="何もしない")
        return e and ("×", e)
    start, swipe = how  # なぞりとみなす距離、短いなぞりとみなす距離（None なら受けない）
    r, c = nearest_cell(*a, cols, rows)
    moved = math.hypot(b[0] - a[0], b[1] - a[1]) * size
    if moved >= start and max(abs(b[0] - c), abs(b[1] - r)) > 0.65:
        trail = follow([a, b], cols, rows)
        return ("糸", tuple(edges_of(trail))) if len(trail) > 1 else None
    if swipe is not None and moved >= swipe:
        dx, dy = b[0] - a[0], b[1] - a[1]
        if min(abs(dx), abs(dy)) > 0.7 * max(abs(dx), abs(dy)):
            return None
        ux, uy = ((1 if dx > 0 else -1), 0) if abs(dx) >= abs(dy) else (0, (1 if dy > 0 else -1))
        p = nearest_cell((a[0] + b[0] - ux) / 2, (a[1] + b[1] - uy) / 2, cols, rows)
        q = (p[0] + uy, p[1] + ux)
        return ("糸", (edge_of(p, q),)) if 0 <= q[0] < rows and 0 <= q[1] < cols else None
    e = pick_border(*a, cols, rows, 0.15)
    return e and ("×", e)


SPLIT_RULES = [("指のあるマスが変わったら引く（見本）", "見本"), ("0.65 と 16px・短いなぞりを受けない", (16, None)),
               ("0.65 と 16px・12px から短いなぞり", (16, 12)), ("0.65 と 16px・16px から短いなぞり", (16, 16)),
               ("0.65 と 16px・19px から短いなぞり", (16, 19)), ("0.65 と 16px・24px から短いなぞり", (16, 24))]


def cmd_split(n=40000):
    for size in (41.5, 33.9):
        print(f"\n## 境目の真ん中を押して×を付ける（マス {size}px）。狙いの× / 別の× / 糸が引かれる / 何も起きない（%）")
        print("| 見分け方 | σ4・押す間に2px動く | σ8・2px | σ8・4px | σ8・6px |\n|---|---|---|---|---|")
        want = ((5, 3), (5, 4))
        for name, how in SPLIT_RULES:
            row = []
            for sg, slide in ((4, 2), (8, 2), (8, 4), (8, 6)):
                rng, t = random.Random(SEED), [0, 0, 0, 0]
                for _ in range(n):
                    a = (3.5 + rng.gauss(0, sg) / size, 5 + rng.gauss(0, sg) / size)
                    b = (a[0] + rng.gauss(0, slide) / size, a[1] + rng.gauss(0, slide) / size)
                    got = release_result(a, b, size, how)
                    t[3 if not got else 2 if got[0] == "糸" else 0 if got[1] == want else 1] += 1
                row.append(" / ".join(f"{v / n * 100:.1f}" for v in t))
            print(f"| {name} | " + " | ".join(row) + " |")
        print(f"\n## 隣のマスへ短くなぞって離す（マス {size}px、始めと終わりがそれぞれ σ4・σ8 でぶれる）。狙いの糸 / ほかの糸 / ×が付く / 何も起きない（%）")
        lens = (0.5, 0.7, 1.0)
        print("| 見分け方 | " + " | ".join(f"σ{s}・{v}マス" for s in (4, 8) for v in lens) + " |\n|" + "---|" * (len(lens) * 2 + 1))
        for name, how in SPLIT_RULES:
            row = []
            for sg in (4, 8):
                for length in lens:
                    rng, t = random.Random(SEED), [0, 0, 0, 0]
                    for _ in range(n // 4):
                        a = (3 + rng.gauss(0, sg) / size, 5 + rng.gauss(0, sg) / size)
                        b = (3 + length + rng.gauss(0, sg) / size, 5 + rng.gauss(0, sg) / size)
                        got = release_result(a, b, size, how)
                        t[3 if not got else 2 if got[0] == "×" else 0 if got[1] == (want,) else 1] += 1
                    row.append(" / ".join(f"{v / (n // 4) * 100:.0f}" for v in t))
            print(f"| {name} | " + " | ".join(row) + " |")


# ---------------------------------------------------------------- 手数


def group_strokes(g, seq):
    """続けて決めた糸が1本の道につながるなら、1回のなぞりにまとめる。引く前からある糸につながる回数も数える。"""
    strokes, joined, longest, i, drawn = 0, 0, [], 0, set()
    while i < len(seq):
        if not seq[i][0]:
            i += 1
            continue
        ends, own, length = list(g.edges[seq[i][1]]), set(g.edges[seq[i][1]]), 1
        i += 1
        while i < len(seq) and seq[i][0]:
            p, q = g.edges[seq[i][1]]
            if p not in ends and q not in ends:
                break
            near, far = (p, q) if p in ends else (q, p)
            ends[ends.index(near)] = far
            own |= {p, q}
            length += 1
            i += 1
        strokes += 1
        joined += any(p in drawn for p in ends)
        drawn |= own
        longest.append(length)
    return strokes, joined, longest


def collect(cols, rows, share, want):
    got, seed = [], SEED
    while len(got) < want:
        made = make_problem(cols, rows, seed, share)
        seed += 1
        if made:
            got.append((made[0], *solving_order(*made)))
    return got


def cmd_marks():
    people = [("×を全部付ける", lambda seen: True), ("見て分かる×（糸が2本通ったマスのまわり）は付けない", lambda seen: not seen), ("×を付けない", lambda seen: False)]
    for cols, rows, share, want in ((6, 6, 1.0, 60), (8, 10, 1.0, 60), (8, 10, 0.5, 60), (10, 12, 1.0, 40)):
        got = collect(cols, rows, share, want)
        print(f"\n## {cols}×{rows}・置ける丸の {share * 100:.0f}% を残す（{want}盤、丸の中央値 {statistics.median(len(z.pearls) for z, *_ in got):g}、止まって答えをもらった回数の中央値 {statistics.median(k for *_, k in got):g}）。1問の手数の中央値")
        print("| 人 | 糸 | × | なぞり（うち引いてある糸につながる） | A なぞる＋押すと× | B 押すと 糸→×→空白（なぞりも可） | C 押すと ×→糸→空白、なぞらない | D 押すと 糸→×→空白、なぞらない | E なぞる＋糸/×の切り替えボタン（うち切り替え） |")
        print("|---|---|---|---|---|---|---|---|---|")
        for name, marks in people:
            rows_ = []
            for z, log, _ in got:
                seq = [(line, e) for seen, line, es in log if line or marks(seen) for e in es]
                lines, crosses = sum(v for v, _ in seq), sum(not v for v, _ in seq)
                strokes, joined, _ = group_strokes(z.g, seq)
                switches = sum(a[0] != b[0] for a, b in zip([(True, 0), *seq], seq))
                rows_.append((lines, crosses, strokes, joined, strokes + crosses, strokes + 2 * crosses, 2 * lines + crosses, lines + 2 * crosses, strokes + crosses + switches, switches))
            m = [f"{statistics.median(r[i] for r in rows_):g}" for i in range(10)]
            print(f"| {name} | {m[0]} | {m[1]} | {m[2]}（{m[3]}） | {m[4]} | {m[5]} | {m[6]} | {m[7]} | {m[8]}（{m[9]}） |")


def cmd_scroll():
    print("## 一画面に収まらない盤を、マスを保って動かしながら解くとき（marks と同じ試作の盤、置ける丸を全部残す。決めた境目の両隣のマスと、その1つ外までが見えていなければ動かす）")
    print("| 盤 | 全部入れたときのマス | 保つマス | 一度に見えるマス | 盤のうち見える割合 | 動かす回数の中央値（最大） | 決める場面の数 | 窓に入りきらないなぞりの割合 |\n|---|---|---|---|---|---|---|---|")
    for cols, rows, want in ((8, 10, 40), (9, 11, 40), (10, 12, 40), (12, 14, 40), (14, 18, 20)):
        got = collect(cols, rows, 1.0, want)
        for size in (42, 38):
            w, h = min((375 - 32 - FRAME) / size, cols), min((659 - 240 - FRAME) / size, rows)
            moves, scenes, long, strokes = [], [], 0, 0
            for z, log, _ in got:
                x = y = 0.0
                count = steps = 0
                run = []
                for seen, line, es in log:
                    if seen:
                        continue
                    steps += 1
                    cells = [p for e in es for p in z.g.edges[e]]
                    if line:
                        run += [(True, e) for e in es]
                    x1, x2 = max(min(c for _, c in cells) - 1, 0), min(max(c for _, c in cells) + 2, cols)
                    y1, y2 = max(min(r for r, _ in cells) - 1, 0), min(max(r for r, _ in cells) + 2, rows)
                    nx = x if x <= x1 and x2 <= x + w else clamp((x1 + x2 - w) / 2, 0, cols - w)
                    ny = y if y <= y1 and y2 <= y + h else clamp((y1 + y2 - h) / 2, 0, rows - h)
                    count += (nx, ny) != (x, y)
                    x, y = nx, ny
                moves.append(count)
                scenes.append(steps)
                i = 0
                while i < len(run):  # なぞりごとの広がり
                    part, ends = [run[i][1]], list(z.g.edges[run[i][1]])
                    i += 1
                    while i < len(run) and set(z.g.edges[run[i][1]]) & set(ends):
                        p, q = z.g.edges[run[i][1]]
                        near, far = (p, q) if p in ends else (q, p)
                        ends[ends.index(near)] = far
                        part.append(run[i][1])
                        i += 1
                    cells = [p for e in part for p in z.g.edges[e]]
                    strokes += 1
                    long += max(c for _, c in cells) - min(c for _, c in cells) + 1 > w or max(r for r, _ in cells) - min(r for r, _ in cells) + 1 > h
            print(f"| {cols}×{rows} | {smallest(cols, rows):.1f}px | {size}px | {w:.1f}×{h:.1f} | {w * h / cols / rows * 100:.0f}% | {statistics.median(moves):g}（{max(moves)}） | {statistics.median(scenes):g} | {long / strokes * 100:.1f}% |")


def main():
    cmds = {"layout": cmd_layout, "taps": cmd_taps, "trace": cmd_trace, "begin": cmd_begin, "split": cmd_split, "marks": cmd_marks, "scroll": cmd_scroll}
    ap = argparse.ArgumentParser()
    ap.add_argument("what", choices=[*cmds, "all"])
    what = ap.parse_args().what
    for name, f in cmds.items():
        if what in (name, "all"):
            print(f"\n# {name}\n")
            f()


if __name__ == "__main__":
    main()
