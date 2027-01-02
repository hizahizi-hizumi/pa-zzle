"""ペグソリティアの難易度の分け方を比べ、1つに決めるための計測。標準ライブラリだけを使う。

  python3 peg_solitaire_difficulty.py boards     盤の形ごとに、読みの深さの出方を比べる
  python3 peg_solitaire_difficulty.py pegs       ペグの数ごとに、読みの深さの出方を比べる
  python3 peg_solitaire_difficulty.py plans      分け方の案を、同じ候補の集まりで比べる
  python3 peg_solitaire_difficulty.py supply     レベルとペグの数の組ごとに、採れる問題の数を数える
  python3 peg_solitaire_difficulty.py element    「自分では跳べないペグ」を足したときの出方
  python3 peg_solitaire_difficulty.py levels     採った基準表で小さな問題集を作り、検査を当てる
  python3 peg_solitaire_difficulty.py examples   外れる所が何手目かと、代表・境界の問題
  python3 peg_solitaire_difficulty.py assign     レベルごとに盤を変える割り当てと比べる
  python3 peg_solitaire_difficulty.py expected   移植の期待値を書き出す
  python3 peg_solitaire_difficulty.py verify     期待値の全問を、別の手順で測り直して比べる

言葉:
  負けが見える  跳べる手が1つも無いか、ペグのかたまりどうしが、ペグがいくら残っていても
                届き合わない並び（relaxed_apart）
  気づく深さ    1つにできない並びから、どう跳んでも負けが見えるまでの、最も長い跳ぶ回数
  自然な手      離れたペグ（周り8つの穴にペグが無い）が最も少なくなり、同じなら、
                ペグどうしの距離の合計が最も小さくなる手。同点は全部を自然な手とみなす
  d 手先まで読む人
                跳んだ後の並びが、(d-1) 回の跳びのうちに負けが見えると分かる手を捨て、
                残りから自然な手を選ぶ
  読みの深さ d  その人が、同点のどれを選んでも必ず1つにできる、最小の d
"""

import json
import os
import random
import statistics
import sys
import time
from functools import lru_cache
from multiprocessing import Pool

sys.setrecursionlimit(20000)

STRIDE = 14  # 1行のビット数。盤の外へ2つはみ出しても隣の行と混ざらない幅
LINES = ((1, 0b111), (STRIDE, 1 | 1 << STRIDE | 1 << 2 * STRIDE))
AROUND8 = (1, STRIDE - 1, STRIDE, STRIDE + 1)
FIXED_SHIFT = 200  # 「自分では跳べないペグ」を置くビットの位置
PEGS = (1 << FIXED_SHIFT) - 1
DEEPEST = 8  # これより深く読まないと解けない問題は、深さを NEVER とする
NEVER = 99
SEED = 20270102
WORKERS = 4


def shape(name):
    def grid(rows, cols, keep=lambda r, c: True):
        return [(r, c) for r in range(rows) for c in range(cols) if keep(r, c)]

    return {
        "5x5": lambda: grid(5, 5),
        "6x6": lambda: grid(6, 6),
        "7x7": lambda: grid(7, 7),
        "8x8": lambda: grid(8, 8),
        "cross33": lambda: grid(7, 7, lambda r, c: 2 <= r <= 4 or 2 <= c <= 4),
        "euro37": lambda: grid(7, 7, lambda r, c: abs(r - 3) + abs(c - 3) <= 4),
        "diamond41": lambda: grid(9, 9, lambda r, c: abs(r - 4) + abs(c - 4) <= 4),
        "8x10": lambda: grid(10, 8),
    }[name]()


def bit(r, c):
    return 1 << ((r + 1) * STRIDE + c + 1)


def cells(pegs):
    out = []
    while pegs:
        low = pegs & -pegs
        row, col = divmod(low.bit_length() - 1, STRIDE)
        out.append((row - 1, col - 1))
        pegs ^= low
    return out


@lru_cache(maxsize=1 << 18)
def lonely(pegs):
    near = 0
    for a in AROUND8:
        near |= pegs << a | pegs >> a
    return (pegs & ~near).bit_count()


@lru_cache(maxsize=1 << 18)
def spread(pegs):
    c = cells(pegs)
    return sum(abs(p[0] - q[0]) + abs(p[1] - q[1]) for i, p in enumerate(c) for q in c[:i])


@lru_cache(maxsize=1 << 18)
def frame(pegs):
    rows, cols = zip(*cells(pegs))
    return (max(rows) - min(rows) + 1) * (max(cols) - min(cols) + 1)


def outermost(before, after):
    """跳んだペグが、ほかのペグからどれだけ離れていたか。離れているほど小さい値。"""
    (r, c), = cells(after & ~before)
    gone = cells(before & ~after)  # 跳んだペグの元の穴と、跳び越されたペグの穴
    jumper = max(gone, key=lambda p: abs(p[0] - r) + abs(p[1] - c))
    return -sum(abs(jumper[0] - p[0]) + abs(jumper[1] - p[1]) for p in cells(before))


def pairs(pegs):
    return -(pegs & pegs >> 1).bit_count() - (pegs & pegs >> STRIDE).bit_count()


