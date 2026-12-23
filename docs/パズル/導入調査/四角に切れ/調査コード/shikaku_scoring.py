"""四角に切れ（shikaku）採点の前提の調査。

称えたい解き方を選ぶための、問題の構造・引き損ね・置き違いの性質を測る。採点項目・計測方法・配点は決めない。
標準ライブラリだけで動く。盤は seed を固定して作る（実験の条件。レベルの設計でも完成仕様でもない）。

    python3 docs/パズル/導入調査/四角に切れ/調査コード/shikaku_scoring.py

用語
- 合う四角: 数字をちょうど1つ含み、その数字がマスの数と同じ四角（盤で色が付く）
- 反する四角: それ以外の四角（盤で赤くなる）
- 置き違い: 合う四角のうち、答えの四角ではないもの

測るもの
1. structure: 四角の数・大きさ・最初の置き方の候補の数・候補を絞る読みだけで解けるか
2. slip: 答えの四角を引くとき角が1マスずれた四角が、合う四角になる割合。
   解く途中の盤で、ずれた四角が既に引いてある正しい四角へ重なる（重ねて引くと消してしまう）割合
3. wrong: 解く途中の盤に置き違いを1つ置いたとき、矛盾がどれだけ早く見えるか
     glance : 空きのひとかたまりのマスの数と、その中の数字の合計が合わない（空きを見れば分かる）
     look   : 置き方が無くなった数字か、どの数字からも届かないマスがある（1つずつ調べれば分かる）
     round1, round2, round3+ : 候補を絞る読みを1巡・2巡・3巡以上進めると矛盾が出る
     silent : 候補を絞る読みを進め切っても矛盾が出ない
   と、盤に置ける合う四角から当てずっぽうに選んで答えに当たる割合
4. player: 読まずに試す人の、消えた四角の数。消えた四角を「クリアの盤に残らなかった合う四角（置き違い）」と
   「クリアの盤にもある四角（巻き添え）」に分ける
     careful : 盤の空きで置き方が1つに決まる四角を引き、止まったら候補の最も少ない数字で試す。
               glance か look の矛盾が見えたら、最後に試した所まで消して戻る
     rough   : 決まる四角を探さず、候補の最も少ない数字から順に試す。glance か look の矛盾が見えたら戻る

候補を絞る読み（1巡で全部の数字と全部のマスに1回ずつ当てる）
  a. ある数字がどう置いても入るマスは、ほかの数字の四角には入らない
  b. 1つの数字からしか届かないマスは、その数字の四角に入る
"""

from __future__ import annotations

import random
import statistics
import time

# (名前, 高さ, 幅, 四角の最大のマス数, 盤の数)
CONDITIONS = (
    ("7x7 小", 7, 7, 6, 30),
    ("7x7 大", 7, 7, 12, 30),
    ("10x10 小", 10, 10, 6, 20),
    ("10x10 大", 10, 10, 15, 20),
)
PLAYER_TRIALS = 5
PLAYER_LIMIT = 3000


def rect_mask(W, r0, c0, r1, c1):
    m = 0
    for r in range(r0, r1 + 1):
        for c in range(c0, c1 + 1):
            m |= 1 << (r * W + c)
    return m


def bits(m):
    while m:
        b = m & -m
        yield b.bit_length() - 1
        m ^= b


# ---- 盤の作成 ---------------------------------------------------------------

def random_partition(rng, H, W, max_area):
    """左上の空きから順に、乱数で選んだ四角を敷く。1マスの四角は作らない。"""
    full = (1 << (H * W)) - 1
    while True:
        used, rects = 0, []
        while used != full:
            p = next(bits(~used & full))
            r, c = divmod(p, W)
            options = []
            for h in range(1, H - r + 1):
                for w in range(1, W - c + 1):
                    if not 2 <= h * w <= max_area:
                        continue
                    m = rect_mask(W, r, c, r + h - 1, c + w - 1)
                    if not m & used:
                        # 細長い帯に偏らないよう、縦横の差が大きいほど選びにくくする
                        options.append(((r, c, r + h - 1, c + w - 1), m, h * w / (1 + abs(h - w))))
            if not options:
                break
            rect, m, _ = rng.choices(options, [o[2] for o in options])[0]
            used |= m
            rects.append(rect)
        if used == full:
            return rects


