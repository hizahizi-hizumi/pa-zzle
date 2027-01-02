#!/usr/bin/env python3
"""ロープほどき 調査: 動かせない端が加わったことの確かめ直し（採点の前提とスマホ操作）。

標準ライブラリと、同じ場所の rope_untangle_difficulty*.py・rope_untangle_mobile.py だけを使う。乱数の種は固定。
結果は標準出力にだけ出す。

使い方: python3 rope_untangle_pins.py <計測> [引数...]
  find <レベル> <始めの番号> <秒>  基準表に合う問題の番号を探す（FOUND の元）。落ちた候補の理由と時間も数える
  score <レベル> [1|0] [1]         FOUND の問題で、最短手数の計算時間、模型の余分な手、比べる物差し。1 は一度見た盤へ戻らない模型、0 は直前の盤へだけ戻らない模型。
                                  3つ目に 1 を渡すと、同じ盤から動かせない端だけを無くして測る
  cover                           動かせない端の上に、別のロープが乗っている割合（L4・L5）
  marks                           端1つに使える大きさと、見た目の候補の比較、色の差
  legible                         動かせない端を大きく描いたとき、どちらが上か見分けられない重なりが増えるか（L4・L5）
  render <候補> [レベル] [番号]    盤の絵を HTML で標準出力に出す（候補は marks の名前）
"""
from __future__ import annotations

import sys

sys.dont_write_bytecode = True

import itertools
import math
import time
from collections import Counter
from statistics import median

import rope_untangle_difficulty as core
import rope_untangle_mobile as mobile
from rope_untangle_difficulty import OUT, Reader, TooHeavy, analyze, classify, path_counts, seeded_random
from rope_untangle_difficulty_pool import candidate, conditions

# find で見つけた問題の番号（rope_untangle_difficulty_pool.py の番号と同じ）
FOUND: dict[int, list[int]] = {
    1: [
        23, 27, 31, 38, 57, 65, 79, 83, 87, 105, 111, 115, 123, 125, 127, 139, 157, 163, 175, 211, 251, 259,
        283, 289, 325, 335, 341, 375, 407, 439, 453, 457, 471, 478, 498, 499, 509, 519, 544, 547, 550, 551, 591,
        619, 631, 672, 691, 701, 704, 729, 761, 777, 807, 833, 867, 873, 902, 917, 923, 927,
    ],
    2: [
        3, 18, 19, 33, 38, 48, 50, 64, 68, 70, 71, 83, 86, 107, 109, 110, 117, 124, 125, 136, 139, 162, 168,
        175, 176, 184, 188, 196, 215, 222, 248, 251, 253, 254, 255, 292, 294, 304, 305, 321, 324, 329, 334, 335,
        342, 349, 361, 370, 377, 386, 419, 434, 443, 445, 448, 454, 457, 458, 462, 467,
    ],
    3: [
        5, 8, 14, 26, 43, 59, 62, 65, 68, 74, 75, 80, 81, 83, 89, 92, 96, 103, 105, 106, 107, 115, 116, 119,
        120, 121, 125, 126, 131, 134, 135, 146, 148, 149, 152, 155, 156, 164, 167, 177, 181, 185, 190, 200, 202,
        204, 207, 210, 212, 216, 218, 225, 228, 229, 236, 238, 240, 242, 246, 248,
    ],
    4: [
        25, 49, 60, 80, 182, 309, 317, 348, 371, 388, 411, 412, 476, 505, 525, 554, 581, 620, 625, 641, 644,
        673, 710, 721, 788, 841, 882, 928, 942, 1013, 1070, 1143, 1147, 1200, 1257, 1328, 1343, 1372, 10016,
        10029, 10098, 10107, 10209, 10228, 10376, 10386, 10405, 10433, 10570, 10599, 10616, 10638, 10639, 10647,
        10737, 10887, 10913, 10943, 11013, 11051, 11079,
    ],
    5: [
        61, 240, 304, 332, 344, 384, 412, 519, 542, 596, 663, 10199, 10226, 10337, 10453, 10617, 20087, 20129,
        20156, 20185, 20419, 30193, 30251, 30314, 30436, 30530, 30609, 40037, 40199, 40290, 40594, 50128, 50305,
        50343, 50345, 50363, 50550, 60089, 60143, 60154, 60156, 60171, 60250, 60627, 60726, 60761, 60886, 60940,
        60965, 60992,
    ],
}

