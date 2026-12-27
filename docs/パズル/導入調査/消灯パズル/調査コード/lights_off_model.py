"""消灯パズルの盤・答え・決まった手順(光を下へ追う手順)の計算。標準ライブラリだけを使う。

盤はマスのある所を "#"、穴を "." とした行の並び。押すマスの集合と明かりは int のビットで持つ。
"""
from itertools import combinations


def popcount(x):
    return x.bit_count()


class Board:
    def __init__(self, rows):
        self.rows = rows
        self.cells = [(r, c) for r, row in enumerate(rows) for c, ch in enumerate(row) if ch == "#"]
        self.index = {cell: i for i, cell in enumerate(self.cells)}
        self.n = len(self.cells)
        self.full = (1 << self.n) - 1
        self.footprint = []
        for r, c in self.cells:
            mask = 0
            for cell in ((r, c), (r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)):
                if cell in self.index:
                    mask |= 1 << self.index[cell]
            self.footprint.append(mask)
        self.kernel = self._kernel()
        self.coset = [0]
        for vector in self.kernel:
            self.coset += [x ^ vector for x in self.coset]

    def _kernel(self):
        pivots, kernel = {}, []
        for i in range(self.n):
            value, combo = self.footprint[i], 1 << i
            while value:
                high = value.bit_length() - 1
                if high not in pivots:
                    pivots[high] = (value, combo)
                    break
                value ^= pivots[high][0]
                combo ^= pivots[high][1]
            if not value:
                kernel.append(combo)
        return kernel

    def lights(self, presses):
        out = 0
        while presses:
            low = presses & -presses
            out ^= self.footprint[low.bit_length() - 1]
            presses ^= low
        return out

    def minimum(self, presses):
        """同じ明かりを消す組み合わせのうち、押すマスが最も少ないもの。"""
        return min((presses ^ k for k in self.coset), key=popcount)

    def connected(self):
        seen, todo = 1, 1
        while todo:
            low = todo & -todo
            todo ^= low
            new = self.footprint[low.bit_length() - 1] & ~seen
            seen |= new
            todo |= new
        return seen == self.full


DIRECTIONS = {"下": (1, 0), "上": (-1, 0), "右": (0, 1), "左": (0, -1)}


class Chase:
    """1つの向きへ光を追う手順。

    次のマス(下向きなら真下)が無いマスには「最後に残る明かり」が出る。
    前のマスが無いマスは、手順からは押すかどうかが決まらず「当てずっぽうで決めるマス」になる。
    四角い盤ではどちらも1段分。穴があると、穴の手前と穴の先でも同じことが起きる。
    """

    def __init__(self, board, direction="下", table=True):
        self.board = board
        dr, dc = DIRECTIONS[direction]
        order = sorted(range(board.n), key=lambda i: (board.cells[i][0] * dr + board.cells[i][1] * dc, i))
        self.steps, self.free, self.ends = [], [], 0
        for i in order:
            r, c = board.cells[i]
            after = board.index.get((r + dr, c + dc))
            if after is None:
                self.ends |= 1 << i
            else:
                self.steps.append((i, after))
            if (r - dr, c - dc) not in board.index:
                self.free.append(i)
        self.s = len(self.free)
        self.free_mask = sum(1 << i for i in self.free)
        # 当てずっぽうで決めるマスを1つ押して追ったときの、押すマスの全体と残る明かり
        self.unit = [self.run(0, 1 << i) for i in self.free]
        if table:
            self._build_table()

    def run(self, lights, first=0):
        """first を押してから追う。戻り値は (押したマス, 残った明かり)。"""
        presses, state = first, lights ^ self.board.lights(first)
        for cell, after in self.steps:
            if state >> cell & 1:
                presses ^= 1 << after
                state ^= self.board.footprint[after]
        return presses, state

    def _build_table(self):
        """押す数の少ない順に試す並びで、残る明かり -> 最初に当たる試しの番号・そこまでの総タップ数・押すマス。"""
        self.table = {}
        total_taps, previous, trial = 0, 0, 0
        for weight in range(self.s + 1):
            for combo in combinations(range(self.s), weight):
                presses = residue = 0
                for j in combo:
                    presses ^= self.unit[j][0]
                    residue ^= self.unit[j][1]
                # 前の試しの続きから次の試しへ移る。2つの試しの違いだけを押せばよい
                total_taps += popcount(presses ^ previous)
                previous = presses
                trial += 1
                if residue not in self.table:
                    self.table[residue] = (trial, total_taps, presses)

    def solve(self, lights):
        """(素朴な試しの数, 素朴な総タップ数, 対応表での総タップ数, 消えたときの点の集合, 1回で消えたか)"""
        first, residue = self.run(lights)
        trial, taps, presses = self.table[residue]
        return trial, popcount(first) + taps, popcount(first) + popcount(presses), first ^ presses, residue == 0


def greedy_read(board, lights):
    """形だけを見る読み: 点いているマスが最も多く減るマスを押し続ける。消えなければ None。"""
    presses = 0
    while lights:
        best = max(range(board.n), key=lambda i: popcount(lights) - popcount(lights ^ board.footprint[i]))
        after = lights ^ board.footprint[best]
        if popcount(after) >= popcount(lights):
            return None
        presses ^= 1 << best
        lights = after
    return presses


def reading_search(board, lights, limit, cap=20000):
    """最少の数を知って頭の中で探す読みの代わり。戻り値は (調べた枝の数, 見つかったか)。

    押せる候補が最も少ない点いたマスを選び、明かりが多く減る候補から試す。
    残りの数で消し切れない明かりが残る枝は打ち切る。cap に達したら打ち切る。
    """
    fp = board.footprint
    nodes = 0

    def visit(state, left, allowed):
        nonlocal nodes
        nodes += 1
        if not state:
            return True
        if popcount(state) > 5 * left or nodes >= cap:
            return False
        rest, best = state, None
        while rest:
            low = rest & -rest
            rest ^= low
            candidates = fp[low.bit_length() - 1] & allowed
            if best is None or popcount(candidates) < popcount(best):
                best = candidates
                if popcount(best) < 2:
                    break
        options = []
        while best:
            low = best & -best
            best ^= low
            options.append(low)
        options.sort(key=lambda p: popcount(state ^ fp[p.bit_length() - 1]))
        for option in options:
            allowed &= ~option
            if visit(state ^ fp[option.bit_length() - 1], left - 1, allowed):
                return True
            if nodes >= cap:
                return False
        return False

    found = visit(lights, limit, board.full)
    return nodes, found


def intact_crosses(board, presses):
    """押した跡のうち、ほかの跡と重ならず形がそのまま見えるものの数。"""
    marks = [board.footprint[i] for i in range(board.n) if presses >> i & 1]
    return sum(all(not (a & b) for j, b in enumerate(marks) if j != i) for i, a in enumerate(marks))


def rectangle(height, width):
    return ["#" * width] * height