class Board:
    def __init__(self, H, W, rects, spots):
        self.H, self.W, self.rects, self.spots = H, W, rects, spots
        self.full = (1 << (H * W)) - 1
        self.masks = [rect_mask(W, *q) for q in rects]
        self.values = [bin(m).count("1") for m in self.masks]
        self.number_mask = sum(1 << p for p in spots)
        self.cands = [self._cands(i) for i in range(len(spots))]

    def _cands(self, i):
        H, W, n = self.H, self.W, self.values[i]
        r, c = divmod(self.spots[i], W)
        others = self.number_mask & ~(1 << self.spots[i])
        out = []
        for h in range(1, min(H, n) + 1):
            if n % h or n // h > W:
                continue
            w = n // h
            for r0 in range(max(0, r - h + 1), min(r, H - h) + 1):
                for c0 in range(max(0, c - w + 1), min(c, W - w) + 1):
                    m = rect_mask(W, r0, c0, r0 + h - 1, c0 + w - 1)
                    if not m & others:
                        out.append(m)
        return out

    def fit(self, mask):
        """合う四角なら数字の番号、反する四角なら None。"""
        inside = mask & self.number_mask
        if bin(inside).count("1") != 1:
            return None
        i = self.spots.index(inside.bit_length() - 1)
        return i if bin(mask).count("1") == self.values[i] else None


def reading_round(board, cands):
    """候補を絞る読みを1巡。矛盾なら None、進めば新しい候補、進まなければ同じ候補。"""
    n = len(cands)
    must, reach = [], []
    for cs in cands:
        if not cs:
            return None
        a, o = board.full, 0
        for m in cs:
            a &= m
            o |= m
        must.append(a)
        reach.append(o)
    once = twice = 0
    for o in reach:
        twice |= once & o
        once |= o
    if once != board.full:
        return None
    only = once & ~twice
    out = []
    for i in range(n):
        blocked = 0
        for j in range(n):
            if j != i:
                blocked |= must[j]
        need = only & reach[i]
        cs = [m for m in cands[i] if not m & blocked and m & need == need]
        if not cs:
            return None
        out.append(cs)
    return out


def size(cands):
    return sum(map(len, cands))


def read_out(board, cands):
    """絞り切った候補。矛盾なら None。"""
    while True:
        nxt = reading_round(board, cands)
        if nxt is None:
            return None
        if size(nxt) == size(cands):
            return cands
        cands = nxt


def solutions(board, limit=2):
    found = []

    def go(cands):
        cands = read_out(board, cands)
        if cands is None or len(found) >= limit:
            return
        open_ = [i for i, cs in enumerate(cands) if len(cs) > 1]
        if not open_:
            found.append([cs[0] for cs in cands])
            return
        i = min(open_, key=lambda k: len(cands[k]))
        for m in cands[i]:
            go([[m] if k == i else cs for k, cs in enumerate(cands)])
            if len(found) >= limit:
                return

    go(board.cands)
    return found


def make_board(rng, H, W, max_area):
    """答えが1つになるまで、答えが割れた四角の数字の場所を引き直す。"""
    while True:
        rects = random_partition(rng, H, W, max_area)
        cells = [list(bits(rect_mask(W, *q))) for q in rects]
        spots = [rng.choice(cs) for cs in cells]
        for _ in range(40):
            board = Board(H, W, rects, spots)
            found = solutions(board)
            if len(found) == 1:
                return board
            split = [i for i in range(len(rects)) if any(s[i] != board.masks[i] for s in found)]
            for i in split:
                spots[i] = rng.choice(cells[i])


# ---- 盤の見え方 --------------------------------------------------------------

def visible_cands(board, placed):
    """引いてある四角（数字の番号 → 四角）だけから見た、残りの数字の候補。"""
    used = 0
    for m in placed.values():
        used |= m
    return [
        [placed[i]] if i in placed else [m for m in cs if not m & used]
        for i, cs in enumerate(board.cands)
    ]


