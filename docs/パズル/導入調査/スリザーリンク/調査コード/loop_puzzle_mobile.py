"""スリザーリンク（loop-puzzle）スマホ操作の調査。

ブラウザは使わず、今のプレイ画面の骨格（Tailwind のクラスと定数）から点の間隔を計算し、
手ぶれを入れたタップとなぞりを模擬して、辺の決め方・なぞりの判定・×の付け方を比べる。
標準ライブラリだけで動き、seed は固定。

    python3 loop_puzzle_mobile.py layout   # 点の間隔、既存ゲームとの比較、一画面に収まる上限
    python3 loop_puzzle_mobile.py taps     # 辺を押し分けられる割合、何もしない範囲、最外周の外側
    python3 loop_puzzle_mobile.py trace    # なぞりの判定の比較、戻りなぞり、なぞりの始点
    python3 loop_puzzle_mobile.py split    # タップとなぞりの見分け、同じ辺を続けて押したとき
    python3 loop_puzzle_mobile.py marks    # ×の付け方ごとの手数（問題を作って推理をなぞる）
    python3 loop_puzzle_mobile.py all

長さの単位は、断りが無ければ点の間隔を 1 とする。σ は一筆パズル PoC・橋をかけろ・美術館の調査と同じ 4px と 8px。
既存ゲームの式と画面の骨格の値は docs/パズル/導入調査/美術館/調査コード/light_up_mobile.py を写した。
問題の作り方（輪・数字・解法）は、認識合わせの見本に使った試算を写して書き直した。本番の問題集ではない。
"""

from __future__ import annotations

import argparse
import math
import random
import statistics

SEED = 20261222
BRAND, HEADER, BOTTOM, FOOTER = 28, 72, 12, 112
DEVICES = [("iPhone 6 相当", 375, 667), ("iPhone 16 相当", 393, 659), ("320×568（参考）", 320, 568)]
SPACING = 39.5  # 8×10 の点の間隔（iPhone 16 相当。layout の結果で、2つの端末の小さい方）

# ---------------------------------------------------------------- 寸法


def play_area(w, h, px, py, footer):
    return w - 2 * px, h - BRAND - HEADER - 2 * py - footer - BOTTOM


def existing_cells(w, h):
    ms = min(w - 16, 512)
    out = {"マインスイーパー12列": (ms - 16 - 44) / 12}
    cw, ch = play_area(w, h, 4, 8, 60)
    out["リフレクション10×10"] = min(cw, ch, 704) / 12
    cw, ch = play_area(w, h, 8, 8, FOOTER)
    out["橋をかけろ10×10"] = min(cw, ch) / 10.4
    cw, ch = play_area(w, h, 12, 8, FOOTER)
    out["美術館10×10"] = (min(cw, ch, 672) - 4) / 10
    out["タクズ8×8"] = (min(cw, ch, 672) - 28) / 8
    cw, ch = play_area(w, h, 16, 8, FOOTER)
    out["一筆8×8"] = min(cw, ch, 640) / 8
    return out


def spacing(w, h, cols, rows, px=12, margin=0.3, footer=FOOTER):
    cw, ch = play_area(w, h, px, 8, footer)
    a, b = cw / (cols + 2 * margin), ch / (rows + 2 * margin)
    return (a, "幅") if a <= b else (b, "高さ")