class Reader:
    """1つの盤の上で、跳び方と読みを調べる。途中の結果を覚える。"""

    def __init__(self, name, stuck_only=False):
        self.name, self.holes = name, shape(name)
        self.board = sum(bit(r, c) for r, c in self.holes)
        self.lines = [
            (a, t, self.board & self.board >> a & self.board >> 2 * a) for a, t in LINES
        ]
        b = self.board
        rim = b & ~(b >> 1 & b << 1 & b >> STRIDE & b << STRIDE)
        self.stuck_only = stuck_only  # 変種: 届き合わないことには気づかず、跳べなくなって初めて気づく
        # 自然な手の見方。(跳ぶ前, 跳んだ後) から決まる値が小さいほど自然
        self.styles = {
            "natural": lambda s, p: (lonely(p), spread(p)),
            "gather": lambda s, p: spread(p),  # まとまるように
            "lonely": lambda s, p: lonely(p),  # 離れたペグだけを見る
            "frame": lambda s, p: frame(p),  # 広がりを狭く
            "pairs": lambda s, p: pairs(p),  # 隣り合う組を多く残す
            "moves": lambda s, p: -len(self.jumps(p)),  # 跳べる手を多く残す
            "rim": lambda s, p: ((p & rim).bit_count(), spread(p)),  # 端のペグを先に片付ける
            "outer": outermost,  # ほかのペグから最も離れたペグを先に跳ばす
        }
        self.caches = []
        for f in ("jumps", "notice", "sure", "chance", "refute", "burden", "see_all",
                  "turns", "sweeps", "blind"):
            cached = lru_cache(maxsize=None)(getattr(self, f))
            setattr(self, f, cached)
            self.caches.append(cached)

    def trim(self, limit=250000):
        if self.caches[1].cache_info().currsize > limit:
            for c in self.caches:
                c.cache_clear()

    # --- ルール

    def jumps(self, s):
        """跳んだ後の並びの一覧。"""
        pegs, fixed, out = s & PEGS, s >> FIXED_SHIFT, []
        for a, t, line in self.lines:
            x = pegs >> a & (pegs ^ pegs >> 2 * a) & line
            if fixed:  # 跳ぶ側が「自分では跳べないペグ」の組を除く
                x &= ~(fixed | fixed >> 2 * a)
            while x:
                low = x & -x
                x ^= low
                n = pegs ^ low * t
                out.append(n | (fixed & n) << FIXED_SHIFT if fixed else n)
        return out

    def make(self, rng, pegs, fixed_rate=0.0):
        """1つのペグから逆向きにでたらめに跳ばして、必ず1つにできる並びを作る。"""
        while True:
            now, fixed = bit(*rng.choice(self.holes)), 0
            for _ in range(pegs - 1):
                back = []
                for a, t, line in self.lines:
                    x = ~(now >> a) & (now ^ now >> 2 * a) & line & ~(fixed | fixed >> 2 * a)
                    while x:
                        low = x & -x
                        x ^= low
                        back.append((now ^ low * t, low << a))
                if not back:
                    break
                now, over = rng.choice(back)
                if fixed_rate and rng.random() < fixed_rate:
                    fixed |= over
            else:
                return now | fixed << FIXED_SHIFT

    def relaxed_apart(self, pegs):
        """跳び越したペグが消えないと甘く見ても、全部が1つのかたまりに繋がらないか。"""
        groups = []
        while pegs:
            groups.append(pegs & -pegs)
            pegs &= pegs - 1
        merged = True
        while merged and len(groups) > 1:
            merged = False
            i = 0
            while i < len(groups):
                j = i + 1
                while j < len(groups):
                    a, b = groups[i], groups[j]
                    hit = self.reach(a, b) | self.reach(b, a)
                    if hit:
                        groups[i] = self.grow(a | b | hit)
                        groups.pop(j)
                        merged, j = True, i + 1
                    else:
                        j += 1
                i += 1
        return len(groups) > 1

    def reach(self, a, b):
        hit = 0
        for step, _, line in self.lines:
            pair = a & b >> step
            hit |= (pair & line) << 2 * step | pair >> step & line
        return hit

    def grow(self, group):
        while True:
            n = group | self.reach(group, group)
            if n == group:
                return group
            group = n

    # --- 読み

    def notice(self, s):
        """気づく深さ。1つにできる並びは None。"""
        pegs = s & PEGS
        if pegs & pegs - 1 == 0:
            return None
        options = self.jumps(s)
        if not options:
            return 0
        below = [self.notice(n) for n in options]
        if None in below:
            return None
        if not self.stuck_only and self.relaxed_apart(pegs):
            return 0
        return 1 + max(below)

    def picks(self, s, style, depth):
        """depth 手先まで読む人が選びうる手。"""
        kept = [n for n in self.jumps(s) if self.notice(n) is None or self.notice(n) >= depth]
        look = self.styles[style]
        best = min(look(s & PEGS, n & PEGS) for n in kept) if kept else None
        return [n for n in kept if look(s & PEGS, n & PEGS) == best], best

    def sure(self, s, style, depth):
        """その人が、同点のどれを選んでも必ず1つにできるか。"""
        if s & PEGS & (s & PEGS) - 1 == 0:
            return True
        chosen, _ = self.picks(s, style, depth)
        return all(self.notice(n) is None for n in chosen) and all(
            self.sure(n, style, depth) for n in chosen
        )

    def chance(self, s, style, depth):
        """その人が、取り消さずに1つにできる割合。style が空なら、残った手からでたらめに選ぶ。"""
        if s & PEGS & (s & PEGS) - 1 == 0:
            return 1.0
        if style:
            chosen, _ = self.picks(s, style, depth)
        else:
            chosen = [n for n in self.jumps(s) if self.notice(n) is None or self.notice(n) >= depth]
        if not chosen:
            return 0.0
        return sum(self.chance(n, style, depth) for n in chosen if self.notice(n) is None) / len(chosen)

    def depth(self, s, style):
        return next((d for d in range(DEEPEST + 1) if self.sure(s, style, d)), NEVER)

    def refute(self, s):
        """1つにできない並びから、負けが見えるまでに出会う並びの全部。"""
        if self.notice(s) == 0:
            return frozenset((s,))
        return frozenset((s,)).union(*(self.refute(n) for n in self.jumps(s)))

    def burden(self, s, style, depth):
        """(1か所で読む並びの数の最大, 読みの要る所の数の最少, その合計の最大, 最後の読み所の後に残る跳びの最少)

        読みの要る所: 選ぶ手より自然か同じくらい自然なのに、読むと負けが分かる手がある所。
        跳んですぐ負けが見える手は、読みに数えない。
        読む並び: それらの手について refute で出会う、違う並び。
        """
        pegs = s & PEGS
        if pegs & pegs - 1 == 0:
            return 0, 0, 0, 0
        chosen, best = self.picks(s, style, depth)
        look = self.styles[style]
        traps = [n for n in self.jumps(s) if self.notice(n) and self.notice(n) < depth and look(pegs, n & PEGS) <= best]
        read = len(frozenset().union(*(self.refute(n) for n in traps)))
        below = [self.burden(n, style, depth) for n in chosen]
        left = min(b[3] for b in below)
        least = min(b[1] for b in below)
        return (
            max([read] + [b[0] for b in below]),
            bool(traps) + least,
            read + max(b[2] for b in below),
            left if least or not traps else pegs.bit_count() - 1,
        )

    # --- 比べるための量

    def see_all(self, s):
        """まとまりを見ない人が、残る間違いを全部捨てられる深さ。"""
        if s & PEGS & (s & PEGS) - 1 == 0:
            return 0
        worst = 0
        for n in self.jumps(s):
            k = self.notice(n)
            worst = max(worst, self.see_all(n) if k is None else k + 1)
        return worst

    def turns(self, s):
        """深さを問わず、自然な手が外れる所の数の最少。"""
        if s & PEGS & (s & PEGS) - 1 == 0:
            return 0
        look, options = self.styles["natural"], self.jumps(s)
        out = NEVER
        for n in options:
            if self.notice(n) is None:
                wrong = any(self.notice(m) is not None and look(s & PEGS, m & PEGS) <= look(s & PEGS, n & PEGS) for m in options)
                out = min(out, wrong + self.turns(n))
        return out

    def sweeps(self, s, last):
        """続けて跳ぶのを1手と数えた最少の手数。"""
        if s & PEGS & (s & PEGS) - 1 == 0:
            return 0
        out = NEVER
        for n in self.jumps(s):
            if self.notice(n) is None:
                came = s & ~n
                landed = n & ~s
                out = min(out, (not came & last) + self.sweeps(n, landed))
        return out

    def blind(self, s, rule, last, depth):
        """見張りに使っていない決まり（同じペグで続ける・盤の真ん中へ寄せる）で解ける割合。"""
        if s & s - 1 == 0:
            return 1.0
        kept = [n for n in self.jumps(s) if self.notice(n) is None or self.notice(n) >= depth]
        if not kept:
            return 0.0
        middle = (max(r for r, _ in self.holes) / 2, max(c for _, c in self.holes) / 2)

        def look(n):
            landed = cells(n & ~s)[0]
            if rule == "same":
                return not any(
                    bit(landed[0] + 2 * r, landed[1] + 2 * c) & last
                    for r, c in ((0, 1), (1, 0), (0, -1), (-1, 0))
                    if 0 <= landed[0] + 2 * r and 0 <= landed[1] + 2 * c
                )
            return sum(abs(r - middle[0]) + abs(c - middle[1]) for r, c in cells(n))

        best = min(map(look, kept))
        chosen = [n for n in kept if look(n) == best]
        return sum(
            self.blind(n, rule, n & ~s, depth) for n in chosen if self.notice(n) is None
        ) / len(chosen)

    def measure(self, s):
        depths = {k: self.depth(s, k) for k in self.styles}
        d = depths["natural"]
        read, traps, total, rest = self.burden(s, "natural", d) if d <= DEEPEST else (None,) * 4
        options = self.jumps(s)
        return {
            "pegs": (s & PEGS).bit_count(),
            "depth": d,
            "others": min(v for k, v in depths.items() if k != "natural"),
            "gather": depths["gather"],
            "read": read,
            "traps": traps,
            "total": total,
            "rest": rest,
            "random": self.chance(s, "", 0),
            "first": len(options),
            "losing": sum(self.notice(n) is not None for n in options),
        }


