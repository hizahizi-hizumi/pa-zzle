"""ロープほどき 調査: スマホ操作（盤の寸法、ロープの曲げ方、重なりの見分け、押し間違い）。

標準ライブラリだけ。乱数の種は SEED に固定。条件ごとに別の実行に分けて流す。

使い方: python3 rope_untangle_mobile.py <計測> [引数...]
  layout                         端末・輪の形・穴の数ごとの、隣の穴の中心どうしの最短距離と、収まる穴の数
  agree <曲げ方> <穴の数> [組の上限] [輪の形...]  描いた線の交わりの回数が「端が互い違い」と一致するか（全部の組、多いときは無作為に抜き出す）
  near <輪の形>                  ロープがほかの穴の近くを通る最短距離（曲げ方と穴の数ごと）
  legible <曲げ方> <空き> [太さ...]  無作為な盤で、どちらが上かを示すふちが見える長さと、重なる点どうしの距離
  triple <曲げ方>                3本が1点に集まる組の割合
  tap                            手ぶれを入れて、いちばん近い穴で受けたときの押し間違い
  finger                         押している指に隠れるほかの穴の数（指の形は仮定）
  zoom                           拡大したときに一度に見える穴の割合
  render <出力.html> <端末> [曲げ方:太さ...]  見比べるための盤の絵

プレイ画面の枠の実測（2027-01-02、開発サーバー、scripts/screen-check-devices.cjs の端末、Chromium）:
  main の上端は 100px（パズル名の帯 28px + 見出し 72px）、「待った」だけの足場は 97px、画面の下端の帯は 12px。
  main の高さは iPhone 16 相当（393x659）で 450px、iPhone 6 相当（375x667）で 458px。

模擬の限界: 盤は無作為に置いたもので、難しさで選んだ問題ではない。手ぶれの大きさは仮定。
"""

from __future__ import annotations

import itertools
import math
import random
import sys

SEED = 20270102
DEVICES = {"iphone-16": (393, 659), "iphone-6": (375, 667)}
FRAME_TOP, FOOTER, FRAME_BOTTOM = 100, 97, 12
SIDE = 16  # 左右の余白。一筆パズル・線つなぎパズルと同じ
# 1本のロープを近似する折れ線の数。角を丸めた長方形で中心付近を通る組では、80 でも1回の交わりを3回と数えることがある（400 にすると1回になる）
SEGMENTS = 80
TAU = 2 * math.pi


def board_box(device: str) -> tuple[float, float]:
    width, height = DEVICES[device]
    return width - 2 * SIDE, height - FRAME_TOP - FOOTER - FRAME_BOTTOM


# ---- 輪の形。盤の中心を原点とし、中心からの向き（画面の y は下向き）に対する縁までの距離で表す ----

def radius_at(shape: str, rx: float, ry: float, angle: float) -> float:
    c, s = abs(math.cos(angle)), abs(math.sin(angle))
    if shape in ("circle", "ellipse", "ellipse-angle"):
        return 1 / math.hypot(c / rx, s / ry)
    if shape.startswith("super"):  # 角の丸い形。指数 2 が楕円で、大きいほど長方形に近い
        n = float(shape[5:])
        return ((c / rx) ** n + (s / ry) ** n) ** (-1 / n)
    if shape.startswith("rrect"):  # 角を丸めた長方形。数は角の半径の、短い半径に対する割合（%）
        corner = min(rx, ry) * float(shape[5:]) / 100
        ix, iy = rx - corner, ry - corner
        if c > 1e-12 and s / c * rx <= iy:
            return rx / c
        if s > 1e-12 and c / s * ry <= ix:
            return ry / s
        b = c * ix + s * iy
        return b + math.sqrt(max(0.0, b * b - (ix * ix + iy * iy - corner * corner)))
    raise ValueError(shape)


