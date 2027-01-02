"""タングラムのスマホ操作の計測。browser と existing のほかは標準ライブラリだけで動く。

  python3 tangram_mobile.py layout            影の横×縦ごとの、一画面に収まるいちばん大きい u（px）
  python3 tangram_mobile.py zoom              影を拡大・スクロールするときの、一度に見える割合
  python3 tangram_mobile.py pick              ねらったピースを押せる割合と、既存ゲームのマスとの比較
  python3 tangram_mobile.py snap <seed>       吸い付く距離ごとの、ねらった所に入る割合
  python3 tangram_mobile.py corners <seed>    角だけで足りるか（置く順ごとの、合わせる角が無いピース）
  python3 tangram_mobile.py few <seed>        同じことを、角が8個以下の影だけで見る
  python3 tangram_mobile.py samples           同じことを、認識合わせの見本の影で見る
  python3 tangram_mobile.py keys <seed>       キーボードで1枚置くのに要る矢印の回数
  python3 tangram_mobile.py turn <seed>       置いたピースをその場で回したときに、置ける割合
  python3 tangram_mobile.py taps              向きを合わせるのに要るタップの回数
  python3 tangram_mobile.py occlusion         指で隠れる割合を、浮かせ方ごとに比べる
  python3 tangram_mobile.py browser <作業用の空のディレクトリ>
                                              試作を Chromium のタッチとマウスで動かす（node と Playwright が要る）
  python3 tangram_mobile.py existing <アプリの URL> <作業用のディレクトリ>
                                              既存ゲームの使える広さとボタンの大きさを測る（同上）

長さの単位 u は、いちばん小さい三角形の短い辺。認識合わせの見本の座標の1目盛りは u/√2。
影は、7枚を辺どうしで順につないで作ったもの（難易度は見ていない）。seed は固定。
"""
import math
import random
import statistics
import sys

SEED = 20270102
R2 = math.sqrt(2)
EPS = 1e-6
TOUCH_EPS = 1e-4  # 角の座標を小数5桁に丸めて比べるので、接しているだけのピースを重なりとみなさない幅
# ピースの頂点（u 単位）。どの辺も 45 度の倍数の向き
BASE = {
    "B": [(0, 0), (2, 0), (0, 2)],
    "M": [(0, 0), (R2, 0), (0, R2)],
    "S": [(0, 0), (1, 0), (0, 1)],
    "Q": [(0, 0), (1, 0), (1, 1), (0, 1)],
    "P": [(0, 0), (1, 0), (2, 1), (1, 1)],
}
NAMES = {"B": "大きい三角形", "M": "中くらいの三角形", "S": "小さい三角形", "Q": "正方形", "P": "平行四辺形"}
SET = ["B", "B", "M", "S", "S", "Q", "P"]
AREA = {"B": 2.0, "M": 1.0, "S": 0.5, "Q": 1.0, "P": 1.0}

# 使える広さ（px）。左右 16px（画面の端から始まる戻る操作を避ける。詰め込みパズルの px-4 と同じ）と、
# ブランドの帯 28・見出し 72・下端の面 12 を除いた所。browser と existing で確かめた
DEVICES = {"iPhone 16": (361, 547), "iPhone 6": (343, 555)}
PC = (1280 - 32, 800 - 112)
BOTTOM = 12  # main の下の余白（詰め込みパズルの pb-3）
GAP = 18  # 影と手元の間（詰め込みパズルの基準値）
SLOT_PAD = 6
SLOT_GAP = 2
MIN_TOUCH = 44
BUTTON = 48  # PlayRoundButton
ROW = BUTTON + 12 + 15  # 影と手元の下に置くボタンの段（間 12 と、下端を play-controls の 27px にする分）


def turned(kind, r, flip=False):
    a = r * math.pi / 4
    c, s = math.cos(a), math.sin(a)
    return [((-x if flip else x) * c - y * s, (-x if flip else x) * s + y * c) for x, y in BASE[kind]]


def size(q):
    xs, ys = [x for x, _ in q], [y for _, y in q]
    return max(xs) - min(xs), max(ys) - min(ys)


def extent(kind):
    """回しても収まる四角の一辺。"""
    return EXTENT[kind]


EXTENT = {k: max(max(size(turned(k, r))) for r in range(8)) for k in BASE}


def centroid(q):
    a = cx = cy = 0
    for (x1, y1), (x2, y2) in zip(q, q[1:] + q[:1]):
        k = x1 * y2 - x2 * y1
        a, cx, cy = a + k, cx + (x1 + x2) * k, cy + (y1 + y2) * k
    return cx / (3 * a), cy / (3 * a)


def moved(q, dx, dy):
    return [(x + dx, y + dy) for x, y in q]


# ---- 一画面に収まるか ----

def tray_height(t, width, button):
    """回しても周りが動かない固定の四角を並べた手元の、いちばん低い高さ。button は裏返すボタンも並べる。"""
    sides = [BUTTON + 4 if k == "F" else max(MIN_TOUCH, extent(k) * t + SLOT_PAD)
             for k in ("B", "B", "M", "P", "F", "Q", "S", "S") if button or k != "F"]
    # best[i] = i 番目から後ろを段に分けたときの、いちばん低い高さ
    best = [math.inf] * len(sides) + [-SLOT_GAP]
    for i in range(len(sides) - 1, -1, -1):
        row = -SLOT_GAP
        for j in range(i, len(sides)):
            row += sides[j] + SLOT_GAP
            if row > width:
                break
            best[i] = min(best[i], max(sides[i:j + 1]) + SLOT_GAP + best[j + 1])
    return None if best[0] == math.inf else best[0]


def fit_u(w, h, area, ratio, place):
    """影 w×h（u 単位）が、手元の縮尺 ratio で収まるいちばん大きい u。place は裏返すボタンの場所。"""
    width, height = area
    height -= BOTTOM + (ROW if place == "row" else 0)
    low, high = 0, min(width / w, 90)
    for _ in range(12):
        u = (low + high) / 2
        t = tray_height(u * ratio, width, place == "tray")
        if t is not None and h * u + GAP + t <= height:
            low = u
        else:
            high = u
    return low


def max_height(u, area, ratio, place):
    """u を保ったまま収まる影の縦（u 単位）。"""
    width, height = area
    t = tray_height(u * ratio, width, place == "tray")
    return None if t is None else (height - BOTTOM - (ROW if place == "row" else 0) - GAP - t) / u


SIZES_W = [2.83, 3, 4, 5, 6, 7, 8, 9, 10]
SIZES_H = [2.83, 4, 5, 6, 7, 8, 9, 10]


