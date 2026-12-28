"""消灯パズルの問題供給の計測。標準ライブラリだけ。難易度の調査の分類(lights_off_levels.py)をそのまま使う。

使い方: python3 lights_off_supply.py <計測> [引数]。<置き場所> は途中の問題集を置くディレクトリ(リポジトリの外)。
  same [N] [LEVEL]         早く捨てる判定が、難易度の調査の分類と同じ結果になるか(各レベル N 候補)と、時間の差
  funnel LEVEL [N]         どの条件で候補が落ちるか
  yields [N] [LEVEL]       向けた作り方の、条件ごとの当たる割合と時間(条件ごとに N 候補)
  limits LEVEL             5×5 を全部数え上げ、近い問題を除く規則ごとに採れる数を出す(LEVEL は 1 か 2)
  picks                    L1 の採り方で特徴が偏らないか
  wide                     L1 を 6×6 でも作った場合
  pools N [LEVEL] <置き場所> 各レベル N 問の問題集を作る(LEVEL を渡すと、そのレベルだけ作り直す)
  verify N <置き場所>       作った問題集を、難易度の調査の分類で判定し直す
  contents N <置き場所>     分布・近い問題の残り・穴の形の種類
  orders N <置き場所>       並べ方の比較
  bias LEVEL N <置き場所>   作り方ごとの偏りの比較(pools 500 の後に)
  sizes N <置き場所>        ファイルの大きさ
  clues N <置き場所>        「手順では消えない問題しか出ない」と気づいた人の読みと、穴のすぐ先のマスの偏り(L3〜L5)
  play                     集める日数と、新しい問題に当たる割合
  expected N <置き場所>     移植の期待値 lights_off_supply.expected.json を書き出す(pools N の後に)
"""
import sys

sys.dont_write_bytecode = True

import gzip
import json
import random
import statistics
import time
from collections import Counter, defaultdict
from itertools import combinations
from multiprocessing import Pool
from pathlib import Path

from lights_off_levels import (CLUSTERS, HARDEST_COST, PICK_TOTAL, STANDARDS, analyze, candidate, canonical, classify, conditions,
                               make_board, make_presses, picked, scheme_mixed, shape_features, summarize)
from lights_off_model import DIRECTIONS, Board, popcount
from lights_off_reading import ClueReader, Reader, bits, chase_first_pass, chase_fixed_form, procedure_clues, straight_share

SEED = 20261228
WORKERS = 3
READ_DEPTH = {1: 1, 2: 1, 3: 2, 4: 2, 5: 3}


# ---- 早く捨てる判定 ----

def side_masks(board):
    """向きごとの (手前のマスが無いマスの全体, そのうち盤のいちばん手前の段を除いた、穴のすぐ先のマス)。

    光を追う手順は、手前のマスが無いマスを押さない。だから1回目で消えるのは、そこを1つも押さない消し方があるときだけ。
    いちばん手前の段だけを変える手順で消えるのは、穴のすぐ先のマスを1つも押さない消し方があるときだけ。
    """
    out = []
    for dr, dc in DIRECTIONS.values():
        edge = min(r * dr + c * dc for r, c in board.cells)
        free = behind = 0
        for i, (r, c) in enumerate(board.cells):
            if (r - dr, c - dc) not in board.index:
                free |= 1 << i
                if r * dr + c * dc != edge:
                    behind |= 1 << i
        out.append((free, behind))
    return out


def cheap(level, board, presses, masks):
    """読まずに分かる条件。落ちた理由か None。"""
    k = popcount(presses)
    answers = [presses ^ v for v in board.coset]
    sizes = [popcount(a) for a in answers]
    if min(sizes) < k:
        return "最少でない"
    if sizes.count(k) > 1:
        return "最少が2通り以上"
    if level >= 3 and any(not a & free for free, _ in masks for a in answers):
        return "手順の1回目で消える"
    if level >= 4 and any(not a & behind for _, behind in masks for a in answers):
        return "形のままの手順で消える"
    return None


def judge(level, board, presses, masks=None):
    """(落ちた理由か None, 特徴)。落ちないのは、難易度の調査の classify がこのレベルとし、picked が採る問題だけ。"""
    reason = cheap(level, board, presses, masks or side_masks(board))
    if reason:
        return reason, None
    k, lights = popcount(presses), board.lights(presses)
    shape = shape_features(board, lights, presses)
    if level == 1 and not 1 <= shape["intact"] < k:
        return "十字のまま残る跡", None
    reader = Reader(board)
    hidden = k - reader.groups(lights)
    if not {1: hidden == 0, 2: hidden == 1, 3: True, 4: hidden >= 1, 5: hidden >= 2}[level]:
        return "固まりとの差", None
    if level >= 3 and bool(reader.decided(lights, k, 0, 1)[0]) != (level == 3):
        return "入口", None
    result = reader.read(lights, k, READ_DEPTH[level])
    if not result["done"]:
        return "読みが深すぎる", None
    steps = result["steps"]
    f = {"k": k, "answers": len(board.coset), **shape, "hidden": hidden, "steps": len(steps),
         "depth": max(s["depth"] for s in steps), "deep2": sum(s["depth"] >= 2 for s in steps),
         "cost": max(s["cost"] for s in steps), "total": sum(s["cost"] for s in steps),
         "entry": len(steps[0]["presses"]) if steps[0]["depth"] == 1 else 0}
    if f["depth"] != READ_DEPTH[level] or level >= 4 and f["deep2"] < 2:
        return "読みが浅い", None
    if level == 5 and f["cost"] > HARDEST_COST:
        return "重さの上限", None
    low, high = PICK_TOTAL[level]
    if not low <= f["total"] <= high:
        return "合計の範囲", None
    if level >= 3:
        f["straight"] = max(straight_share(board, lights, k), straight_share(board, lights, k, "十字の真ん中"))
        if f["straight"] > (0.5 if level == 3 else 0):
            return "見た目だけで消える", None
    return None, f