def cmd_layout():
    print("## 既存ゲームの最大盤面のマス（px）")
    for name, w, h in DEVICES:
        print(f"- {name} {w}×{h}: " + "、".join(f"{k} {v:.1f}" for k, v in existing_cells(w, h).items()))
    print("\n## 点の間隔（px）: main px-3 py-2、盤の外側の余白 0.3 間隔、帯 112")
    boards = [(5, 6), (6, 7), (6, 8), (7, 8), (7, 9), (8, 9), (8, 10), (8, 11), (9, 11), (9, 12), (10, 12)]
    print("| 端末 | " + " | ".join(f"{c}×{r}" for c, r in boards) + " |")
    print("|" + "---|" * (len(boards) + 1))
    for name, w, h in DEVICES:
        cells = []
        for c, r in boards:
            s, by = spacing(w, h, c, r)
            cells.append(f"{s:.1f}{'(高)' if by == '高さ' else ''}")
        print(f"| {name} | " + " | ".join(cells) + " |")
    print("(高) は高さで決まる。ほかは幅で決まる。")
    print("\n## 8×10 の点の間隔: 左右の余白と盤の外側の余白を変える（値 / いちばん左の点の画面端からの距離）")
    print("| 骨格 | " + " | ".join(n for n, _, _ in DEVICES) + " |")
    print("|" + "---|" * (len(DEVICES) + 1))
    for px in (8, 12, 16):
        for m in (0.15, 0.3, 0.5):
            row = []
            for _, w, h in DEVICES:
                s, by = spacing(w, h, 8, 10, px, m)
                row.append(f"{s:.1f}{'(高)' if by == '高さ' else ''} / {(w - 8 * s) / 2:.0f}")
            print(f"| px {px}・余白 {m} | " + " | ".join(row) + " |")
    print(f"\n参考: PC 1280×800 の 8×10 は {spacing(1280, 800, 8, 10)[0]:.1f}px")
    print("\n## 帯の高さを変えたときの 8×10")
    for f in (64, 112, 160):
        print(f"- 帯 {f}: " + "、".join(f"{n} {spacing(w, h, 8, 10, footer=f)[0]:.1f}" for n, w, h in DEVICES))
    print("\n## 点の間隔の目安ごとの、列ごとの行数の上限（帯 112）")
    for name, w, h in DEVICES[:2]:
        for t in (40, 39, 36, 34):
            got = []
            for c in range(6, 12):
                r = 0
                while spacing(w, h, c, r + 1)[0] >= t:
                    r += 1
                if r:
                    got.append(f"{c}列×{r}行")
            print(f"- {name} {t}px 以上: " + ("、".join(got) or "無し"))


# ---------------------------------------------------------------- 辺を決める


def nearest_edge(x, y, cols, rows):
    """押した所からいちばん近い辺と、2番目に近い辺との距離の差。盤の外は、盤の縁へ寄せてから決める。"""
    x, y = min(max(x, 0.0), cols), min(max(y, 0.0), rows)
    c, r = min(int(x), cols - 1), min(int(y), rows - 1)
    fx, fy = x - c, y - r
    sides = sorted([(fy, ("h", r, c)), (1 - fy, ("h", r + 1, c)), (fx, ("v", r, c)), (1 - fx, ("v", r, c + 1))])
    return sides[0][1], sides[1][0] - sides[0][0]


def middle(edge):
    k, r, c = edge
    return (c + 0.5, r) if k == "h" else (c, r + 0.5)


def tap_rule(name):
    """押した所 → 選ぶ辺（選ばないなら None）。"""

    def rule(x, y):
        e, gap = nearest_edge(x, y, 8, 10)
        mx, my = middle(e)
        to_mid = math.hypot(x - mx, y - my)
        cx, cy = math.floor(x) + 0.5, math.floor(y) + 0.5
        to_center = math.hypot(x - cx, y - cy)
        to_dot = math.hypot(x - round(x), y - round(y))
        if name.startswith("辺の中央から"):
            return e if to_mid <= float(name.split()[1]) else None
        if name.startswith("マスの中央"):
            return e if to_center >= float(name.split()[1]) else None
        if name.startswith("点の近く"):
            return e if to_dot >= float(name.split()[1]) else None
        if name.startswith("差が"):
            return e if gap >= float(name.split()[1]) else None
        return e

    return rule


TAP_RULES = [
    "いつも選ぶ",
    "マスの中央 0.10 以内は選ばない",
    "マスの中央 0.20 以内は選ばない",
    "点の近く 0.15 以内は選ばない",
    "差が 0.10 より小さければ選ばない",
    "差が 0.20 より小さければ選ばない",
    "辺の中央から 0.42 以内だけ（見本）",
    "辺の中央から 0.35 以内だけ",
]