# --- 似た並び


def turned(c):
    for _ in range(2):
        for _ in range(4):
            yield c
            c = [(q, -p) for p, q in c]
        c = [(p, -q) for p, q in c]


def figure(pegs):
    """回転・反転・盤の上での置き場所の違いを消した形。"""
    out = []
    for c in turned(cells(pegs)):
        r0, c0 = min(p[0] for p in c), min(p[1] for p in c)
        out.append(tuple(sorted((p[0] - r0, p[1] - c0) for p in c)))
    return min(out)


def one_removed(pegs):
    """ペグを1つ除いた形の全部。2問で同じものがあれば、片方はペグ1つを移しただけ。"""
    out, x = set(), pegs
    while x:
        low = x & -x
        x ^= low
        out.add(figure(pegs ^ low))
    return out


# --- 基準表

LEVELS = {
    1: dict(pegs=(6, 8), depth=(0, 1), read=(0, 0), traps=(0, 0)),
    2: dict(pegs=(7, 9), depth=(2, 2), read=(2, 6), traps=(1, 1)),
    3: dict(pegs=(8, 10), depth=(3, 3), read=(7, 15), traps=(1, 1)),
    4: dict(pegs=(9, 11), depth=(4, 4), read=(14, 30), traps=(2, 4)),
    5: dict(pegs=(9, 11), depth=(5, 6), read=(28, 80), traps=(2, 4)),
}
EASY_RANDOM = 0.25  # でたらめでこれより高い割合で1つになる問題は、軽すぎるとして出さない
BOARD = "cross33"


def level_of(f, table=None):
    if f["random"] > EASY_RANDOM or not f["losing"]:
        return None
    for level, row in (table or LEVELS).items():
        if f["depth"] > DEEPEST or f["others"] < row["depth"][0]:
            continue
        if not row["depth"][0] <= f["gather"] <= row["depth"][1]:  # まとまりだけを見る人でも同じ段
            continue
        if all(low <= f[k] <= high for k, (low, high) in row.items()):
            return level
    return None


# --- 候補の集まり


def _chunk(job):
    board, pegs, start, count, fixed_rate, plans = job
    reader, out = Reader(board), []
    for i in range(start, start + count):
        s = reader.make(random.Random(f"{SEED}:{board}:{pegs}:{fixed_rate}:{i}"), pegs, fixed_rate)
        f = reader.measure(s)
        f["id"], f["state"] = i, s
        if plans:
            f["see_all"] = reader.see_all(s)
            f["turns"] = reader.turns(s)
            f["sweeps"] = reader.sweeps(s, 0)
            f["natural0"] = reader.chance(s, "natural", 0)
            f["natural3"] = reader.chance(s, "natural", 3)
            f["plain3"] = reader.chance(s, "", 3)
            f["frame2"] = reader.chance(s, "frame", 2)
        out.append(f)
        reader.trim()
    return out


def pool_of(pool, board, pegs, count, fixed_rate=0.0, plans=False, size=50):
    jobs = [(board, pegs, i, min(size, count - i), fixed_rate, plans) for i in range(0, count, size)]
    return [f for part in pool.imap(_chunk, jobs) for f in part]


