"""四角に切れ（shikaku）採点の前提の調査。

称えたい解き方を選ぶために、引き損ねと置き違いの性質を、レベル分けした問題で測る。採点項目・計測方法・配点は決めない。
標準ライブラリだけを使い、seed を固定する。製品のコードではない。
問題の生成・読み・レベルの条件は、同じディレクトリの shikaku_difficulty.py（案E、盤面 tall）を import して使う。

コマンド（<F> はこのファイル）:
  python3 <F>                                             # 下の SEEDS の問題で全部を測る（約30秒）
  python3 <F> measure --groups L4,L5a --what players      # 一部だけ（slip・wrong・players）
  python3 <F> collect --group L5b --start 0 --stop 2000   # 番号の範囲から、レベルに当たる問題の番号を出す

問題の組: L1〜L4、L5a（要る先読みのうち2手先以上が1回）、L5b（2回以上）。
L2〜L5a は2種類の盤の大きさを20問ずつ、L5b は番号の順に採った40問（10×10 が12問、10×12 が28問）。番号は組の中の候補の番号で、盤の大きさと数の選び方は番号で巡回する。

用語
- 合う四角: 数字をちょうど1つ含み、その数字がマスの数と同じ四角（盤で色が付く）
- 反する四角: それ以外の四角（盤で赤くなる）
- 置き違い: 引いた合う四角のうち、クリアの盤に残らないもの
- 巻き添え: 消えたが、クリアの盤にもある四角

測るもの
slip:  答えの四角を引くとき角が1マスずれた四角が、合う四角になる割合
wrong: 解く途中の盤に置き違いを1つ置いたとき、矛盾がどれだけ早く見えるか
         glance : 空きのひとかたまりのマスの数と、その中の数字の合計が合わない（空きを見れば分かる）
         look   : 置き方が無くなった数字か、どの数字からも届かないマスがある（1つずつ調べれば分かる）
         read   : 基本の読み（K・I・U）を進めると矛盾が出る
         silent : 基本の読みを進め切っても矛盾が出ない
players: 遊び方のモデルごとの、置き違い・巻き添え・操作の数。どのモデルも glance・look の矛盾は見落とさない
         reader  : 先読みまで全部を頭の中で読む。置き違いは0、引く数は四角の数（定義から決まるので走らせない）
         misread : reader が1問に1回だけ、違う合う四角を引く。矛盾に当たるまで読み続け、間違えた所まで戻す
         basic   : 基本の読みは頭の中で使い切り、先読みの代わりに盤の上で試す
         careful : 盤の空きで置き方が1つに決まる四角を引き、止まったら試す（読みを頭の中で重ねない）
         rough   : 決まる四角を探さず、候補の最も少ない数字から順に試す
         どのモデルにも、仮の配点3通りでの減点と、置き違い0の人が速さの点をどこまで落としても負けないかを添える
"""

from __future__ import annotations

import argparse
import importlib
import os
import random
import statistics
import sys
import time
from multiprocessing import Pool

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
D = importlib.import_module("shikaku_difficulty")