def same_job(job):
    level, index = job
    start = time.process_time()
    board, presses, f = candidate(level, index, SEED)
    middle = time.process_time()
    old = classify(f)[1] == level and picked(level, f)
    first = chase_first_pass(board, board.lights(presses)) == 0
    form = chase_fixed_form(board, board.lights(presses)) == 0
    masks = side_masks(board)
    answers = [presses ^ v for v in board.coset]
    mask_ok = (first == all(a & free for free, _ in masks for a in answers)
               and form == all(a & behind for _, behind in masks for a in answers))
    again = time.process_time()
    reason, g = judge(level, board, presses)
    end = time.process_time()
    agree = (reason is None) == old and (reason is not None or all(f[n] == g[n] for n in ("k", "cost", "total", "entry", "hidden", "deep2")))
    return level, old, agree, mask_ok, middle - start, end - again


def same(count=2000, *levels):
    with Pool(WORKERS) as pool:
        for level in levels or range(1, 6):
            v = pool.map(same_job, ((level, i) for i in range(count)), 20)
            print(f"L{level}: {count} 候補、当たり {sum(x[1] for x in v)}、判定の食い違い {sum(not x[2] for x in v)}、"
                  f"手順の見分けの食い違い {sum(not x[3] for x in v)}、1候補 {1000 * statistics.mean(x[4] for x in v):.1f}ms"
                  f"(作る時間を含む) → 判定だけ {1000 * statistics.mean(x[5] for x in v):.2f}ms")


def funnel_job(job):
    level, index = job
    turn = conditions(level)
    board, presses, _ = plain(level, index)
    return turn[index % len(turn)], judge(level, board, presses)[0]


def plain(level, index):
    """難易度の調査と同じ作り方。分析はしない。"""
    turn = conditions(level)
    size, hole, k, cluster = turn[index % len(turn)]
    rng = random.Random(f"lights-off/{SEED}/{level}/{None}/{index}")
    board = make_board(size, hole, rng)
    return board, make_presses(board, k, cluster, rng), (size, hole, k, cluster)


def funnel(level, count=20000):
    with Pool(WORKERS) as pool:
        v = pool.map(funnel_job, ((level, i) for i in range(count)), 50)
    left = count
    for reason, n in Counter(r for _, r in v).most_common():
        print(f"  {reason or '当たり'}: {n} ({100 * n / count:.1f}%)")
    for axis, name in ((2, "押す数"), (0, "大きさ"), (1, "穴"), (3, "寄せ方")):
        base, hit = Counter(c[axis] for c, _ in v), Counter(c[axis] for c, r in v if r is None)
        print(f"  {name}ごとの当たる割合: " + "、".join(f"{x} {100 * hit[x] / base[x]:.1f}%" for x in sorted(base)))

# ---- 向けた作り方 ----

def aimed(level, condition, index, retry=400):
    """読まずに分かる条件(cheap)を満たすまで、同じ盤の大きさ・穴の数・押す数・寄せ方で押すマスを選び直す。

    選び直すだけなので、1つの条件の中では、そのまま作って捨てた場合と同じ出方になる。盤(穴の位置)も毎回作り直す。
    戻り値は (盤, 押すマス, 選び直した回数)。retry 回で満たせなければ盤は None。
    """
    size, hole, k, cluster = condition
    rng = random.Random(f"lights-off-supply/{SEED}/{level}/{condition}/{index}")
    board = make_board(size, hole, rng)
    masks = side_masks(board)
    for tries in range(1, retry + 1):
        if hole and tries > 1:
            board = make_board(size, hole, rng)
            masks = side_masks(board)
        presses = make_presses(board, k, cluster, rng)
        if cheap(level, board, presses, masks) is None:
            return board, presses, tries
    return None, 0, retry


def aimed_job(job):
    level, condition, index = job
    start = time.process_time()
    board, presses, tries = aimed(level, condition, index)
    reason, f = judge(level, board, presses) if board else ("選び直しの上限", None)
    problem = None
    if f:
        size, hole, _, cluster = condition
        f.update(size=size, holes=hole, cluster=cluster)
        problem = {"level": level, "rows": board.rows, "presses": presses, "f": f}
    return condition, index, tries, reason, problem, time.process_time() - start


def yields(count=200, *levels):
    """条件(大きさ・穴・押す数・寄せ方)ごとに count 候補。当たる割合と1問あたりの秒。"""
    with Pool(WORKERS) as pool:
        for level in levels or range(1, 6):
            v = pool.map(aimed_job, [(level, c, i) for c in conditions(level) for i in range(count)], 20)
            table = defaultdict(lambda: [0, 0, 0.0, 0])
            for (size, hole, k, cluster), _, tries, reason, _, spent in v:
                for key in ((size, hole, k), ("寄せ方", cluster), ("全体",)):
                    row = table[key]
                    row[0] += 1
                    row[1] += reason is None
                    row[2] += spent
                    row[3] += reason == "選び直しの上限"
            print(f"== L{level}  当たる割合 / 1問あたりのミリ秒 / 選び直しの上限に達した割合")
            for key, (n, hit, spent, over) in table.items():
                print(f"  {key}: {100 * hit / n:.1f}% / {1000 * spent / hit if hit else float('inf'):.0f} / {100 * over / n:.0f}%")


# ---- 近い問題 ----

def symmetries(size):
    """回転・反転の8通りで、マス(行×大きさ＋列)がどこへ移るか。"""
    out = []
    for flip in (False, True):
        for turn in range(4):
            table = []
            for r in range(size):
                for c in range(size):
                    a, b = r, size - 1 - c if flip else c
                    for _ in range(turn):
                        a, b = b, size - 1 - a
                    table.append(a * size + b)
            out.append(table)
    return out


def move(mask, table):
    return sum(1 << table[i] for i in bits(mask))


def full_masks(rows, presses):
    """穴も数に入れたマス番号での (押すマス, 穴)。"""
    size, board = len(rows), Board(rows)
    return (sum(1 << board.cells[i][0] * size + board.cells[i][1] for i in bits(presses)),
            sum(1 << r * size + c for r in range(size) for c in range(size) if rows[r][c] != "#"))