def cmd_taps(n=60000):
    print("## 辺ごとの押せる範囲")
    print("押した所からいちばん近い辺を選ぶと、1本の辺の範囲は、両端の点と両隣のマスの中央を頂点にした正方形（45度傾き）。")
    for s in (40.3, SPACING, 34.0):
        print(f"- 間隔 {s}px: 対角線 {s:.1f}px、辺の長さ {s * math.sqrt(0.5):.1f}px、中央からの安全な半径 {s * math.sqrt(2) / 4:.1f}px")
    print("\n## いちばん近い辺をいつも選ぶとき、辺の中央を狙って当たる割合（式）と、マスの中央を狙うマスのゲーム")
    p = lambda half, sg: math.erf(half / (sg * math.sqrt(2))) ** 2
    for name, w, h in DEVICES[:2]:
        for c, r in ((5, 6), (6, 8), (7, 9), (8, 10), (9, 12), (10, 12)):
            s = spacing(w, h, c, r)[0]
            half = s * math.sqrt(2) / 4
            print(f"- {name} {c}×{r} {s:.1f}px: σ4 {p(half, 4) * 100:.1f}% / σ6 {p(half, 6) * 100:.1f}% / σ8 {p(half, 8) * 100:.1f}%")
        for k, v in existing_cells(w, h).items():
            print(f"  - {k} {v:.1f}px: σ4 {p(v / 2, 4) * 100:.1f}% / σ8 {p(v / 2, 8) * 100:.1f}%")
    print(f"\n## 何もしない範囲の比較（間隔 {SPACING}px、内側の辺、{n}回ずつ。狙いどおり / 別の辺 / 何も起きない）")
    aims = [("中央を狙う", 0.0, 0.0), ("辺の中ほど6割のどこか", 0.6, 0.0), ("中央を狙い下へ4pxずれる", 0.0, 4.0)]
    for sg in (4, 8):
        print(f"\n### σ{sg}px")
        print("| 決め方 | " + " | ".join(a[0] for a in aims) + " |")
        print("|" + "---|" * (len(aims) + 1))
        for name in TAP_RULES:
            rule, row = tap_rule(name), []
            for _, spread, down in aims:
                rng = random.Random(SEED)
                ok = bad = 0
                for i in range(n):
                    edge = ("h", 5, 4) if i % 2 else ("v", 5, 4)
                    x, y = middle(edge)
                    along = (rng.random() - 0.5) * spread
                    x, y = (x + along, y) if edge[0] == "h" else (x, y + along)
                    e = rule(x + rng.gauss(0, sg) / SPACING, y + (rng.gauss(0, sg) + down) / SPACING)
                    ok += e == edge
                    bad += e is not None and e != edge
                row.append(f"{ok / n * 100:.1f} / {bad / n * 100:.1f} / {(n - ok - bad) / n * 100:.1f}")
            print(f"| {name} | " + " | ".join(row) + " |")
    print("\n## 最外周の辺: 盤の外側をどこまで受けるか（上端の辺の中央を狙う。狙いどおりの割合）")
    print("| 外側で受ける幅 | σ4 | σ8 |\n|---|---|---|")
    for out in (0.0, 0.15, 0.3, 0.5, 1.0):
        row = []
        for sg in (4, 8):
            rng = random.Random(SEED)
            ok = 0
            for _ in range(n):
                x, y = 4.5 + rng.gauss(0, sg) / SPACING, rng.gauss(0, sg) / SPACING
                ok += y >= -out and nearest_edge(x, y, 8, 10)[0] == ("h", 0, 4)
            row.append(f"{ok / n * 100:.1f}%")
        print(f"| {out}（{out * SPACING:.0f}px） | " + " | ".join(row) + " |")


# ---------------------------------------------------------------- 問題


class Board:
    def __init__(self, cols, rows):
        self.cols, self.rows = cols, rows
        self.edges, idx = [], {}
        for r in range(rows + 1):
            for c in range(cols):
                idx["h", r, c] = len(self.edges)
                self.edges.append(((r, c), (r, c + 1)))
        for r in range(rows):
            for c in range(cols + 1):
                idx["v", r, c] = len(self.edges)
                self.edges.append(((r, c), (r + 1, c)))
        self.cell = {
            (r, c): [idx["h", r, c], idx["h", r + 1, c], idx["v", r, c], idx["v", r, c + 1]]
            for r in range(rows)
            for c in range(cols)
        }
        self.dot = {}
        for i, (a, b) in enumerate(self.edges):
            self.dot.setdefault(a, []).append(i)
            self.dot.setdefault(b, []).append(i)
        self.cells_of = [[] for _ in self.edges]
        for k, es in self.cell.items():
            for e in es:
                self.cells_of[e].append(k)
        self.mid = [((a[1] + b[1]) / 2, (a[0] + b[0]) / 2) for a, b in self.edges]