GROUPS = {"L1": 1, "L2": 2, "L3": 3, "L4": 4, "L5a": 5, "L5b": 5}
SEED0 = {1: 21000000, 2: 22000000, 3: 23000000, 4: 24000000, 5: 20000000}  # 5 は shikaku_difficulty.py deep --seed0 20000000 と同じ並び
TRIALS = 5
# 主と従を比べるための仮の配点（実験の条件。採用する配点ではない）: (速さの満点, 置き違いの満点, 置き違い1つの減点)
SCHEMES = (("速さ主", 70, 30, 3), ("同じ", 50, 50, 4), ("置き違い主", 40, 60, 5))
DRAW_LIMIT = 3000
SEEDS = {
    "L1": (
        34, 49, 52, 100, 181, 257, 278, 308, 329, 332, 529, 542, 562, 627, 640, 818,
        847, 859, 862, 895, 932, 1018, 1043, 1120, 1122, 1175, 1192, 1240, 1288, 1327, 1339, 1351,
        1381, 1420, 1444, 1456, 1495, 1525, 1540, 1561,
    ),
    "L2": (
        0, 4, 5, 7, 8, 10, 11, 15, 22, 27, 34, 38, 42, 47, 52, 54,
        59, 70, 71, 78, 83, 88, 91, 95, 101, 104, 105, 106, 107, 112, 124, 140,
        156, 172, 180, 185, 217, 232, 260, 261,
    ),
    "L3": (
        6, 12, 16, 46, 51, 52, 58, 60, 69, 75, 111, 124, 136, 148, 156, 159,
        184, 191, 201, 214, 220, 221, 279, 293, 330, 360, 391, 439, 486, 493, 516, 535,
        577, 823, 853, 865, 876, 901, 919, 955,
    ),
    "L4": (
        25, 30, 85, 95, 100, 124, 131, 132, 139, 144, 160, 196, 198, 202, 245, 286,
        297, 328, 337, 340, 341, 361, 370, 400, 411, 412, 421, 442, 448, 457, 466, 547,
        679, 870, 1249, 1375, 1741, 1849, 2287, 2635,
    ),
    "L5a": (
        21, 107, 142, 209, 221, 248, 501, 805, 844, 926, 955, 1069, 1129, 1162, 1231, 1267,
        1276, 1288, 1294, 1343, 1354, 1366, 1462, 1468, 1570, 1846, 1936, 2178, 2448, 2524, 2575, 4591,
        4729, 4802, 4952, 5029, 5683, 5797, 6116, 6553,
    ),
    "L5b": (
        326, 2230, 11428, 11524, 11653, 13515, 13779, 15241, 17266, 20167, 21484, 21910, 22631, 22995, 23709, 24496,
        24586, 26644, 26910, 27010, 27793, 28018, 31495, 31816, 32437, 34275, 35765, 35803, 36605, 37265, 38563, 39664,
        39885, 41397, 44503, 44661, 44746, 47763, 48472, 49789,
    ),
}


# ---- 問題 --------------------------------------------------------------------

class Board:
    def __init__(self, W, H, clues):
        self.W, self.H, self.clues = W, H, clues
        self.full = (1 << (H * W)) - 1
        self.spots, self.values = list(clues), list(clues.values())
        self.number_mask = sum(1 << p for p in self.spots)
        self.cands = D.placements(H, W, clues)
        ok, rest = D.solve(self.cands, self.full)
        assert ok
        self.masks = [l[0] for l in rest]
        self.n = len(self.masks)
        self.rects = []
        for m in self.masks:
            ps = [divmod(p, W) for p in range(H * W) if m >> p & 1]
            self.rects.append((*ps[0], *ps[-1]))

    def fits(self, mask):
        inside = mask & self.number_mask
        return inside.bit_count() == 1 and mask.bit_count() == self.values[self.spots.index(inside.bit_length() - 1)]


def candidate(level, k):
    sizes, profs = D.SIZES["tall"][level], D.LEVEL_PROFS[level]
    k, prof = divmod(k, len(profs))
    k, size = divmod(k, len(sizes))
    W, H = sizes[size]
    clues, _ = D.generate(H, W, profs[prof], SEED0[level] + k)
    return W, H, clues


def collect_job(a):
    group, k = a
    level = GROUPS[group]
    W, H, clues = candidate(level, k)
    if clues is None or len(clues) < D.COUNT[level]:
        return None
    cand = statistics.fmean(map(len, D.placements(H, W, clues)))
    if not D.CAND[level][0] <= cand < D.CAND[level][1]:
        return None
    f = D.features(H, W, clues)
    if f["kind"] == "none" or D.rank_kind(f) != level or not D.fits(level, f):
        return None
    if level == 5 and (f["chain"] >= 2) != (group == "L5b"):
        return None
    return k


def cmd_collect(a):
    with Pool(2) as pool:
        found = [k for k in pool.map(collect_job, [(a.group, k) for k in range(a.start, a.stop)], chunksize=10) if k is not None]
    print(a.group, a.start, a.stop, found, flush=True)


def load(group):
    return [Board(*candidate(GROUPS[group], k)) for k in SEEDS[group]]


# ---- 盤の見え方 --------------------------------------------------------------