def ring(shape: str, device: str, holes: int, inset: float):
    """穴の向き（中心からの角度）と座標。ellipse-angle だけは見本と同じ等角、ほかは縁に沿って等間隔。"""
    width, height = board_box(device)
    rx, ry = width / 2 - inset, height / 2 - inset
    if shape == "circle":
        rx = ry = min(rx, ry)
    if shape == "ellipse-sample":  # 見本の縦横の比（128:143）
        ry = min(ry, rx * 143 / 128)
        shape = "ellipse"
    if shape == "ellipse-angle":
        angles = []
        for i in range(holes):
            t = TAU * (i + 0.5) / holes - math.pi / 2
            angles.append(math.atan2(ry * math.sin(t), rx * math.cos(t)))
    else:
        steps = 3600
        pts = [(lambda a, r: (r * math.cos(a), r * math.sin(a)))(a, radius_at(shape, rx, ry, a))
               for a in (TAU * k / steps - math.pi / 2 for k in range(steps + 1))]
        lengths = [0.0]
        for p, q in zip(pts, pts[1:]):
            lengths.append(lengths[-1] + math.dist(p, q))
        angles, k = [], 0
        for i in range(holes):
            target = lengths[-1] * (i + 0.5) / holes
            while lengths[k + 1] < target:
                k += 1
            share = (target - lengths[k]) / (lengths[k + 1] - lengths[k])
            angles.append(TAU * (k + share) / steps - math.pi / 2)
    angles = [a % TAU for a in angles]
    points = [(radius_at(shape, rx, ry, a) * math.cos(a), radius_at(shape, rx, ry, a) * math.sin(a)) for a in angles]
    return shape, rx, ry, angles, points


def min_spacing(points) -> float:
    return min(math.dist(p, points[(i + 1) % len(points)]) for i, p in enumerate(points))


# ---- ロープの曲げ方 ----
# straight      まっすぐ
# q<数>         中心へ寄せる2次曲線。数は寄せる割合（%）。見本は q40
# disk 系       円の中の直線を、円から円への1対1の変形で動かして描く。変形は重なりの有無と回数を変えない。
#   hyper       双曲線の測地線（ポアンカレ円板）。中心の近くが半分に縮む
#   half        まっすぐと hyper の中間
#   rim<数>     縁の近くだけ内へ寄せ、中心の近くは縮めない。数は寄せる強さ（%）
#   末尾の +j   穴の向きを内部で少しずつずらしてから結び、多くのロープが1点に集まるのを避ける（穴の位置は変えない）

def squeeze(kind: str, r: float) -> float:
    if kind == "hyper":
        return r / (1 + math.sqrt(max(0.0, 1 - r * r)))
    if kind == "half":
        return (r + r / (1 + math.sqrt(max(0.0, 1 - r * r)))) / 2
    if kind.startswith("rim"):
        b = float(kind[3:]) / 100
        return r * (1 - b * r ** 4 * math.sqrt(max(0.0, 1 - r * r)))
    raise ValueError(kind)


_JITTER: dict[int, list[float]] = {}


def jitter(holes: int) -> list[float]:
    """穴の間隔の ±22% の範囲で内部の向きをずらす量。3本が集まる所がいちばん小さくならない種を選ぶ。"""
    if holes in _JITTER:
        return _JITTER[holes]
    best, best_score = None, -1.0
    triples = list(itertools.combinations(range(holes), 6))
    rng0 = random.Random(SEED)
    if len(triples) > 3000:
        triples = rng0.sample(triples, 3000)
    for trial in range(25):
        rng = random.Random(SEED + trial)
        off = [rng.uniform(-0.22, 0.22) * TAU / holes for _ in range(holes)]
        pts = [(math.cos(TAU * i / holes + off[i]), math.sin(TAU * i / holes + off[i])) for i in range(holes)]
        sizes = sorted(chord_triangle([pts[i] for i in t]) for t in triples)
        score = sizes[len(sizes) // 50]
        if score > best_score:
            best, best_score = off, score
    _JITTER[holes] = best
    return best


def line_cross(a, b, c, d):
    den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0])
    if den == 0:
        return None
    t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den
    return a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])