def cmd_layout():
    print("影と手元を同じ縮尺にしたときなどの u（px）。行=影の縦、列=影の横（u 単位）")
    for place, label in (("tray", "裏返すボタンを手元の並びに置く"), ("row", "下にボタンの段を置く")):
        for ratio in (1, 0.7, 0.5):
            for name, area in DEVICES.items():
                print(f"\n[{name}] {label} / 手元の縮尺 {ratio}")
                print("縦\\横 " + " ".join(f"{w:>5}" for w in SIZES_W))
                for h in SIZES_H:
                    print(f"{h:>5} " + " ".join(f"{fit_u(w, h, area, ratio, place):5.1f}" for w in SIZES_W))
    print("\n影の横だけで決まる上限（361/343px ÷ 横）:", {w: (round(361 / w, 1), round(343 / w, 1)) for w in SIZES_W})
    for k in "BMSQP":
        print(NAMES[k], "回しても収まる四角の一辺", round(extent(k), 3), "u")
    print("u を決めたときに収まる影の上限（2つの端末の両方。横 × 縦、u 単位）")
    for u in (28, 32, 34, 36, 38, 40, 42, 44, 48):
        row = []
        for ratio in (1, 0.85, 0.7, 0.5):
            for place in ("tray", "row"):
                hs = [max_height(u, a, ratio, place) for a in DEVICES.values()]
                row.append(f"{'並び' if place == 'tray' else '段'}{ratio}:{min(hs):.1f}")
        print(f"  u={u}: 横 {343 / u:.1f} / 縦 " + " ".join(row) + f"  手元の高さ {[round(tray_height(u, a[0], True)) for a in DEVICES.values()]}px")
    print("PC（1280×800、影の右に手元）: 影の高さで決まる u", {h: round((PC[1] - BOTTOM) / h, 1) for h in SIZES_H})


def cmd_zoom():
    print("u を保つために影を拡大したとき、一度に見える影の割合（手元は同じ縮尺、ボタンは手元の並び）")
    for u in (36, 40, 44):
        for name, (width, height) in DEVICES.items():
            t = tray_height(u, width, True)
            room = height - BOTTOM - GAP - t if t else 0
            cells = []
            for w, h in ((5, 5), (6, 6), (8, 5), (5, 8), (8, 8), (10, 6), (10, 10)):
                seen = min(1, width / (w * u)) * min(1, room / (h * u))
                cells.append(f"{w}x{h}:{seen:.0%}")
            print(f"u={u} {name} 手元の高さ {t and round(t)} 影の場所 {width}x{round(room)} " + " ".join(cells))


# ---- 押せるか ----