def visible_cands(board, placed):
    """引いてある四角（数字の番号 → 四角）だけから見た、残りの数字の候補。"""
    used = 0
    for m in placed.values():
        used |= m
    return [[placed[i]] if i in placed else [m for m in cs if not m & used] for i, cs in enumerate(board.cands)]


def glance_conflict(board, placed):
    free = board.full
    for m in placed.values():
        free &= ~m
    W, H = board.W, board.H
    while free:
        comp = free & -free
        frontier = [comp.bit_length() - 1]
        while frontier:
            r, c = divmod(frontier.pop(), W)
            for rr, cc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                b = 1 << (rr * W + cc) if 0 <= rr < H and 0 <= cc < W else 0
                if free & b and not comp & b:
                    comp |= b
                    frontier.append(rr * W + cc)
        if sum(v for p, v in zip(board.spots, board.values) if comp >> p & 1) != comp.bit_count():
            return True
        free &= ~comp
    return False


def look_conflict(board, cands):
    reach = 0
    for cs in cands:
        if not cs:
            return True
        for m in cs:
            reach |= m
    return reach != board.full


def classify_wrong(board, placed):
    if glance_conflict(board, placed):
        return "glance"
    cands = visible_cands(board, placed)
    if look_conflict(board, cands):
        return "look"
    try:
        changed = True
        while changed:
            cands, changed = D.basic_round(cands, board.full, "KIU")
            if look_conflict(board, cands):
                return "read"
    except D.Dead:
        return "read"
    return "silent"


def reading_order(board, rng):
    """読むモデルで決まる順に、数字を並べる。"""
    order, al = [], board.cands
    while True:
        new = [i for i, l in enumerate(al) if len(l) == 1 and i not in order]
        rng.shuffle(new)
        order += new
        if len(order) == board.n:
            return order
        al = read_step(board, al)


def read_step(board, al):
    """効くいちばん浅い読みを1回進める。進まなければ None、矛盾なら Dead。"""
    al2, changed = D.basic_round(al, board.full, "KIU")
    if changed:
        return al2
    for tier in ("l0", "c1", "c2"):
        al2, k = D.look(al, board.full, tier)
        if k:
            if any(not l for l in al2):
                raise D.Dead
            return al2
    return None


# ---- 引き損ねと置き違い ---------------------------------------------------------

AXIS = ((1, 0), (-1, 0), (0, 1), (0, -1))
DIAGONAL = ((1, 1), (1, -1), (-1, 1), (-1, -1))
SLIPS = (("片方の角が縦か横に1", AXIS, 0), ("片方の角が斜めに1", DIAGONAL, 0), ("両方の角が同じ向きに1", AXIS + DIAGONAL, 1))


def slip_job(a):
    board, _ = a
    out = {}
    for r0, c0, r1, c1 in board.rects:
        # 始点のずれと終点のずれは、始点と終点を入れ替えれば同じ形になるので、終点だけを動かす
        corners = {((r0, c0), (r1, c1)), ((r1, c1), (r0, c0)), ((r0, c1), (r1, c0)), ((r1, c0), (r0, c1))}
        for start, end in corners:
            for kind, steps, both in SLIPS:
                for dr, dc in steps:
                    s = (start[0] + dr * both, start[1] + dc * both)
                    e = (end[0] + dr, end[1] + dc)
                    if not all(0 <= r < board.H and 0 <= c < board.W for r, c in (s, e)):
                        continue
                    r, c = min(s[0], e[0]), min(s[1], e[1])
                    m = D.rect_mask(board.W, r, c, abs(s[0] - e[0]) + 1, abs(s[1] - e[1]) + 1)
                    x = out.setdefault(kind, [0, 0])
                    x[0] += 1
                    x[1] += board.fits(m)
    return out


def wrong_job(a):
    board, seed = a
    order = reading_order(board, random.Random(f"order:{seed}"))
    count, hit = {}, []
    for done in range(board.n):
        placed = {i: board.masks[i] for i in order[:done]}
        cands = visible_cands(board, placed)
        for i in order[done:]:
            hit.append(1 / len(cands[i]))
            for m in cands[i]:
                if m != board.masks[i]:
                    c = classify_wrong(board, {**placed, i: m})
                    count[c] = count.get(c, 0) + 1
    return count, statistics.fmean(hit)