def chord_triangle(p) -> float:
    """順に並ぶ6点を向かいどうしで結んだ3本の、3つの交点の三角形のいちばん長い辺。"""
    x, y, z = line_cross(p[0], p[3], p[1], p[4]), line_cross(p[0], p[3], p[2], p[5]), line_cross(p[1], p[4], p[2], p[5])
    return max(math.dist(x, y), math.dist(x, z), math.dist(y, z))


class Board:
    def __init__(self, shape: str, curve: str, holes: int, device: str = "iphone-6", inset: float = 22):
        self.holes, self.curve = holes, curve
        self.shape, self.rx, self.ry, self.angles, self.points = ring(shape, device, holes, inset)
        self.width, self.height = board_box(device)
        self.cache: dict[tuple[int, int], list] = {}
        if curve.endswith("+j"):
            self.kind, off = curve[:-2], jitter(holes)
        else:
            self.kind, off = curve, [0.0] * holes
        # 楕円は、円を縦横に伸ばすだけで描ける（線がうねらない）。ほかの形と +j は、穴の向きを等間隔に直してから変形する
        self.affine = self.shape.startswith("ellipse") or self.shape == "circle"
        self.affine = self.affine and not curve.endswith("+j")
        if self.affine:
            self.inner = [math.atan2(y / self.ry, x / self.rx) % TAU for x, y in self.points]
        else:
            self.inner = [TAU * i / holes + off[i] for i in range(holes)]

    def outward(self, x: float, y: float):
        """内部の円の点を盤の座標にする。向きは穴の位置で合わせ、間は直線で補う。"""
        r = math.hypot(x, y)
        if r < 1e-12:
            return 0.0, 0.0
        r = min(r, 1.0)
        if self.affine:
            scale = squeeze(self.kind, r) / r
            return x * scale * self.rx, y * scale * self.ry
        a = math.atan2(y, x) % TAU
        n = self.holes
        k = max((i for i in range(n) if self.inner[i] <= a), default=n - 1)
        lo, hi = self.inner[k], self.inner[(k + 1) % n]
        if k == n - 1:
            hi += TAU
            if a < lo:
                a += TAU
        share = (a - lo) / (hi - lo)
        out_lo = self.angles[k]
        gap = (self.angles[(k + 1) % n] - out_lo) % TAU
        outer = out_lo + share * gap
        # 中心に近いほど、等間隔の向きへ戻す。折れ目が目立たないようにするため
        even = a + self.angles[0] - self.inner[0]
        diff = (outer - even + math.pi) % TAU - math.pi
        outer = even + diff * r
        scale = squeeze(self.kind, r) * radius_at(self.shape, self.rx, self.ry, outer)
        return scale * math.cos(outer), scale * math.sin(outer)

    def path(self, i: int, j: int):
        key = (min(i, j), max(i, j))
        if key in self.cache:
            return self.cache[key]
        p, q = self.points[key[0]], self.points[key[1]]
        if self.kind == "straight":
            pts = [(p[0] + (q[0] - p[0]) * t / SEGMENTS, p[1] + (q[1] - p[1]) * t / SEGMENTS) for t in range(SEGMENTS + 1)]
        elif self.kind.startswith("q"):
            pull = 1 - float(self.kind[1:]) / 100
            c = ((p[0] + q[0]) / 2 * pull, (p[1] + q[1]) / 2 * pull)
            pts = []
            for k in range(SEGMENTS + 1):
                t = k / SEGMENTS
                u, v, w = (1 - t) ** 2, 2 * t * (1 - t), t * t
                pts.append((u * p[0] + v * c[0] + w * q[0], u * p[1] + v * c[1] + w * q[1]))
        else:
            a, b = self.inner[key[0]], self.inner[key[1]]
            pa, pb = (math.cos(a), math.sin(a)), (math.cos(b), math.sin(b))
            pts = []
            for k in range(SEGMENTS + 1):
                t = (1 - math.cos(math.pi * k / SEGMENTS)) / 2  # 変形の大きい端の近くを細かく
                pts.append(self.outward(pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t))
            pts[0], pts[-1] = p, q
        self.cache[key] = pts
        return pts