RUNS = 10
LIMIT = 60  # 模型を打ち切る、余分な手の数。最短手数によらず同じにして、打ち切りが物差しの比較に混ざらないようにする
MODELS = ("でたらめ", "外すだけ", "1手先", "2手先", "3手先")


def q(values, share):
    values = sorted(values)
    return values[min(len(values) - 1, int(len(values) * share))]


def spread(values, digits=0):
    return "/".join(f"{q(values, p):.{digits}f}" for p in (.1, .5, .9))


def ranks(values):
    order, out, i = sorted(range(len(values)), key=values.__getitem__), [0.0] * len(values), 0
    while i < len(order):
        j = i
        while j < len(order) and values[order[j]] == values[order[i]]:
            j += 1
        for k in order[i:j]:
            out[k] = (i + j - 1) / 2
        i = j
    return out


def spearman(x, y):
    a, b = ranks(x), ranks(y)
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    top = sum((p - ma) * (r - mb) for p, r in zip(a, b))
    low = math.sqrt(sum((p - ma) ** 2 for p in a) * sum((r - mb) ** 2 for r in b))
    return top / low if low else float("nan")


# ---- 問題を探す ----

def cmd_find(level, start, secs):
    level, start, secs = int(level), int(start), float(secs)
    conds, began, i = conditions(level), time.time(), start
    got, why, spent = [], Counter(), []
    while time.time() - began < secs:
        t0 = time.time()
        board, s, _ = candidate(level, i, conds)
        status, f = analyze(board, s)
        spent.append(time.time() - t0)
        if status == "unsupported":
            # どの計算で上限を超えたか。out まで入っていれば、ほかの特徴は測れて最短手数だけが超えた
            status = "最短手数が上限超え" if "out" in f else "ほかの特徴が上限超え" if f else "解けるかが上限超え"
        elif status == "analyzed" and classify(f) == level:
            status = "採用"
            got.append(i)
        elif status == "analyzed":
            status = "基準表に合わない"
        why[status] += 1
        i += 1
    print(f"L{level} 番号 {start}〜{i - 1}: {dict(why)} / 1候補 中央 {1000 * median(spent):.1f}ms 最大 {max(spent):.1f}秒\n  {got}", flush=True)


# ---- 採点の前提 ----

def play(board, reader, s, rnd, way, most, remember):
    """(手数, 解けたか)。直前の逆の手は打たない。way は MODELS の番号で、2 以上は way-1 手先まで見る人。

    外すだけ: 重なっているロープを、どれとも重ならない穴へ外す手だけを考える。外せる手が無い所ではでたらめに動かす。
    remember=True なら、一度見た盤へはなるべく戻らない（採点の前提の観点と同じ模型）。False なら、直前の盤へだけ戻らない。
    k手先: k 手以内に重なりが今より減る道があれば、いちばん減る（同じなら早い）道の最初の手。無ければでたらめに動かす。
    """
    X, prev, moved, seen = board.X, None, 0, {s}
    while board.crossings(s) and moved < most:
        every = board.moves(s)
        options = [t for t in every if t != prev and not (remember and t in seen)] or list(every)
        if way == 1:
            out = [t for t in options if any(X[every[t][0]][r] for r in s) and not any(X[every[t][1]][r] for r in t)]
            options = out or options
        elif way >= 2:
            scored = [(reader.value(t, way - 2), t) for t in options]
            best = min(v for v, _ in scored)
            if best[0] < board.crossings(s):
                options = [t for v, t in scored if v == best]
        prev, s = s, options[int(rnd() * len(options))]
        seen.add(s)
        moved += 1
    return moved, board.crossings(s) == 0


def problem(level, i):
    board, s, _ = candidate(level, i, conditions(level))
    board.forget()
    return board, s


def check_rules(board, s, d):
    """最短の解き方の1つの上で、どの手も1手で戻せるか、1手の誤りで最短が2手を超えて延びないか、同じ端の続けての移動が1手にまとまるか。"""
    checked, worst, t = 0, 0, s
    while board.crossings(t):
        here, ahead = board.distance(t), board.moves(t)
        for u, (r, n) in ahead.items():
            back = board.moves(u)
            assert t in back
            worst = max(worst, 1 + board.distance(u) - here)
            a, b = divmod(r, board.M)
            keep = a if a in divmod(n, board.M) else b
            for v, (r2, n2) in back.items():
                if r2 == n and keep in divmod(n2, board.M):
                    assert v == t or v in ahead
            checked += 1
        t = board.nearer(t)[0]
    return checked, worst