# ---- 遊び方のモデル -------------------------------------------------------------
# 戻り値: (引いた数, 置き違い, 巻き添え)。上限に達したら None。

def play_visible(board, rng, careful):
    placed, history, stack = {}, [], []
    draws = wrong = innocent = 0
    while True:
        if draws >= DRAW_LIMIT:
            return None
        cands = visible_cands(board, placed)
        if glance_conflict(board, placed) or look_conflict(board, cands):
            while True:
                keep, i, rest = stack.pop()
                while len(history) > keep:
                    j = history.pop()
                    same = placed.pop(j) == board.masks[j]
                    innocent += same
                    wrong += not same
                if rest:
                    break
            stack.append((keep, i, rest[1:]))
            m = rest[0]
        elif len(placed) == board.n:
            assert all(placed[i] == m for i, m in enumerate(board.masks))
            return draws, wrong, innocent
        else:
            open_ = [i for i in range(board.n) if i not in placed]
            i = m = None
            if careful:
                own = D.owned(cands, board.full, "KU")
                for j in open_:
                    cs = [x for x in cands[j] if len(cands[j]) == 1 or x & own[j] == own[j]]
                    if len(cs) == 1:
                        i, m = j, cs[0]
                        break
            if m is None:
                least = min(len(cands[j]) for j in open_)
                i = rng.choice([j for j in open_ if len(cands[j]) == least])
                cs = cands[i][:]
                rng.shuffle(cs)
                stack.append((len(history), i, cs[1:]))
                m = cs[0]
        placed[i] = m
        history.append(i)
        draws += 1


def play_basic(board, rng):
    al, placed, stack = board.cands, {}, []
    draws = wrong = innocent = 0
    while True:
        if draws >= DRAW_LIMIT:
            return None
        try:
            for i, l in enumerate(al):
                if len(l) == 1 and i not in placed:
                    placed[i] = l[0]
                    draws += 1
            if look_conflict(board, al) or glance_conflict(board, placed):
                raise D.Dead
            al2, changed = D.basic_round(al, board.full, "KIU")
        except D.Dead:
            before, al, i, m = stack.pop()
            for j in placed.keys() - before.keys():
                same = placed[j] == board.masks[j]
                innocent += same
                wrong += not same
            placed = before
            al = [[x for x in l if x != m] if j == i else l for j, l in enumerate(al)]
            continue
        if changed:
            al = al2
        elif len(placed) == board.n:
            assert all(placed[i] == m for i, m in enumerate(board.masks))
            return draws, wrong, innocent
        else:
            open_ = [i for i in range(board.n) if i not in placed]
            least = min(len(al[i]) for i in open_)
            i = rng.choice([i for i in open_ if len(al[i]) == least])
            m = rng.choice(al[i])
            stack.append((dict(placed), al, i, m))
            al = D.place(al, i, m)


def play_misread(board, rng):
    order = reading_order(board, rng)
    at = rng.randrange(board.n)
    for step in [*range(at, board.n), *range(at)]:
        placed = {i: board.masks[i] for i in order[:step]}
        cands = visible_cands(board, placed)
        options = [(i, m) for i in order[step:] for m in cands[i] if m != board.masks[i]]
        if options:
            break
    else:
        return board.n, 0, 0
    i, m = rng.choice(options)
    placed[i] = m
    al = visible_cands(board, placed)
    try:
        while al is not None and not look_conflict(board, al) and not glance_conflict(board, placed):
            al = read_step(board, al)
            for j, l in enumerate(al or ()):
                if len(l) == 1 and j not in placed:
                    placed[j] = l[0]
    except D.Dead:
        pass
    after = [j for j in placed if j not in order[:step]]
    wrong = sum(placed[j] != board.masks[j] for j in after)
    return board.n + len(after), wrong, len(after) - wrong


PLAYERS = {
    "misread": play_misread,
    "basic": play_basic,
    "careful": lambda b, r: play_visible(b, r, True),
    "rough": lambda b, r: play_visible(b, r, False),
}


def player_job(a):
    board, name, seed = a
    return PLAYERS[name](board, random.Random(f"{name}:{seed}"))