def make_solution(b, rng, density):
    inside = {(rng.randrange(b.rows), rng.randrange(b.cols))}
    fail = 0
    while len(inside) < int(b.cols * b.rows * density) and fail < 4000:
        r, c = cand = (rng.randrange(b.rows), rng.randrange(b.cols))
        ring = [(r - 1, c - 1), (r - 1, c), (r - 1, c + 1), (r, c + 1), (r + 1, c + 1), (r + 1, c), (r + 1, c - 1), (r, c - 1)]
        v = [p in inside for p in ring]
        touch = sum(v[i] for i in (1, 3, 5, 7))
        turns = sum(v[i] != v[(i + 1) % 8] for i in range(8))
        if cand in inside or turns != 2 or not touch or (touch >= 2 and rng.random() < 0.75):
            fail += 1
            continue
        inside.add(cand)
    return [sum(k in inside for k in cs) == 1 for cs in b.cells_of]


class Contradiction(Exception):
    pass


def line_groups(b, st):
    parent = {}

    def find(x):
        while parent.setdefault(x, x) != x:
            x = parent[x]
        return x

    closed = 0
    for e, v in enumerate(st):
        if v == 1:
            p, q = find(b.edges[e][0]), find(b.edges[e][1])
            closed += p == q
            if p != q:
                parent[p] = q
    return parent, find, closed


def deductions(b, clues, st):
    """今すぐ決められるまとまりを (種類, 決める値, 辺の一覧) で返す。矛盾していれば Contradiction。"""
    out = []
    for k, n in clues.items():
        on = sum(st[e] == 1 for e in b.cell[k])
        un = [e for e in b.cell[k] if st[e] == 0]
        if on > n or on + len(un) < n:
            raise Contradiction
        if un and on == n:
            out.append(("数字が満ちた", -1, un))
        elif un and on + len(un) == n:
            out.append(("数字の残り", 1, un))
    for es in b.dot.values():
        on = sum(st[e] == 1 for e in es)
        un = [e for e in es if st[e] == 0]
        if on > 2 or (on == 1 and not un):
            raise Contradiction
        if un and on == 2:
            out.append(("点に線が2本", -1, un))
        elif len(un) == 1:
            out.append(("線の続き", 1, un) if on == 1 else ("行き止まり", -1, un))
    parent, find, closed = line_groups(b, st)
    roots = {find(x) for x in list(parent)}
    fits = lambda extra: all(sum(st[e] == 1 or e == extra for e in b.cell[k]) == n for k, n in clues.items())
    if closed:
        if closed > 1 or len(roots) > 1 or not fits(None):
            raise Contradiction
        rest = [e for e, v in enumerate(st) if v == 0]
        return [("輪が閉じた", -1, rest)] if rest else []
    if not out:
        for e, v in enumerate(st):
            p, q = b.edges[e]
            if v == 0 and p in parent and q in parent and find(p) == find(q) and not (len(roots) == 1 and fits(e)):
                out.append(("輪を早く閉じない", -1, [e]))
    return out


def settle(b, clues, st):
    while found := deductions(b, clues, st):
        for _, v, es in found:
            for e in es:
                if st[e] == -v:
                    raise Contradiction
                st[e] = v
    return st


def one_look_ahead(b, clues, st):
    for e in range(len(st)):
        if st[e] == 0:
            for v in (1, -1):
                trial = st[:]
                trial[e] = v
                try:
                    settle(b, clues, trial)
                except Contradiction:
                    return e, -v
    return None


def solvable(b, clues, look_ahead):
    st = settle(b, clues, [0] * len(b.edges))
    while 0 in st:
        hit = one_look_ahead(b, clues, st) if look_ahead else None
        if hit is None:
            return False
        st[hit[0]] = hit[1]
        settle(b, clues, st)
    return True


def make_problem(cols, rows, seed, density, min_clues, look_ahead):
    rng = random.Random(seed)
    b = Board(cols, rows)
    sol = make_solution(b, rng, density)
    clues = {k: sum(sol[e] for e in es) for k, es in b.cell.items()}
    if not solvable(b, clues, look_ahead):
        return None
    order = list(clues)
    rng.shuffle(order)
    for k in order:
        if len(clues) <= min_clues:
            break
        fewer = {x: n for x, n in clues.items() if x != k}
        if solvable(b, fewer, look_ahead):
            clues = fewer
    return b, sol, clues


