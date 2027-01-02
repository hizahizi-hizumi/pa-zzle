"""詰めリバーシの導入調査「難易度」の計測。

標準ライブラリだけで動く。乱数は製品の problem-seed.ts と同じ作りで、seed は文字列で固定する。

    python3 <このファイル> methods    # 作り方ごとの、白が打ち返す問題の割合と収率
    python3 <このファイル> sizes      # 盤の大きさと空きマスの数ごとの読みの量
    python3 <このファイル> plans      # つまみの案の比較と、数え方を変えたときにレベルが変わる割合
    python3 <このファイル> levels     # 決めた案の、レベルごとの分布・素朴な解き方・収率・近い問題
    python3 <このファイル> judge      # 全部黒にできるかの判定で調べる局面の数
    python3 <このファイル> expected   # 移植の期待値を書き出す

言葉（すべて黒番の局面で測る）:
- 手数 turns: 白が最も長く粘るときに、黒が打つ最も少ない回数。
- 目で分かる負け: 角に白がある（両側からはさめないので二度と黒にならない）か、白が残って両者とも打てない。
- 一目の手: 打った直後に白が角へ打てる手と、白が残って終わる手を避け、白の打てる所がいちばん少ない手を選び、同点なら多く返す手を選ぶ。
- 読み depth: k 手先（黒の手で数え、その間の白の打ち返しは全部）まで読み、全部黒にできると分かる手があればそれを、
  無ければ目で分かる負けになる手を外して、残りから一目の手を選ぶ人が、同点でどれを選び、白がどう打っても解ける、最小の k。
- full: 一目の手を使わず、k 手先まで読んで外れを全部外せる（か、当たりを1つ見つけられる）最小の k の、解く途中の最大。
- replies / forks / splits: 黒がいちばん少なく済む進め方を選んだときの、白が打つ回数 / 白が2か所以上から選べる回数 /
  白がどれを選ぶかで黒の次の正しい手が変わる回数（白はいちばん多くなるように選ぶ）。

限界: 人のプレイとは比べていない。depth の上限は頭の中で追える量の推測で決めた。
"""

from __future__ import annotations

import json
import statistics
import sys
import time
from collections import Counter, defaultdict
from multiprocessing import Pool
from pathlib import Path

NEVER = 99
WORKERS = 4
NODE_LIMIT = 60_000  # 1問の判定で調べる局面の上限。人の能力とは関係ない