# ---- 実行 --------------------------------------------------------------------

def share(xs, f):
    return f"{sum(map(f, xs)) / len(xs):.2f}"


def cmd_measure(a):
    want = a.what.split(",")
    slip = {}
    for group in a.groups.split(","):
        t = time.time()
        boards = load(group)
        feats = [D.features(b.H, b.W, b.clues) for b in boards]
        bad = sum(D.rank_kind(f) != GROUPS[group] or group == "L5a" and f["chain"] != 1 or group == "L5b" and f["chain"] < 2 for f in feats)
        print(f"\n## {group} {len(boards)}問 四角 {D.qs([b.n for b in boards])} 先読み {D.qs([f['la'] for f in feats])}"
              f" 2手先以上 {D.qs([f['chain'] for f in feats])} 組の条件を外れた問題 {bad}")
        with Pool(2) as pool:
            if "slip" in want:
                for r in pool.imap(slip_job, [(b, 0) for b in boards], chunksize=4):
                    for k, v in r.items():
                        x = slip.setdefault(k, [0, 0])
                        x[0] += v[0]
                        x[1] += v[1]
            if "wrong" in want:
                R = pool.map(wrong_job, list(zip(boards, SEEDS[group])), chunksize=2)
                n = sum(sum(c.values()) for c, _ in R)
                print(f"wrong {n}件 " + " ".join(f"{k} {sum(c.get(k, 0) for c, _ in R) / n:.3f}" for k in ("glance", "look", "read", "silent"))
                      + f" / 当てずっぽうが当たる割合 {statistics.median(h for _, h in R):.2f}")
            if "players" in want:
                for name in PLAYERS:
                    jobs = [(b, name, f"{group}:{k}:{s}") for b, k in zip(boards, SEEDS[group]) for s in range(TRIALS)]
                    R = pool.map(player_job, jobs, chunksize=5)
                    ns = [j[0].n for j in jobs]
                    las = [f["la"] for f in feats for _ in range(TRIALS)]
                    ok = [(r, n, la) for r, n, la in zip(R, ns, las) if r]
                    w = [r[1] for r, _, _ in ok]
                    extra = [2 * (r[0] - n) for r, n, _ in ok]
                    line = (f"{name:8} {len(R)}回 打ち切り {len(R) - len(ok)} 置き違い {D.qs(w)} 0 {share(w, lambda x: x == 0)} 1〜2 {share(w, lambda x: 1 <= x <= 2)}"
                            f" 3以上 {share(w, lambda x: x >= 3)} 10以上 {share(w, lambda x: x >= 10)}"
                            f" 巻き添え {D.qs([r[2] for r, _, _ in ok])} 引いた数 {D.qs([r[0] for r, _, _ in ok])} 余分な操作 {D.qs(extra)}")
                    if any(las):
                        line += f" 先読み1回あたりの余分な操作 {sum(extra) / sum(la for _, _, la in ok):.1f}"
                    print(line)
                    for label, speed, most, each in SCHEMES:
                        loss = [min(most, x * each) for x in w]
                        # 同点になる遅れ: 置き違い0の人が、速さの点をこの割合まで落としても、満点の速さのこのモデルに負けない
                        print(f"           {label}{speed}/{most}・{each}点: 減点 {D.qs(loss)} 90点以上 {share(loss, lambda x: x <= 10)}"
                              f" 80点以上 {share(loss, lambda x: x <= 20)} 同点になる遅れ {D.qs([min(1, x / speed) for x in loss])}")
        print(f"（{time.time() - t:.0f} 秒）", flush=True)
    for k, (n, fit) in slip.items():
        print(f"slip {k}: {n}件 / 合う四角になる {fit}件 {100 * fit / n:.1f}%")


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd")
    c = sub.add_parser("collect")
    c.add_argument("--group", required=True)
    c.add_argument("--start", type=int, required=True)
    c.add_argument("--stop", type=int, required=True)
    c.set_defaults(f=cmd_collect)
    for q in (p, sub.add_parser("measure")):
        q.add_argument("--groups", default=",".join(GROUPS))
        q.add_argument("--what", default="slip,wrong,players")
        q.set_defaults(f=cmd_measure)
    a = p.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