def solving_order(b, clues):
    """直前に決めた所にいちばん近い手がかりから順に決める人を模して、(種類, 値, 辺の一覧) を並べる。"""
    st, log, at = [0] * len(b.edges), [], (0.0, 0.0)
    while 0 in st:
        found = deductions(b, clues, st)
        if not found:
            e, v = one_look_ahead(b, clues, st)
            found = [("先読み", v, [e])]
        dist = lambda g: min(math.dist(at, b.mid[e]) for e in g[2])
        kind, v, es = min(found, key=dist)
        es = sorted(es, key=lambda e: math.dist(at, b.mid[e]))
        for e in es:
            st[e] = v
        at = b.mid[es[-1]]
        log.append((kind, v, es))
    return log


# ---------------------------------------------------------------- なぞり


def loop_dots(b, sol):
    nxt = {}
    for e, on in enumerate(sol):
        if on:
            p, q = b.edges[e]
            nxt.setdefault(p, []).append(q)
            nxt.setdefault(q, []).append(p)
    start = min(nxt)
    path, prev, cur = [start], None, start
    while True:
        step = next(q for q in nxt[cur] if q != prev)
        if step == start:
            return path
        path.append(step)
        prev, cur = cur, step


def finger_path(dots, sigma, cut, rng, speed=6.0, hz=60):
    """点 dots を結ぶ折れ線を、角を内側へ削り（長さ cut の移動平均）、手ぶれを足して 1/60 秒ごとに返す。

    手ぶれは、なぞる間ずっと続くずれと、揺れ（時定数 約0.1秒）に半分ずつ分け、合わせた標準偏差を sigma にする。
    """
    pts = [(c, r) for r, c in dots]
    total = len(pts) - 1

    def ideal(s):
        s = min(max(s, 0.0), total)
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
        near = [ideal(s + half * j / 4) for j in range(-4, 5)] if half > 0 else [ideal(s)]
        x, y = sum(p[0] for p in near) / len(near), sum(p[1] for p in near) / len(near)
        out.append((x + off[0] + wob[0], y + off[1] + wob[1]))
        wob = [w * keep + rng.gauss(0, part * math.sqrt(1 - keep * keep)) for w in wob]
    return out


def edge_of(p, q):
    return (p, q) if p < q else (q, p)


def edge_key(e):
    k, r, c = e
    return ((r, c), (r, c + 1)) if k == "h" else ((r, c), (r + 1, c))


class DotTrace:
    """点を順にたどる判定。直前の点へ戻れば、最後の1本を取り消す。"""

    def __init__(self, x, y):
        self.dots = [(round(y), round(x))]

    def step(self, dr, dc):
        r, c = self.dots[-1]
        p = (r + dr, c + dc)
        if not (0 <= p[0] <= 10 and 0 <= p[1] <= 8):
            return False
        if len(self.dots) >= 2 and self.dots[-2] == p:
            self.dots.pop()
        else:
            self.dots.append(p)
        return True

    def edges(self):
        return {edge_of(p, q) for p, q in zip(self.dots, self.dots[1:])}


def by_paint(limit):
    def run(path):
        got = set()
        for x, y in path:
            e, _ = nearest_edge(x, y, 8, 10)
            if math.dist((x, y), middle(e)) <= limit:
                got.add(edge_key(e))
        return got

    return run


def by_axis(threshold, release=None):
    """今の点から、縦横の大きい方へ threshold 進んだら隣の点へ移る。離したときだけ release まで緩める。"""

    def advance(t, x, y, th):
        while True:
            r, c = t.dots[-1]
            dx, dy = x - c, y - r
            if max(abs(dx), abs(dy)) < th:
                return
            go = (0, 1 if dx > 0 else -1) if abs(dx) >= abs(dy) else (1 if dy > 0 else -1, 0)
            if not t.step(*go):
                return

    def run(path):
        t = DotTrace(*path[0])
        for x, y in path[1:]:
            advance(t, x, y, threshold)
        if release is not None:
            advance(t, *path[-1], release)
        return t.edges()

    return run