def spanned(values, form="{:g}"):
    v = sorted(x for x in values if x is not None)
    if not v:
        return "-"
    return "/".join(form.format(v[int(q * (len(v) - 1))]) for q in (0.1, 0.5, 0.9))


def ranks(v):
    order, out, i = sorted(range(len(v)), key=v.__getitem__), [0.0] * len(v), 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]:
            j += 1
        for k in order[i : j + 1]:
            out[k] = (i + j) / 2
        i = j + 1
    return out


def rho(a, b):
    if len(set(a)) < 2 or len(set(b)) < 2:
        return "  - "
    return f"{statistics.correlation(ranks(a), ranks(b)):.2f}"


def share(part, whole):
    return f"{100 * part / whole:.1f}%" if whole else "-"


# --- 計測


def boards(pool):
    print("盤ごと。d は自然な手で跳ぶ人の読みの深さ。「近道なし」は、ほかの7つの見方でも d より浅く解けないもの")
    for pegs, count in ((8, 2000), (10, 1200)):
        for name in ("5x5", "6x6", "cross33", "euro37", "7x7", "diamond41", "8x8", "8x10"):
            begin = time.time()
            fs = pool_of(pool, name, pegs, count)
            good = [f for f in fs if f["others"] >= f["depth"] <= DEEPEST]
            by = " ".join(f"{d}:{100 * sum(f['depth'] == d for f in good) / count:.1f}" for d in range(7))
            deep = [f for f in good if 4 <= f["depth"] <= 5]
            figures = {figure(f["state"]) for f in fs}
            print(
                f"  {name:9} ペグ{pegs} | 近道なしの d(%) {by} | d4〜5 {share(len(deep), count)}"
                f" 読む並び {spanned([f['read'] for f in deep])} 所 {spanned([f['traps'] for f in deep])}"
                f" | でたらめ% {spanned([100 * f['random'] for f in fs], '{:.2f}')}"
                f" | 同じ形 {share(count - len(figures), count)} | {1000 * (time.time() - begin) * WORKERS / count:.0f}ms/候補",
                flush=True,
            )


def pegs_(pool):
    print(f"ペグの数ごと（{BOARD}）")
    for pegs, count in ((5, 2000), (6, 2000), (7, 2000), (8, 2000), (9, 2000), (10, 1500), (11, 1000), (12, 400), (13, 150)):
        begin = time.time()
        fs = pool_of(pool, BOARD, pegs, count, size=25)
        good = [f for f in fs if f["others"] >= f["depth"] <= DEEPEST]
        by = " ".join(f"{d}:{100 * sum(f['depth'] == d for f in good) / count:.1f}" for d in range(9))
        rows = " ".join(
            f"d{d} {spanned([f['read'] for f in good if f['depth'] == d])}" for d in range(2, 8)
        )
        print(
            f"  ペグ{pegs:2} | 近道なしの d(%) {by} | 8手先でも解けない {share(sum(f['depth'] > DEEPEST for f in fs), count)}"
            f" | 1か所で読む並び {rows} | {1000 * (time.time() - begin) * WORKERS / count:.0f}ms/候補",
            flush=True,
        )


def band(value, edges):
    return sum(value >= e for e in edges) + 1


def two_rates(f):
    a, b = 1 - f["natural0"], 1 - f["natural3"]
    for level, (a0, a1, b0, b1) in enumerate(
        ((-1, 0.05, -1, 0.05), (0.05, 0.35, -1, 0.1), (0.35, 0.7, 0.1, 0.3), (0.7, 0.9, 0.3, 0.6), (0.9, 1, 0.6, 1)), 1
    ):
        if a0 < a <= a1 and b0 < b <= b1:
            return level
    return None


PLANS = {
    "ア ペグの数だけ": lambda f: band(f["pegs"], (7, 8, 9, 11)),
    "イ でたらめで1つになる割合": lambda f: band(-f["random"], (-0.1, -0.04, -0.015, -0.005)),
    "ウ 全部の間違いを見抜く深さ": lambda f: band(f["see_all"], (4, 5, 6, 8)),
    "エ 2つの割合（送迎パーキングの形）": two_rates,
    "オ 自然な手が外れる回数": lambda f: band(f["turns"], (1, 2, 3, 4)),
    "カ まとめて跳ぶ段の数": lambda f: band(f["sweeps"], (3, 4, 5, 6)),
    "キ 読みの深さだけ": lambda f: None
    if f["depth"] > 6 or f["others"] < f["depth"]
    else {0: 1, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 5}[f["depth"]],
    "ク 深さ・読む並び・読む所（採用）": level_of,
}


def plans(pool):
    fs = []
    for pegs, count in ((6, 1500), (7, 1500), (8, 1500), (9, 1500), (10, 1500), (11, 800)):
        fs += pool_of(pool, BOARD, pegs, count, plans=True, size=25)
    print(f"候補 {len(fs)}（{BOARD}、ペグ6〜11）。取り消さずに解ける割合(平均%)で、段の差を見る")
    print("  読3: 3手先まで読み、残りからでたらめに選ぶ人 / 枠2: 2手先まで読み、広がりが狭くなる手を選ぶ人（案クの主な見方とは別）")
    for name, plan in PLANS.items():
        rows = [(plan(f), f) for f in fs]
        rows = [(level, f) for level, f in rows if level]
        print(f"- {name} | 段とペグの数の順位相関 {rho([x[0] for x in rows], [x[1]['pegs'] for x in rows])}")
        for level in range(1, 6):
            g = [f for x, f in rows if x == level]
            if not g:
                print(f"    L{level} 0問")
                continue
            mean = lambda k, h=g: f"{100 * statistics.fmean(f[k] for f in h):.0f}" if h else "-"
            nine = [f for f in g if f["pegs"] == 9]
            print(
                f"    L{level} {share(len(g), len(fs)):>6} ペグ {spanned([f['pegs'] for f in g])}"
                f" | 読3 {mean('plain3')} 枠2 {mean('frame2')} 自然0 {mean('natural0')}"
                f" | ペグ9だけ({len(nine)}問) 読3 {mean('plain3', nine)} 枠2 {mean('frame2', nine)}"
                f" | d {spanned([min(f['depth'], 9) for f in g])} 読む並び {spanned([f['read'] for f in g])}"
                f" | 自然な手だけ(読まず)で必ず解ける {share(sum(f['depth'] == 0 for f in g), len(g))}"
            )