def inside(p, q):
    x, y = p
    c = False
    for (x1, y1), (x2, y2) in zip(q, q[1:] + q[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def incenter(q):
    """いちばん太い所。三角形は内側に入る円の中心、四角は真ん中。"""
    if len(q) == 4:
        return centroid(q)
    sides = [math.dist(q[(i + 1) % 3], q[(i + 2) % 3]) for i in range(3)]
    return tuple(sum(l * p[a] for l, p in zip(sides, q)) / sum(sides) for a in (0, 1))


def hit_rate(q, u, sigma, rng, n=20000):
    cx, cy = incenter(q)
    return sum(inside((cx + rng.gauss(0, sigma) / u, cy + rng.gauss(0, sigma) / u), q) for _ in range(n)) / n


def signed(p, q):
    """凸多角形の縁までの距離。中は負。"""
    best = min(math.dist(p, near_on(p, a, b)) for a, b in zip(q, q[1:] + q[:1]))
    return -best if inside(p, q) else best


def near_on(p, a, b):
    t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / math.dist(a, b) ** 2
    t = max(0, min(1, t))
    return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t


def cmd_pick():
    rng = random.Random(SEED)
    cells = {"マインスイーパー": 26.4, "リフレクション 10×10": 30.6, "詰め込み 9×9": 36, "詰め込み 8×8": 40, "一筆 8×8": 42.9}
    print("形の中だけで受けるとき、いちばん太い所をねらって当たる割合")
    for sigma in (8, 12):
        print(f"ずれ σ={sigma}px")
        base = {}
        for name, s in cells.items():
            base[name] = hit_rate(BASE["Q"], s, sigma, rng)
        print("  既存のマス: " + " ".join(f"{n} {cells[n]}px {v:.1%}" for n, v in base.items()))
        for u in (28, 32, 36, 40, 44, 48):
            print(f"  u={u}: " + " ".join(f"{NAMES[k]} {hit_rate(BASE[k], u, sigma, rng):.1%}" for k in "SPQMB"))
        for name in cells:
            row = []
            for k in "SPQ":
                low, high = 15, 110
                while high - low > 0.5:
                    mid = (low + high) / 2
                    low, high = (mid, high) if hit_rate(BASE[k], mid, sigma, rng) < base[name] else (low, mid)
                row.append(f"{NAMES[k]} u={high:.0f}")
            print(f"  {name} と同じ割合になる大きさ: " + "、".join(row))
    print("7枚とも置いた影で、縁までの距離で選び、小さいピースの受ける所を外へ広げたとき（影の外も受ける）")
    boards = [make_shape(rng, "tight") for _ in range(60)]
    for u in (32, 36, 40, 44):
        for sigma in (8, 12):
            for grow in (0, 4, 8):
                # 広げる幅。S が grow、P・Q が半分、M・B は 0
                bonus = {"S": grow / u, "P": grow / 2 / u, "Q": grow / 2 / u, "M": 0, "B": 0}
                hit, tot = dict.fromkeys(BASE, 0), dict.fromkeys(BASE, 0)
                for order, tiles, _ in boards:
                    for i, k in enumerate(order):
                        c = incenter(tiles[i])
                        for _ in range(12):
                            p = c[0] + rng.gauss(0, sigma) / u, c[1] + rng.gauss(0, sigma) / u
                            got = min(range(7), key=lambda j: signed(p, tiles[j]) - bonus[order[j]])
                            tot[k] += 1
                            hit[k] += got == i
                print(f"  u={u} σ={sigma} 広げる {grow}px: " +
                      " ".join(f"{NAMES[k]} {hit[k] / tot[k]:.0%}" for k in "SPQMB") +
                      f" 全体 {sum(hit.values()) / sum(tot.values()):.1%}")


# ---- ランダムな影 ----

AXES = [(1, 0), (0, 1), (R2 / 2, R2 / 2), (R2 / 2, -R2 / 2)]


def spans(q):
    return [(min(x * a + y * b for x, y in q), max(x * a + y * b for x, y in q)) for a, b in AXES]


def overlaps(sa, sb):
    """辺がどれも 45 度の倍数なので、4つの向きの影で分けられれば重ならない。"""
    return all(a1 > b0 + TOUCH_EPS and b1 > a0 + TOUCH_EPS for (a0, a1), (b0, b1) in zip(sa, sb))


def key(p):
    return round(p[0], 5) + 0.0, round(p[1], 5) + 0.0


def sectors(q, p):
    """点 p のまわりを 45 度ずつ8つに分け、ピースが覆う所のビット。"""
    m = 0
    for i in range(8):
        a = (i + 0.5) * math.pi / 4
        if inside((p[0] + math.cos(a) * 1e-3, p[1] + math.sin(a) * 1e-3), q):
            m |= 1 << i
    return m


def corner_points(tiles):
    """影の輪郭の角。まっすぐな所（180度）と内側（360度）は除く。くびれて点で接する影は None。"""
    found = []
    for p in {key(v) for q in tiles for v in q}:
        m = 0
        for q in tiles:
            m |= sectors(q, p)
        if m == 255:
            continue
        runs = sum(1 for i in range(8) if m >> i & 1 and not m >> ((i + 1) % 8) & 1)
        if runs != 1:
            return None
        if bin(m).count("1") != 4:
            found.append(p)
    return found


def make_shape(rng, mode):
    """7枚を、辺どうしが重なるように1枚ずつつなぐ。

    mode "corner": 角と角を合わせてつなぐ。"slide": 半分は、辺の上で決まった長さだけずらしてつなぐ。
    "tight": slide のうち、つなぎ方の候補を 30 通り出し、外のまわりがいちばん短くなるものを選ぶ（角の少ない、まとまった影）。
    "few": tight のうち、影の角が8個以下のもの。
    """
    few = mode == "few"
    mode = "tight" if few else mode
    while True:
        order = SET[:]
        rng.shuffle(order)
        tiles = [turned(order[0], rng.randrange(8), rng.random() < 0.5)]
        box = [spans(tiles[0])]
        for kind in order[1:]:
            best = None
            seen = 0
            for _ in range(600 if mode == "tight" else 200):
                base = rng.choice(tiles)
                i = rng.randrange(len(base))
                a, b = base[i], base[(i + 1) % len(base)]
                q = turned(kind, rng.randrange(8), rng.random() < 0.5)
                j = rng.randrange(len(q))
                c, d = q[j], q[(j + 1) % len(q)]
                la, lc = math.dist(a, b), math.dist(c, d)
                ux, uy = (b[0] - a[0]) / la, (b[1] - a[1]) / la
                vx, vy = (d[0] - c[0]) / lc, (d[1] - c[1]) / lc
                if abs(ux * vy - uy * vx) > EPS:
                    continue
                anchor, grip = rng.choice([a, b]), rng.choice([c, d])
                off = 0
                if mode != "corner" and rng.random() < 0.5:
                    off = rng.choice([1, -1]) * rng.choice([1, R2, 2, R2 - 1, 2 - R2, R2 / 2, 2 * R2 - 2])
                q = moved(q, anchor[0] - grip[0] + ux * off, anchor[1] - grip[1] + uy * off)
                s = spans(q)
                if any(overlaps(s, t) for t in box):
                    continue
                pa = sorted((p[0] * ux + p[1] * uy) for p in (a, b))
                pc = sorted((p[0] * ux + p[1] * uy) for p in (q[j], q[(j + 1) % len(q)]))
                if min(pa[1], pc[1]) - max(pa[0], pc[0]) < 0.4:
                    continue
                if mode != "tight":
                    best = (0, q, s)
                    break
                seen += 1
                touch = sum(contact(q, t) for t in tiles)
                if best is None or touch > best[0]:
                    best = (touch, q, s)
                if seen == 30:
                    break
            if best is None:
                break
            tiles.append(best[1])
            box.append(best[2])
        if len(tiles) < 7:
            continue
        corners = corner_points(tiles)
        if corners is None or (few and len(corners) > 8):
            continue
        return order, tiles, corners


def contact(p, q):
    """重ならない2つのピースの、接している辺の長さ。"""
    total = 0
    for a, b in zip(p, p[1:] + p[:1]):
        la = math.dist(a, b)
        ux, uy = (b[0] - a[0]) / la, (b[1] - a[1]) / la
        for c, d in zip(q, q[1:] + q[:1]):
            off = [(v[0] - a[0]) * uy - (v[1] - a[1]) * ux for v in (c, d)]
            if max(map(abs, off)) < EPS:
                t = sorted((v[0] - a[0]) * ux + (v[1] - a[1]) * uy for v in (c, d))
                total += max(0, min(la, t[1]) - max(0, t[0]))
    return total


def clip_area(a, b):
    """凸多角形どうしの重なりの面積。"""
    def area(q):
        return sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(q, q[1:] + q[:1])) / 2
    out = a if area(a) > 0 else a[::-1]
    b = b if area(b) > 0 else b[::-1]
    for p, q in zip(b, b[1:] + b[:1]):
        src, out = out, []
        for s, e in zip(src, src[1:] + src[:1]):
            ds = (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0])
            de = (q[0] - p[0]) * (e[1] - p[1]) - (q[1] - p[1]) * (e[0] - p[0])
            if ds >= -1e-12:
                out.append(s)
            if (ds > 1e-12 and de < -1e-12) or (ds < -1e-12 and de > 1e-12):
                t = ds / (ds - de)
                out.append((s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t))
        if len(out) < 3:
            return 0
    return abs(area(out))


def fits(q, kind, tiles, box, placed_box):
    """影からはみ出さず、置いてあるピースに重ならないか。"""
    s = spans(q)
    if any(overlaps(s, t) for t in placed_box):
        return False
    return sum(clip_area(q, t) for t, b in zip(tiles, box) if overlaps(s, b)) > AREA[kind] - 1e-4


def targets(q, points, reach):
    """角を合わせる候補。(距離, dx, dy) を近い順に。"""
    found = {}
    for vx, vy in q:
        for px, py in points:
            dx, dy = px - vx, py - vy
            d = math.hypot(dx, dy)
            if d <= reach:
                found[round(dx, 5), round(dy, 5)] = (d, dx, dy)
    return sorted(found.values())


# 認識合わせの見本の影（座標の1目盛りは u/√2）
SAMPLES = {
    "猫": [[(1, 1), (2, 2), (1, 3), (0, 2)], [(1, 1), (0, 2), (0, 0)], [(1, 1), (2, 2), (2, 0)], [(0, 6), (0, 2), (2, 4)],
          [(4, 6), (0, 6), (2, 4)], [(4, 4), (4, 6), (2, 4)], [(5, 3), (5, 5), (4, 6), (4, 4)]],
    "こうもり": [[(6, 2), (2, 2), (4, 0)], [(6, 0), (7, 1), (6, 2), (5, 1)], [(6, 0), (8, 0), (7, 1)], [(7, 1), (7, 3), (6, 2)],
              [(1, 1), (3, 1), (1, 3)], [(2, 2), (6, 2), (4, 4)], [(0, 0), (2, 0), (3, 1), (1, 1)]],
    "正方形": [[(1, 1), (3, 1), (2, 2)], [(3, 1), (4, 2), (3, 3), (2, 2)], [(4, 4), (0, 4), (2, 2)], [(4, 0), (4, 2), (2, 0)],
            [(4, 2), (4, 4), (3, 3)], [(0, 0), (2, 0), (3, 1), (1, 1)], [(0, 4), (0, 0), (2, 2)]],
}