def by_arrival(radius, diagonal):
    """隣の点から radius 以内に入ったら引く。diagonal なら、斜め隣に着いたとき近くを通った方の角の点を経由する。"""

    def run(path):
        t = DotTrace(*path[0])
        closest = {}
        for x, y in path[1:]:
            r, c = t.dots[-1]
            for p in ((r, c + 1), (r, c - 1), (r + 1, c), (r - 1, c)):
                closest[p] = min(closest.get(p, 9.0), math.dist((x, y), (p[1], p[0])))
            nr, nc = round(y), round(x)
            if (nr, nc) == (r, c) or math.dist((x, y), (nc, nr)) > radius:
                continue
            dr, dc = nr - r, nc - c
            if abs(dr) + abs(dc) == 1:
                t.step(dr, dc)
                closest = {}
            elif diagonal and abs(dr) == 1 and abs(dc) == 1:
                if closest.get((r, nc), 9) <= closest.get((nr, c), 9):
                    t.step(0, dc) and t.step(dr, 0)
                else:
                    t.step(dr, 0) and t.step(0, dc)
                closest = {}
        return t.edges()

    return run


TRACE_RULES = [
    ("近い辺を全部引く", by_paint(9)),
    ("辺の中央 0.30 以内を引く（見本）", by_paint(0.30)),
    ("辺の中央 0.20 以内を引く", by_paint(0.20)),
    ("隣の点の 0.30 以内に着いたら引く", by_arrival(0.30, False)),
    ("隣の点の 0.40 以内に着いたら引く", by_arrival(0.40, False)),
    ("隣の点の 0.30 以内・斜めは角を補う", by_arrival(0.30, True)),
    ("隣の点の 0.40 以内・斜めは角を補う", by_arrival(0.40, True)),
    ("縦横の大きい方へ 0.55 進んだら引く", by_axis(0.55)),
    ("縦横の大きい方へ 0.65 進んだら引く", by_axis(0.65)),
    ("縦横の大きい方へ 0.75 進んだら引く", by_axis(0.75)),
    ("0.65 進んだら引く・離すとき 0.50", by_axis(0.65, 0.50)),
    ("0.75 進んだら引く・離すとき 0.50", by_axis(0.75, 0.50)),
]


def strokes(n, back):
    rng = random.Random(SEED)
    loops = []
    while len(loops) < 40:
        b = Board(8, 10)
        dots = loop_dots(b, make_solution(b, rng, 0.45))
        if len(dots) >= 40:
            loops.append(dots)
    for _ in range(n):
        dots = rng.choice(loops)
        k, s = rng.randint(3, 12), rng.randrange(len(dots))
        if rng.random() < 0.5:
            dots = dots[::-1]
        go = [dots[(s + i) % len(dots)] for i in range(k + 1)]
        want = go
        if back:
            m = rng.randint(1, 2)
            want = go[: k + 1 - m]
            go = go + go[-2 : -2 - m : -1]
        yield go, {edge_of(p, q) for p, q in zip(want, want[1:])}


def cmd_trace(n=3000):
    print(f"## なぞりの判定（8×10 の輪の 3〜12 本続き、{n}回ずつ、間隔 {SPACING}px、1秒に6間隔、60Hz）")
    print("値は、狙いどおりの線だけが引けた割合 / 100回あたりの余分な線 / 100回あたりの足りない線")
    conds = [("σ4・角どおり", 4, 0.0), ("σ4・角を丸める1.0", 4, 1.0), ("σ8・角どおり", 8, 0.0), ("σ8・角を丸める1.0", 8, 1.0), ("σ8・角を丸める1.5", 8, 1.5)]
    for back in (False, True):
        print("\n### " + ("行き過ぎて1〜2点戻って離す" if back else "進むだけ"))
        print("| 判定 | " + " | ".join(c[0] for c in conds) + " |")
        print("|" + "---|" * (len(conds) + 1))
        cells = {name: [] for name, _ in TRACE_RULES}
        for _, sg, cut in conds:
            rng = random.Random(SEED + 1)
            tally = {name: [0, 0, 0] for name, _ in TRACE_RULES}
            for go, want in strokes(n, back):
                path = finger_path(go, sg / SPACING, cut, rng)
                for name, rule in TRACE_RULES:
                    got = rule(path)
                    t = tally[name]
                    t[0] += got == want
                    t[1] += len(got - want)
                    t[2] += len(want - got)
            for name, t in tally.items():
                cells[name].append(f"{t[0] / n * 100:.1f}% / {t[1] / n * 100:.0f} / {t[2] / n * 100:.0f}")
        for name, row in cells.items():
            print(f"| {name} | " + " | ".join(row) + " |")
    print("\n## なぞる速さを変えたときの「0.65 進んだら引く・離すとき 0.50」（σ8・角を丸める1.0、進むだけ）")
    for speed in (3, 6, 12, 20):
        rng, ok = random.Random(SEED + 1), 0
        for go, want in strokes(n, False):
            ok += by_axis(0.65, 0.50)(finger_path(go, 8 / SPACING, 1.0, rng, speed)) == want
        print(f"- 1秒に{speed}間隔（1コマに {speed / 60:.2f} 間隔）: {ok / n * 100:.1f}%")
    print("\n## なぞり始めの点の取り違え（点を狙って押し、いちばん近い点を始点にする）")
    for sg in (4, 8):
        half = SPACING / 2
        print(f"- σ{sg}: 別の点になる割合 {(1 - math.erf(half / (sg * math.sqrt(2))) ** 2) * 100:.2f}%")