def interleaved(r, s) -> bool:
    a, b = min(r), max(r)
    return (a < s[0] < b) != (a < s[1] < b)


def crossings(p, q):
    """2本の折れ線の交わる点と、それぞれの進む向き。"""
    found = []
    boxes = [(min(c[0], d[0]), max(c[0], d[0]), min(c[1], d[1]), max(c[1], d[1])) for c, d in zip(q, q[1:])]
    qx0, qx1 = min(b[0] for b in boxes), max(b[1] for b in boxes)
    qy0, qy1 = min(b[2] for b in boxes), max(b[3] for b in boxes)
    for a, b in zip(p, p[1:]):
        x0, x1 = (a[0], b[0]) if a[0] < b[0] else (b[0], a[0])
        y0, y1 = (a[1], b[1]) if a[1] < b[1] else (b[1], a[1])
        if x1 < qx0 or x0 > qx1 or y1 < qy0 or y0 > qy1:
            continue
        for k, box in enumerate(boxes):
            if x1 < box[0] or x0 > box[1] or y1 < box[2] or y0 > box[3]:
                continue
            c, d = q[k], q[k + 1]
            o1 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            o2 = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
            o3 = (d[0] - c[0]) * (a[1] - c[1]) - (d[1] - c[1]) * (a[0] - c[0])
            o4 = (d[0] - c[0]) * (b[1] - c[1]) - (d[1] - c[1]) * (b[0] - c[0])
            if (o1 > 0) != (o2 > 0) and (o3 > 0) != (o4 > 0):
                x = line_cross(a, b, c, d)
                if x:
                    found.append((x, unit(a, b), unit(c, d)))
    # 折れ線の節でちょうど交わると同じ点を2回数えることがあるので、0.01px より近い点はまとめる
    merged = []
    for f in found:
        if all(math.dist(f[0], g[0]) > 0.01 for g in merged):
            merged.append(f)
    return merged


def unit(a, b):
    length = math.dist(a, b) or 1.0
    return (b[0] - a[0]) / length, (b[1] - a[1]) / length


def distance_to_path(p, path) -> float:
    best = 1e18
    px, py = p
    for (ax, ay), (bx, by) in zip(path, path[1:]):
        dx, dy = bx - ax, by - ay
        t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy or 1.0)
        t = 0.0 if t < 0 else 1.0 if t > 1 else t
        d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
        if d < best:
            best = d
    return math.sqrt(best)


def percentile(values, share):
    values = sorted(values)
    return values[min(len(values) - 1, int(len(values) * share))] if values else float("nan")


# ---- 計測 ----

def cmd_layout():
    shapes = ["circle", "ellipse-sample", "ellipse-angle", "ellipse", "super2.5", "super3", "rrect60", "rrect40"]
    for device in DEVICES:
        width, height = board_box(device)
        for inset in (12, 22):
            print(f"## {device} 盤に使える広さ {width}x{height}px、穴の中心から盤の縁まで {inset}px（画面の端まで {inset + SIDE}px）")
            print("輪の形          " + "".join(f"{n:>7}" for n in range(10, 31, 2)) + "   44/40/36px以上で置ける穴の数")
            for shape in shapes:
                row = [min_spacing(ring(shape, device, n, inset)[4]) for n in range(10, 31, 2)]
                limits = []
                for floor in (44, 40, 36):
                    n = 6
                    while min_spacing(ring(shape, device, n + 1, inset)[4]) >= floor:
                        n += 1
                    limits.append(str(n))
                print(f"{shape:<16}" + "".join(f"{v:7.1f}" for v in row) + "   " + "/".join(limits))