def supply(pool):
    print(f"ペグの数ごとに、基準表の深さ・読む並び・読む所だけを当てて数えた、採れる問題の数（{BOARD}）")
    wide = {level: {**row, "pegs": (5, 12)} for level, row in LEVELS.items()}
    for pegs, count in ((5, 20000), (6, 40000), (7, 40000), (8, 40000), (9, 40000), (10, 10000), (11, 6000), (12, 1500)):
        begin = time.time()
        fs = pool_of(pool, BOARD, pegs, count, size=100 if pegs < 10 else 25)
        row = []
        for level in LEVELS:
            hits = [f for f in fs if level_of(f, wide) == level]
            near, kept = set(), 0
            for f in hits:
                subs = one_removed(f["state"])
                if not subs & near:
                    kept += 1
                    near |= subs
            row.append(f"L{level} {share(len(hits), count)} 形{len({figure(f['state']) for f in hits})} 似た問題を除く{kept}")
        print(f"  ペグ{pegs:2} 候補{count}（{time.time() - begin:.0f}秒）: " + " | ".join(row), flush=True)


def element(pool):
    print("「自分では跳べないペグ」を足したとき（跳び越すことはできる。跳べないペグが1つ以上ある候補だけ）")
    for pegs, count in ((8, 2000), (10, 1200)):
        for rate in (0.0, 0.15, 0.3):
            fs = pool_of(pool, BOARD, pegs, count, fixed_rate=rate)
            if rate:
                fs = [f for f in fs if f["state"] >> FIXED_SHIFT]
            good = [f for f in fs if f["others"] >= f["depth"] <= DEEPEST]
            by = " ".join(f"{d}:{100 * sum(f['depth'] == d for f in good) / len(fs):.1f}" for d in range(7))
            deep = [f for f in good if 4 <= f["depth"] <= 5]
            print(
                f"  ペグ{pegs} 割合{rate} {len(fs)}候補 | 近道なしの d(%) {by}"
                f" | d4〜5 読む並び {spanned([f['read'] for f in deep])}"
                f" | でたらめ% {spanned([100 * f['random'] for f in fs], '{:.2f}')}",
                flush=True,
            )