# ---------------------------------------------------------------- タップとなぞりの見分け


def cmd_split(n=60000):
    print(f"## タップがなぞりになる割合（間隔 {SPACING}px。押している間に指が動く量を、縦横それぞれ標準偏差 2 / 4 / 6px とした仮の値）")
    print("| なぞりとみなす条件 | 動き2px | 動き4px | 動き6px |\n|---|---|---|---|")

    def share(is_trace, slide):
        rng = random.Random(SEED)
        hit = 0
        for _ in range(n):
            x, y = 4.5 + rng.gauss(0, 8) / SPACING, 5 + rng.gauss(0, 8) / SPACING
            ux, uy = x + rng.gauss(0, slide) / SPACING, y + rng.gauss(0, slide) / SPACING
            hit += is_trace(x, y, ux, uy)
        return hit / n * 100

    def next_dot(th):
        def f(x, y, ux, uy):
            return max(abs(ux - round(x)), abs(uy - round(y))) >= th
        return f

    def moved(px):
        return lambda x, y, ux, uy: math.hypot(ux - x, uy - y) * SPACING >= px

    both = lambda th, px: lambda *a: next_dot(th)(*a) and moved(px)(*a)
    for name, f in [
        ("最寄りの点から縦横どちらかへ 0.65 進んだ", next_dot(0.65)),
        ("押した所から 8px 動いた", moved(8)),
        ("押した所から 12px 動いた", moved(12)),
        ("0.65 進み、かつ 12px 動いた", both(0.65, 12)),
        ("0.65 進み、かつ 16px 動いた", both(0.65, 16)),
    ]:
        print(f"| {name} | " + " | ".join(f"{share(f, s):.2f}%" for s in (2, 4, 6)) + " |")

    print("\n## 同じ辺を続けて2回押す（線 → ×）とき、2回とも狙いの辺に入る割合")
    print("続けて押す2回目のぶれは、1回目に触れた所からのずれとして 3 / 5px、または狙いからやり直す 8px の仮の値")
    print("| 2回目の扱い | σ4・ずれ3 | σ8・ずれ3 | σ8・ずれ5 | σ8・やり直し8 |\n|---|---|---|---|---|")
    conds = [(4, 3, True), (8, 3, True), (8, 5, True), (8, 8, False)]
    for keep in (0, 8, 12, 16):
        row = []
        for sg, re, near in conds:
            rng = random.Random(SEED)
            ok = 0
            for _ in range(n):
                x, y = 4.5 + rng.gauss(0, sg) / SPACING, 5 + rng.gauss(0, sg) / SPACING
                bx, by = (x, y) if near else (4.5, 5.0)
                x2, y2 = bx + rng.gauss(0, re) / SPACING, by + rng.gauss(0, re) / SPACING
                e1 = nearest_edge(x, y, 8, 10)[0]
                e2 = e1 if math.hypot(x2 - x, y2 - y) * SPACING < keep else nearest_edge(x2, y2, 8, 10)[0]
                ok += e1 == e2 == ("h", 5, 4)
            row.append(f"{ok / n * 100:.1f}%")
        print(f"| {'毎回いちばん近い辺' if not keep else f'前に触れた所から {keep}px 以内は同じ辺'} | " + " | ".join(row) + " |")
    print("\n隣り合う辺（中央どうし 0.71 間隔）を続けて押したとき、2回目が前の辺に取られる割合")
    for keep in (8, 12, 16):
        row = []
        for sg in (4, 8):
            rng = random.Random(SEED)
            hit = 0
            for _ in range(n):
                d = (0.5 * SPACING + rng.gauss(0, sg) - rng.gauss(0, sg), 0.5 * SPACING + rng.gauss(0, sg) - rng.gauss(0, sg))
                hit += math.hypot(*d) < keep
            row.append(f"σ{sg} {hit / n * 100:.1f}%")
        print(f"- {keep}px 以内: " + "、".join(row))