def glance_conflict(board, placed):
    used = 0
    for m in placed.values():
        used |= m
    free = board.full & ~used
    W, H = board.W, board.H
    while free:
        start = free & -free
        comp, frontier = start, [start.bit_length() - 1]
        while frontier:
            p = frontier.pop()
            r, c = divmod(p, W)
            for rr, cc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if 0 <= rr < H and 0 <= cc < W:
                    b = 1 << (rr * W + cc)
                    if free & b and not comp & b:
                        comp |= b
                        frontier.append(rr * W + cc)
        total = sum(board.values[i] for i, p in enumerate(board.spots) if comp >> p & 1)
        if total != bin(comp).count("1"):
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
    rounds = 0
    while True:
        rounds += 1
        nxt = reading_round(board, cands)
        if nxt is None:
            return f"round{rounds}" if rounds < 3 else "round3+"
        if size(nxt) == size(cands):
            return "silent"
        cands = nxt


def reading_order(board, rng):
    """読みで決まった順に答えの四角を並べる。読みで止まったら、残りは乱順に足す。"""
    order, cands = [], board.cands
    while True:
        new = [i for i, cs in enumerate(cands) if len(cs) == 1 and i not in order]
        rng.shuffle(new)
        order += new
        nxt = reading_round(board, cands)
        if size(nxt) == size(cands):
            break
        cands = nxt
    rest = [i for i in range(len(board.spots)) if i not in order]
    rng.shuffle(rest)
    return order + rest


# ---- 引き損ね ----------------------------------------------------------------

AXIS = ((1, 0), (-1, 0), (0, 1), (0, -1))
DIAGONAL = ((1, 1), (1, -1), (-1, 1), (-1, -1))


def slip_stats(board, order, stats):
    H, W = board.H, board.W
    half = order[: len(order) // 2]
    for i, (r0, c0, r1, c1) in enumerate(board.rects):
        placed = 0
        for j in half:
            if j != i:
                placed |= board.masks[j]
        corners = {((r0, c0), (r1, c1)), ((r1, c1), (r0, c0)), ((r0, c1), (r1, c0)), ((r1, c0), (r0, c1))}
        for start, end in corners:
            for kind, steps, move_start, move_end in (
                ("終点が縦か横に1", AXIS, 0, 1),
                ("終点が斜めに1", DIAGONAL, 0, 1),
                ("始点が縦か横に1", AXIS, 1, 0),
                ("始点も終点も同じ向きに1", AXIS + DIAGONAL, 1, 1),
            ):
                for dr, dc in steps:
                    a = (start[0] + dr * move_start, start[1] + dc * move_start)
                    b = (end[0] + dr * move_end, end[1] + dc * move_end)
                    if not all(0 <= r < H and 0 <= c < W for r, c in (a, b)):
                        continue
                    m = rect_mask(W, min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1]))
                    s = stats.setdefault(kind, [0, 0, 0])
                    s[0] += 1
                    s[1] += board.fit(m) is not None
                    s[2] += bool(m & placed)


# ---- 試す人 ------------------------------------------------------------------

def play(board, rng, careful):
    """戻り値: (引いた数, 置き違いの消えた数, 巻き添えで消えた数)。上限に達したら None。"""
    placed, stack = {}, []  # stack: (試した時点で引いてあった数字の並び, 数字, 残りの候補)
    history = []
    draws = wrong = innocent = 0

    def put(i, m):
        nonlocal draws
        placed[i] = m
        history.append(i)
        draws += 1

    while True:
        cands = visible_cands(board, placed)
        if glance_conflict(board, placed) or look_conflict(board, cands):
            while True:
                keep, i, rest = stack.pop()
                while len(history) > keep:
                    j = history.pop()
                    if placed.pop(j) == board.masks[j]:
                        innocent += 1
                    else:
                        wrong += 1
                if rest:
                    break
            stack.append((keep, i, rest[1:]))
            put(i, rest[0])
        elif len(placed) == len(board.spots):
            return draws, wrong, innocent
        else:
            open_ = [i for i in range(len(cands)) if i not in placed]
            forced = None
            if careful:
                once = twice = 0
                for i in open_:
                    o = 0
                    for m in cands[i]:
                        o |= m
                    twice |= once & o
                    once |= o
                only = once & ~twice
                for i in open_:
                    cs = cands[i]
                    if len(cs) > 1:
                        need = 0
                        for m in cs:
                            need |= m
                        need &= only
                        cs = [m for m in cs if m & need == need]
                    if len(cs) == 1:
                        forced = (i, cs[0])
                        break
            if forced:
                put(*forced)
            else:
                least = min(len(cands[i]) for i in open_)
                i = rng.choice([k for k in open_ if len(cands[k]) == least])
                cs = cands[i][:]
                rng.shuffle(cs)
                stack.append((len(history), i, cs[1:]))
                put(i, cs[0])
        if draws >= PLAYER_LIMIT:
            return None