def cmd_score(level, remember="1", bare="0"):
    level, remember = int(level), remember == "1"
    numbers = FOUND[level]
    times, nodes, best, plain, flat, free = [], [], [], [], [], []
    extra = {w: [] for w in range(5)}      # 模型ごと、問題ごとの余分な手（RUNS 回）
    failed = {w: 0 for w in range(5)}
    retry_best, retry_total, checked, worst, unchecked, pins = [], [], 0, 0, 0, []
    for i in numbers:
        board, s = problem(level, i)
        if bare == "1":  # 同じ盤から、動かせない端だけを無くす
            board = board.with_pins(())
        t0 = time.perf_counter()
        d = board.distance(s)
        times.append(1000 * (time.perf_counter() - t0))
        nodes.append(board.nodes)
        best.append(d)
        c = path_counts(board, s)
        flat.append(c["flat"] > 0)
        free.append(c["free"] > 0)
        try:
            n, w = check_rules(board, s, d)
            checked, worst = checked + n, max(worst, w)
        except TooHeavy:
            unchecked += 1
        pins.append(len(board.pins))
        reader, rnd = Reader(board), seeded_random(f"rope-untangle:pins:{level}:{i}")
        for way in extra:
            runs = [play(board, reader, s, rnd, way, d + LIMIT, remember) for _ in range(RUNS)]
            extra[way].append([n - d for n, _ in runs])
            failed[way] += sum(not ok for _, ok in runs)
        runs = [play(board, reader, s, rnd, 2, d + LIMIT, remember) for _ in range(5)]  # 5回やり直して、いちばん短い回だけを採る
        retry_best.append(min(n for n, _ in runs) - d)
        retry_total.append(sum(n for n, _ in runs) - d)
        if board.pins:  # 同じ盤で、動かせない端が無かったら
            bare = board.with_pins(())
            try:
                plain.append(d - bare.distance(s))
            except TooHeavy:
                plain.append(None)
    count = len(numbers)
    print(f"## L{level} {count}問、模型は{"一度見た盤" if remember else "直前の盤"}へ戻らない{"、動かせない端を無くした盤" if bare == "1" else ""}")
    print(f"最短手数 {spread(best)}（{min(best)}〜{max(best)}） {dict(sorted(Counter(best).items()))}")
    print(f"計算時間 ms {spread(times, 1)} 最大 {max(times):.0f} / 開いた盤 {spread(nodes)} 最大 {max(nodes)}（上限 {core.NODE_CAP}）")
    print(f"どの最短にも 重なりが減らない手 {100 * sum(flat) / count:.0f}% ほどけたロープを動かす手 {100 * sum(free) / count:.0f}%")
    print(f"戻せる・同じ端の続けての移動がまとまる: {checked}手で例外なし / 1手の誤りで増える手 最大 {worst}（上限超えで確かめられなかった問題 {unchecked}）")
    if plain:
        known = [x for x in plain if x is not None]
        print(f"動かせない端のために増えた最短手数 {spread(known)} 最大 {max(known)}（上限超え {len(plain) - len(known)}問）")
    for way, rows in extra.items():
        flat_rows = [x for row in rows for x in row]
        mids = [median(row) for row in rows]
        rate = [m / d for m, d in zip(mids, best)]
        print(f"{MODELS[way]}: 余分 {spread(flat_rows)} 最短ちょうど {100 * sum(x == 0 for x in flat_rows) / len(flat_rows):.0f}% "
              f"余分{LIMIT}手でも解けず {100 * failed[way] / len(flat_rows):.0f}% 余分14手以上 {100 * sum(x >= 14 for x in flat_rows) / len(flat_rows):.0f}% / 問題ごとの中央 {spread(mids)} 割合 {spread(rate, 2)} "
              f"/ 最短手数との順位相関 余分 {spearman(best, mids):.2f} 割合 {spearman(best, rate):.2f}")
        print("    点（満点70。問題ごとの余分の中央から）: " + "  ".join(
            f"{name} {spread([70 * f(d, m) for d, m in zip(best, mids)])}" for name, f in RULES.items()))
        by = {}
        for d, m in zip(best, mids):
            by.setdefault(d, []).append(m)
        print("    最短手数ごとの余分の中央: " + " ".join(f"{d}手:{median(v):g}({len(v)})" for d, v in sorted(by.items())))
        if any(pins):
            print("    動かせない端の数ごとの余分の中央: " + " ".join(
                f"{k}個:{median(m for m, p in zip(mids, pins) if p == k):g}({pins.count(k)})" for k in sorted(set(pins))))
    print(f"1手先で5回やり直し: いちばん短い回 余分 {spread(retry_best)} 最短ちょうど {100 * sum(x == 0 for x in retry_best) / count:.0f}% / 5回の合計の余分 {spread(retry_total)}", flush=True)