# ---------------------------------------------------------------- ×の付け方


def count_inputs(b, log, marks):
    """marks が選んだ × だけを付ける人の、付け方ごとの手数。"""
    seq = []
    for kind, v, es in log:
        if v == 1 or marks(kind):
            seq += [(v, e) for e in es]
    lines, crosses = sum(v == 1 for v, _ in seq), sum(v == -1 for v, _ in seq)
    switches, mode = 0, 1
    for v, _ in seq:
        switches += v != mode
        mode = v
    pulls, i = 0, 0
    while i < len(seq):  # 続けて決めた線が1本の道につながるなら、1回のなぞりで引く
        if seq[i][0] == -1:
            i += 1
            continue
        ends = list(b.edges[seq[i][1]])
        i += 1
        while i < len(seq) and seq[i][0] == 1:
            p, q = b.edges[seq[i][1]]
            if p in ends or q in ends:
                near = p if p in ends else q
                ends[ends.index(near)] = q if near == p else p
                i += 1
            else:
                break
        pulls += 1
    return dict(lines=lines, crosses=crosses, cycle=lines + 2 * crosses, first=2 * lines + crosses,
                toggle=lines + crosses + switches, switches=switches, hold=lines + crosses, pull=pulls + 2 * crosses, pulls=pulls)


def cmd_marks():
    visible = {"数字が満ちた", "点に線が2本", "輪が閉じた"}
    people = [
        ("×を全部付ける", lambda k: k != "輪が閉じた"),
        ("見て分かる×は付けない", lambda k: k not in visible),
        ("×を付けない", lambda k: False),
    ]
    sets = [("5×6・数字18・先読み無し", 5, 6, 18, False, 30), ("8×10・数字34〜・先読み1段まで", 8, 10, 34, True, 20)]
    for title, cols, rows, clues_min, look, want in sets:
        got, seed = [], SEED
        while len(got) < want:
            p = make_problem(cols, rows, seed, 0.5, clues_min, look)
            seed += 1
            if p:
                got.append((p, solving_order(p[0], p[2])))
        for (b, sol, _), log in got:
            assert all((v == 1) == sol[e] for _, v, es in log for e in es)
        print(f"## {title}（{want}問、試した seed {seed - SEED}個、数字の中央値 {statistics.median(len(p[2]) for p, _ in got)}）")
        print("| 人 | 線 | × | 線→×→空白 | ×→線→空白 | 切り替え（うち切り替え） | 長押しで×（うち長押し） | 線→×→空白＋続く線はなぞる（うちなぞり） |")
        print("|---|---|---|---|---|---|---|---|")
        for name, marks in people:
            rows_ = [count_inputs(p[0], log, marks) for p, log in got]
            md = lambda key: f"{statistics.median(r[key] for r in rows_):g}"
            print(f"| {name} | {md('lines')} | {md('crosses')} | {md('cycle')} | {md('first')} | {md('toggle')}（{md('switches')}） | {md('hold')}（{md('crosses')}） | {md('pull')}（{md('pulls')}） |")
        print()


def main():
    cmds = {"layout": cmd_layout, "taps": cmd_taps, "trace": cmd_trace, "split": cmd_split, "marks": cmd_marks}
    ap = argparse.ArgumentParser()
    ap.add_argument("what", choices=[*cmds, "all"])
    what = ap.parse_args().what
    for name, f in cmds.items():
        if what in (name, "all"):
            print(f"\n# {name}\n")
            f()


if __name__ == "__main__":
    main()