# ---- 実行 --------------------------------------------------------------------

def mmm(xs):
    return f"{min(xs):g}/{statistics.median(xs):g}/{max(xs):g}" if xs else "-"


def pct(a, b):
    return f"{100 * a / b:.1f}%" if b else "-"


def main():
    slip = {}
    for k, (name, H, W, max_area, count) in enumerate(CONDITIONS):
        t = time.time()
        boards = [make_board(random.Random(1000 * (k + 1) + s), H, W, max_area) for s in range(count)]
        readable = [read_out(b, b.cands) for b in boards]
        readable = [all(len(cs) == 1 for cs in c) for c in readable]
        print(f"\n## {name}（四角は2〜{max_area}マス、{count}盤）")
        print(f"structure: 四角の数 {mmm([len(b.spots) for b in boards])}"
              f" / 数字ごとの最初の候補 {mmm([len(cs) for b in boards for cs in b.cands])}"
              f" / 候補を絞る読みだけで解けた盤 {sum(readable)}/{count}")

        wrong = {"読みで決まる": {}, "読みが止まる": {}}
        hit = {"読みで決まる": [], "読みが止まる": []}
        for s, (b, ok) in enumerate(zip(boards, readable)):
            rng = random.Random(90000 + 1000 * k + s)
            order = reading_order(b, rng)
            slip_stats(b, order, slip)
            group = "読みで決まる" if ok else "読みが止まる"
            for done in range(len(order)):
                placed = {i: b.masks[i] for i in order[:done]}
                cands = visible_cands(b, placed)
                open_ = order[done:]
                hit[group].append(statistics.mean(1 / len(cands[i]) for i in open_))
                for i in open_:
                    for m in cands[i]:
                        if m != b.masks[i]:
                            c = classify_wrong(b, {**placed, i: m})
                            wrong[group][c] = wrong[group].get(c, 0) + 1
        for group, w in wrong.items():
            n = sum(w.values())
            parts = " ".join(f"{c} {pct(w.get(c, 0), n)}" for c in ("glance", "look", "round1", "round2", "round3+", "silent"))
            print(f"wrong {group}盤（{n}件）: {parts} / 当てずっぽうが当たる割合の中央値 "
                  + (f"{statistics.median(hit[group]):.2f}" if hit[group] else "-"))

        for label, careful in (("careful", True), ("rough", False)):
            for group, flag in (("読みで決まる", True), ("読みが止まる", False)):
                rs = [
                    play(b, random.Random(500000 + 10000 * k + 100 * s + t_), careful)
                    for s, (b, ok) in enumerate(zip(boards, readable)) if ok == flag
                    for t_ in range(PLAYER_TRIALS)
                ]
                done = [r for r in rs if r]
                zero = sum(r[1] + r[2] == 0 for r in done)
                print(f"player {label} {group}盤（{len(rs)}回、打ち切り {len(rs) - len(done)}）: 引いた数 {mmm([r[0] for r in done])}"
                      f" / 置き違い {mmm([r[1] for r in done])} / 巻き添え {mmm([r[2] for r in done])}"
                      f" / 1つも消えない {pct(zero, len(rs))}")
        print(f"（{time.time() - t:.1f} 秒）")

    print("\n## slip（4条件の全部の盤。答えの四角 × 引き始めの角 × ずれの向き。盤の外へ出るずれは除く）")
    for kind, (n, fit, over) in slip.items():
        print(f"{kind}: {n}件 / 合う四角になる {fit}件 {pct(fit, n)} / 引いてある正しい四角に重なる {pct(over, n)}")


if __name__ == "__main__":
    main()