# 余分な手の比べ方の候補。配点の提案ではなく、物差しの形だけを比べる（1 が満点）
RULES = {
    "1手ごとに5点": lambda d, x: max(0, 1 - 5 * x / 70),
    "割合 d/m": lambda d, x: d / (d + x),
    "割合に+5": lambda d, x: (d + 5) / (d + x + 5),
    "手数だけ 12/(12+x)": lambda d, x: 12 / (12 + x),
}


# ---- 上に乗られた動かせない端 ----

def cmd_cover():
    for level in (4, 5):
        pinned = covered = boards = some = 0
        by = Counter()
        other = Counter()
        for i in FOUND[level]:
            board, s = problem(level, i)
            t, first = s, True
            while board.crossings(t):  # 解き終えた盤は数えない
                hit = 0
                for k, r in enumerate(t):
                    if not set(divmod(r, board.M)) & board.pins:
                        continue
                    above = sum(board.X[r][x] for x in t[k + 1:])
                    hit += above > 0
                    by["始め" if first else "途中", above > 0] += 1
                if first:
                    boards, some = boards + 1, some + (hit > 0)
                    other["動かせない端の数"] += len(board.pins)
                    other["上に乗られた、動かせる端の数"] += sum(
                        len(set(divmod(r, board.M)) - board.pins) for k, r in enumerate(t) if any(board.X[r][x] for x in t[k + 1:]))
                    other["端の数"] += 2 * len(t)
                first = False
                t = board.nearer(t)[0]
        start = by["始め", True] + by["始め", False]
        later = by["途中", True] + by["途中", False]
        print(f"L{level} {boards}問: 始めの盤で、動かせない端の {100 * by['始め', True] / start:.0f}%（{by['始め', True]}/{start}）が、上に別のロープが乗ったロープのもの。"
              f"それが1つ以上ある問題 {100 * some / boards:.0f}%。最短の道の途中では {100 * by['途中', True] / later:.0f}%（{by['途中', True]}/{later}）")
        print(f"   始めの盤の1問あたり: {({k: round(v / boards, 1) for k, v in other.items()})}")


# ---- 端の大きさと見た目 ----

TOUCH, WRONG = "#fffefb", "#b3261b"
HOLE_R = 9.5  # スマホ操作の観点の絵で使った、動かせる端の丸の半径


def rgb(text):
    return [int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)]


def linear(c):
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]


def oklab(c):
    r, g, b = linear(c)
    l, m, s = (x ** (1 / 3) for x in (.4122214708 * r + .5363325363 * g + .0514459929 * b,
                                     .2119034982 * r + .6806995451 * g + .1073969566 * b,
                                     .0883024619 * r + .2817188376 * g + .6299787005 * b))
    return (.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s,
            .0259040371 * l + .7827717662 * m - .808675766 * s)


def luminance_of_mix(one, two, share):
    """color-mix(in oklab, one share, two) の相対輝度と、表示する色。"""
    lab = [a * share + b * (1 - share) for a, b in zip(oklab(rgb(one)), oklab(rgb(two)))]
    l, m, s = (x ** 3 for x in (lab[0] + .3963377774 * lab[1] + .2158037573 * lab[2],
                                lab[0] - .1055613458 * lab[1] - .0638541728 * lab[2],
                                lab[0] - .0894841775 * lab[1] - 1.291485548 * lab[2]))
    lin = [min(1, max(0, v)) for v in (4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
                                       -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
                                       -.0041960863 * l - .7034186147 * m + 1.707614701 * s)]
    shown = "#" + "".join(f"{round(255 * (12.92 * v if v <= .0031308 else 1.055 * v ** (1 / 2.4) - .055)):02x}" for v in lin)
    return .2126 * lin[0] + .7152 * lin[1] + .0722 * lin[2], shown


def contrast(a, b):
    return (max(a, b) + .05) / (min(a, b) + .05)