def cmd_agree(curve, holes, limit="6000", *shapes):
    holes, limit = int(holes), int(limit)
    for shape in shapes or ("ellipse", "super3", "rrect40"):
        board = Board(shape, curve, holes)
        pairs = list(itertools.combinations(range(holes), 2))
        combos = [(r, s) for r, s in itertools.combinations(pairs, 2) if not set(r) & set(s)]
        total = len(combos)
        if total > limit:
            combos = random.Random(SEED).sample(combos, limit)
        missing = extra = 0
        example = None
        for r, s in combos:
            count = len(crossings(board.path(*r), board.path(*s)))
            if count != int(interleaved(r, s)):
                example = example or (r, s, count)
                if interleaved(r, s):
                    missing += 1
                else:
                    extra += 1
        print(f"{curve} {shape} 穴{holes}: 調べた組 {len(combos)}/{total}、食い違い 互い違いなのに1回でない {missing}・互い違いでないのに交わる {extra} 例 {example}")


CURVES = ["straight", "q20", "q30", "q40", "q60", "half", "hyper", "rim40", "rim60", "rim60+j"]


def cmd_near(shape):
    print(f"{shape} iPhone 6 相当・穴の中心から盤の縁まで 22px。ロープの中心線から、つながっていない穴の中心までの最短距離（px）")
    print("曲げ方      " + "".join(f"{n:>7}" for n in range(10, 25, 2)))
    for curve in CURVES:
        row = []
        for holes in range(10, 25, 2):
            board = Board(shape, curve, holes)
            row.append(min(distance_to_path(board.points[k], board.path(i, j))
                           for i, j in itertools.combinations(range(holes), 2)
                           for k in range(holes) if k not in (i, j) and min((k - i) % holes, (i - k) % holes, (k - j) % holes, (j - k) % holes) <= 2))
        print(f"{curve:<12}" + "".join(f"{v:7.1f}" for v in row))