def cmd_samples():
    for name, raw in SAMPLES.items():
        tiles = [[(x / R2, y / R2) for x, y in q] for q in raw]
        cs = set(corner_points(tiles))
        vs = [{key(v) for v in q} for q in tiles]
        w, h = size([v for q in tiles for v in q])
        print(f"{name}: 横 {w:.2f} 縦 {h:.2f} 角 {len(cs)}個、最初の1枚として影の角に合わせられる {sum(bool(v & cs) for v in vs)}/7枚")


def cmd_corners(seed, modes=("corner", "slide", "tight"), count=1500):
    for mode in modes:
        rng = random.Random(f"{SEED}-{seed}-{mode}")
        n = count
        first, rand_all, rand_stuck, sizes, greedy, by = [], 0, [], [], [], {}
        trials = 20
        lone = on_edge = 0
        for _ in range(n):
            order, tiles, corners = make_shape(rng, mode)
            cs = set(corners)
            vs = [{key(v) for v in q} for q in tiles]
            xs = [x for q in tiles for x, _ in q]
            ys = [y for q in tiles for _, y in q]
            sizes.append((max(xs) - min(xs), max(ys) - min(ys)))
            ok_first = sum(bool(v & cs) for v in vs)
            first.append(ok_first)
            for _ in range(trials):
                perm = list(range(7))
                rng.shuffle(perm)
                known = set(cs)
                stuck = 0
                for i in perm:
                    if vs[i] & known:
                        known |= vs[i]
                    else:
                        stuck += 1
                        lone += 1
                        on_edge += any(sum(bin(sectors(q, v)).count("1") for q in tiles) == 4 for v in vs[i])
                        known |= vs[i]
                rand_stuck.append(stuck)
                rand_all += stuck == 0
                rec = by.setdefault(min(len(cs) // 3 * 3, 15), [0, 0, 0, 0])
                rec[0] += 1
                rec[1] += stuck == 0
                rec[2] += stuck
                rec[3] += ok_first
            # 角のある所から順に置けば、最後まで角だけで行けるか
            known, left = set(cs), set(range(7))
            while True:
                go = [i for i in left if vs[i] & known]
                if not go:
                    break
                for i in go:
                    known |= vs[i]
                    left.discard(i)
            greedy.append(not left)
        print(f"[{mode}] 影 {n}個 seed={seed}")
        print(f"  横 中央 {statistics.median(w for w, _ in sizes):.2f}、縦 中央 {statistics.median(h for _, h in sizes):.2f}、"
              f"長い辺 中央 {statistics.median(max(s) for s in sizes):.2f}・90% {sorted(max(s) for s in sizes)[int(n * .9)]:.2f}")
        for a, b in ((7.8, 4.9), (8.6, 7.6), (9.5, 9.0)):
            # 横長にも縦長にも置けるとみなし、どちらかで収まらない影を数える
            out = sum(min(w, h) > min(a, b) or max(w, h) > max(a, b) for w, h in sizes)
            print(f"  横{a}×縦{b} に、90度回しても収まらない影: {out / n:.1%}、回さないと収まらない影も含む: "
                  f"{sum(w > a or h > b for w, h in sizes) / n:.1%}")
        print(f"  置く順をうまく選べば、角だけで全部置ける影: {sum(greedy)}/{n}")
        print(f"  最初の1枚として、影の角に合わせられるピース: 平均 {statistics.mean(first):.2f}/7枚、"
              f"7枚とも {sum(f == 7 for f in first) / n:.1%}")
        print(f"  でたらめな順で、どのピースも角に合わせて置ける: {rand_all / n / trials:.1%}、"
              f"合わせる角が無いピース 1問あたり平均 {statistics.mean(rand_stuck):.2f}枚")
        if lone:
            print(f"  合わせる角が無いピースのうち、角のどれかが影の辺の途中にある: {on_edge / lone:.1%}（{lone}件）")
        for c, (t, ok, st, f) in sorted(by.items()):
            print(f"    角 {c}〜{c + 2 if c < 15 else ''}個の影 {t // trials}個: 影の角に合う {f / t:.2f}枚、"
                  f"でたらめな順で全部合わせられる {ok / t:.1%}、合わせる角が無い {st / t:.2f}枚")


def states(rng, mode, count):
    """途中の盤面。k 枚が正しい所にあり、次の1枚は合わせる角がある。"""
    made = 0
    while made < count:
        order, tiles, corners = make_shape(rng, mode)
        box = [spans(q) for q in tiles]
        for _ in range(3):
            k = rng.randrange(0, 7)
            perm = list(range(7))
            rng.shuffle(perm)
            placed, target = perm[:k], perm[k]
            points = set(corners) | {key(v) for i in placed for v in tiles[i]}
            if not any(key(v) in points for v in tiles[target]):
                continue
            made += 1
            yield order, tiles, box, placed, target, points


def cmd_snap(seed):
    rng = random.Random(f"{SEED}-snap-{seed}")
    data = [s for mode in ("slide", "tight") for s in states(rng, mode, 500)]
    # ねらった所から、ほかの「置ける」合わせ先までの距離（u 単位）
    near = []
    cands = []
    for order, tiles, box, placed, target, points in data:
        pb = [box[i] for i in placed]
        q = tiles[target]
        ok = [(d, dx, dy) for d, dx, dy in targets(q, points, 2.2)
              if d > 1e-3 and fits(moved(q, dx, dy), order[target], tiles, box, pb)]
        cands.append(ok)
        near.append(ok[0][0] if ok else 9)
    near.sort()
    n = len(near)
    print(f"途中の盤面 {n}件 seed={seed}。正しい向きのピースを、正しい所から動かしたときに次に近い「置ける合わせ先」")
    for d in (0.18, 0.3, 0.42, 0.59, 0.71, 0.83, 1.01, 1.42):
        print(f"  {d}u 以内にある盤面: {sum(x <= d for x in near) / n:.1%}")
    print("  いちばん近いもの:", sorted({round(x, 3) for x in near})[:6])
    for u in (28, 32, 36, 40, 44, 48):
        for sigma in (8, 12):
            row = []
            for reach_px in (12, 16, 20, 24, 28, 32, 40):
                good = other = miss = 0
                for ok in cands:
                    for _ in range(8):
                        ex, ey = rng.gauss(0, sigma) / u, rng.gauss(0, sigma) / u
                        d0 = math.hypot(ex, ey)
                        best = min((math.hypot(dx - ex, dy - ey) for _, dx, dy in ok), default=9)
                        if min(d0, best) * u > reach_px:
                            miss += 1
                        elif d0 <= best:
                            good += 1
                        else:
                            other += 1
                t = good + other + miss
                row.append(f"{reach_px}px {good / t:.1%}/{other / t:.1%}/{miss / t:.1%}")
            print(f"  u={u} σ={sigma} ねらい通り/別の所/戻る: " + "  ".join(row))
    # 置けない所（重なる・はみ出す）をねらって離したのに、別の置ける所へ入る割合
    bad = []
    while len(bad) < 400:
        order, tiles, box, placed, target, points = rng.choice(data)
        pb = [box[i] for i in placed]
        q = turned(order[target], rng.randrange(8), rng.random() < 0.5)
        px, py = rng.choice(sorted(points))
        vx, vy = rng.choice(q)
        q = moved(q, px - vx, py - vy)
        if fits(q, order[target], tiles, box, pb):
            continue
        inside_area = sum(clip_area(q, t) for t in tiles)
        if inside_area < AREA[order[target]] / 2:
            continue
        ok = [d for d, dx, dy in targets(q, points, 1.5) if fits(moved(q, dx, dy), order[target], tiles, box, pb)]
        bad.append(min(ok, default=9))
    for u in (32, 40, 48):
        print(f"  置けない所をねらって別の所へ入る（u={u}、ずれ無し）: " +
              " ".join(f"{r}px {sum(d * u <= r for d in bad) / len(bad):.1%}" for r in (12, 16, 20, 24, 28, 32, 40)))


def cmd_turn(seed):
    rng = random.Random(f"{SEED}-turn-{seed}")
    reach = 20 / 40
    rows = {}
    flip = [0, 0]
    for order, tiles, box, placed, target, points in states(rng, "tight", 1500):
        # target を置いた直後にタップしたとみなす
        kind = order[target]
        pb = [box[i] for i in placed]
        c = centroid(tiles[target])
        pts = set(points)
        ok = []
        for r in range(1, 8):
            a = r * math.pi / 4
            q = [((x - c[0]) * math.cos(a) - (y - c[1]) * math.sin(a) + c[0],
                  (x - c[0]) * math.sin(a) + (y - c[1]) * math.cos(a) + c[1]) for x, y in tiles[target]]
            if {key(v) for v in q} == {key(v) for v in tiles[target]}:
                continue
            ok.append((r, any(fits(moved(q, dx, dy), kind, tiles, box, pb) for _, dx, dy in targets(q, pts, reach))))
        if kind == "P":
            q = [(2 * c[0] - x, y) for x, y in tiles[target]]
            flip[0] += 1
            flip[1] += any(fits(moved(q, dx, dy), kind, tiles, box, pb) for _, dx, dy in targets(q, pts, reach))
        group = "0〜2枚" if len(placed) <= 2 else "3〜6枚"
        for g in (group, "全部"):
            rec = rows.setdefault(g, [0, 0, 0])
            rec[0] += 1
            rec[1] += ok[0][1]
            rec[2] += any(v for _, v in ok)
    print(f"置いたピースをその場で（真ん中を軸に）回して、0.5u 以内の角に合わせ直したとき seed={seed}")
    for g, (n, one, some) in rows.items():
        print(f"  ほかに {g}置いてある {n}件: 45度回すと置ける {one / n:.1%}、どれかの向きなら置ける {some / n:.1%}")
    print(f"  置いた平行四辺形をその場で裏返すと置ける {flip[1] / flip[0]:.1%}（{flip[0]}件）")


def cmd_keys(seed):
    """矢印で決まった幅ずつ動かし、Enter で指を離したときと同じ吸い付き（0.65u）を使うとき。"""
    rng = random.Random(f"{SEED}-keys-{seed}")
    data = list(states(rng, "tight", 600))
    for step in (0.25, 0.5, 0.75):
        press, good = [], 0
        for order, tiles, box, placed, target, points in data:
            xs, ys = [x for q in tiles for x, _ in q], [y for q in tiles for _, y in q]
            goal = tiles[target]
            gx, gy = [x for x, _ in goal], [y for _, y in goal]
            dx = (max(gx) + min(gx) - max(xs) - min(xs)) / 2
            dy = (max(gy) + min(gy) - max(ys) - min(ys)) / 2
            nx, ny = round(dx / step), round(dy / step)
            press.append(abs(nx) + abs(ny))
            q = moved(goal, nx * step - dx, ny * step - dy)
            pb = [box[i] for i in placed]
            for d, mx, my in targets(q, points, 0.65):
                if fits(moved(q, mx, my), order[target], tiles, box, pb):
                    good += math.hypot(nx * step - dx + mx, ny * step - dy + my) < 1e-3
                    break
        print(f"  1回 {step}u: 影の真ん中から 平均 {statistics.mean(press):.1f}回・最大 {max(press)}回、"
              f"いちばん近い所で Enter を押すとねらい通り {good / len(data):.1%}")


def cmd_taps():
    print("ピースごとの見分けられる向きの数と、始めの向きが無作為なときのタップの回数（平均／最大）")
    total = {"1方向": 0, "両方向": 0, "90度ずつ両方向": 0}
    worst = {"1方向": 0, "両方向": 0}
    for k in SET:
        n = len({tuple(sorted(key((x - centroid(q)[0], y - centroid(q)[1])) for x, y in q))
                 for q in (turned(k, r) for r in range(8))})
        one = sum(range(n)) / n
        two = sum(min(i, n - i) for i in range(n)) / n
        total["1方向"] += one
        total["両方向"] += two
        worst["1方向"] += n - 1
        worst["両方向"] += n // 2
        print(f"  {NAMES[k]}: {n}通り、1方向 {one:.1f}/{n - 1}、両方向 {two:.1f}/{n // 2}")
    print("  7枚の合計: 1方向 %.1f回（最大 %d）、両方向 %.1f回（最大 %d）" %
          (total["1方向"], worst["1方向"], total["両方向"], worst["両方向"]))
    print("  裏返す: 平均 0.5 回")


def cmd_occlusion():
    """指を半径 30px の円と、その下へ続く幅 60px の帯とみなす（詰め込みパズルの調査と同じ）。"""
    rng = random.Random(SEED)
    for u in (32, 40, 48):
        res = {}
        for lift, label in ((None, "浮かせない"), (56, "56px"), ("b12", "下端を指の12px上"), ("b30", "下端を指の30px上")):
            hid = tot = corner = cornern = 0
            for k in SET:
                for r in range(8):
                    q = [(x * u, y * u) for x, y in turned(k, r)]
                    c = centroid(q)
                    bottom = max(y for _, y in q)
                    fy = c[1] if lift is None else c[1] + lift if isinstance(lift, int) else bottom + int(lift[1:])
                    fx = c[0]

                    def hidden(x, y):
                        return math.hypot(x - fx, y - fy) < 30 or (y > fy and abs(x - fx) < 30)
                    w = size(q)
                    x0, y0 = min(x for x, _ in q), min(y for _, y in q)
                    for _ in range(300):
                        p = (x0 + rng.random() * w[0], y0 + rng.random() * w[1])
                        if inside(p, q):
                            tot += 1
                            hid += hidden(*p)
                    for v in q:
                        cornern += 1
                        corner += hidden(*v)
            res[label] = f"{hid / tot:.0%}/{corner / cornern:.0%}"
        print(f"u={u} 隠れる割合 ピースの面/ピースの角: {res}")


# ---- ブラウザの試作 ----

def tray_slots(t, width):
    """tray_height と同じ並び（裏返すボタンも入れる）の、四角の左上と一辺。"""
    kinds = ["B", "B", "M", "P", "F", "Q", "S", "S"]
    sides = [BUTTON + 4 if k == "F" else max(MIN_TOUCH, extent(k) * t + SLOT_PAD) for k in kinds]
    rows = []
    for k, a in zip(kinds, sides):
        if not rows or sum(b + SLOT_GAP for _, b in rows[-1]) + a > width:
            rows.append([])
        rows[-1].append((k, a))
    out, y = [], 0
    for row in rows:
        high = max(a for _, a in row)
        x = (width - sum(a for _, a in row) - SLOT_GAP * (len(row) - 1)) / 2
        for k, a in row:
            out.append({"k": k, "x": x, "y": y + (high - a) / 2, "s": a})
            x += a + SLOT_GAP
        y += high + SLOT_GAP
    return out, y - SLOT_GAP


def spec(device, u, mode, seed):
    """試作に渡すデータ。角を合わせられる順に並べた正解つき。"""
    import json
    rng = random.Random(f"{SEED}-page-{seed}")
    width, height = DEVICES[device]
    while True:
        order, tiles, corners = make_shape(rng, mode)
        xs, ys = [x for q in tiles for x, _ in q], [y for q in tiles for _, y in q]
        w, h = max(xs) - min(xs), max(ys) - min(ys)
        slots, tray = tray_slots(u, width)
        if w * u <= width and h * u + GAP + tray <= height - BOTTOM:
            break
    top = (height - BOTTOM - h * u - GAP - tray) / 2
    ox, oy = 16 + (width - w * u) / 2 - min(xs) * u, top - min(ys) * u
    tiles = [[(x * u + ox, y * u + oy) for x, y in q] for q in tiles]
    corners = [(x * u + ox, y * u + oy) for x, y in corners]
    for s in slots:
        s["x"] += 16
        s["y"] += top + h * u + GAP
    known, seq = list(corners), []
    while len(seq) < 7:
        i = next(i for i in range(7) if i not in seq and any(math.dist(v, k) < 0.5 for v in tiles[i] for k in known))
        seq.append(i)
        known += tiles[i]
    return json.dumps({"u": u, "base": BASE, "slots": slots, "kinds": order, "goal": tiles, "corners": corners,
                       "seq": seq, "start": [rng.randrange(8) for _ in range(7)]})


PAGE = r"""<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<style>html,body{margin:0;font:14px sans-serif}body.long{height:2000px}header{height:100px;background:#eee}
#a{position:relative;height:calc(100vh - 112px);user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
svg{position:absolute;inset:0;width:100%;height:100%;display:block}body.long #a{height:559px}</style>
<header>見出し</header><div id="a"><svg id="s"></svg></div><script>
const D=__DATA__,Q=new URLSearchParams(location.search),A=document.getElementById("a"),V=document.getElementById("s");
A.style.touchAction=Q.get("touch")||"none";if(Q.get("page")=="long")document.body.className="long";
const SLIP=+(Q.get("slip")??24),REACH=0.65*D.u,LIFT=30;
const log={tap:0,drag:0,place:0,reject:0,back:0,cancel:0,stay:0,flip:0};
const rot=(k,r,f)=>{const a=r*Math.PI/4,c=Math.cos(a),s=Math.sin(a);let q=D.base[k].map(([x,y])=>{x=f?-x:x;return[(x*c-y*s)*D.u,(x*s+y*c)*D.u]});
const X=q.map(v=>v[0]),Y=q.map(v=>v[1]),mx=(Math.max(...X)+Math.min(...X))/2,my=(Math.max(...Y)+Math.min(...Y))/2;q=q.map(([x,y])=>[x-mx,y-my]);q.h=Math.max(...Y)-Math.min(...Y);return q};
const free=D.slots.filter(s=>s.k!="F");const P=D.kinds.map((k,i)=>{const j=free.findIndex(s=>s.k==k);const slot=free.splice(j,1)[0];return{i,k,r:D.start[i],f:false,at:null,slot}});
const F=D.slots.find(s=>s.k=="F");
const shape=(p,c)=>{const q=rot(p.k,p.r,p.f);return q.map(([x,y])=>[x+c[0],y+c[1]])};
const home=p=>[p.slot.x+p.slot.s/2,p.slot.y+p.slot.s/2];
const pos=p=>p.at||home(p);
const sp=q=>[[1,0],[0,1],[Math.SQRT1_2,Math.SQRT1_2],[Math.SQRT1_2,-Math.SQRT1_2]].map(([a,b])=>{const t=q.map(v=>v[0]*a+v[1]*b);return[Math.min(...t),Math.max(...t)]});
const over=(a,b)=>{const x=sp(a),y=sp(b);return x.every((s,i)=>s[1]>y[i][0]+.05&&y[i][1]>s[0]+.05)};
const ar=q=>{let t=0;q.forEach((a,i)=>{const b=q[(i+1)%q.length];t+=a[0]*b[1]-b[0]*a[1]});return t/2};
const clip=(a,b)=>{let o=ar(a)<0?[...a].reverse():a;b=ar(b)<0?[...b].reverse():b;for(let i=0;i<b.length&&o.length;i++){const p=b[i],q=b[(i+1)%b.length],s=o;o=[];const sd=v=>(q[0]-p[0])*(v[1]-p[1])-(q[1]-p[1])*(v[0]-p[0]);
s.forEach((m,j)=>{const e=s[(j+1)%s.length],x=sd(m),y=sd(e);if(x>=0)o.push(m);if(x*y<0){const t=x/(x-y);o.push([m[0]+(e[0]-m[0])*t,m[1]+(e[1]-m[1])*t])}})}return o.length>2?Math.abs(ar(o)):0};
const fits=(p,c)=>{const q=shape(p,c);if(P.some(o=>o!=p&&o.at&&over(q,shape(o,o.at))))return false;return D.goal.reduce((t,g)=>t+clip(q,g),0)>Math.abs(ar(q))-.5};
const land=(p,c)=>{const q=shape(p,c),T=[...D.corners];P.forEach(o=>{if(o!=p&&o.at)T.push(...shape(o,o.at))});const L=[];
q.forEach(v=>T.forEach(t=>{const x=t[0]-v[0],y=t[1]-v[1],d=Math.hypot(x,y);if(d<=REACH)L.push([d,c[0]+x,c[1]+y])}));L.sort((a,b)=>a[0]-b[0]);const g=L.find(l=>fits(p,[l[1],l[2]]));return g?[g[1],g[2]]:null};
const inq=(p,q)=>{let c=false;q.forEach((a,i)=>{const b=q[(i+1)%q.length];if((a[1]>p[1])!=(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c});return c};
const pick=v=>P.find(p=>p.at?inq(v,shape(p,p.at)):v[0]>=p.slot.x&&v[0]<=p.slot.x+p.slot.s&&v[1]>=p.slot.y&&v[1]<=p.slot.y+p.slot.s);
let g=null;const poly=(q,f)=>`<polygon points="${q.map(v=>v.join()).join(" ")}" fill="${f}" stroke="#fff"/>`;
function draw(){V.innerHTML=D.goal.map(q=>poly(q,"#ccc")).join("")+P.filter(p=>!g||g.p!=p||!g.on).map(p=>poly(shape(p,pos(p)),"#27c")).join("")+
`<rect x="${F.x+2}" y="${F.y+2}" width="48" height="48" rx="24" fill="#ddd"/>`+(g&&g.on?(g.l?poly(shape(g.p,g.l),"#999"):"")+poly(shape(g.p,g.c),"#04a"):"")}
const at=e=>{const r=A.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
A.onpointerdown=e=>{if(!e.isPrimary||g)return;const v=at(e);if(v[0]>=F.x&&v[0]<=F.x+52&&v[1]>=F.y&&v[1]<=F.y+52){const p=P.find(p=>p.k=="P");p.f=!p.f;p.at=null;log.flip++;draw();return}
const p=pick(v);if(!p)return;A.setPointerCapture(e.pointerId);const c=pos(p);g={id:e.pointerId,p,v,d:c[0]-v[0],dy:c[1]-v[1],lift:e.pointerType!="mouse",on:false}};
A.onpointermove=e=>{if(!g||e.pointerId!=g.id)return;const v=at(e);if(!g.on&&Math.hypot(v[0]-g.v[0],v[1]-g.v[1])<8)return;if(!g.on){g.on=true;log.drag++}
g.c=[v[0]+g.d,g.lift?v[1]-LIFT-rot(g.p.k,g.p.r,g.p.f).h/2:v[1]+g.dy];g.slip=g.p.at&&Math.hypot(v[0]-g.v[0],v[1]-g.v[1])<SLIP;g.l=g.slip?g.p.at:(()=>{const o=g.p.at;g.p.at=null;const l=land(g.p,g.c);g.p.at=o;return l})();draw()};
A.onpointerup=e=>{if(!g||e.pointerId!=g.id)return;const h=g;g=null;if(h.on){if(h.slip)log.stay++;else if(h.l){h.p.at=h.l;log.place++}else{h.p.at=null;log.reject++}}
else if(h.p.at){h.p.at=null;log.back++}else{h.p.r=(h.p.r+1)%8;log.tap++}draw()};
A.onpointercancel=()=>{g=null;log.cancel++;draw()};draw();
window.same=(p,q)=>{const a=shape(p,[0,0]),X=q.map(v=>v[0]),Y=q.map(v=>v[1]),mx=(Math.max(...X)+Math.min(...X))/2,my=(Math.max(...Y)+Math.min(...Y))/2;
return q.every(v=>a.some(u=>Math.hypot(u[0]-v[0]+mx,u[1]-v[1]+my)<.5))};
window.mid=q=>{const X=q.map(v=>v[0]),Y=q.map(v=>v[1]);return[(Math.max(...X)+Math.min(...X))/2,(Math.max(...Y)+Math.min(...Y))/2,Math.max(...Y)-Math.min(...Y)]};
</script>"""

BROWSER_JS = r"""const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||"playwright");const fs=require("fs");
(async()=>{const b=await chromium.launch();let R=12345;const rnd=()=>(R=(R*1103515245+12345)%2147483648)/2147483648;const gs=s=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(6.2831853*rnd())*s;
const open=async(d,f,q="")=>{const o=d=="pc"?{viewport:{width:1280,height:800}}:(({defaultBrowserType,...o})=>o)(devices[d]);const c=await b.newContext(o);const p=await c.newPage();p.errs=[];p.on("pageerror",e=>p.errs.push(String(e)));await p.goto("file://"+process.cwd()+"/"+f+".html?"+q);p.cdp=await c.newCDPSession(p);return p};
const T=(p,type,...pts)=>p.cdp.send("Input.dispatchTouchEvent",{type,touchPoints:pts.map(([x,y],id)=>({x,y,id}))});
const tap=async(p,x,y)=>{await T(p,"touchStart",[x,y]);await T(p,"touchEnd")};
const swipe=async(p,x,y,X,Y,n=8)=>{await T(p,"touchStart",[x,y]);for(let i=1;i<=n;i++){await T(p,"touchMove",[x+(X-x)*i/n,y+(Y-y)*i/n]);await p.waitForTimeout(8)}await T(p,"touchEnd")};
const H=100;
async function solve(p,sigma){let maxY=0,retry=0;const seq=await p.evaluate(()=>D.seq);for(const i of seq){const s=await p.evaluate(i=>{const s=P[i].slot;return[s.x+s.s/2,s.y+s.s/2]},i);
for(let n=0;n<9&&!await p.evaluate(i=>same(P[i],D.goal[i]),i);n++){if(n==8){const f=await p.evaluate(()=>[F.x+26,F.y+26]);await tap(p,f[0],f[1]+H);n=-1;if(retry++>20)break;continue}await tap(p,s[0],s[1]+H)}
for(let t=0;t<5;t++){const g=await p.evaluate(i=>mid(D.goal[i]),i);const x=g[0]+gs(sigma),y=g[1]+g[2]/2+30+H+gs(sigma);maxY=Math.max(maxY,y);await swipe(p,s[0],s[1]+H,x,y);
if(await p.evaluate(i=>!!P[i].at,i))break}}
return{ok:await p.evaluate(()=>P.every((q,i)=>q.at&&Math.hypot(q.at[0]-mid(D.goal[i])[0],q.at[1]-mid(D.goal[i])[1])<1)),filled:await p.evaluate(()=>P.filter(q=>q.at).length),maxFingerY:Math.round(maxY),log:await p.evaluate(()=>({...log}))}}
const files=JSON.parse(fs.readFileSync("files.json"));
for(const sigma of [0,8]){const sum={all:0,exact:0,filled:0,err:0,cancel:0,maxY:0,over:0};for(const [f,d] of files){const p=await open(d,f);if(sigma==0&&f.endsWith("0"))await p.screenshot({path:f+".png"});
const o=await p.evaluate(()=>{const s=D.slots;return Math.max(...s.map(a=>a.y+a.s))+100-innerHeight});const r=await solve(p,sigma);sum.all++;sum.exact+=r.ok;sum.filled+=r.filled==7;sum.err+=p.errs.length;sum.cancel+=r.log.cancel;sum.maxY=Math.max(sum.maxY,r.maxFingerY);sum.over=Math.max(sum.over,o);await p.context().close()}
console.log("全部置く ずれσ",sigma,JSON.stringify(sum))}
const d="iPhone 16",f0=files.find(f=>f[1]==d)[0];const slot=(p,i)=>p.evaluate(i=>{const s=P[i].slot;return[s.x+s.s/2,s.y+s.s/2+100]},i);
for(const q of ["touch=none","touch=auto","touch=none&page=long","touch=auto&page=long","touch=manipulation&page=long"]){const s={cancel:0,done:0,scroll:0};for(let i=0;i<8;i++){const p=await open(d,f0,q);const [x,y]=await slot(p,i%7);await swipe(p,x,y,x+[0,0,60,-60,0,40,-40,0][i],y-[250,300,200,200,120,120,120,60][i]);await p.waitForTimeout(60);
const l=await p.evaluate(()=>({...log,sy:scrollY}));s.cancel+=l.cancel;s.done+=l.place+l.reject;s.scroll=Math.max(s.scroll,Math.round(l.sy));await p.context().close()}console.log("スクロール",q,JSON.stringify(s),"/ 8回")}
for(const q of ["touch=none","touch=manipulation","touch=auto"]){const p=await open(d,f0,q);await T(p,"touchStart",[150,300],[240,300]);for(let i=1;i<=10;i++){await T(p,"touchMove",[150-10*i,300],[240+10*i,300]);await p.waitForTimeout(16)}await T(p,"touchEnd");await p.waitForTimeout(200);console.log("2本指で広げる",q,"拡大",await p.evaluate(()=>+visualViewport.scale.toFixed(2)),JSON.stringify(await p.evaluate(()=>({...log}))));await p.context().close()}
{const p=await open(d,f0);const [x,y]=await slot(p,0);for(const j of [0,4,7,10]){const a=await p.evaluate(()=>({...log}));for(let k=0;k<5;k++){await T(p,"touchStart",[x,y]);if(j)await T(p,"touchMove",[x+j,y]);await T(p,"touchEnd")}const c=await p.evaluate(()=>({...log}));console.log("手元のタップ 揺れ",j,"回った",c.tap-a.tap,"/5")}}
for(const slip of [0,24]){const r={back:0,stay:0,other:0,reject:0};for(const [f,dv] of files.slice(0,8)){const p=await open(dv,f,"slip="+slip);await p.evaluate(()=>{P.forEach((q,i)=>{for(let k=0;k<16&&!same(q,D.goal[i]);k++){q.r=(q.r+1)%8;if(k==7)q.f=!q.f}q.at=mid(D.goal[i]).slice(0,2)});draw()});
for(let i=0;i<7;i++)for(const [dx,dy] of [[10,0],[-10,0],[0,10],[0,-10]]){const g=await p.evaluate(i=>{const q=D.goal[i];return[q.reduce((t,v)=>t+v[0],0)/q.length,q.reduce((t,v)=>t+v[1],0)/q.length,...mid(q)]},i);
await T(p,"touchStart",[g[0],g[1]+100]);await T(p,"touchMove",[g[0]+dx,g[1]+dy+100]);await T(p,"touchEnd");const s=await p.evaluate(i=>{const a=P[i].at,m=mid(D.goal[i]);const o=a?(Math.hypot(a[0]-m[0],a[1]-m[1])<1?"stay":"other"):"back";P[i].at=m.slice(0,2);draw();return o},i);r[s]++}await p.context().close()}
console.log("置いたピースで10px滑る slip",slip,JSON.stringify(r))}
{const p=await open("pc",f0);const i=await p.evaluate(()=>D.seq[0]);const [x,y]=await slot(p,i);let n=0;for(;n<16&&!await p.evaluate(i=>same(P[i],D.goal[i]),i);n++){if(n==8){const f=await p.evaluate(()=>[F.x+26,F.y+126]);await p.mouse.click(f[0],f[1])}await p.mouse.click(x,y)}
const m=await p.evaluate(i=>mid(D.goal[i]),i);await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(m[0]+6,m[1]+106,{steps:10});await p.mouse.up();console.log("マウス クリックで回し、ドラッグで置く",JSON.stringify(await p.evaluate(i=>({placed:!!P[i].at,...log}),i)),p.errs.length)}
await b.close()})()
"""

EXISTING_JS = r"""const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
(async()=>{const b=await chromium.launch();
for(const d of ["iPhone 16","iPhone 6"]){const {defaultBrowserType,...o}=devices[d];
for(const g of ["packing-puzzle","reflection","minesweeper","hakoiri-musume","fukumenzan","parking-jam"]){const c=await b.newContext(o);const p=await c.newPage();
try{await p.goto(process.argv[2]+"/puzzles/"+g,{waitUntil:"load"});
await p.getByRole("tab",{name:/レベル 5/}).click({timeout:30000});await p.getByRole("button",{name:"ランダムに遊ぶ"}).click();
await p.waitForURL(/\/play\//,{timeout:20000});await p.waitForTimeout(1800);
if(g==="packing-puzzle")await p.screenshot({path:"packing-"+o.viewport.width+".png"});
const r=await p.evaluate(()=>{const R=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10).join(",")};
const m=[...document.querySelectorAll("main")].at(-1);const cnt={};for(const e of (m||document).querySelectorAll("button,[role=button],[role=gridcell]")){const r=e.getBoundingClientRect();const k=(Math.round(r.width*10)/10)+"x"+(Math.round(r.height*10)/10);cnt[k]=(cnt[k]||0)+1}
return {vh:innerHeight,header:[...document.querySelectorAll("header")].map(R),main:m&&R(m),pad:m&&getComputedStyle(m).padding,btn:Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,8).map(x=>x.join("*")).join(" ")}});
console.log(d,g,JSON.stringify(r));}catch(e){console.log(d,g,"ERR",String(e).slice(0,200))}
await c.close()}}await b.close()})()
"""


def run_node(script, workdir, *args):
    import os
    import subprocess
    path = os.path.join(os.path.abspath(workdir), "run.cjs")
    with open(path, "w") as f:
        f.write(script)
    subprocess.run(["node", path, *args], cwd=os.path.abspath(workdir), check=True)


def cmd_browser(workdir):
    import json
    import os
    files = []
    for device, short in (("iPhone 16", "a"), ("iPhone 6", "b")):
        for n, (u, mode) in enumerate(((40, "few"), (40, "tight"), (40, "slide"), (36, "tight"), (36, "slide"), (40, "few"))):
            name = f"{short}{n}"
            with open(os.path.join(workdir, name + ".html"), "w") as f:
                f.write(PAGE.replace("__DATA__", spec(device, u, mode, name)))
            files.append([name, device])
    with open(os.path.join(workdir, "files.json"), "w") as f:
        json.dump(files, f)
    run_node(BROWSER_JS, workdir)


if __name__ == "__main__":
    command, args = sys.argv[1], sys.argv[2:]
    if command == "browser":
        cmd_browser(args[0])
        sys.exit()
    if command == "existing":
        run_node(EXISTING_JS, args[1], args[0])
        sys.exit()
    seed = int(args[0]) if args and args[0].isdigit() else 1
    {"layout": cmd_layout, "zoom": cmd_zoom, "pick": cmd_pick, "taps": cmd_taps, "occlusion": cmd_occlusion,
     "samples": cmd_samples, "keys": lambda: cmd_keys(seed), "few": lambda: cmd_corners(seed, ("few",), 100),
     "snap": lambda: cmd_snap(seed), "corners": lambda: cmd_corners(seed), "turn": lambda: cmd_turn(seed)}[command]()