# 候補ごとの、動かせない端の絵。(シルエットの判定, 中心から一番遠い所, 絵) 。絵の座標は穴の中心が原点
def square(half):
    return lambda x, y: abs(x) <= half and abs(y) <= half


def disc(r):
    return lambda x, y: x * x + y * y <= r * r


def hexagon(r):
    return lambda x, y: all(abs(x * math.cos(a) + y * math.sin(a)) <= r * math.cos(math.pi / 6)
                            for a in (math.pi / 6, math.pi / 2, 5 * math.pi / 6))


CANDIDATES = {
    "丸-色だけ": (disc(HOLE_R), HOLE_R, "濃い丸。形は動かせる端と同じ"),
    "丸-×": (disc(HOLE_R), HOLE_R, "白い丸の中に太さ1.3pxの×"),
    "丸-大": (disc(13), 13, "濃い大きな丸"),
    "六角-22": (hexagon(11), 11, "濃い六角のボルト"),
    "四角-19": (square(9.5), 9.5 * 2 ** .5, "濃い四角い板。一辺は丸の直径と同じ"),
    "四角-24": (square(12), 12 * 2 ** .5, "濃い四角い板と、中に白い丸のくぎ頭（半径3.5px）"),
    "四角-28": (square(14), 14 * 2 ** .5, "同じ絵を大きくしたもの"),
}


def cmd_marks():
    print("## 端1つに使える大きさ（楕円・2次曲線40%・穴の中心から盤の縁まで22px）")
    for device, holes in itertools.product(("iphone-6", "iphone-16"), (13, 15)):
        b = mobile.Board("ellipse", "q40", holes, device)
        gap = mobile.min_spacing(b.points)
        pairs = list(itertools.combinations(range(holes), 2))
        near = min(mobile.distance_to_path(b.points[k], b.path(*p)) for p in pairs for k in range(holes) if k not in p)
        cross = []
        for r, s in itertools.combinations(pairs, 2):
            if len({*r, *s}) == 4 and mobile.interleaved(r, s):
                x = mobile.crossings(b.path(*r), b.path(*s))[0][0]
                cross.append(min(math.dist(x, b.points[h]) for h in (*r, *s)))
        print(f"{device} {b.width}x{b.height} 穴{holes}: 隣の穴 {gap:.1f}px / 通り過ぎるロープの中心線まで {near:.1f}px（太さ10の縁まで {near - 5:.1f}） / "
              f"重なる点から、その2本の端まで 最短 {min(cross):.1f}・下位5% {q(cross, .05):.1f}px（{len(cross)}組）")
        print("   中心からの届く長さの上限: " + f"隣と4px空ける {gap / 2 - 2:.1f}、通り過ぎるロープと4px空ける {near - 9:.1f}、"
              f"盤の縁 22、重なる所（太さ10どうし。直角なら中心から7.1px）を隠さない {min(cross) - 7.1:.1f}")
    print("## 候補（動かせる端は、半径9.5pxの白い丸に1.3pxの輪郭）")
    step = .1
    grid = [(-20 + step * i, -20 + step * j) for i in range(401) for j in range(401)]
    base = disc(HOLE_R)
    for name, (inside, reach, note) in CANDIDATES.items():
        area = sum(inside(x, y) for x, y in grid) * step * step
        differ = sum(inside(x, y) != base(x, y) for x, y in grid) * step * step
        # 形だけで見分ける手がかり: 同じ広さの丸と比べたときの輪郭のずれ（大きさの差を除く）
        same = disc(math.sqrt(area / math.pi))
        shape = sum(inside(x, y) != same(x, y) for x, y in grid) / 100 / area * 100
        print(f"{name}: 中心から最も遠い所 {reach:.1f}px、広さ {area:.0f}px2、動かせる端の丸と食い違う広さ {differ:.0f}px2、大きさをそろえた丸との食い違い {shape:.0f}%、"
              f"間違いの線で囲むと 中心から {reach + (1.5 + 3) * (2 ** .5 if name[0] == '四' else 1):.1f}px | {note}")
    print("## 色の差（コントラスト比。明るさだけの差なので、色の見え方によらない）")
    import re
    from pathlib import Path
    text = (Path(__file__).resolve().parents[5] / "frontend/src/components/play-palette.ts").read_text()
    touch, wrong = luminance_of_mix(TOUCH, TOUCH, 1)[0], luminance_of_mix(WRONG, WRONG, 1)[0]
    rows = []
    for line, grounds in re.findall(r'lineColor: "(#\w+)".*?groundColors: \{([^}]*)\}', text, re.S):
        fixed = luminance_of_mix(line, "#000000", .8)
        for ground in re.findall(r"#\w{6}", grounds):
            g = luminance_of_mix(ground, ground, 1)[0]
            wall = luminance_of_mix(ground, line, .42)
            rows.append((contrast(touch, fixed[0]), contrast(touch, wall[0]), contrast(g, fixed[0]), contrast(g, wall[0]),
                         contrast(wrong, fixed[0]), contrast(wrong, wall[0]), contrast(wrong, g), contrast(wrong, touch)))
    names = ("白×play-fixed", "白×play-wall", "背景×play-fixed", "背景×play-wall", "赤×play-fixed", "赤×play-wall", "赤×背景", "赤×白")
    print(f"色の表の {len(rows)} 色: " + "、".join(f"{n} {min(r[k] for r in rows):.1f}〜{max(r[k] for r in rows):.1f}" for k, n in enumerate(names)))