def small_board(level):
    """5×5 の問題を全部数え上げる。回転・反転をまとめ、{押すマス(いちばん小さい向き): 特徴}。"""
    board, tables = Board(["#####"] * 5), symmetries(5)
    low, high = STANDARDS[level]["k"]
    jobs = [(level, first, k) for k in range(low, high + 1) for first in range(25 - k + 1)]
    with Pool(WORKERS) as pool:
        out = {}
        for part in pool.imap_unordered(small_job, jobs, 1):
            out.update(part)
    # 並列の終わる順に依らず、いつも同じ並びにする
    return dict(sorted(out.items()))


def small_job(job):
    level, first, k = job
    board, tables, out = Board(["#####"] * 5), symmetries(5), {}
    masks = side_masks(board)
    for rest in combinations(range(first + 1, 25), k - 1):
        presses = 1 << first | sum(1 << i for i in rest)
        if cheap(level, board, presses, masks):
            continue
        if any(move(presses, t) < presses for t in tables[1:]):
            continue
        reason, f = judge(level, board, presses, masks)
        if f:
            out[presses] = f
    return out


def neighbours(presses, size, kind):
    """1つ違いの押し方。kind: "足す"(1つ多い・少ない) / "隣へ"(1つを8方向の隣へ動かす) / "どこへでも"(1つを好きな所へ動かす)。"""
    cells = range(size * size)
    if kind == "足す":
        return [presses ^ 1 << q for q in cells]
    out = []
    for p in bits(presses):
        r, c = divmod(p, size)
        for q in cells:
            if presses >> q & 1:
                continue
            if kind == "どこへでも" or max(abs(q // size - r), abs(q % size - c)) == 1:
                out.append(presses ^ 1 << p ^ 1 << q)
    return out


NEAR_RULES = {"同じ問題だけ除く": (), "1つ多い・少ない": ("足す",), "＋隣へずれただけ": ("足す", "隣へ"),
              "＋1つがどこかへ動いただけ": ("足す", "どこへでも")}


def graph(problems, size, kinds):
    """向きを問わず、近い問題どうしを結ぶ。"""
    tables, links = symmetries(size), {}
    for p in problems:
        near = set()
        for kind in kinds:
            for q in neighbours(p, size, kind):
                key = min(move(q, t) for t in tables)
                if key in problems and key != p:
                    near.add(key)
        links[p] = near
    for p, near in links.items():
        for q in near:
            links[q].add(p)
    return links


def packing(links, rng, rounds=5):
    """互いに近くない問題の、いちばん大きい集まりの近似。残りの中で近い問題が最も少ないものから採る。"""
    best = []
    for _ in range(rounds):
        left, chosen = {p: len(n) for p, n in links.items()}, []
        tie = {p: rng.random() for p in links}
        while left:
            p = min(left, key=lambda x: (left[x], tie[x]))
            chosen.append(p)
            gone = [q for q in links[p] if q in left] + [p]
            for q in gone:
                left.pop(q, None)
            for q in gone:
                for x in links[q]:
                    if x in left:
                        left[x] -= 1
        if len(chosen) > len(best):
            best = chosen
    return best


def limits(level):
    """5×5 の問題の全部の数と、近い問題を除いたときに採れる数。"""
    problems = small_board(level)
    count = Counter(f["k"] for f in problems.values())
    print(f"L{level} 5×5: 全部で {len(problems)} 問、押す数ごと {dict(sorted(count.items()))}")
    rng = random.Random(SEED)
    for name, kinds in NEAR_RULES.items():
        links = graph(problems, 5, kinds)
        chosen = packing(links, rng) if kinds else list(problems)
        order = sorted(problems, key=lambda p: rng.random())
        got = set()
        for p in order:
            if not links[p] & got:
                got.add(p)
        degree = statistics.median(len(n) for n in links.values())
        print(f"  {name}: 近い問題の数の中央値 {degree}、採れる数 {len(chosen)}"
              f"(押す数ごと {dict(sorted(Counter(problems[p]['k'] for p in chosen).items()))})、"
              f"無作為な順に採ると {len(got)}({dict(sorted(Counter(problems[p]['k'] for p in got).items()))})")


# ---- 問題集を作る ----

LAYOUT_MAX = 8  # 同じ穴の形(回転・反転をまとめる)を使う問題の数の上限
TRY_LIMIT = 6000  # 1つの条件で流す候補の上限。届かなければ、残りをほかの条件へ回す
SYMMETRY = {size: symmetries(size) for size in (5, 6, 7)}


def groups_of(level):
    """問題の組(大きさ, 穴, 押す数)。当たる問題がほとんど無い組は入れない。"""
    rare = {2: {(5, 0, 7)}, 3: {(6, 0, 9)}, 4: {(6, h, k) for h in (2, 3, 4) for k in (9, 10)},
            5: {(6, h, k) for h in (4, 5, 6) for k in (10, 11)}}.get(level, set())
    seen = []
    for size, hole, k, _ in conditions(level):
        if (size, hole, k) not in seen and (size, hole, k) not in rare:
            seen.append((size, hole, k))
    return seen


def closeness(presses, turned, size):
    """ほかの問題 turned(8通りの向き)との近さ。0 同じ / 1 1つ多い・少ない / 2 隣へずれただけ / 3 1つがどこかへ動いただけ / 9 近くない。"""
    best = 9
    k = popcount(presses)
    for other in turned:
        gap = presses ^ other
        n = popcount(gap)
        if n <= 1:
            best = min(best, n)
        elif n == 2 and popcount(other) == k:
            a, b = bits(gap)
            step = max(abs(a // size - b // size), abs(a % size - b % size))
            best = min(best, 2 if step == 1 else 3)
    return best


def entry_of(level, rows, presses, f):
    """presses は穴も数えたマス番号。"""
    size = len(rows)
    return {"level": level, "rows": rows, "mask": presses, "f": f, "group": (size, f["holes"], f["k"]),
            "turned": [move(presses, t) for t in SYMMETRY[size]]}


def is_near(new, chosen, line=2):
    """同じ大きさの問題と比べて、近さが line 以下のものがあるか。穴の位置は見ない(穴だけ違う同じ答えも近いとみなす)。"""
    size = new["group"][0]
    return any(old["group"][0] == size and closeness(old["mask"], new["turned"], size) <= line for old in chosen)


def pick_small(level, want, line_kinds=("足す", "隣へ")):
    """5×5 の問題を、押す数の少ない組から順に、近い問題を除いて採る。want: {押す数: 数}。"""
    problems = small_board(level)
    rng = random.Random(f"small/{SEED}/{level}")
    links = graph(problems, 5, line_kinds)
    chosen, blocked = [], set()
    for k in sorted(want):
        own = {p for p in problems if problems[p]["k"] == k and p not in blocked}
        got = packing({p: links[p] & own for p in own}, rng, 20)
        # 上の並びは残りの近い問題が少ないものから。足りる分だけ採る
        for p in got[:want[k]]:
            chosen.append(p)
            blocked |= links[p]
    out = []
    for p in chosen:
        f = {**problems[p], "size": 5, "holes": 0, "cluster": None}
        out.append(entry_of(level, ["#####"] * 5, p, f))
    return out


def turn_apart(entries, rng):
    """穴の無い盤の向きを選ぶ。同じ向きで1つだけ違う問題が並ばないようにし、向きの偏りも無くす。"""
    done = []
    for e in entries:
        options = list(range(8))
        rng.shuffle(options)
        masks = [e["turned"][t] for t in options]
        size = e["group"][0]
        e["mask"] = min(masks, key=lambda m: sum(popcount(m ^ d) <= 2 for s, d in done if s == size))
        done.append((size, e["mask"]))
        e["turned"] = [move(e["mask"], t) for t in SYMMETRY[size]]


def layouts(size, hole):
    """穴の形の種類の数(回転・反転をまとめる)。置き方の条件は make_board と同じ。"""
    inner = [(r, c) for r in range(1, size - 1) for c in range(1, size - 1)]
    kinds = set()

    def add(start, chosen):
        if len(chosen) == hole:
            board = Board(["".join("." if (r, c) in chosen else "#" for c in range(size)) for r in range(size)])
            if board.connected() and min(popcount(f) for f in board.footprint) >= 3:
                mask = sum(1 << r * size + c for r, c in chosen)
                kinds.add(min(move(mask, t) for t in SYMMETRY[size]))
            return
        for i in range(start, len(inner)):
            r, c = inner[i]
            if (r - 1, c) not in chosen and (r, c - 1) not in chosen:
                add(i + 1, chosen | {(r, c)})

    add(0, frozenset())
    return len(kinds)


def share_out(total, caps):
    """total を組へ同じ数ずつ割り当てる。上限のある組は上限までにし、余りをほかへ回す。"""
    out, left = {}, dict(caps)
    while left:
        each = (total - sum(out.values())) / len(left)
        full = {g: c for g, c in left.items() if c <= each}
        if not full:
            rest = total - sum(out.values())
            for i, g in enumerate(left):
                out[g] = rest // len(left) + (i < rest % len(left))
            return out
        out.update(full)
        for g in full:
            del left[g]
    return out


def build_level(level, count, pool, log=print):
    """レベルの問題を count 問そろえる。戻り値は (問題, 除いた数の表, 秒)。"""
    seconds, dropped, tried = 0.0, Counter(), Counter()
    start = time.process_time()
    small, caps = {}, {g: 10 ** 9 for g in groups_of(level)}
    if level <= 2:
        # 5×5 は数え上げて、近くない問題の上限までを組の上限にする
        small = {g: g[2] for g in caps if g[0] == 5}
        most = Counter(e["f"]["k"] for e in pick_small(level, {k: 10 ** 9 for k in small.values()}))
        caps.update({g: most[k] for g, k in small.items()})
    if level >= 4:
        # 穴の形の種類が少ない盤は、1つの形に LAYOUT_MAX 問までで割り当てを抑える
        for size, hole in {g[:2] for g in caps}:
            own = [g for g in caps if g[:2] == (size, hole)]
            caps.update({g: layouts(size, hole) * LAYOUT_MAX // len(own) for g in own})
    want = share_out(count, caps)
    used = Counter()
    chosen = pick_small(level, {k: want[g] for g, k in small.items()}) if small else []
    seconds += time.process_time() - start
    shortage = crowded = 0
    todo = [g for g in want if g not in small]
    for position, group in enumerate(todo):
        need = want[group] + (shortage + len(todo) - position - 1) // (len(todo) - position)
        shortage -= need - want[group]
        got, index = 0, 0
        while got < need and index < TRY_LIMIT:
            jobs = [(level, (*group, CLUSTERS[i % 3]), i) for i in range(index, index + 240)]
            for _, _, tries, reason, problem, spent in pool.imap(aimed_job, jobs, 10):
                if got == need:
                    break
                tried[group] += 1
                seconds += spent
                if reason:
                    continue
                board = Board(problem["rows"])
                new = entry_of(level, problem["rows"], full_masks(problem["rows"], problem["presses"])[0], problem["f"])
                if is_near(new, chosen):
                    dropped[group] += 1
                    continue
                if level >= 4 and used[layout_of(new)] >= LAYOUT_MAX:
                    crowded += 1
                    continue
                used[layout_of(new)] += 1
                chosen.append(new)
                got += 1
            index += 240
        shortage += need - got
    if level <= 3:
        turn_apart(chosen, random.Random(f"turn/{SEED}/{level}"))
    counts = Counter(e["group"] for e in chosen)
    log(f"L{level}: {len(chosen)}/{count} 問、CPU {seconds:.0f}秒、作った候補 {sum(tried.values())}、近くて除いた {sum(dropped.values())}、"
        f"同じ穴の形が多くて除いた {crowded}")
    log("   組ごと: " + " ".join(f"{g[0]}x{g[0]}穴{g[1]}押{g[2]}:{n}" for g, n in sorted(counts.items())))
    if dropped:
        log("   近くて除いた組: " + str(dict(dropped.most_common(6))))
    return chosen, dropped, seconds


def cache(name):
    """途中の問題集。リポジトリには置かない。"""
    return Path(sys.argv[-1]) / f"{name}.json"


def pools(count, *rest):
    """rest は [レベル] <置き場所>。レベルを渡すと、前に作った問題集のそのレベルだけを作り直す。"""
    level = rest[0] if len(rest) > 1 else None
    out = json.loads(cache(f"pool{count}").read_text(encoding="utf-8")) if level else {}
    with Pool(WORKERS) as pool:
        for lv in [level] if level else range(1, 6):
            out[str(lv)] = build_level(lv, count, pool, log=lambda text: print(text, flush=True))[0]
    cache(f"pool{count}").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")


def load(count):
    data = json.loads(cache(f"pool{count}").read_text(encoding="utf-8"))
    for entries in data.values():
        for e in entries:
            e["group"] = tuple(e["group"])
    return {int(level): entries for level, entries in data.items()}


# ---- 並び ----

def layout_of(entry):
    """穴の位置(回転・反転をまとめる)。穴が無ければ None。"""
    if not entry["f"]["holes"]:
        return None
    size = len(entry["rows"])
    holes = sum(1 << r * size + c for r in range(size) for c in range(size) if entry["rows"][r][c] != "#")
    return size, min(move(holes, t) for t in SYMMETRY[size])


def alike(a, b):
    """並びで離す組。押すマスが、向きを変えれば1つしか違わない。"""
    return a["group"][0] == b["group"][0] and closeness(a["mask"], b["turned"], a["group"][0]) <= 3


def heavy_line(entries):
    """重い問題とみなす合計の線。レベルの中で重いほうから4分の1に入る合計。"""
    totals = sorted(e["f"]["total"] for e in entries)
    return totals[3 * len(totals) // 4]


ALIKE_GAP, LAYOUT_GAP = 20, 10


def arrange(entries):
    """図鑑の番号の順。

    1. 重い問題を等間隔に置く。n 問のうち重い問題が h 問なら、i 番目(0から)は (i+1)*h//n が i*h//n より大きいときだけ重い問題。
    2. その重さの中で、残りの割合がいちばん多い組(大きさ・穴の数・押す数)から順に1問採る。同じ割合なら組の番号順。
    3. 次の問題は飛ばして、その組の後ろの問題か次の組を見る: 直前の20問に似た問題 / 直前と同じ組 / 直前の10問に同じ穴の形 /
       直前と同じ大きさで明かりの数の差が1以下。
       全部飛ばしたら、この順で重くみて、破りが最も小さい最初の問題を採る。
    """
    line, n = heavy_line(entries), len(entries)
    shapes = {id(e): layout_of(e) for e in entries}
    lanes = {True: defaultdict(list), False: defaultdict(list)}
    for e in entries:
        lanes[e["f"]["total"] >= line][e["group"]].append(e)
    size = {(side, g): len(v) for side in lanes for g, v in lanes[side].items()}
    heavy = sum(len(v) for v in lanes[True].values())
    out = []
    for i in range(n):
        side = (i + 1) * heavy // n > i * heavy // n
        rows = lanes[side]
        best = None
        for g in sorted((g for g in rows if rows[g]), key=lambda g: (-len(rows[g]) / size[side, g], g)):
            for position, e in enumerate(rows[g]):
                faults = (8 * any(alike(e, o) for o in out[-ALIKE_GAP:]) + 4 * bool(out and out[-1]["group"] == g)
                          + bool(out and same_look(out[-1], e)) + 2 * (shapes[id(e)] is not None and any(shapes[id(o)] == shapes[id(e)] for o in out[-LAYOUT_GAP:])))
                if best is None or faults < best[0]:
                    best = (faults, g, position)
                if not faults:
                    break
            if best[0] == 0:
                break
        out.append(rows[best[1]].pop(best[2]))
    return out


def same_look(a, b):
    return a["group"][0] == b["group"][0] and abs(a["f"]["lit"] - b["f"]["lit"]) <= 1


def longest(flags):
    best = run = 0
    for x in flags:
        run = run + 1 if x else 0
        best = max(best, run)
    return best


def order_report(entries):
    totals = [e["f"]["total"] for e in entries]
    line, mean = heavy_line(entries), statistics.mean(totals)
    windows = [statistics.mean(totals[i:i + 10]) / mean for i in range(len(totals) - 9)]
    layouts = [layout_of(e) for e in entries]
    n = len(entries)
    near = sum(any(alike(entries[i], entries[j]) for j in range(max(0, i - ALIKE_GAP), i)) for i in range(n))
    twin = sum(layouts[i] is not None and layouts[i] in layouts[max(0, i - LAYOUT_GAP):i] for i in range(n))
    half = n // 2
    return (f"隣と大きさが同じで明かりの差が1以下 {sum(map(same_look, entries, entries[1:]))}、隣が同じ組 {sum(a['group'] == b['group'] for a, b in zip(entries, entries[1:]))}、"
            f"20問以内に似た問題 {near}、10問以内に同じ穴の形 {twin}、重い問題の最長の連続 {longest(t >= line for t in totals)}、"
            f"10問ごとの合計の平均÷レベルの平均 {min(windows):.2f}〜{max(windows):.2f}、"
            f"合計の平均 前半 {statistics.mean(totals[:half]):.1f} 後半 {statistics.mean(totals[half:]):.1f}")


def orders(count, folder):
    for level, entries in load(count).items():
        print(f"== L{level}")
        mixed = entries[:]
        random.Random(f"order/{SEED}/{level}").shuffle(mixed)
        for name, v in (("作った順", entries), ("無作為", mixed), ("合計の軽い順", sorted(entries, key=lambda e: e["f"]["total"])),
                        ("組を順番に(案)", arrange(entries))):
            print(f"  {name}: {order_report(v)}")


# ---- 問題集の中身 ----

def spread(values):
    values = sorted(values)
    return "/".join(str(values[int((len(values) - 1) * x)]) for x in (0.1, 0.5, 0.9))


def contents(count, folder):
    """そろえた問題集の分布、近い問題の残り、穴の形の種類。"""
    data = load(count)
    for level, entries in data.items():
        f = [e["f"] for e in entries]
        print(f"== L{level} {len(entries)}問: " + "、".join(f"{name} {spread(x[key] for x in f)}" for key, name in
              (("k", "押す数"), ("cost", "重さ"), ("total", "合計"), ("hidden", "差"), ("entry", "入口"), ("deep2", "深い読み"),
               ("lit", "明かり"))))
        print(f"   大きさ {dict(sorted(Counter(x['size'] for x in f).items()))}、寄せ方 {dict(Counter(x['cluster'] for x in f))}、"
              f"答えが1通りの盤 {100 * sum(x['answers'] == 1 for x in f) / len(f):.0f}%")
        if level > 1:
            below = [e["f"] for e in data[level - 1]]
            cost, total = statistics.median(x["cost"] for x in below), statistics.median(x["total"] for x in below)
            weak = sum(x["cost"] < cost and x["total"] < total for x in f)
            print(f"   1つ下のレベルの中央値(重さ {cost}・合計 {total})より、重さも合計も軽い問題 {weak}")
        by_k = defaultdict(list)
        for x in f:
            by_k[x["size"], x["k"]].append(x["total"])
        print("   合計の中央値: " + " ".join(f"{g[0]}x{g[0]}押{g[1]}:{statistics.median(v):.0f}" for g, v in sorted(by_k.items())))
        steps, same_way = Counter(), 0
        partner = set()
        for i, a in enumerate(entries):
            for j in range(i):
                b = entries[j]
                if a["group"][0] != b["group"][0]:
                    continue
                step = closeness(b["mask"], a["turned"], a["group"][0])
                steps[step] += 1
                if step == 3:
                    partner |= {i, j}
                    same_way += popcount(a["mask"] ^ b["mask"]) == 2
        print(f"   近さ: 同じ {steps[0]}・1つ多い少ない {steps[1]}・隣へずれただけ {steps[2]}・1つがどこかへ動いただけ {steps[3]}組"
              f"({len(partner)}問)、うち向きも同じ {same_way}組")
        shapes = Counter(layout_of(e) for e in entries if e["f"]["holes"])
        if shapes:
            by = defaultdict(Counter)
            for e in entries:
                by[e["group"][:2]][layout_of(e)] += 1
            print("   穴の形: " + "、".join(f"{g[0]}x{g[0]}穴{g[1]} {len(c)}種類で{sum(c.values())}問(最多 {max(c.values())})"
                                         for g, c in sorted(by.items())))
    print("穴の形の全部の種類: " + "、".join(f"{s}x{s}穴{h} {layouts(s, h)}" for s in (6, 7) for h in range(2, 7)))
    low, high = data[1], [e for e in data[2] if e["group"][0] == 5]
    print("L1 と L2(5×5)の間の近い組:", dict(sorted(Counter(closeness(a["mask"], b["turned"], 5) for a in low for b in high).items())))


# ---- L3 の偏り ----

def side_share(entry_rows, presses):
    size = len(entry_rows)
    cells = [divmod(p, size) for p in bits(presses)]
    return (sum(r in (0, size - 1) or c in (0, size - 1) for r, c in cells) / len(cells),
            sum(r in (0, size - 1) and c in (0, size - 1) for r, c in cells) / len(cells))


def plain_hit(job):
    level, index = job
    board, presses, condition = plain(level, index)
    reason, f = judge(level, board, presses)
    before = side_share(board.rows, full_masks(board.rows, presses)[0])
    return condition, reason, before, f


def mutate_job(job):
    """当たった問題の押すマスを steps か所動かす。"""
    level, rows, presses, steps, index = job
    rng = random.Random(f"mutate/{SEED}/{level}/{presses}/{steps}/{index}")
    board = Board(rows)
    new = presses
    for _ in range(steps):
        new ^= 1 << rng.choice(list(bits(new)))
        new |= 1 << rng.choice(list(bits(board.full & ~new)))
    start = time.process_time()
    reason, f = judge(level, board, new)
    return reason, f, closeness(full_masks(rows, new)[0], [move(full_masks(rows, presses)[0], t) for t in SYMMETRY[len(rows)]],
                                len(rows)), time.process_time() - start


def bias(level, count, folder):
    """そのまま作って捨てる / 選び直す / 当たった問題を少し動かす、の3つの作り方の比較。"""
    entries = load(500)[level]
    with Pool(WORKERS) as pool:
        raw = pool.map(plain_hit, ((level, i) for i in range(count)), 50)
        hits = [x for x in raw if x[1] is None]
        print(f"全候補の外周の割合 {statistics.mean(x[2][0] for x in raw):.2f}・角 {statistics.mean(x[2][1] for x in raw):.2f}")
        table = {"そのまま": defaultdict(list), "選び直し": defaultdict(list)}
        for (size, hole, k, _), _, sides, f in hits:
            table["そのまま"][size, k].append((*sides, f["total"], f["cost"], f["entry"]))
        for e in entries:
            table["選び直し"][e["group"][0], e["group"][2]].append((*side_share(e["rows"], e["mask"]), e["f"]["total"], e["f"]["cost"], e["f"]["entry"]))
        for key in sorted(set(table["そのまま"]) | set(table["選び直し"])):
            print(f"  {key[0]}×{key[0]} 押す数{key[1]}: " + " | ".join(
                f"{name} {len(v[key])}問 外周 {statistics.mean(x[0] for x in v[key]):.2f} 角 {statistics.mean(x[1] for x in v[key]):.2f} "
                f"合計 {statistics.mean(x[2] for x in v[key]):.1f} 重さ {statistics.mean(x[3] for x in v[key]):.1f} 入口 {statistics.mean(x[4] for x in v[key]):.1f}"
                for name, v in table.items() if v[key]))
        for cluster in CLUSTERS:
            before = [x[3]["total"] for x in hits if x[0][3] == cluster]
            after = [e["f"]["total"] for e in entries if e["f"]["cluster"] == cluster]
            print(f"  寄せ方{cluster}: そのまま {len(before)}問 合計 {statistics.mean(before):.1f} | 選び直し {len(after)}問 合計 {statistics.mean(after):.1f}")
        for steps in (1, 2, 3):
            jobs = [(level, e["rows"], sum(1 << Board(e["rows"]).index[divmod(p, len(e["rows"]))] for p in bits(e["mask"])), steps, i)
                    for e in entries[::5] for i in range(20)]
            v = pool.map(mutate_job, jobs, 20)
            good = [x for x in v if x[0] is None]
            print(f"  {steps}か所動かす: {len(v)} 候補、当たり {100 * len(good) / len(v):.1f}%、1問あたり {1000 * sum(x[3] for x in v) / max(1, len(good)):.0f}ms、"
                  f"元と近い(1つだけ違う以下) {100 * sum(x[2] <= 3 for x in good) / max(1, len(good)):.0f}%")


# ---- 選び方に気づいた人 ----

def clue_job(job):
    """手順では消えない問題しか出ないと気づいた人の読みと、答えのうち穴の隣・穴のすぐ先にあるマスの割合。"""
    level, rows, mask, f = job
    board, size = Board(rows), len(rows)
    presses = sum(1 << board.index[divmod(p, size)] for p in bits(mask))
    clues = procedure_clues(board, level >= 4)
    lights = board.lights(presses)
    clued = ClueReader(board, clues).read(lights, f["k"], 3)
    pressed = sum(1 << p for s in clued["steps"] for p in s["presses"])
    g = summarize(clued, f["k"])
    plain_read = summarize(Reader(board).read(lights, f["k"], 3), f["k"])
    gone = {(r, c) for r in range(size) for c in range(size) if rows[r][c] != "#"}
    beside = sum(1 << i for i, (r, c) in enumerate(board.cells)
                 if gone & {(r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)})
    return {"ok": clued["done"] and pressed == presses, "stay": scheme_mixed({**f, **g}) == level, "cost": g["cost"], "total": g["total"],
            "entry": g["entry"], "plain": plain_read["total"], "answer": popcount(presses & beside) / f["k"],
            "board": popcount(beside) / board.n, "few": min(popcount(c) for c in clues)}


def clues(count, folder):
    data = load(count)
    with Pool(WORKERS) as pool:
        for level in (3, 4, 5):
            entries = data[level]
            v = pool.map(clue_job, ((level, e["rows"], e["mask"], e["f"]) for e in entries), 5)

            def stay(rows):
                rows = list(rows)
                return f"{100 * sum(x['stay'] for x in rows) / len(rows):.0f}%({len(rows)}問)" if rows else "-"
            print(f"== L{level}: 誤り {sum(not x['ok'] for x in v)}、同じレベルのまま {stay(v)}、重さ {spread(x['cost'] for x in v)}、"
                  f"合計 {spread(x['total'] for x in v)}(気づかない人 {spread(x['plain'] for x in v)})、"
                  f"1手先で始められる {100 * sum(x['entry'] > 0 for x in v) / len(v):.0f}%")
            if level == 3:
                continue
            print(f"   穴の隣のマスの割合: 答え {100 * statistics.mean(x['answer'] for x in v):.0f}%、盤 {100 * statistics.mean(x['board'] for x in v):.0f}%")
            groups = sorted({e["group"][:2] for e in entries})
            print("   盤ごと: " + "、".join(f"{s}x{s}穴{h} {stay(x for x, e in zip(v, entries) if e['group'][:2] == (s, h))}" for s, h in groups))
            print("   押す数ごと: " + "、".join(f"{k} {stay(x for x, e in zip(v, entries) if e['f']['k'] == k)}"
                                          for k in sorted({e["f"]["k"] for e in entries})))
            used = Counter(layout_of(e) for e in entries)
            print("   同じ穴の形の問題の数ごと: " + "、".join(f"{low}〜{high}問 {stay(x for x, e in zip(v, entries) if low <= used[layout_of(e)] <= high)}"
                                                 for low, high in ((1, 2), (3, 5), (6, 8))))
            print("   穴のすぐ先のマスがいちばん少ない向きの、そのマスの数ごと: " + "、".join(
                f"{n}マス {stay(x for x in v if x['few'] == n)}" for n in sorted({x["few"] for x in v})))


# ---- 大きさ ----

def encodings(e):
    """1問の持ち方。どれも、採点と図鑑に使う小さな整数(重さ・合計・段の数・次に少ない消し方の有無)を添える。"""
    size, rows, mask = len(e["rows"]), e["rows"], e["mask"]
    board = Board(rows)
    presses = sum(1 << board.index[divmod(p, size)] for p in bits(mask))
    lights = board.lights(presses)
    small = [e["f"]["cost"], e["f"]["total"], e["f"]["steps"]]
    lit = ["".join(" " if (r, c) not in board.index else "*" if lights >> board.index[r, c] & 1 else "-" for c in range(size))
           for r in range(size)]
    answer = ["".join(" " if (r, c) not in board.index else "#" if mask >> r * size + c & 1 else "-" for c in range(size))
              for r in range(size)]
    holes = sum(1 << r * size + c for r in range(size) for c in range(size) if rows[r][c] != "#")
    return {"明かりの行と答えの行": ["/".join(lit), "/".join(answer), *small], "答えの行だけ": ["/".join(answer), *small],
            "大きさ・穴・答えのビット(36進)": [size, base36(holes), base36(mask), *small]}


def base36(x):
    out = ""
    while x or not out:
        x, r = divmod(x, 36)
        out = "0123456789abcdefghijklmnopqrstuvwxyz"[r] + out
    return out


def sizes(count, folder):
    data = {level: arrange(entries) for level, entries in load(count).items()}
    names = list(encodings(data[1][0]))
    for name in names:
        body = json.dumps({"generatorVersion": "1", "levels": {str(lv): [encodings(e)[name] for e in v] for lv, v in data.items()}},
                          ensure_ascii=False, separators=(",", ":")).encode()
        print(f"各{count}問 {name}: JSON {len(body) / 1000:.0f}KB、gzip {len(gzip.compress(body, 9)) / 1000:.0f}KB")


def play():
    """遊ぶ側の量。確率は、全状態から均等に引くときに次の1問が初めてである割合 (1-1/N)^k。"""
    for n in (200, 300, 500, 1000):
        fresh = next(k for k in range(10 ** 5) if (1 - 1 / n) ** k < 0.9)
        print(f"{n}問: 1日3/5/10問で {-(-n // 3)}/{-(-n // 5)}/{-(-n // 10)}日、100回・300回の後に新しい割合 "
              f"{100 * (1 - 1 / n) ** 100:.0f}%・{100 * (1 - 1 / n) ** 300:.0f}%、9割が新しいのは {fresh} 回まで")


def picks():
    """L1 の採り方で、全部の問題と比べて重さや入口が偏らないか。"""
    problems = small_board(1)
    chosen = pick_small(1, {3: 46, 4: 148, 5: 306})
    for k in (3, 4, 5):
        a, b = [f for f in problems.values() if f["k"] == k], [e["f"] for e in chosen if e["f"]["k"] == k]
        print(f"押す数{k}: " + "、".join(f"{name} 全部 {statistics.mean(f[key] for f in a):.2f} / 採った {statistics.mean(f[key] for f in b):.2f}"
              for key, name in (("total", "合計"), ("cost", "重さ"), ("entry", "入口"), ("intact", "十字のまま"), ("lit", "明かり"))))


def wide(count=500):
    """L1 を 6×6 でも作った場合。近い問題を除きながら、押す数ごとに count//3 問。"""
    chosen, dropped, tried = [], 0, 0
    for k in (3, 4, 5):
        got = index = 0
        while got < count // 3 and index < 20000:
            board, presses, _ = aimed(1, (6, 0, k, CLUSTERS[index % 3]), index)
            index += 1
            f = judge(1, board, presses)[1] if board else None
            if not f:
                continue
            f.update(size=6, holes=0)
            new = entry_of(1, board.rows, full_masks(board.rows, presses)[0], f)
            if is_near(new, chosen):
                dropped += 1
                continue
            chosen.append(new)
            got += 1
        tried += index
        print(f"6×6 押す数{k}: {got}問、ここまでの候補 {tried}、近くて除いた {dropped}")


# ---- 移植の期待値 ----

def expected(count, folder):
    cases, kept = [], Counter()
    for level in range(1, 6):
        for index in range(4000):
            board, presses, _ = plain(level, index)
            reason, f = judge(level, board, presses)
            limit = 5 if reason is None else 2
            if kept[level, reason] >= limit:
                continue
            kept[level, reason] += 1
            size = len(board.rows)
            mask = full_masks(board.rows, presses)[0]
            cases.append({"level": level, "answer": ["".join(" " if board.rows[r][c] != "#" else "#" if mask >> r * size + c & 1 else "-"
                          for c in range(size)) for r in range(size)], "reason": reason,
                          **({"k": f["k"], "cost": f["cost"], "total": f["total"], "steps": f["steps"]} if f else {})})
    data, near, seen = load(count), [], Counter()
    for level in (1, 2, 3, 5):
        rng = random.Random(f"near/{SEED}/{level}")
        for e in rng.sample(data[level], 60):
            size = e["group"][0]
            for kind in ("同じ", "足す", "隣へ", "どこへでも", "遠い"):
                other = (e["mask"] if kind == "同じ" else rng.choice(data[level])["mask"] % (1 << size * size) if kind == "遠い"
                         else rng.choice(neighbours(e["mask"], size, kind)))
                other = move(other, rng.choice(SYMMETRY[size]))
                step = closeness(other, e["turned"], size)
                if seen[size, step] < 3:
                    seen[size, step] += 1
                    near.append({"size": size, "a": base36(e["mask"]), "b": base36(other), "closeness": step})
    order = {}
    for level in (1, 2, 5):
        sample = random.Random(f"sample/{SEED}/{level}").sample(data[level], 60)
        ids = {id(e): i for i, e in enumerate(sample)}
        order[f"L{level}"] = {"problems": [encodings(e)["大きさ・穴・答えのビット(36進)"] + [e["f"]["k"]] for e in sample],
                              "heavyLine": heavy_line(sample), "order": [ids[id(e)] for e in arrange(sample)]}
    small = {f"L{level}": {**{f"k{k}": n for k, n in sorted(Counter(f["k"] for f in small_board(level).values()).items())}}
             for level in (1, 2)}
    out = {"seed": SEED, "note": "answer は '#' 押すマス・'-' 押さないマス・' ' 穴。reason が null なら採る。ビットは行×大きさ＋列の番号の36進。"
           " reason は judge の順に見て最初に当たった理由。closeness は 0 同じ・1 1つ多い少ない・2 隣へずれただけ・3 1つがどこかへ動いただけ・9 近くない。"
           " order の problems は [大きさ, 穴, 押すマス, 重さ, 合計, 段の数, 押す数]、order は並べた後の元の番号。",
           "smallBoards": small, "layouts": {f"{s}x{s}/{h}": layouts(s, h) for s in (6, 7) for h in range(2, 7)}, "order": order}
    body = json.dumps(out, ensure_ascii=False)[:-1]
    path = Path(__file__).with_suffix(".expected.json")
    path.write_text(body + ',\n"near": [\n' + ",\n".join(json.dumps(x, ensure_ascii=False) for x in near) + '\n],\n"judge": [\n'
                    + ",\n".join(json.dumps(x, ensure_ascii=False) for x in cases) + "\n]}\n", encoding="utf-8")
    json.loads(path.read_text(encoding="utf-8"))
    print(len(cases), "問の採否", dict(Counter(c["reason"] for c in cases)), "近さ", dict(Counter(x["closeness"] for x in near)), path.stat().st_size)


def verify(count, folder):
    """そろえた問題集を、難易度の調査の analyze と classify で判定し直す。重複と近い問題も数え直す。"""
    data = load(count)
    with Pool(WORKERS) as pool:
        for level, entries in data.items():
            ok = pool.map(verify_job, ((level, e["rows"], e["mask"]) for e in entries), 10)
            print(f"L{level}: 分類が同じ {sum(x[0] for x in ok)}/{len(entries)}、回転・反転をまとめた種類 {len({x[1] for x in ok})}")


def verify_job(job):
    level, rows, mask = job
    board, size = Board(rows), len(rows)
    presses = sum(1 << board.index[divmod(p, size)] for p in bits(mask))
    f = analyze(board, presses)
    f.update(size=size, holes=size * size - board.n)
    return classify(f)[1] == level and picked(level, f) and f["ways"] == 1, canonical(board, board.lights(presses))



if __name__ == "__main__":
    commands = {"same": same, "funnel": funnel, "yields": yields, "limits": limits, "pools": pools, "orders": orders, "contents": contents,
                "bias": bias, "sizes": sizes, "play": play, "picks": picks, "wide": wide, "expected": expected,
                "verify": verify, "clues": clues}
    commands[sys.argv[1]](*(int(a) if a.isdigit() else a for a in sys.argv[2:]))