def random_ropes(rng, holes, empty):
    ends = list(range(holes))
    rng.shuffle(ends)
    return [(ends[2 * k], ends[2 * k + 1]) for k in range((holes - empty) // 2)]


def visible_edge(board, ropes, lower, upper, cross, width, plug):
    """上のロープの2本のふちのうち、下のロープの上を通る所が、ほかのロープと端に隠れずに続けて見える長さ（長い方）。"""
    point, t_low, t_up = cross
    sin = abs(t_low[0] * t_up[1] - t_low[1] * t_up[0]) or 1e-6
    half = min(width / 2 / sin, 40)
    normal = (-t_up[1], t_up[0])
    slide = width / 2 * (t_low[0] * t_up[0] + t_low[1] * t_up[1]) / (t_low[0] * normal[0] + t_low[1] * normal[1] or 1e-6)
    above = [board.path(*ropes[k]) for k in range(upper + 1, len(ropes))]
    plugs = [board.points[h] for k in range(upper + 1, len(ropes)) for h in ropes[k]]
    best, count = 0.0, 12
    for side in (1, -1):
        run = 0
        for s in range(count + 1):
            along = -half + 2 * half * s / count + side * max(-40, min(40, slide))
            p = (point[0] + normal[0] * side * width / 2 + t_up[0] * along, point[1] + normal[1] * side * width / 2 + t_up[1] * along)
            hidden = any(math.dist(p, c) <= plug for c in plugs) or any(distance_to_path(p, q) <= width / 2 for q in above)
            run = 0 if hidden else run + 1
            best = max(best, (run - 1) * 2 * half / count if run else 0.0)
    return best


STRAND_STEPS = 240


def visible_strand(board, ropes, lower, upper, point, width, gap, plug):
    """下のロープが、上のロープの両わきで、次に隠れるまで続けて見える長さ（短い方）。端まで見えていれば限りなく長いとする。

    gap: 重なりで、下のロープを上のロープのふちの手前で切る長さ。plug: 上のロープの端の丸が隠す半径。
    """
    p, q = board.points[min(ropes[lower])], board.points[max(ropes[lower])]
    pull = 1 - float(board.kind[1:]) / 100
    c = ((p[0] + q[0]) / 2 * pull, (p[1] + q[1]) / 2 * pull)
    line = []
    for k in range(STRAND_STEPS + 1):
        t = k / STRAND_STEPS
        u, v, w = (1 - t) ** 2, 2 * t * (1 - t), t * t
        line.append((u * p[0] + v * c[0] + w * q[0], u * p[1] + v * c[1] + w * q[1]))
    paths = [board.path(*ropes[k]) for k in range(lower + 1, len(ropes))]
    plugs = [board.points[h] for k in range(lower + 1, len(ropes)) for h in ropes[k]]
    reach = width / 2 + gap
    middle = min(range(STRAND_STEPS + 1), key=lambda k: math.dist(line[k], point))
    shortest = math.inf
    for side in (1, -1):
        k = middle
        while 0 < k < STRAND_STEPS and distance_to_path(line[k], board.path(*ropes[upper])) <= reach:
            k += side
        length = 0.0
        while 0 < k < STRAND_STEPS:
            if any(distance_to_path(line[k], path) <= reach for path in paths) or any(math.dist(line[k], h) <= plug for h in plugs):
                shortest = min(shortest, length)
                break
            length += math.dist(line[k], line[k + side])
            k += side
    return shortest


def cmd_legible(curve, empty, *widths):
    empty = int(empty)
    widths = [float(w) for w in widths] or [8.0]
    boards_per = 400
    print(f"{curve} 空き{empty} 楕円（縁に沿って等間隔）iPhone 6 相当。無作為な盤 {boards_per} 問ずつ。ふちが {4}px 未満しか見えない重なりを「見分けられない」とする")
    for holes in range(10 if empty % 2 == 0 else 11, 23, 2):
        rng = random.Random(f"{SEED}-{holes}-{empty}")
        board = Board("ellipse", curve, holes)
        count, gaps, angles, near_ends, near_board = [], [], [], [], 0
        bad = {w: [0, 0] for w in widths}
        for _ in range(boards_per):
            ropes = random_ropes(rng, holes, empty)
            found = []
            for i, j in itertools.combinations(range(len(ropes)), 2):
                if interleaved(ropes[i], ropes[j]):
                    hits = crossings(board.path(*ropes[i]), board.path(*ropes[j]))
                    if hits:
                        found.append((i, j, hits[0]))
            count.append(len(found))
            if len(found) > 1:
                gaps.append(min(math.dist(a[2][0], b[2][0]) for a, b in itertools.combinations(found, 2)))
                near_board += gaps[-1] < 10
            for i, j, (x, t, u) in found:
                angles.append(math.degrees(math.asin(min(1.0, abs(t[0] * u[1] - t[1] * u[0])))))
                near_ends.append(min(math.dist(x, board.points[h]) for h in range(holes)))
            for w in widths:
                failed = sum(visible_edge(board, ropes, i, j, c, w, 10) < 4 for i, j, c in found)
                bad[w][0] += failed
                bad[w][1] += failed > 0
        print(f"穴{holes} ロープ{(holes - empty) // 2}: 重なり 平均{sum(count) / len(count):.1f}・最多{max(count)} | 重なる点の最短距離 中央値{percentile(gaps, .5):.1f} 下位10%{percentile(gaps, .1):.1f}px・10px未満がある盤 {100 * near_board / boards_per:.0f}%"
              f" | 交わる角度 下位5% {percentile(angles, .05):.0f}度 | 重なる点から穴 下位5% {percentile(near_ends, .05):.1f}px | "
              + " ".join(f"太さ{w:g}: 見分けられない重なり {100 * b[0] / max(1, sum(count)):.1f}%・それがある盤 {100 * b[1] / boards_per:.0f}%" for w, b in bad.items()))


def cmd_triple(curve):
    """互いに重なる3本の全部の組（6つの穴の選び方と1対1）について、3つの重なる点がどれだけ近いか。"""
    for holes in (10, 12, 14, 16, 18, 20):
        board = Board("ellipse", curve, holes)
        six = list(itertools.combinations(range(holes), 6))
        total = len(six)
        if total > 2500:
            six = random.Random(SEED).sample(six, 2500)
        sizes = []
        for s in six:
            paths = [board.path(s[k], s[k + 3]) for k in range(3)]
            xs = [crossings(paths[a], paths[b]) for a, b in ((0, 1), (0, 2), (1, 2))]
            if all(xs):
                p = [x[0][0] for x in xs]
                sizes.append(max(math.dist(p[0], p[1]), math.dist(p[0], p[2]), math.dist(p[1], p[2])))
        rng = random.Random(f"{SEED}-{holes}-t")
        empty = 2
        boards, hit = 400, 0
        for _ in range(boards):
            ropes = random_ropes(rng, holes, empty)
            for trio in itertools.combinations(ropes, 3):
                if all(interleaved(a, b) for a, b in itertools.combinations(trio, 2)):
                    p = []
                    for a, b in itertools.combinations(trio, 2):
                        x = crossings(board.path(*a), board.path(*b))
                        if x:
                            p.append(x[0][0])
                    if len(p) == 3 and max(math.dist(p[0], p[1]), math.dist(p[0], p[2]), math.dist(p[1], p[2])) < 8:
                        hit += 1
                        break
        print(f"{curve} 穴{holes}: 3本の組 {len(sizes)}/{total}、3点が 1px 以内 {100 * sum(v < 1 for v in sizes) / len(sizes):.1f}%・8px 以内 {100 * sum(v < 8 for v in sizes) / len(sizes):.1f}%"
              f" | 空き2の無作為な盤 {boards} 問のうち、8px 以内に集まる3本がある盤 {100 * hit / boards:.0f}%")


def cmd_tap():
    """狙った穴の中心から正規分布でずれた所を押す。いちばん近い穴で受ける。届く範囲は 30px。"""
    rng = random.Random(SEED)
    trials = 20000
    print("穴の間隔  手ぶれσ: 隣の穴になった%（全部の穴から選ぶ）/ 狙いと別の端をつかむか別の穴に置く%（つかむときは端、置くときは空いた穴だけから選ぶ。空き2）")
    for holes in (12, 16, 20, 24, 28):
        pts = ring("ellipse", "iphone-6", holes, 22)[4]
        row = []
        for sigma in (4, 6, 8, 10):
            wrong = grab = place = 0
            for _ in range(trials):
                aim = rng.randrange(holes)
                p = (pts[aim][0] + rng.gauss(0, sigma), pts[aim][1] + rng.gauss(0, sigma))
                order = sorted(range(holes), key=lambda k: math.dist(p, pts[k]))
                wrong += order[0] != aim
                empties = {aim, rng.choice([k for k in range(holes) if k != aim])}
                place += next(k for k in order if k in empties) != aim
                free = set(rng.sample([k for k in range(holes) if k != aim], 2))
                grab += next(k for k in order if k not in free) != aim
            row.append(f"σ{sigma} {100 * wrong / trials:.2f}/{100 * grab / trials:.2f}/{100 * place / trials:.2f}")
        print(f"穴{holes} {min_spacing(pts):.1f}px  " + "  ".join(row) + "  （全部 / つかむ / 置く）")


def cmd_finger():
    """穴を押している指に隠れる、ほかの穴と盤の広さ。指先は直径 60px の円、指の腹は先端から右下（真下から 30 度）へ伸びる幅 60px の帯と仮定。"""
    direction = (math.sin(math.radians(30)), math.cos(math.radians(30)))
    for holes in (10, 12, 14, 16, 18, 20, 22, 24, 28):
        board = Board("ellipse", "q40", holes)
        tip, whole, grabbed = [], [], []
        for a, p in enumerate(board.points):
            t = w = 0
            for b, q in enumerate(board.points):
                if a == b:
                    continue
                dx, dy = q[0] - p[0], q[1] - p[1]
                along = max(0.0, dx * direction[0] + dy * direction[1])
                off = math.hypot(dx - along * direction[0], dy - along * direction[1])
                t += math.hypot(dx, dy) < 30
                w += off < 30
            tip.append(t)
            whole.append(w)
        print(f"穴{holes} 間隔{min_spacing(board.points):.0f}px: 指先に隠れるほかの穴 最多{max(tip)}、指の腹まで入れて 平均{sum(whole) / holes:.1f}・最多{max(whole)}")


def cmd_zoom():
    for device in DEVICES:
        for holes in (16, 20, 24, 30):
            _, rx, ry, _, pts = ring("ellipse", device, holes, 22)
            w, h = board_box(device)
            out = []
            for z in (1.25, 1.5, 2.0):
                # 盤をずらせる範囲で、いちばん多く穴の中心が画面に入る所
                best = 0
                for ox in range(-20, 21):
                    for oy in range(-20, 21):
                        cx, cy = ox / 20 * (w * z - w) / 2, oy / 20 * (h * z - h) / 2
                        best = max(best, sum(abs(x * z - cx) <= w / 2 and abs(y * z - cy) <= h / 2 for x, y in pts))
                out.append(f"{z}倍 {min_spacing(pts) * z:.0f}px・最大{best}/{holes}穴")
            print(f"{device} 穴{holes} 等倍 {min_spacing(pts):.0f}px | " + " | ".join(out))


def svg(board: Board, ropes, width: float, scale: float = 1.0) -> str:
    w, h = board.width, board.height
    def d(points):
        return "M" + "L".join(f"{x + w / 2:.1f},{y + h / 2:.1f}" for x, y in points)
    used = {x for r in ropes for x in r}
    out = [f'<svg viewBox="0 0 {w} {h}" width="{w * scale}" height="{h * scale}"><rect width="{w}" height="{h}" fill="#d4c898"/>']
    for k, (x, y) in enumerate(board.points):
        out.append(f'<circle cx="{x + w / 2:.1f}" cy="{y + h / 2:.1f}" r="{10 if k not in used else 9}" fill="#b8ab79"/>')
    for i, r in enumerate(ropes):
        fill = "#fffefb"
        path = d(board.path(*r))
        out.append(f'<path d="{path}" fill="none" stroke="#54470d" stroke-width="{width}"/><path d="{path}" fill="none" stroke="{fill}" stroke-width="{width - 2.6}"/>')
        for e in r:
            x, y = board.points[e]
            out.append(f'<circle cx="{x + w / 2:.1f}" cy="{y + h / 2:.1f}" r="9.5" fill="{fill}" stroke="#54470d" stroke-width="1.3"/>')
    return "".join(out) + "</svg>"


def cmd_render(target, device, *styles):
    parts = ["<!doctype html><meta charset=utf-8><style>body{margin:12px;font:13px sans-serif;display:grid;grid-template-columns:repeat(4,max-content);gap:14px}</style>"]
    for holes, empty in ((12, 2), (16, 2), (18, 2), (20, 2)):
        for curve, width in (s.split(":") for s in styles or ("q40:12", "q40:10", "q40:8", "q40:6")):
            width = float(width)
            rng = random.Random(f"{SEED}-{holes}-r")
            board = Board("ellipse", curve, holes, device)
            parts.append(f"<figure style='margin:0'>{svg(board, random_ropes(rng, holes, empty), width)}<figcaption>{curve} 太さ{width:g} 穴{holes}・空き{empty}</figcaption></figure>")
    with open(target, "w", encoding="utf-8") as f:
        f.write("".join(parts))


if __name__ == "__main__":
    {"layout": cmd_layout, "agree": cmd_agree, "near": cmd_near, "legible": cmd_legible, "triple": cmd_triple,
     "tap": cmd_tap, "finger": cmd_finger, "zoom": cmd_zoom, "render": cmd_render}[sys.argv[1]](*sys.argv[2:])