def cmd_legible():
    """visible_edge の plug（端の絵の半径）を、動かせない端だけ大きくして数え直す。端が上のロープのものでも、絵は全部のロープの上に描く。"""
    for level in (4, 5):
        bad, total, closest = {10: 0, 13.5: 0, 17: 0, 20: 0}, 0, []
        for i in FOUND[level]:
            board, s = problem(level, i)
            view = mobile.Board("ellipse", "q40", board.M)
            ropes = [divmod(r, board.M) for r in s]
            found = [(a, b, mobile.crossings(view.path(*ropes[a]), view.path(*ropes[b]))[0])
                     for a, b in itertools.combinations(range(len(ropes)), 2) if mobile.interleaved(ropes[a], ropes[b])]
            total += 1
            closest.append(min(math.dist(c[0], view.points[h]) for _, _, c in found for h in board.pins))
            for plug in bad:
                fail = False
                for a, b, c in found:
                    seen = mobile.visible_edge(view, ropes, a, b, c, 10, 10) >= 4
                    clear = all(math.dist(c[0], view.points[h]) > plug + 7.1 for h in board.pins)
                    fail |= not seen or not clear
                bad[plug] += fail
        print(f"L{level} {total}問: 見分けられない重なりがある盤。動かせない端が中心から " + "、".join(f"{k}px まで: {v}問" for k, v in bad.items())
              + f" / 動かせない端から最も近い重なりまで 最短 {min(closest):.1f}・下位10% {q(closest, .1):.1f}px")


def cmd_render(name, level="5", number=None):
    level = int(level)
    board, s = problem(level, int(number) if number else FOUND[level][0])
    view = mobile.Board("ellipse", "q40", board.M)
    ropes = [divmod(r, board.M) for r in s]
    w, h, line, fixed = view.width / 2, view.height / 2, "#54470d", luminance_of_mix("#54470d", "#000000", .8)[1]
    art = [mobile.svg(view, ropes, 10).removesuffix("</svg>")]
    for p in board.pins:
        x, y = view.points[p][0] + w, view.points[p][1] + h
        kind, _, size = name.partition("-")
        if kind == "四角":
            half = int(size) / 2
            art.append(f'<rect x="{x - half:.1f}" y="{y - half:.1f}" width="{2 * half}" height="{2 * half}" fill="{fixed}"/>')
            if half > 10:
                art.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3.5" fill="{TOUCH}"/>')
        elif kind == "六角":
            art.append(f'<polygon points="{" ".join(f"{x + 11 * math.cos(math.pi * k / 3):.1f},{y + 11 * math.sin(math.pi * k / 3):.1f}" for k in range(6))}" fill="{fixed}"/>')
        elif size == "×":
            art.append(f'<path d="M{x - 4:.1f},{y - 4:.1f}l8,8m0,-8l-8,8" stroke="{line}" stroke-width="1.3"/>')
        else:
            art.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{13 if size == "大" else HOLE_R}" fill="{fixed}"/>')
    print("<!doctype html><meta charset=utf-8>" + "".join(art) + "</svg>")


if __name__ == "__main__":
    {"find": cmd_find, "score": cmd_score, "cover": cmd_cover, "marks": cmd_marks, "legible": cmd_legible,
     "render": cmd_render}[sys.argv[1]](*sys.argv[2:])