def collect(pool, per_level, table=None, board_of=None, limit=40000):
    """ペグの数を順に回し、レベルごとに同じ数ずつ採る。形が同じか、ペグ1つを移しただけの問題は採らない。"""
    table = table or LEVELS
    board_of = board_of or (lambda level: BOARD)
    chosen, stats, figures = {}, {}, set()
    for level, row in table.items():
        board = board_of(level)
        sizes = range(row["pegs"][0], row["pegs"][1] + 1)
        want = -(-per_level // len(sizes))
        taken, near = [], set()
        for pegs in sizes:
            got = tried = hit = same = close = 0
            while got < want and tried < limit:
                step = 1000
                jobs = [(board, pegs, i, 50, 0.0, False) for i in range(tried, tried + step, 50)]
                found = [f for part in pool.imap(_chunk, jobs) for f in part]
                for f in found:
                    tried += 1
                    if level_of(f, table) != level:
                        continue
                    hit += 1
                    key, subs = figure(f["state"]), one_removed(f["state"])
                    if key in figures:
                        same += 1
                    elif subs & near:
                        close += 1
                    elif got < want:
                        got += 1
                        figures.add(key)
                        near |= subs
                        f["level"], f["board"] = level, board
                        taken.append(f)
            stats[level, pegs] = (tried, hit, same, close, got)
        chosen[level] = taken
    return chosen, stats


def _check(job):
    board, states = job
    reader, strict, out = Reader(board), Reader(board, stuck_only=True), []
    for s, d in states:
        row = {}
        for k in range(7):
            row[f"natural{k}"] = reader.chance(s, "natural", k)
            row[f"plain{k}"] = reader.chance(s, "", k)
        for rule in ("same", "middle"):
            row[rule] = reader.blind(s, rule, 0, d - 1) if d else None
            row[rule + "1"] = reader.blind(s, rule, 0, 1)
        for style in reader.styles:
            row[style + "1"] = reader.chance(s, style, 1)
        row["frame2"] = reader.chance(s, "frame", 2)
        row["strict"] = strict.depth(s, "natural")
        row["loose"] = next(
            (k for k in range(DEEPEST + 1) if reader.chance(s, "natural", k) >= 0.9), NEVER
        )
        row["see_all"] = reader.see_all(s)
        row["tries"] = [undo_count(reader, s, 0, random.Random(f"{s}:{i}")) for i in range(5)]
        row["tries_forget"] = [undo_count(reader, s, 0, random.Random(f"{s}:{i}"), False) for i in range(5)]
        row["tries_low"] = [undo_count(reader, s, max(d - 1, 0), random.Random(f"{s}:{i}")) for i in range(5)]
        out.append(row)
        reader.trim(), strict.trim()
    return out


def undo_count(reader, start, depth, rng, remember=True):
    """depth 手先まで読んで自然な手から跳び、行き詰まったら1手ずつ戻す人が、取り消した手の数。

    remember が False なら、別の順で同じ並びに来ても、だめだったことを思い出さない。
    """
    history, dead, undone = [start], set(), 0
    look = reader.styles["natural"]
    while history[-1] & history[-1] - 1:
        options = [
            n for n in reader.jumps(history[-1])
            if (n not in dead if remember else (history[-1], n) not in dead) and (reader.notice(n) is None or reader.notice(n) >= depth)
        ]
        if options:
            best = min(look(history[-1], n) for n in options)
            history.append(rng.choice([n for n in options if look(history[-1], n) == best]))
        else:
            lost = history.pop()
            dead.add(lost)
            if history:
                dead.add((history[-1], lost))
            # 忘れる人は、戻った先から進み直すとき、その先で試したことも忘れる
            if not remember:
                dead = {x for x in dead if not (isinstance(x, tuple) and x[0] == lost)}
            undone += 1
    return undone


def level_rows(chosen, pool):
    jobs = []
    for level, fs in chosen.items():
        for i in range(0, len(fs), 10):
            jobs.append((level, fs[i : i + 10]))
    parts = pool.map(_check, [(fs[0]["board"], [(f["state"], f["depth"]) for f in fs]) for _, fs in jobs])
    for (_, fs), rows in zip(jobs, parts):
        for f, row in zip(fs, rows):
            f.update(row)


def report(chosen, stats):
    print("E1 供給")
    for (level, pegs), (tried, hit, same, close, got) in stats.items():
        print(f"  L{level} ペグ{pegs}: 候補{tried} 当たり{hit}({share(hit, tried)}) 同じ形{same} 1つ移しただけ{close} 採用{got}")
    mean = lambda g, k: f"{100 * statistics.fmean(f[k] for f in g):.0f}"
    print("B1・B3・C 分布（10/50/90）")
    for level, g in chosen.items():
        print(
            f"  L{level} {len(g)}問 深さ {spanned([f['depth'] for f in g])} | 1か所で読む並び {spanned([f['read'] for f in g])}"
            f" | 読む所 {spanned([f['traps'] for f in g])} | 読む並びの合計 {spanned([f['total'] for f in g])}"
            f" | ペグ {spanned([f['pegs'] for f in g])} | 初手 {spanned([f['first'] for f in g])}"
            f" | 初手のうち外れ% {spanned([100 * f['losing'] / f['first'] for f in g], '{:.0f}')}"
            f" | 最後の読む所から跳び終わるまで {spanned([f['rest'] for f in g])}"
        )
    print("D1 取り消さずに解ける割合（平均%）。読む深さ 0〜6")
    for level, g in chosen.items():
        print(f"  L{level} 自然な手 {' '.join(mean(g, f'natural{k}') for k in range(7))} | まとまりを見ずでたらめ {' '.join(mean(g, f'plain{k}') for k in range(7))}")
    print("D1 取り消した手の数（10/50/90）と、決まった跳び方で解ける割合（レベルの深さの1つ手前まで読む）")
    for level, g in chosen.items():
        rules = " ".join(
            f"{n} {100 * statistics.fmean(f[k] for f in g if f[k] is not None):.0f}%"
            for k, n in (("same", "同じペグで続ける"), ("middle", "真ん中へ寄せる"))
            if any(f[k] is not None for f in g)
        )
        print(f"  L{level} 読まずに自然な手 {spanned([x for f in g for x in f['tries']])} （同じ並びを忘れると {spanned([x for f in g for x in f['tries_forget']])}） | 1つ手前まで読む {spanned([x for f in g for x in f['tries_low']])} | {rules}")
    print("D1 どの見方でも、1手先だけ読んで取り消さずに解ける割合（平均%）")
    for level, g in chosen.items():
        print(f"  L{level} " + " ".join(f"{k} {mean(g, k + '1')}" for k in (*Reader(BOARD).styles, "same", "middle")))
    print("A5・B4 レベルの中での順位相関")
    for level, g in chosen.items():
        n = [f["pegs"] for f in g]
        print(
            f"  L{level} ペグの数と 読む並び {rho(n, [f['read'] for f in g])} 読む所 {rho(n, [f['traps'] for f in g])}"
            f" | 読む並びと読む所 {rho([f['read'] for f in g], [f['traps'] for f in g])}"
            f" | 深さ=ペグの数-1 の問題 {share(sum(f['depth'] == f['pegs'] - 1 for f in g), len(g))}"
        )
    every = [(level, f) for level, g in chosen.items() for f in g]
    print(f"  全体: レベルとペグの数 {rho([x[0] for x in every], [x[1]['pegs'] for x in every])} 読む並びと読む所 {rho([x[1]['read'] for x in every], [x[1]['traps'] for x in every])}")
    print("B2 ペグの数をそろえた 1か所で読む並び / 2手先まで読む自然な手で解ける割合")
    for pegs in range(5, 12):
        row = [
            f"L{level} {spanned([f['read'] for f in g if f['pegs'] == pegs])} {mean([f for f in g if f['pegs'] == pegs], 'natural2')}%"
            for level, g in chosen.items()
            if any(f["pegs"] == pegs for f in g)
        ]
        print(f"  ペグ{pegs}: " + " | ".join(row))
    print("B2 ペグの数をそろえた、分類に使っていない読み方で取り消さずに解ける割合（3手先まで読みでたらめ / 2手先まで読み広がりを狭く / 1手先まで読み外側から）")
    for pegs in range(5, 12):
        row = []
        for level, g in chosen.items():
            h = [f for f in g if f["pegs"] == pegs]
            if h:
                row.append(f"L{level}({len(h)}) {mean(h, 'plain3')}/{mean(h, 'frame2')}/{mean(h, 'outer1')}")
        print(f"  ペグ{pegs}: " + " | ".join(row))
    for key, name in (("plain3", "3手先でたらめ"), ("frame2", "2手先・広がり"), ("outer1", "1手先・外側から")):
        print(f"  全体 {name}: " + " ".join(f"L{level} {mean(g, key)}" for level, g in chosen.items()))
    print("A3 数え方を変えたとき（深さだけを入れ替え、段の番号の差を見る）")
    step = lambda d: {0: 1, 1: 1, 2: 2, 3: 3, 4: 4}.get(d, 5)
    for key, name in (("gather", "離れたペグを見ず、まとまりだけ見る"), ("loose", "必ずでなく9割解ければよい"), ("strict", "跳べなくなって初めて気づく")):
        out = []
        for level, g in chosen.items():
            diff = [step(f[key]) - level for f in g]
            out.append(f"L{level} 変わる{share(sum(x != 0 for x in diff), len(g))} 2段以上{share(sum(abs(x) > 1 for x in diff), len(g))}")
        pairs_ = [(f["depth"], min(f[key], 9)) for _, f in every]
        print(f"  {name}: " + " / ".join(out) + f" | 順位相関 {rho([p[0] for p in pairs_], [p[1] for p in pairs_])}")
    print("E3 レベルをまたぐ同じ形", len(every) - len({figure(f["state"]) for _, f in every}))


def draw(s, board):
    holes = set(shape(board))
    rows, cols = max(r for r, _ in holes) + 1, max(c for _, c in holes) + 1
    return ["".join(" " if (r, c) not in holes else "#" if s & bit(r, c) else "." for c in range(cols)) for r in range(rows)]


def parse(rows):
    return sum(bit(r, c) for r, row in enumerate(rows) for c, x in enumerate(row) if x == "#")


def levels(pool, per_level=90):
    chosen, stats = collect(pool, per_level)
    level_rows(chosen, pool)
    report(chosen, stats)
    print("代表（読む並びが中央の問題）")
    for level, g in chosen.items():
        f = sorted(g, key=lambda f: (f["read"], f["total"], f["state"]))[len(g) // 2]
        print(f"  L{level} ペグ{f['pegs']} 候補{f['id']} 深さ{f['depth']} 読む並び{f['read']} 所{f['traps']}")
        print("\n".join("    " + row for row in draw(f["state"], f["board"])))


def jump_name(before, after):
    """(行,列)→(行,列)。左上を (1,1) とする。"""
    (r, c), = cells(after & ~before)
    jumper = max(cells(before & ~after), key=lambda p: abs(p[0] - r) + abs(p[1] - c))
    return f"({jumper[0] + 1},{jumper[1] + 1})→({r + 1},{c + 1})"


def examples(pool, per_level=90):
    chosen, _ = collect(pool, per_level)
    reader = Reader(BOARD)
    look = reader.styles["natural"]

    def misses(s, depth):
        picked, best = reader.picks(s, "natural", depth)
        return picked, [n for n in reader.jumps(s) if reader.notice(n) and reader.notice(n) < depth and look(s, n) <= best]

    def walk(s, depth, seen, step=1, weight=1.0):
        if s & s - 1:
            picked, wrong = misses(s, depth)
            if wrong:
                seen[step] = seen.get(step, 0) + weight
            for n in picked:
                walk(n, depth, seen, step + 1, weight / len(picked))

    print("読む所が何手目にあるか（1問あたりの平均の数）と、1手目の手が正しい割合の平均")
    for level, g in chosen.items():
        if level == 1:
            continue
        seen, usual, unusual = {}, [], []
        for f in g:
            walk(f["state"], f["depth"], seen)
            options = reader.jumps(f["state"])
            best = min(look(f["state"], n) for n in options)
            for group, keep in ((usual, True), (unusual, False)):
                part = [reader.notice(n) is None for n in options if (look(f["state"], n) == best) == keep]
                if part:
                    group.append(sum(part) / len(part))
        print(
            f"  L{level} " + " ".join(f"{k}手目{v / len(g):.2f}" for k, v in sorted(seen.items()))
            + f" | 自然な手 {100 * statistics.fmean(usual):.0f}% ほかの手 {100 * statistics.fmean(unusual):.0f}%"
        )
    for level, g in chosen.items():
        g = sorted(g, key=lambda f: (f["read"], f["total"], f["state"]))
        for name, f in (("最も軽い", g[0]), ("代表", g[len(g) // 2]), ("最も重い", g[-1])):
            print(f"L{level} {name} ペグ{f['pegs']} 候補{f['id']} 深さ{f['depth']} 読む並び{f['read']}（合計{f['total']}） 所{f['traps']}")
            print("\n".join("    " + row for row in draw(f["state"], BOARD)))
            s, line = f["state"], []
            while s & s - 1:
                picked, wrong = misses(s, f["depth"])
                note = "、".join(f"{jump_name(s, n)}は{reader.notice(n) + 1}手先で負けが見える" for n in wrong)
                line.append(jump_name(s, picked[0]) + (f"［外れ: {note}］" if note else ""))
                s = picked[0]
            print("    " + " ".join(line))
    print("同じペグの数で隣のレベルに分かれた組（候補の番号）")
    for pegs in range(7, 12):
        row = []
        for level, g in chosen.items():
            h = sorted((f for f in g if f["pegs"] == pegs), key=lambda f: (f["read"], f["state"]))
            if h:
                row.append(f"L{level} 候補{h[len(h) // 2]['id']}（深さ{h[len(h) // 2]['depth']}・読む並び{h[len(h) // 2]['read']}）")
        print(f"  ペグ{pegs}: " + " / ".join(row))


def assign(pool, per_level=60):
    for name, board_of in (
        ("全レベル十字33穴", lambda level: "cross33"),
        ("5×5 → 十字33穴 → フランス型37穴", lambda level: {1: "5x5", 2: "5x5", 3: "cross33", 4: "cross33", 5: "euro37"}[level]),
        ("5×5 → 6×6 → 7×7", lambda level: {1: "5x5", 2: "5x5", 3: "6x6", 4: "6x6", 5: "7x7"}[level]),
    ):
        print(f"== {name}")
        chosen, stats = collect(pool, per_level, board_of=board_of)
        level_rows(chosen, pool)
        for level, g in chosen.items():
            tried = sum(v[0] for k, v in stats.items() if k[0] == level)
            hit = sum(v[1] for k, v in stats.items() if k[0] == level)
            mean = lambda k: f"{100 * statistics.fmean(f[k] for f in g):.0f}%"
            print(
                f"  L{level} {len(g)}問 当たり{share(hit, tried)} | 読む並び {spanned([f['read'] for f in g])}"
                f" 所 {spanned([f['traps'] for f in g])} | 初手 {spanned([f['first'] for f in g])} 外れ% {spanned([100 * f['losing'] / f['first'] for f in g], '{:.0f}')}"
                f" | 取り消さず 自然0 {mean('natural0')} 自然2 {mean('natural2')} でたらめ3 {mean('plain3')}"
                f" | 取り消した手 {spanned([x for f in g for x in f['tries']])}",
                flush=True,
            )


EXPECTED = os.path.splitext(os.path.abspath(__file__))[0] + ".expected.json"


def expected(pool):
    chosen, stats = collect(pool, 15)
    problems = []
    for level, g in chosen.items():
        for f in g:
            problems.append({
                "level": level, "board": f["board"], "rows": draw(f["state"], f["board"]),
                **{k: f[k] for k in ("pegs", "depth", "others", "gather", "read", "traps", "total", "first", "losing")},
                "random": round(f["random"], 12),
            })
    # どのレベルにも当たらない候補も、移した分類が同じ答えを返すかを見るために残す
    outside = []
    for pegs in (6, 8, 10):
        for f in pool_of(pool, BOARD, pegs, 60):
            if level_of(f) is None and len(outside) < 10 * (pegs // 2 - 2):
                outside.append({
                    "level": None, "board": BOARD, "rows": draw(f["state"], BOARD),
                    **{k: f[k] for k in ("pegs", "depth", "others", "gather", "read", "traps", "total", "first", "losing")},
                    "random": round(f["random"], 12),
                })
    data = {
        "seed": SEED, "deepest": DEEPEST, "never": NEVER, "easyRandom": EASY_RANDOM,
        "levels": LEVELS, "problems": problems, "outside": outside,
        "supply": [dict(zip(("level", "pegs", "tried", "hit", "sameFigure", "oneMoved", "taken"), k + v)) for k, v in stats.items()],
    }
    with open(EXPECTED, "w", encoding="utf-8") as out:
        json.dump(data, out, ensure_ascii=False, indent=1)
        out.write("\n")
    print(len(problems), len(outside), EXPECTED)


def verify(_pool):
    """ビット演算も記憶も使わず、集合と総当たりで同じ量を数え直す。"""
    with open(EXPECTED, encoding="utf-8") as f:
        data = json.load(f)
    begin, wrong = time.time(), 0
    for p in data["problems"] + data["outside"]:
        got = plain_measure(p["rows"])
        for key, value in got.items():
            if p[key] != value:
                wrong += 1
                print("食い違い", p["level"], key, p[key], value, p["rows"])
    print(f"{len(data['problems']) + len(data['outside'])}問、食い違い {wrong}、{time.time() - begin:.0f}秒")


def plain_measure(rows):
    holes = {(r, c) for r, row in enumerate(rows) for c, x in enumerate(row) if x != " "}
    start = frozenset((r, c) for r, row in enumerate(rows) for c, x in enumerate(row) if x == "#")
    ways = ((0, 1), (1, 0), (0, -1), (-1, 0))

    @lru_cache(maxsize=None)
    def after(p):
        out = []
        for r, c in sorted(p):
            for a, b in ways:
                over, to = (r + a, c + b), (r + 2 * a, c + 2 * b)
                if over in p and to in holes and to not in p:
                    out.append(p - {(r, c), over} | {to})
        return tuple(out)

    def apart(p):
        owner = {x: i for i, x in enumerate(sorted(p))}  # 穴 → 届きうるかたまりの番号
        while True:
            change = None
            for (r, c), i in owner.items():
                for a, b in ways:
                    over, to = (r + a, c + b), (r + 2 * a, c + 2 * b)
                    if over in owner and to in holes and (owner[over] != i or owner.get(to) != i):
                        change = (i, owner[over], owner.get(to, i), to)
            if change is None:
                return len(set(owner.values())) > 1
            i, j, k, to = change
            owner[to] = k
            owner = {x: i if v in (j, k) else v for x, v in owner.items()}

    @lru_cache(maxsize=None)
    def lost(p):
        if len(p) == 1:
            return None
        below = [lost(n) for n in after(p)]
        if None in below:
            return None
        return 0 if not below or apart(p) else 1 + max(below)

    def outer(p, n):
        (r, c), = n - p
        jumper = max(p - n, key=lambda x: abs(x[0] - r) + abs(x[1] - c))
        return -sum(abs(jumper[0] - x[0]) + abs(jumper[1] - x[1]) for x in p)

    far = lambda p: sum(abs(x[0] - y[0]) + abs(x[1] - y[1]) for x in p for y in p) // 2
    alone = lambda p: sum(all(max(abs(x[0] - y[0]), abs(x[1] - y[1])) > 1 for y in p if y != x) for x in p)
    rim = {(r, c) for r, c in holes if any((r + a, c + b) not in holes for a, b in ways)}
    styles = {
        "natural": lambda p: (alone(p), far(p)),
        "gather": far,
        "lonely": alone,
        "frame": lambda p: (max(x[0] for x in p) - min(x[0] for x in p) + 1) * (max(x[1] for x in p) - min(x[1] for x in p) + 1),
        "pairs": lambda p: -sum((r, c + 1) in p for r, c in p) - sum((r + 1, c) in p for r, c in p),
        "moves": lambda p: -len(after(p)),
        "rim": lambda p: (len(p & rim), far(p)),
    }
    styles = {k: lambda p, n, v=v: v(n) for k, v in styles.items()} | {"outer": outer}

    def play(look, d):
        """自然な手をたどって出会う並びを全部見る。必ず解けるなら (最大, 最少, 合計) を返す。"""

        @lru_cache(maxsize=None)
        def go(p):
            if len(p) == 1:
                return 0, 0, 0
            kept = [n for n in after(p) if lost(n) is None or lost(n) >= d]
            best = min(look(p, n) for n in kept)
            chosen = [n for n in kept if look(p, n) == best]
            if any(lost(n) is not None for n in chosen):
                return None
            below = [go(n) for n in chosen]
            if None in below:
                return None
            seen, todo = set(), [n for n in after(p) if lost(n) and lost(n) < d and look(p, n) <= best]
            traps = bool(todo)
            while todo:
                n = todo.pop()
                if n not in seen:
                    seen.add(n)
                    if lost(n):
                        todo += after(n)
            return max([len(seen)] + [b[0] for b in below]), traps + min(b[1] for b in below), len(seen) + max(b[2] for b in below)

        return go(start)

    def shallowest(look):
        return next(((d, r) for d in range(DEEPEST + 1) if (r := play(look, d)) is not None), (NEVER, (None,) * 3))

    depth, (read, traps, total) = shallowest(styles["natural"])
    others = {k: shallowest(v)[0] for k, v in styles.items() if k != "natural"}
    options = after(start)
    return {
        "pegs": len(start), "depth": depth, "others": min(others.values()), "gather": others["gather"],
        "read": read, "traps": traps, "total": total, "first": len(options),
        "losing": sum(lost(n) is not None for n in options),
    }


def main():
    commands = {
        "boards": boards, "pegs": pegs_, "plans": plans, "supply": supply, "element": element, "levels": levels, "examples": examples,
        "assign": assign, "expected": expected, "verify": verify,
    }
    if len(sys.argv) < 2 or sys.argv[1] not in commands:
        sys.exit(__doc__)
    begin = time.time()
    with Pool(WORKERS) as pool:
        if len(sys.argv) > 2:
            commands[sys.argv[1]](pool, int(sys.argv[2]))
        else:
            commands[sys.argv[1]](pool)
    print(f"（{time.time() - begin:.0f}秒）")


if __name__ == "__main__":
    main()