class Random:
    def __init__(self, seed: str):
        state = 0x811C9DC5
        for letter in seed:
            state = ((state ^ ord(letter)) * 0x01000193) & 0xFFFFFFFF
        self.state = state

    def random(self) -> float:
        self.state = (self.state + 0x6D2B79F5) & 0xFFFFFFFF
        v = self.state
        v = ((v ^ (v >> 15)) * (v | 1)) & 0xFFFFFFFF
        v ^= (v + (((v ^ (v >> 7)) * (v | 61)) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return (v ^ (v >> 14)) / 4294967296

    def choice(self, values):
        return values[int(self.random() * len(values))]

    def shuffle(self, values: list) -> None:
        for i in range(len(values) - 1, 0, -1):
            j = int(self.random() * (i + 1))
            values[i], values[j] = values[j], values[i]


class Board:
    """マス i は 1 << i。holes は石を置けないマス（案の比較だけで使う）。"""

    def __init__(self, n: int, holes: int = 0):
        self.n = n
        self.full = ((1 << n * n) - 1) & ~holes
        self.corner = (1 | 1 << n - 1 | 1 << n * (n - 1) | 1 << n * n - 1) & ~holes
        self.rays, self.near, self.lines = [], [], []
        for i in range(n * n):
            y, x = divmod(i, n)
            rays, near, lines = [], 0, []
            for a, b in ((0, 1), (1, 0), (1, 1), (1, -1)):
                line = 1 << i
                for sign in (1, -1):
                    u, v, ray = y + a * sign, x + b * sign, []
                    while 0 <= u < n and 0 <= v < n and not holes >> u * n + v & 1:
                        ray.append(1 << u * n + v)
                        u, v = u + a * sign, v + b * sign
                    line |= sum(ray)
                    if ray:
                        near |= ray[0]
                    if len(ray) > 1:
                        rays.append(tuple(ray))
                lines.append(line)
            self.rays.append(tuple(rays))
            self.near.append(near)
            self.lines.append(tuple(lines))

    def moves(self, me: int, other: int) -> list[tuple[int, int]]:
        found = []
        empty = self.full & ~(me | other)
        while empty:
            bit = empty & -empty
            empty ^= bit
            i = bit.bit_length() - 1
            if not other & self.near[i]:
                continue
            flipped = 0
            for ray in self.rays[i]:
                if not other & ray[0]:
                    continue
                run = 0
                for cell in ray:
                    if other & cell:
                        run |= cell
                    else:
                        if me & cell:
                            flipped |= run
                        break
            if flipped:
                found.append((bit, flipped))
        return found

    def stuck(self, white: int, black: int) -> bool:
        """角の白か、縦・横・斜めの4本とも埋まった白がある（二度と黒にならない）"""
        if white & self.corner:
            return True
        empty = self.full & ~(white | black)
        while white:
            bit = white & -white
            white ^= bit
            if not any(line & empty for line in self.lines[bit.bit_length() - 1]):
                return True
        return False


BOARDS = {n: Board(n) for n in (4, 6, 8, 10)}


class Overrun(Exception):
    pass


class Solver:
    def __init__(self, board: Board, limit: int = NODE_LIMIT):
        self.board, self.limit, self.nodes = board, limit, 0
        self.turns_of, self.moves_of = {}, {}
        self.looks = ({}, {})

    def moves(self, me, other):
        key = (me, other)
        found = self.moves_of.get(key)
        if found is None:
            found = self.moves_of[key] = self.board.moves(me, other)
        return found

    def black(self, b: int, w: int) -> int:
        """黒番。全部黒にするまでの黒の手数。できなければ NEVER"""
        if not w:
            return 0
        if w & self.board.corner:
            return NEVER
        known = self.turns_of.get((b, w))
        if known is not None:
            return known
        self.nodes += 1
        if self.nodes > self.limit:
            raise Overrun
        options = self.moves(b, w)
        if options:
            best = min(NEVER, *(self.white(b | p | f, w & ~f) + 1 for p, f in options))
        else:
            best = self.white(b, w) if self.moves(w, b) else NEVER
        self.turns_of[b, w] = best
        return best

    def white(self, b: int, w: int) -> int:
        if not w:
            return 0
        if w & self.board.corner:
            return NEVER
        options = self.moves(w, b)
        if not options:
            return self.black(b, w) if self.moves(b, w) else NEVER
        if any(p & self.board.corner for p, _ in options):
            return NEVER
        worst = 0
        for p, f in options:
            worst = max(worst, self.black(b & ~f, w | p | f))
            if worst >= NEVER:
                break
        return worst

    def judged(self, b, w):
        return [(p, f, self.white(b | p | f, w & ~f)) for p, f in self.moves(b, w)]

    def replies(self, b, w):
        """アプリの白: 全部黒にされない手、角、長く粘る手、多く返す手の順に選ぶ。同点は全部返す"""
        corner = self.board.corner
        found = []
        for p, f in self.moves(w, b):
            turns = self.black(b & ~f, w | p | f)
            found.append(((turns >= NEVER, bool(p & corner), turns, f.bit_count()), p, f))
        best = max(rank for rank, _, _ in found)
        return [(p, f) for rank, p, f in found if rank == best]

    def reply(self, b, w):
        """同点なら番号の小さいマス"""
        return self.replies(b, w)[0]

    def next_turns(self, b, w, app=""):
        """黒が打った後に、次に黒が打つ局面の一覧。None は白が残って終わり。
        app が空なら白の打ち返しを全部、"one" ならアプリが打つ1手、"ties" なら同点も含めて進める"""
        if not w:
            return []
        options = self.moves(w, b)
        if not options:
            return [(b, w)] if self.moves(b, w) else [None]
        found = []
        if app:
            options = self.replies(b, w)[: 1 if app == "one" else None]
        for p, f in options:
            x, y = b & ~f, w | p | f
            found += [(x, y)] if self.moves(x, y) else self.next_turns(x, y, app)
        return found

    # 読み: 1 全部黒にできる / -1 目で分かる負け / 0 まだ分からない
    def look_white(self, b, w, k, wide=0):
        if not w:
            return 1
        if self.board.stuck(w, b) if wide else w & self.board.corner:
            return -1
        key = (b, w, k)
        value = self.looks[wide].get(key)
        if value is None:
            options = self.moves(w, b)
            if not options:
                value = self.look_black(b, w, k, wide) if self.moves(b, w) else -1
            else:
                value = 1
                for p, f in options:
                    value = min(value, self.look_black(b & ~f, w | p | f, k, wide))
                    if value < 0:
                        break
            self.looks[wide][key] = value
        return value

    def look_black(self, b, w, k, wide=0):
        if self.board.stuck(w, b) if wide else w & self.board.corner:
            return -1
        options = self.moves(b, w)
        if not options:
            return self.look_white(b, w, k, wide) if self.moves(w, b) else -1
        if k == 0:
            return 0
        value = -1
        for p, f in options:
            value = max(value, self.look_white(b | p | f, w & ~f, k - 1, wide))
            if value > 0:
                break
        return value

    def needed(self, b, w):
        """この場面で、一目の手を使わずに外れを避けるのに要る読み"""
        judged = self.judged(b, w)
        wrong = [(b | p | f, w & ~f) for p, f, t in judged if t >= NEVER]
        right = [(b | p | f, w & ~f) for p, f, t in judged if t < NEVER]
        k = 0
        while wrong:
            k += 1
            if all(self.look_white(x, y, k - 1) < 0 for x, y in wrong):
                break
            if any(self.look_white(x, y, k - 1) > 0 for x, y in right):
                break
        return k

    def glance(self, b, w, p, f):
        x, y = b | p | f, w & ~f
        if not y:
            return (0, 99, 0)
        options = self.moves(y, x)
        if not options and not self.moves(x, y):
            return (-2, 0, 0)  # 白が残って終わる
        return (-any(q & self.board.corner for q, _ in options), -len(options), f.bit_count())


# 一目の手の見方: 角・白の打てる所・返す数の順に見る / 返す数は見ない / 白の打てる所だけを見る
GLANCES = {"all": slice(0, 3), "no_flips": slice(0, 2), "mobility": slice(1, 2)}


def depth_of(solver: Solver, b0, w0, wide=0, view="all", app="", cap=12):
    """読み depth。wide=1 は角のほかの二度と返らない白も目で分かる負けとし、app は白の打ち返しをアプリが選ぶ手に限る"""
    for k in range(1, cap + 1):
        memo = {}

        def solves(b, w):
            if (b, w) in memo:
                return memo[b, w]
            options = [(solver.look_white(b | p | f, w & ~f, k - 1, wide), p, f, t) for p, f, t in solver.judged(b, w)]
            top = max(o[0] for o in options)
            options = [o for o in options if o[0] == top]
            if top < 1:
                ranks = [solver.glance(b, w, p, f)[GLANCES[view]] for _, p, f, _ in options]
                options = [o for o, r in zip(options, ranks) if r == max(ranks)]
            memo[b, w] = all(
                t < NEVER and all(solves(*s) for s in solver.next_turns(b | p | f, w & ~f, app)) for _, p, f, t in options
            )
            return memo[b, w]

        if solves(b0, w0):
            return k
    return cap + 1


def fewest(solver: Solver, b0, w0, kind: str, app=False) -> int:
    memo = {}

    def black(b, w):
        if (b, w) not in memo:
            memo[b, w] = min(white(b | p | f, w & ~f) for p, f, t in solver.judged(b, w) if t < NEVER)
        return memo[b, w]

    def white(b, w):
        if not w:
            return 0
        options = solver.moves(w, b)
        if not options:
            return black(b, w)
        after = [(b & ~f, w | p | f) for p, f in options]
        count = 1
        if kind != "replies" and len(options) < 2:
            count = 0
        elif kind == "splits":
            answers = [{p for p, _, t in solver.judged(*s) if t < NEVER} for s in after if solver.moves(*s)]
            count = 1 if answers and not set.intersection(*answers) else 0
        if app:
            p, f = solver.reply(b, w)
            after = [(b & ~f, w | p | f)]
        return count + max(black(*s) if solver.moves(*s) else white(*s) for s in after)

    return black(b0, w0)


def success(solver: Solver, b0, w0, rank) -> float:
    """rank が最大の手を、同点なら同じ確率で選び続けて解ける割合（白はいちばん困る手を選ぶ）"""
    memo = {}

    def rate(b, w):
        if (b, w) not in memo:
            options = [(rank(b, w, p, f), p, f, t) for p, f, t in solver.judged(b, w)]
            top = max(o[0] for o in options)
            options = [o for o in options if o[0] == top]
            total = 0.0
            for _, p, f, t in options:
                if t < NEVER:
                    total += min([1.0] + [rate(*s) for s in solver.next_turns(b | p | f, w & ~f)])
            memo[b, w] = total / len(options)
        return memo[b, w]

    return rate(b0, w0)


def analyze(solver: Solver, b, w) -> dict:
    corner = solver.board.corner
    top = solver.judged(b, w)
    row = {
        "turns": solver.black(b, w),
        "empty": (solver.board.full & ~(b | w)).bit_count(),
        "whites": w.bit_count(),
        "choices": len(top),
        "right": sum(t < NEVER for *_, t in top),
        "depth": depth_of(solver, b, w),
        "replies": fewest(solver, b, w, "replies"),
        "forks": fewest(solver, b, w, "forks"),
        "splits": fewest(solver, b, w, "splits"),
        "random": success(solver, b, w, lambda *_: 0),
        "most": success(solver, b, w, lambda b, w, p, f: f.bit_count()),
        "corner": success(solver, b, w, lambda b, w, p, f: (bool(p & corner), f.bit_count())),
        "fewest": success(solver, b, w, lambda b, w, p, f: solver.glance(b, w, p, f)[1]),
        "glance": success(solver, b, w, solver.glance),
    }
    memo = {}

    def full(b, w):
        if (b, w) not in memo:
            memo[b, w] = max(
                [solver.needed(b, w)]
                + [full(*s) for p, f, t in solver.judged(b, w) if t < NEVER for s in solver.next_turns(b | p | f, w & ~f)]
            )
        return memo[b, w]

    row["full"] = full(b, w)
    # 正しい手（最短、同点は番号の小さいマス）とアプリの白で進めた1本の手順で測る2つ（記録だけ。調べる順で少し変わる）
    # read: 外れを避けるのに読む局面の数がいちばん多い場面の、その数。single: 選べる手が1つだけの黒番の数
    line = single = read = 0
    while True:
        solver.looks[0].clear()
        solver.needed(b, w)
        read = max(read, len(solver.looks[0]))
        options = solver.judged(b, w)
        line += 1
        single += len(options) == 1
        p, f, _ = min(options, key=lambda o: (o[2], o[0]))
        after = solver.next_turns(b | p | f, w & ~f, "one")
        if not after:
            break
        b, w = after[0]
    row["line"], row["single"], row["read"] = line, single, read
    return row


# ---- 作り方 ----


def top_by(options, key):
    values = [key(o) for o in options]
    best = max(values)
    return [o for o, v in zip(options, values) if v == best]


def play_any(board, me, other, options):
    return options


def play_most(board, me, other, options):
    return top_by(options, lambda o: o[1].bit_count())


def play_least(board, me, other, options):
    return top_by(options, lambda o: -o[1].bit_count())


def play_tight(board, me, other, options):
    return top_by(options, lambda o: -len(board.moves(other & ~o[1], me | o[0] | o[1])))


def play_off_corner(board, me, other, options):
    return [o for o in options if not o[0] & board.corner] or options


# 名前: 黒の打ち方と割合、白の打ち方と割合（残りの割合は乱数）
STYLES = {
    "乱数": (play_any, 0, play_any, 0),
    "黒が半分は多く返す": (play_most, 0.5, play_any, 0),
    "黒が白の打つ所を減らす": (play_tight, 0.7, play_any, 0),
    "黒が減らし、白が角を避ける": (play_tight, 0.7, play_off_corner, 0.9),
    "黒が減らし、白が少なく返す": (play_tight, 0.7, play_least, 0.7),
    "黒が多く返し、白が角を避ける": (play_most, 0.7, play_off_corner, 0.9),
}
STYLE_NAMES = list(STYLES)


def start(board: Board):
    n, h = board.n, board.n // 2
    return 1 << (h - 1) * n + h | 1 << h * n + h - 1, 1 << (h - 1) * n + h - 1 | 1 << h * n + h


def play(board: Board, seed: str, style: str) -> list[tuple[int, int]]:
    """1局を打ち、黒番の局面を返す"""
    black_way, black_rate, white_way, white_rate = STYLES[style]
    random = Random(seed)
    b, w = start(board)
    black, passes, seen = True, 0, []
    while passes < 2 and b and w:
        me, other = (b, w) if black else (w, b)
        options = board.moves(me, other)
        if not options:
            passes, black = passes + 1, not black
            continue
        passes = 0
        if black:
            seen.append((b, w))
        way, rate = (black_way, black_rate) if black else (white_way, white_rate)
        if random.random() < rate:
            options = way(board, me, other, options)
        p, f = random.choice(options)
        me, other = me | p | f, other & ~f
        b, w = (me, other) if black else (other, me)
        black = not black
    return seen


def transforms(n, cells):
    """回転と反転の8通り"""
    for flip in (False, True):
        for turn in range(4):
            out = 0
            rest = cells
            while rest:
                bit = rest & -rest
                rest ^= bit
                y, x = divmod(bit.bit_length() - 1, n)
                if flip:
                    x = n - 1 - x
                for _ in range(turn):
                    y, x = x, n - 1 - y
                out |= 1 << y * n + x
            yield out


def normal(n, b, w):
    return min(zip(transforms(n, b), transforms(n, w)))


def text(n, b, w):
    return "/".join("".join("B" if b >> y * n + x & 1 else "W" if w >> y * n + x & 1 else "." for x in range(n)) for y in range(n))


def parse(board_text):
    cells = board_text.replace("/", "")
    return (sum(1 << i for i, c in enumerate(cells) if c == color) for color in "BW")


def usable(solver, b, w):
    """問題として見るか: 黒が必ず全部黒にでき、2手以上かかり、どこかに外れの手がある"""
    turns = solver.black(b, w)
    return 2 <= turns < NEVER


def problems(board: Board, games, max_empty, tally, limit=NODE_LIMIT):
    """対局の終盤から、問題になる局面を拾う。games は (seed, 打ち方) の並び"""
    for seed, style in games:
        tally["games"] += 1
        for b, w in reversed(play(board, seed, style)):
            if (board.full & ~(b | w)).bit_count() > max_empty:
                break
            if w & board.corner:
                continue
            tally["positions"] += 1
            solver = Solver(board, limit)
            try:
                if not usable(solver, b, w):
                    continue
                row = analyze(solver, b, w)
            except Overrun:
                tally["overrun"] += 1
                continue
            if row["full"] == 0:
                continue
            row["level"] = settle(solver, b, w, row)
            row |= {"seed": seed, "style": style, "nodes": solver.nodes, "board": text(board.n, b, w)}
            yield row, solver, b, w


def unique(rows):
    """向きを変えて同じになる問題を1つにする"""
    seen = {}
    for row in rows:
        n = row["board"].count("/") + 1
        seen.setdefault((n, normal(n, *parse(row["board"]))), row)
    return list(seen.values())


# ---- レベル ----

# most は、いちばん多く返す手を選び続けて解ける割合の上限。luck は、置ける所から乱数で選び続けて解ける割合の上限
LEVELS = {
    1: {"empty": (3, 6), "turns": (2, 3), "depth": (1, 1), "replies": (0, 0), "most": None, "luck": 1},
    2: {"empty": (4, 8), "turns": (3, 5), "depth": (1, 1), "replies": (0, 1), "most": 0, "luck": 0.25},
    3: {"empty": (6, 10), "turns": (4, 7), "depth": (2, 2), "replies": (0, 9), "most": 0, "luck": 0.1},
    4: {"empty": (6, 10), "turns": (4, 7), "depth": (3, 3), "replies": (1, 9), "most": 0, "luck": 0.03},
    5: {"empty": (6, 10), "turns": (4, 7), "depth": (4, 5), "replies": (1, 9), "most": 0, "luck": 0.01, "splits": 1},
}
SIZE = 6
MAX_EMPTY = 10


def level_of(row):
    """基準表だけで見たレベル。どこにも入らなければ 0"""
    for level, rule in LEVELS.items():
        inside = all(rule[k][0] <= row[k] <= rule[k][1] for k in ("empty", "turns", "depth", "replies"))
        if not inside or (rule["most"] is not None and row["most"] > rule["most"]):
            continue
        if row["random"] > rule["luck"]:
            continue
        if row["splits"] < rule.get("splits", 0) or row["choices"] < (2 if level == 1 else 3):
            continue
        return level
    return 0


# 数え方を変えた読み。1つでも別のレベルになる問題は、レベルを決めない
RECOUNTS = ({"view": "no_flips"}, {"wide": 1}, {"app": "ties"})
UNSETTLED = -1


def settle(solver, b, w, row):
    level = level_of(row)
    if level and any(level_of(row | {"depth": depth_of(solver, b, w, **ways)}) != level for ways in RECOUNTS):
        return UNSETTLED
    return level


def final(row):
    return row["level"]


# ---- 出力の道具 ----


def spread(values, points=(0.1, 0.5, 0.9)):
    values = sorted(values)
    if not values:
        return "-"
    return "/".join(f"{values[int((len(values) - 1) * p)]:g}" for p in points)


def share(rows, test):
    return f"{100 * sum(map(test, rows)) / len(rows):.0f}%" if rows else "-"


def ranks(values):
    order = sorted(range(len(values)), key=values.__getitem__)
    out, i = [0.0] * len(values), 0
    while i < len(order):
        j = i
        while j < len(order) and values[order[j]] == values[order[i]]:
            j += 1
        for k in range(i, j):
            out[order[k]] = (i + j - 1) / 2
        i = j
    return out


def correlation(left, right):
    if len(left) < 3:
        return 0.0
    left, right = ranks(left), ranks(right)
    a, b = statistics.mean(left), statistics.mean(right)
    top = sum((x - a) * (y - b) for x, y in zip(left, right))
    bottom = (sum((x - a) ** 2 for x in left) * sum((y - b) ** 2 for y in right)) ** 0.5
    return top / bottom if bottom else 0.0


# ---- 待ったで試す人 ----


def trial(solver: Solver, b0, w0, random: Random, glance: bool, cap=300):
    """1手打っては白の打ち返しを見て、目で分かる負けになったら待ったで戻し、まだ試していない手を打つ人。
    (石を置いた回数, 待ったの回数, はずれの手を打った回数)。glance なら一目の手の順に、でなければ乱数の順に試す"""
    placed = undone = missed = 0

    def go(b, w, alive) -> bool:
        nonlocal placed, undone, missed
        options = solver.judged(b, w)
        random.shuffle(options)
        if glance:
            options.sort(key=lambda o: solver.glance(b, w, o[0], o[1]), reverse=True)
        for p, f, t in options:
            placed += 1
            missed += alive and t >= NEVER
            if placed >= cap:
                return True
            after = solver.next_turns(b | p | f, w & ~f, "one")
            if not after:
                return True
            if after[0] is not None and not after[0][1] & solver.board.corner and go(*after[0], alive and t < NEVER):
                return True
            undone += 1
        return False

    go(b0, w0, True)
    return placed, undone, missed


# ---- 対局から拾わない作り方 ----


def unplay(board: Board, random: Random, me, other):
    """直前に me が打った1手を戻した局面を1つ、乱数で作る。作れなければ None"""
    cells = [1 << i for i in range(board.n**2) if me >> i & 1]
    bit = random.choice(cells)
    flipped = 0
    for ray in board.rays[bit.bit_length() - 1]:
        run = 0
        while run < len(ray) and me & ray[run]:
            run += 1
        if run > 1 and random.random() < 0.6:
            flipped |= sum(ray[: 1 + int(random.random() * (run - 1))])
    me, other = me & ~bit & ~flipped, other | flipped
    return (me, other) if flipped and (bit, flipped) in board.moves(me, other) else None


def retro(board: Board, seed: str, max_empty: int):
    """全部黒の盤から1手ずつ逆にたどり、黒が必ず勝てる黒番の局面を返す"""
    random = Random(seed)
    b, w = board.full, 0
    for _ in range(int(random.random() * 4)):
        b &= ~(1 << int(random.random() * board.n**2))
    solver = Solver(board)
    while True:
        for _ in range(40):
            before = unplay(board, random, b, w)
            if before and not before[1] & board.corner:
                break
        else:
            return
        b, w = before
        yield b, w
        if (board.full & ~(b | w)).bit_count() >= max_empty:
            return
        # 白の1手を戻す。白が休みになる局面なら、戻さずに黒が続けて打ったことにもできる
        quiet = not board.moves(w, b)
        for _ in range(40):
            if quiet and random.random() < 0.3:
                break
            before = unplay(board, random, w, b)
            if before:
                try:
                    if solver.white(before[1], before[0]) < NEVER:
                        w, b = before
                        break
                except Overrun:
                    return
        else:
            if not quiet:
                return


def joined(board: Board, b, w):
    """実際の対局なら必ず成り立つ2つ: 中央の4マスが埋まり、石が全部つながっている"""
    full = b | w
    centre = sum(start(board))
    if centre & ~full:
        return False
    reached = frontier = centre
    while frontier:
        bit = frontier & -frontier
        frontier ^= bit
        fresh = board.near[bit.bit_length() - 1] & full & ~reached
        reached |= fresh
        frontier |= fresh
    return reached == full


def nudge(board: Board, random: Random, b, w):
    """1〜3マスの石の色を替える・取る・足す"""
    for _ in range(1 + int(random.random() * 3)):
        bit = 1 << int(random.random() * board.n**2)
        state = random.choice("BW.")
        b, w = b & ~bit, w & ~bit
        if state == "B":
            b |= bit
        elif state == "W":
            w |= bit
    return b, w


def climb(board: Board, seed: str, b, w, steps, max_empty):
    """拾った問題の石を少しずつ替え、白の打ち返しと読みが増える方へ進める。採った局面を返す"""
    random = Random(seed)

    def score(b, w):
        solver = Solver(board)
        if w & board.corner or not w or (board.full & ~(b | w)).bit_count() > max_empty or not joined(board, b, w):
            return None
        try:
            if not usable(solver, b, w):
                return None
            return (min(1, fewest(solver, b, w, "splits")), min(1, fewest(solver, b, w, "replies")), min(5, depth_of(solver, b, w)))
        except Overrun:
            return None

    best = score(b, w)
    for _ in range(steps):
        x, y = nudge(board, random, b, w)
        value = score(x, y)
        if value and best and value >= best:
            if value > best:
                yield x, y
            best, b, w = value, x, y


# ---- 実行の単位 ----


def collect(job):
    """(盤の大きさ, 打ち方, 始めの番号, 終わりの番号, 空きマスの上限, 穴)"""
    n, style, first, last, max_empty, holes = job
    began, tally = time.process_time(), Counter()
    board = Board(n, holes) if holes else BOARDS[n]
    games = ((f"{n}:{style}:{i}", style) for i in range(first, last))
    rows = [row for row, *_ in problems(board, games, max_empty, tally)]
    tally["seconds"] = time.process_time() - began
    return rows, tally


def sample(pool, n, games, max_empty, styles=STYLE_NAMES, holes=0):
    step = max(1, games // 8)
    jobs = [(n, s, i, min(games, i + step), max_empty, holes) for s in styles for i in range(0, games, step)]
    rows, tally = [], Counter()
    for got, counted in pool.imap(collect, jobs):
        rows += got
        tally.update(counted)
    return unique(rows), tally


def backward(job):
    first, last = job
    began, rows, board = time.process_time(), [], BOARDS[SIZE]
    for i in range(first, last):
        for b, w in retro(board, f"retro:{i}", MAX_EMPTY):
            solver = Solver(board)
            try:
                if usable(solver, b, w):
                    row = analyze(solver, b, w)
                    if row["full"]:
                        rows.append(row | {"level": settle(solver, b, w, row), "board": text(SIZE, b, w), "joined": joined(board, b, w)})
            except Overrun:
                pass
    return rows, time.process_time() - began


def changed(job):
    i, board_text = job
    began, rows, board = time.process_time(), [], BOARDS[SIZE]
    for b, w in climb(board, f"climb:{i}", *parse(board_text), 120, MAX_EMPTY):
        solver = Solver(board)
        row = analyze(solver, b, w)
        if row["full"]:
            rows.append(row | {"level": settle(solver, b, w, row), "board": text(SIZE, b, w), "joined": True})
    return rows, time.process_time() - began


def variants(board_text):
    """数え方を変えた特徴"""
    solver = Solver(BOARDS[SIZE])
    b, w = parse(board_text)
    memo = {}

    def easiest(b, w):
        if (b, w) not in memo:
            after = [
                max([0] + [easiest(*s) for s in solver.next_turns(b | p | f, w & ~f)])
                for p, f, t in solver.judged(b, w)
                if t < NEVER
            ]
            memo[b, w] = max(solver.needed(b, w), min(after))
        return memo[b, w]

    return {
        "no_flips": depth_of(solver, b, w, view="no_flips"),
        "mobility": depth_of(solver, b, w, view="mobility"),
        "both": depth_of(solver, b, w, view="no_flips", wide=1),
        "wide": depth_of(solver, b, w, wide=1),
        "app": depth_of(solver, b, w, app="ties"),
        "easiest": easiest(b, w),
        "app_replies": fewest(solver, b, w, "replies", True),
        "app_forks": fewest(solver, b, w, "forks", True),
        "app_splits": fewest(solver, b, w, "splits", True),
    }


def trials(job):
    seed, board_text, turns = job
    solver = Solver(BOARDS[SIZE])
    b, w = parse(board_text)
    out = {}
    for name, glance in (("乱数の順", False), ("一目の手の順", True)):
        runs = [trial(solver, b, w, Random(f"{seed}:{j}"), glance) for j in range(5)]
        out[name] = [(placed, undone, missed, placed / turns) for placed, undone, missed in runs]
    return out


# ---- 計測 ----


def print_counts(name, rows, seconds):
    levels = Counter(map(final, rows))
    per = " ".join(f"L{k} {levels[k]}({60 * levels[k] / seconds:.0f})" for k in range(1, 6))
    print(
        f"{name}: 問題 {len(rows)} / {seconds:.0f}秒 | 白が必ず打つ {share(rows, lambda r: r['replies'] > 0)}"
        f" 選べる {share(rows, lambda r: r['forks'] > 0)} 答えが変わる {share(rows, lambda r: r['splits'] > 0)}"
        f" | 読み3以上 {share(rows, lambda r: r['depth'] > 2)} | 件数(1コア1分あたり) {per}"
    )


def methods(pool):
    print("6×6、空き10以下。白が必ず打つ = 黒がどう進めても白に1回は打たれる")
    every = []
    for style in STYLE_NAMES:
        rows, tally = sample(pool, SIZE, 4000, MAX_EMPTY, [style])
        every += rows
        print_counts(f"対局から拾う・{style}（{tally['games']}局）", rows, tally["seconds"])
    old = [r for r in every if r["style"] == "乱数" and r["empty"] <= 8 and r["right"] == 1 and r["turns"] <= 5 and r["choices"] >= 3]
    print(f"  見本と同じ条件（乱数・空き8以下・5手以下・正解の1手目が1つ）{len(old)}問: 白が打たない {share(old, lambda r: r['replies'] == 0)}")
    got = pool.map(backward, [(i, i + 500) for i in range(0, 4000, 500)])
    rows = unique([r for x in got for r in x[0]])
    print_counts("全部黒から逆にたどる（4000回）", rows, sum(x[1] for x in got))
    print(f"  中央が埋まり石がつながる {share(rows, lambda r: r['joined'])}")
    seeds = [r["board"] for r in every if r["depth"] >= 2][:160]
    got = pool.map(changed, list(enumerate(seeds)), 4)
    rows = unique([r for x in got for r in x[0]])
    print_counts("拾った160問の石を少しずつ替える（元を拾う時間は含まない）", rows, sum(x[1] for x in got))


def sizes(pool):
    for n, games, styles in ((4, 4000, STYLE_NAMES), (6, 500, STYLE_NAMES[2:5]), (8, 4000, STYLE_NAMES[2:5]), (10, 2500, STYLE_NAMES[2:5])):
        rows, tally = sample(pool, n, games, 12, styles)
        levels = Counter(map(final, rows))
        print(f"{n}×{n}: {tally['games']}局 {tally['seconds']:.0f}秒 問題 {len(rows)} 打ち切り {tally['overrun']} レベル {[levels[k] for k in range(1, 6)]}")
        for low, high in ((3, 6), (7, 8), (9, 10), (11, 12)):
            part = [r for r in rows if low <= r["empty"] <= high]
            if len(part) < 10:
                print(f"   空き{low}-{high}: {len(part)}問だけ")
                continue
            print(
                f"   空き{low}-{high} {len(part)}問: "
                + " ".join(f"{k} {spread([r[k] for r in part])}" for k in ("depth", "full", "read", "turns", "choices", "whites"))
                + f" 白が必ず打つ {share(part, lambda r: r['replies'] > 0)} 選べる {share(part, lambda r: r['forks'] > 0)} 答えが変わる {share(part, lambda r: r['splits'] > 0)} 読み4以上 {share(part, lambda r: r['depth'] > 3)}"
            )
        for level in (range(1, 6) if n in (6, 8) else ()):
            part = [r for r in rows if final(r) == level]
            print(f"   L{level} {len(part)}問: " + " ".join(f"{k} {spread([r[k] for r in part])}" for k in ("read", "full", "turns", "empty", "whites")))


def plan_table():
    def by_full(r):
        return {1: 1, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 5}.get(r["full"], 0)

    def by_turns(r):
        return 0 if r["right"] != 1 else {2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 5}.get(r["turns"], 0)

    def by_reply(r):
        if r["forks"]:
            return 5
        return {0: 1 if r["turns"] < 4 else 2, 1: 3}.get(r["replies"], 4)

    def by_depth(r):
        if r["depth"] == 1:
            return 1 if r["most"] > 0 else 2
        return {2: 3, 3: 4, 4: 5, 5: 5}.get(r["depth"], 0)

    def by_entrance(r):
        rate = r["right"] / r["choices"]
        return next(level for level, floor in ((1, 0.5), (2, 1 / 3), (3, 0.25), (4, 0.17), (5, 0)) if rate >= floor)

    depths = [{"depth": v} for v in ("no_flips", "wide", "app", "mobility", "both")]
    return {
        "A 何手先まで読めば外れが全部分かるか": (by_full, [{"full": "easiest"}]),
        "B 手数（正解の1手目が1つ。見本の条件）": (by_turns, []),
        "C 白の打ち返しの種類": (by_reply, [{"replies": "app_replies", "forks": "app_forks"}]),
        "D 正しい1手目の少なさ": (by_entrance, []),
        "E 一目の手がどこまで当たるか": (by_depth, depths),
        "F E と白の打ち返し": (level_of, depths + [{"splits": "app_splits"}]),
        "F' F のうち、数え方を変えてもレベルが同じ問題だけ（採る案）": (final, depths[3:] + [{"splits": "app_splits"}]),
    }


def above(low, high):
    """上のレベルの値のほうが大きい割合（同じなら半分）"""
    if not low or not high:
        return 0.0
    low, high = low[:400], high[:400]
    return sum((a < b) + (a == b) / 2 for a in low for b in high) / len(low) / len(high)


def plans(pool):
    rows, tally = sample(pool, SIZE, 4000, MAX_EMPTY)
    print(f"6×6、{tally['games']}局から {len(rows)}問、{tally['seconds']:.0f}秒")
    # 採る案の問題は全部、ほかは約1500問を調べる
    part = [r for i, r in enumerate(rows) if final(r) > 0 or i % max(1, len(rows) // 1500) == 0]
    for row, extra in zip(part, pool.map(variants, [r["board"] for r in part], 20)):
        row["variants"] = extra
    for name, (rule, swaps) in plan_table().items():
        by = defaultdict(list)
        for r in rows:
            by[rule(r)].append(r)
        ranked = [(k, r) for k in range(1, 6) for r in by[k]]
        print(f"{name}")
        print("   件数 " + " ".join(f"L{k} {len(by[k])}" for k in range(1, 6)) + f" 範囲外 {len(by[0])}")
        print("   一目の手だけで解ける " + " ".join(share(by[k], lambda r: r["glance"] == 1) for k in range(1, 6)))
        print("   白が必ず打つ " + " ".join(share(by[k], lambda r: r["replies"] > 0) for k in range(1, 6)))
        print("   いちばん重い場面で読む局面 " + " ".join(spread([r["read"] for r in by[k]]) for k in range(1, 6)))
        print("   乱数で解ける割合の中央値 " + " ".join(f"{100 * statistics.median([r['random'] for r in by[k]] or [0]):.1f}%" for k in range(1, 6)))
        print(
            "   隣より読む局面が多い "
            + " ".join(f"{above([r['read'] for r in by[k]], [r['read'] for r in by[k + 1]]):.2f}" for k in range(1, 5))
            + " | 手数5・空き8-9にそろえると "
            + " ".join(
                f"{above(*[[r['read'] for r in by[j] if r['turns'] == 5 and 8 <= r['empty'] <= 9] for j in (k, k + 1)]):.2f}"
                for k in range(3, 5)
            )
            + f" | レベルと手数の相関 {correlation([k for k, _ in ranked], [r['turns'] for _, r in ranked]):.2f}"
            f" 空き {correlation([k for k, _ in ranked], [r['empty'] for _, r in ranked]):.2f}"
        )
        for swap in swaps:
            moved = []
            for k in range(1, 6):
                new = [(level_of if rule is final else rule)(r | {a: r["variants"][v] for a, v in swap.items()}) for r in by[k] if "variants" in r]
                moved.append(f"{share(new, lambda x: x != k)}({share(new, lambda x: x and abs(x - k) > 1)}/{len(new)})")
            print(f"   数え方 {list(swap.values())}: 変わる（うち2段以上/調べた数） " + " ".join(moved))
    heads = ("depth", "replies", "forks", "splits", "turns", "empty", "whites", "choices", "read")
    print("順位相関（全問） " + " ".join(heads))
    for a in heads:
        print(f"   {a:8}" + " ".join(f"{correlation([r[a] for r in rows], [r[b] for r in rows]):6.2f}" for b in heads))
    # ルールの要素を足す案: 石を置けないマスを、中央から外れた所に点対称に2つ置く
    for holes in ((1, 2), (1, 1), (0, 2)):
        i = holes[0] * SIZE + holes[1]
        mask = 1 << i | 1 << SIZE * SIZE - 1 - i
        got, counted = sample(pool, SIZE, 1000, MAX_EMPTY, STYLE_NAMES[2:5], mask)
        base = [r for r in rows if r["style"] in STYLE_NAMES[2:5]]
        for name, x in ((f"G 置けないマス2つ（上から{holes[0] + 1}、左から{holes[1] + 1} とその点対称）", got), ("  無し・同じ打ち方", base)):
            print(f"{name}: {len(x)}問 読み {spread([r['depth'] for r in x])} 読み4以上 {share(x, lambda r: r['depth'] > 3)} 白が必ず打つ {share(x, lambda r: r['replies'] > 0)} 答えが変わる {share(x, lambda r: r['splits'] > 0)}")


def distance(n, first, second):
    """向きを変えて重ねたとき、違うマスの最少の数"""
    b, w = first
    return min(((x ^ b) | (y ^ w)).bit_count() for x, y in zip(transforms(n, second[0]), transforms(n, second[1])))


REPLIED = {1: 0, 2: 0.25, 3: 0.5, 4: 1, 5: 1}  # 白が必ず打つ問題の割合
NEAR = 3  # 違うマスがこの数以下なら近い問題とみなす


def pick(rows, target):
    """問題集への採り方: 1局からレベルごとに1問まで、向きを変えて同じ問題と近い問題は除く"""
    chosen, dropped, used, kinds = defaultdict(list), Counter(), set(), Counter()
    for row in rows:
        level = final(row)
        if level < 1:
            continue
        replied = row["replies"] > 0
        replied_target = round(target * REPLIED[level])
        if kinds[level, replied] >= (replied_target if replied else target - replied_target):
            continue
        cells = tuple(parse(row["board"]))
        if (row["seed"], level) in used:
            dropped["同じ対局"] += 1
            continue
        gaps = min([99] + [distance(SIZE, cells, other) for other, _ in chosen[level]])
        if gaps <= NEAR:
            dropped["同じ" if gaps == 0 else "近い"] += 1
            continue
        used.add((row["seed"], level))
        kinds[level, replied] += 1
        chosen[level].append((cells, row))
    return {k: [r for _, r in v] for k, v in chosen.items()}, dropped


def levels(pool):
    rows, tally = sample(pool, SIZE, 12000, MAX_EMPTY)
    print(f"6×6、{tally['games']}局、局面 {tally['positions']}、問題 {len(rows)}、{tally['seconds']:.0f}秒（1コア換算）、打ち切り {tally['overrun']}")
    counts = Counter(map(final, rows))
    print("レベルに入った数（1コア1分あたり） " + " ".join(f"L{k} {counts[k]}({60 * counts[k] / tally['seconds']:.0f})" for k in range(1, 6)))
    outside = [r for r in rows if not final(r)]
    print(f"数え方でレベルが変わるので決めない {counts[UNSETTLED]}: 元のレベル {sorted(Counter(level_of(r) for r in rows if final(r) < 0).items())}")
    print(f"範囲外 {len(outside)}: 読み6以上 {sum(r['depth'] > 5 for r in outside)}、読み3以上で白が打たない {sum(r['depth'] > 2 and not r['replies'] for r in outside)}")
    silent = [r for r in outside if r["depth"] > 2 and not r["replies"]]
    print(f"   読み3以上で白が打たない問題の 読む局面 {spread([r['read'] for r in silent])} 乱数で解ける中央値 {100 * statistics.median([r['random'] for r in silent]):.1f}%")
    by, dropped = pick(rows, 500)
    print("500問ずつを目標に採った数 " + " ".join(f"L{k} {len(by.get(k, []))}" for k in range(1, 6)), dict(dropped))
    for key in ("depth", "replies", "forks", "splits", "full", "read", "turns", "empty", "whites", "choices", "right", "line"):
        print(f"{key:8} " + " | ".join(f"{spread([r[key] for r in by[k]])} ({min(r[key] for r in by[k])}-{max(r[key] for r in by[k])})" for k in range(1, 6)))
    print("選べる手が1つだけの黒番 " + " ".join(f"{100 * sum(r['single'] for r in by[k]) / sum(r['line'] for r in by[k]):.0f}%" for k in range(1, 6)))
    print("白が打たずに終わる進め方がある " + " ".join(share(by[k], lambda r: not r["replies"]) for k in range(1, 6)))
    print("白が2か所以上から選べる " + " ".join(share(by[k], lambda r: r["forks"] > 0) for k in range(1, 6)))
    print("作り方 " + " / ".join(f"{s} " + " ".join(share(by[k], lambda r: r["style"] == s) for k in range(1, 6)) for s in STYLE_NAMES))
    print("素朴な解き方で必ず解ける割合 と、同点を乱数で選んで解ける割合の平均")
    for key, name in (("random", "乱数"), ("most", "多く返す"), ("corner", "角、次に多く返す"), ("fewest", "白の打てる所が最少"), ("glance", "一目の手")):
        print(f"   {name}: " + " ".join(f"{share(by[k], lambda r: r[key] == 1)}/{100 * statistics.mean(r[key] for r in by[k]):.1f}%" for k in range(1, 6)))
    for key in ("empty", "turns"):
        for value in range(4, 11):
            part = {k: [r["read"] for r in by[k] if r[key] == value] for k in range(1, 6)}
            if sum(len(v) >= 10 for v in part.values()) > 1:
                print(f"   {key}={value} 読む局面: " + " ".join(f"L{k} {spread(v)}({len(v)})" for k, v in part.items() if len(v) >= 10))
    for k in range(1, 6):
        x = by[k]
        print(
            f"   L{k} の中の相関 読む局面と手数 {correlation([r['read'] for r in x], [r['turns'] for r in x]):.2f}"
            f" 読みと手数 {correlation([r['depth'] for r in x], [r['turns'] for r in x]):.2f} 読みが手数-1以上 {share(x, lambda r: r['depth'] >= r['turns'] - 1)}"
        )
    print("待ったで試す人（各レベル120問×5回。石を置いた回数 / 待った / はずれの手 / 置いた回数÷手数、300で打ち切り）")
    for k in range(1, 6):
        got = pool.map(trials, [(f"trial:{k}:{i}", r["board"], r["turns"]) for i, r in enumerate(by[k][:120])], 5)
        for name in ("乱数の順", "一目の手の順"):
            runs = [t for g in got for t in g[name]]
            print(f"   L{k} {name}: " + " / ".join(spread([round(t[i], 1) for t in runs]) for i in range(4)) + f" はずれ0回 {share(runs, lambda t: t[2] == 0)}")
    turned = 0
    for k in range(1, 6):
        for r in by[k][:30]:
            b, w = parse(r["board"])
            for x, y in list(zip(transforms(SIZE, b), transforms(SIZE, w)))[1:]:
                solver = Solver(BOARDS[SIZE])
                turned += settle(solver, x, y, analyze(solver, x, y)) != k
    print(f"150問を7通りに回転・反転して、レベルが変わった数 {turned}")
    for k in range(1, 6):
        x = sorted(by[k], key=lambda r: r["read"])
        for name, r in (("弱い", x[0]), ("代表", x[len(x) // 2]), ("強い", x[-1])):
            print(f"L{k} {name} {r['board']} " + " ".join(f"{key}={r[key]:g}" for key in ("turns", "empty", "depth", "replies", "splits", "read", "choices", "right", "random")))


def can_win(board: Board, b, w, black, memo, tally):
    """全部黒にできるかだけを返す（手数を数えない）。tally[0] に、展開した局面の数"""
    if not w:
        return True
    if w & board.corner:
        return False
    key = (b, w, black)
    if key not in memo:
        tally[0] += 1
        options = board.moves(b, w) if black else board.moves(w, b)
        if not options:
            other = board.moves(w, b) if black else board.moves(b, w)
            memo[key] = bool(other) and can_win(board, b, w, not black, memo, tally)
        elif black:
            memo[key] = any(can_win(board, b | p | f, w & ~f, False, memo, tally) for p, f in options)
        else:
            memo[key] = all(can_win(board, b & ~f, w | p | f, True, memo, tally) for p, f in options)
    return memo[key]


def judge_cost(job):
    n, style, first, last, max_empty = job
    board, out = BOARDS[n], []
    for i in range(first, last):
        for b, w in reversed(play(board, f"judge:{n}:{style}:{i}", style)):
            empty = (board.full & ~(b | w)).bit_count()
            if empty > max_empty:
                break
            if w & board.corner:
                continue
            tally = [0]
            won = can_win(board, b, w, True, {}, tally)
            if not won:
                continue
            solver = Solver(board, 10**7)
            solver.black(b, w)
            # 1手打った直後の判定を、覚えたものなしで行うときの最も重い手
            worst = 0
            for p, f in board.moves(b, w):
                one = [0]
                can_win(board, b | p | f, w & ~f, False, {}, one)
                worst = max(worst, one[0])
            out.append((empty, tally[0], worst, solver.nodes, text(n, b, w)))
    return out


def judge(pool):
    for n, games in ((6, 600), (8, 2400)):
        jobs = [(n, s, i, i + games // 8, 12) for s in STYLE_NAMES[2:5] for i in range(0, games, games // 8)]
        found = [x for got in pool.imap_unordered(judge_cost, jobs) for x in got]
        by = defaultdict(list)
        for x in found:
            by[x[0]].append(x)
        print(f"{n}×{n} 全部黒にできる黒番の局面。できるかだけ / 1手打った後の最も重い手 / 手数まで（局面の数 50/90/99%・最大）")
        for empty in sorted(by):
            if len(by[empty]) >= 10:
                print(f"   空き{empty} {len(by[empty])}: " + " | ".join(spread([x[i] for x in by[empty]], (0.5, 0.9, 0.99, 1)) for i in (1, 2, 3)))


KEPT = ("board", "turns", "empty", "whites", "choices", "right", "depth", "replies", "forks", "splits", "most", "random", "read", "nodes")


def expected(pool):
    """打ち方を順に回しながら対局を作り、各レベル10問そろうまで採る"""
    board = BOARDS[SIZE]
    tally, rows, i = Counter(), [], 0
    while True:
        style = STYLE_NAMES[i % len(STYLE_NAMES)]
        rows += [row for row, *_ in problems(board, [(f"{SIZE}:{style}:{i}", style)], MAX_EMPTY, tally)]
        i += 1
        chosen, dropped = pick(rows, 10) if i % 100 == 0 else ({}, {})
        if len(chosen) == 5 and all(len(v) == 10 for v in chosen.values()):
            break
    data = {
        "note": "盤は行を / で区切り、B 黒・W 白・. 空き。黒番。games 局を順に作り、対局の終わりから前へたどって採った結果。nodes は手数を求めるときに調べた黒番の局面の数。",
        "random": "problem-seed.ts と同じ乱数。1手ごとに、打ち方を使うかの乱数1回と、手を選ぶ乱数1回を引く",
        "styles": {k: [v[0].__name__, v[1], v[2].__name__, v[3]] for k, v in STYLES.items()},
        "levels": LEVELS,
        "nodeLimit": NODE_LIMIT,
        "near": NEAR,
        "games": tally["games"],
        "positions": tally["positions"],
        "overrun": tally["overrun"],
        "problems": len(rows),
        "levelCounts": {str(k): v for k, v in sorted(Counter(map(final, rows)).items())},
        "dropped": dict(dropped),
        "chosen": {str(k): [{"seed": r["seed"]} | {key: r[key] for key in KEPT} for r in chosen[k]] for k in range(1, 6)},
    }
    path = Path(__file__).with_suffix("").with_suffix(".expected.json")
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(path, {k: data[k] for k in ("games", "positions", "overrun", "problems", "levelCounts", "dropped")})


if __name__ == "__main__":
    commands = {"methods": methods, "sizes": sizes, "plans": plans, "levels": levels, "judge": judge, "expected": expected}
    with Pool(WORKERS) as workers:
        for name in sys.argv[1:] or ["methods"]:
            started = time.time()
            commands[name](workers)
            print(f"[{name} {time.time() - started:.0f}秒]")
