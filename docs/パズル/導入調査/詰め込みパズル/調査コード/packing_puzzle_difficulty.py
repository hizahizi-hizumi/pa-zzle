"""詰め込みパズルの難易度の調査: 生成・答えの数・読むモデル・試すモデル・分類。

標準ライブラリだけで動く。乱数は frontend/src/games/problem-seed.ts と同じ列を出すので、
TypeScript へ移すときは同じ seed で同じ問題になることまで突き合わせられる。

盤面は H×W のマスを番号 r*W+c のビットで持つ。ピースは回転だけを許し、裏返しは別の形とする。
使い方は末尾の main（python3 packing_puzzle_difficulty.py <命令> ...）。
"""
import json
import sys
import time
from collections import Counter, defaultdict

MASK32 = 0xFFFFFFFF
MIN_PIECE, MAX_PIECE = 4, 6
NODE_CAP = 20000          # 答えの数を数える探索の打ち切り（人の能力ではない）


# ---------------------------------------------------------------- 乱数（problem-seed.ts と同じ）
def hash_seed(seed):
    h = 0x811C9DC5
    for ch in seed:
        h = ((h ^ ord(ch)) * 0x01000193) & MASK32
    return h


class Random:
    def __init__(self, seed):
        self.state = hash_seed(seed)

    def next(self):
        self.state = (self.state + 0x6D2B79F5) & MASK32
        v = self.state
        v = ((v ^ (v >> 15)) * (v | 1)) & MASK32
        v ^= (v + (((v ^ (v >> 7)) * (v | 61)) & MASK32)) & MASK32
        return ((v ^ (v >> 14)) & MASK32) / 4294967296

    def below(self, n):
        return int(self.next() * n)

    def pick(self, values):
        return values[self.below(len(values))]


# ---------------------------------------------------------------- 形
def normalize(cells):
    a = min(r for r, _ in cells)
    b = min(c for _, c in cells)
    return tuple(sorted((r - a, c - b) for r, c in cells))


def rotate(cells):
    return normalize([(c, -r) for r, c in cells])


def orientations(cells):
    out = [normalize(cells)]
    for _ in range(3):
        out.append(rotate(out[-1]))
    return sorted(set(out))


def kind_of(cells):
    return orientations(cells)[0]


def mirror_kind(cells):
    return kind_of([(r, -c) for r, c in cells])


class Board:
    """枠。cells は使えるマスのビット。"""

    def __init__(self, H, W, cells):
        self.H, self.W, self.cells = H, W, cells
        full = (1 << (H * W)) - 1
        left = sum(1 << (r * W) for r in range(H))
        self.not_left = full & ~left
        self.not_right = full & ~(left << (W - 1))
        self.full = full
        self.near = [0] * (H * W)
        for i in range(H * W):
            self.near[i] = self.grow(1 << i) & ~(1 << i)

    def grow(self, m):
        return (m | (m << self.W) | (m >> self.W) | ((m & self.not_right) << 1) | ((m & self.not_left) >> 1)) & self.full

    def regions(self, m):
        out = []
        while m:
            s = m & -m
            while True:
                t = self.grow(s) & m
                if t == s:
                    break
                s = t
            out.append(s)
            m &= ~s
        return out

    def coords(self, m):
        return [divmod(i, self.W) for i in bits(m)]

    def rows(self):
        return ["".join("." if self.cells >> (r * self.W + c) & 1 else "#" for c in range(self.W)) for r in range(self.H)]


def bits(m):
    out = []
    while m:
        b = m & -m
        out.append(b.bit_length() - 1)
        m ^= b
    return out


def placements(board, kinds):
    """(種類の番号, マスのビット) の並び。種類の順、向きの順、左上からの順。"""
    out = []
    for t, k in enumerate(kinds):
        for o in orientations(k):
            h = max(r for r, _ in o) + 1
            w = max(c for _, c in o) + 1
            base = sum(1 << (r * board.W + c) for r, c in o)
            for r in range(board.H - h + 1):
                for c in range(board.W - w + 1):
                    m = base << (r * board.W + c)
                    if not m & ~board.cells:
                        out.append((t, m))
    return out


def subset_sums(sizes):
    s = 1
    for z in sizes:
        s |= s << z
    return s


# ---------------------------------------------------------------- 答えの数
def count_solutions(board, kinds, limit=2, cap=NODE_CAP, stats=None):
    """答えの集まり（ピースごとのマスの組）、調べた局面の数、打ち切ったか。

    候補が最も少ないマス（同点は番号の小さいマス）から埋める。
    同じ形のピースの入れ替えは同じ答えに数える（種類の番号と残り数で扱う）。
    """
    count = Counter(kinds)
    kinds = sorted(count)
    left = [count[k] for k in kinds]
    size = [len(k) for k in kinds]
    sols, nodes = [], 0

    def go(empty, cands, chosen):
        nonlocal nodes
        if not empty:
            sols.append(tuple(sorted(chosen)))
            return len(sols) >= limit
        nodes += 1
        if nodes > cap:
            return True
        cell = pick_cell(empty, cands)
        if cell is None:
            return False
        sums = None
        for t, m in cands:
            if not m & cell:
                continue
            rest = empty & ~m
            left[t] -= 1
            if rest:
                sums = subset_sums([size[k] for k in range(len(kinds)) for _ in range(left[k])])
                ok = all(sums >> g.bit_count() & 1 for g in board.regions(rest))
            else:
                ok = True
            if ok:
                if left[t]:
                    nxt = [q for q in cands if not q[1] & m]
                else:
                    nxt = [q for q in cands if not q[1] & m and q[0] != t]
                chosen.append(m)
                if go(rest, nxt, chosen):
                    return True
                chosen.pop()
            left[t] += 1
        return False

    go(board.cells, placements(board, kinds), [])
    return sols, nodes, nodes > cap


def pick_cell(empty, cands):
    """候補が最も少ないマス1つのビット。候補0のマスがあれば None。"""
    a = b = c = d = 0
    for _, m in cands:
        d |= c & m
        c |= b & m
        b |= a & m
        a |= m
    if empty & ~a:
        return None
    for few in (empty & ~b, empty & ~c, empty & ~d):
        if few:
            return few & -few
    n = Counter()
    for _, m in cands:
        for i in bits(m):
            n[i] += 1
    best = min(bits(empty), key=lambda i: (n[i], i))
    return 1 << best


# ---------------------------------------------------------------- 生成
def make_frame(rng, H, W, cut, holes):
    """cut マスを欠けと穴で取り除く。欠けは辺から1〜3マスの塊、穴は辺に触れない1〜2マスの塊。"""
    for _ in range(200):
        cells = (1 << (H * W)) - 1
        board = Board(H, W, cells)
        removed = 0
        hole_left = holes
        tries = 0
        while removed < cut and tries < 200:
            tries += 1
            inner = [r * W + c for r in range(1, H - 1) for c in range(1, W - 1)]
            edge = [i for i in range(H * W) if i not in inner]
            is_hole = hole_left > 0
            want = min(cut - removed, 1 + rng.below(2 if is_hole else 3))
            start = rng.pick(inner if is_hole else edge)
            if not cells >> start & 1:
                continue
            lump = 1 << start
            while lump.bit_count() < want:
                nb = bits(board.grow(lump) & cells & ~lump)
                if is_hole:
                    nb = [i for i in nb if i in inner]
                if not nb:
                    break
                lump |= 1 << rng.pick(nb)
            if is_hole and board.grow(lump) & ~cells & ~lump:
                continue  # 穴はほかの欠けや穴とつなげない
            cells &= ~lump
            removed += lump.bit_count()
            if is_hole:
                hole_left -= 1
        if removed != cut or hole_left:
            continue
        b = Board(H, W, cells)
        if frame_ok(b):
            return b
    return None


def frame_ok(b):
    if len(b.regions(b.cells)) != 1:
        return False
    row = (1 << b.W) - 1
    col = sum(1 << (r * b.W) for r in range(b.H))
    if not (b.cells & row and b.cells >> ((b.H - 1) * b.W) & row and b.cells & col and b.cells >> (b.W - 1) & col):
        return False
    if any((b.near[i] & b.cells) == 0 for i in bits(b.cells)):
        return False
    return not rotation_symmetric(b)


def frame_variants(b, mirror=True):
    """枠の回転（mirror なら裏返しも）を (H, W, 行の並び) で返す。"""
    rows = b.rows()
    out = []
    for base in ([rows, [r[::-1] for r in rows]] if mirror else [rows]):
        g = base
        for _ in range(4):
            out.append(tuple(g))
            g = ["".join(g[len(g) - 1 - r][c] for r in range(len(g))) for c in range(len(g[0]))]
    return out


def rotation_symmetric(b):
    v = frame_variants(b, mirror=False)
    return v[0] in v[1:]


def dissect(rng, board, distinct=True, weights=(1, 1, 1), tries=60):
    """枠を4〜6マスのピースに切り分ける。周りの空きが最も少ないマスから伸ばす。"""
    area = board.cells.bit_count()
    for _ in range(tries):
        left = board.cells
        pieces, seen, ok = [], set(), True
        while left:
            cells = bits(left)
            deg = [(board.near[i] & left).bit_count() for i in cells]
            low = min(deg)
            start = rng.pick([i for i, d in zip(cells, deg) if d == low])
            x = rng.next() * sum(weights)
            n = 4 if x < weights[0] else 5 if x < weights[0] + weights[1] else 6
            for _ in range(8):  # 前のピースと同じ形になったら伸ばし直す
                p = 1 << start
                while p.bit_count() < n:
                    nb = bits(board.grow(p) & left & ~p)
                    if not nb:
                        break
                    p |= 1 << rng.pick(nb)
                k = kind_of(board.coords(p))
                if p.bit_count() < MIN_PIECE or not (distinct and k in seen):
                    break
            if p.bit_count() < MIN_PIECE or (distinct and k in seen):
                ok = False
                break
            seen.add(k)
            left &= ~p
            if any(g.bit_count() in (1, 2, 3, 7) for g in board.regions(left)):
                ok = False
                break
            pieces.append(p)
        if ok:
            return pieces
    return None


def resplit(rng, board, pieces, picked, distinct, weights):
    """picked のピースだけを合わせて切り分け直す。"""
    m = 0
    for i in picked:
        m |= pieces[i]
    keep = [p for i, p in enumerate(pieces) if i not in picked]
    sub = Board(board.H, board.W, m)
    new = dissect(rng, sub, distinct, weights, tries=20)
    if not new:
        return None
    out = keep + new
    kinds = [kind_of(board.coords(p)) for p in out]
    if distinct and len(set(kinds)) != len(kinds):
        return None
    return out


def generate(seed, H, W, cut, holes, distinct=True, weights=(1, 1, 1), repair=0, count_limit=12, cap=NODE_CAP, info=None):
    """seed から1問。返り値は (枠, ピースのビットの並び) か None。

    repair が正なら、答えが2つ以上ある盤面で、2つ目の答えと食い違うピースを切り分け直す。
    直した後の答えの数（count_limit まで）が増えなければ採る。repair は直しの試行の上限。
    """
    rng = Random(seed)
    info = info if info is not None else {}
    info.update(nodes=0, repairs=0, why="ok")
    board = make_frame(rng, H, W, cut, holes)
    if not board:
        info["why"] = "frame"
        return None
    pieces = dissect(rng, board, distinct, weights)
    if not pieces:
        info["why"] = "dissect"
        return None
    limit = count_limit if repair else 2

    def measure(ps):
        sols, nodes, cut_off = count_solutions(board, [kind_of(board.coords(p)) for p in ps], limit, cap)
        info["nodes"] += nodes
        return sols, cut_off

    sols, cut_off = measure(pieces)
    info["start"] = len(sols)
    while (len(sols) != 1 or cut_off) and info["repairs"] < repair:
        info["repairs"] += 1
        mine = set(pieces)
        other = [s for s in sols if set(s) != mine]
        if other:
            alt = set(rng.pick(other))
            diff = [i for i, p in enumerate(pieces) if p not in alt]
        else:
            diff = list(range(len(pieces)))
        a = rng.pick(diff)
        touch = [i for i in range(len(pieces)) if i != a and board.grow(pieces[a]) & pieces[i]]
        picked = {a, rng.pick(touch)}
        if len(touch) > 1 and rng.next() < 0.5:
            picked.add(rng.pick(touch))
        new = resplit(rng, board, pieces, picked, distinct, weights)
        if not new:
            continue
        s2, c2 = measure(new)
        if (c2, len(s2)) <= (cut_off, len(sols)):
            pieces, sols, cut_off = new, s2, c2
    if cut_off:
        info["why"] = "cap"
        return None
    if len(sols) != 1:
        info["why"] = "multiple"
        return None
    return board, pieces


# ---------------------------------------------------------------- 読むモデル
SEE_LIMIT = 6   # 頭の中で先を追うときに見る「狭い所」の、入る置き方の数の上限
FOCUS_LIMIT = 999  # 1つに絞ろうとする所の、入る置き方の数の上限（999 は上限なし）
MAX_DEPTH = 2   # 推理とみなす深さ（置いた後さらに何個先まで追うか）


class State:
    """いま空いているマスと、残りのピース（種類ごとの残り数）と、置ける置き方。"""

    __slots__ = ("empty", "left", "cands")

    def __init__(self, empty, left, cands):
        self.empty, self.left, self.cands = empty, left, cands

    def place(self, t, m):
        left = list(self.left)
        left[t] -= 1
        if left[t]:
            c = [q for q in self.cands if not q[1] & m]
        else:
            c = [q for q in self.cands if not q[1] & m and q[0] != t]
        return State(self.empty & ~m, left, c)


class Reader:
    def __init__(self, board, pieces, see=SEE_LIMIT, focus=FOCUS_LIMIT, piece_spots=True, small_gap_only=False, remember=False):
        self.board, self.pieces, self.see, self.focus = board, pieces, see, focus
        # 下の3つは数え方の変種（検査 A3）でだけ変える
        self.piece_spots, self.small_gap_only, self.remember = piece_spots, small_gap_only, remember
        ks = [kind_of(board.coords(p)) for p in pieces]
        self.kinds = sorted(set(ks))
        self.size = [len(k) for k in self.kinds]
        self.left = [ks.count(k) for k in self.kinds]
        self.answer = {p: self.kinds.index(k) for p, k in zip(pieces, ks)}
        self.start = State(board.cells, self.left, placements(board, self.kinds))

    def bad_gap(self, st):
        """残ったすき間のどれかの広さが、残りのピースのマス数の和で作れない。"""
        if self.small_gap_only:
            return any(g.bit_count() < MIN_PIECE for g in self.board.regions(st.empty))
        sums = subset_sums([self.size[t] for t in range(len(self.size)) for _ in range(st.left[t])])
        return any(not sums >> g.bit_count() & 1 for g in self.board.regions(st.empty))

    @staticmethod
    def narrow(st, top):
        """候補が1, 2, ..., top 個のマスのビットの並び。"""
        acc = [0] * (top + 1)
        for _, m in st.cands:
            for j in range(top, 0, -1):
                acc[j] |= acc[j - 1] & m
            acc[0] |= m
        return [st.empty & acc[j] & ~acc[j + 1] for j in range(top)]

    @staticmethod
    def dead(st):
        """どのピースも入らないマスがあるか、置く所の無いピースがある。"""
        a = kinds = 0
        for t, m in st.cands:
            a |= m
            kinds |= 1 << t
        return bool(st.empty & ~a) or any(n and not kinds >> t & 1 for t, n in enumerate(st.left))

    def refute(self, st, t, m, depth, memo):
        """この置き方が行き詰まることを、depth 個先まで追って示せるときの (段, 頭の中で置く数)。

        段 0: 置いたすぐ後に、広さの合わないすき間が残る（見て分かる）
        段 1: 置いたすぐ後に、どのピースも入らない所か、置く所の無いピースが残る
        段 1+d: 置いた後の狭い所（候補が see 個まで）で、どれを置いても段 d までで行き詰まる
        """
        key = (st.empty, tuple(st.left), m)  # 空きが同じでも残りのピースが違うことがある
        known = memo.get(key)
        if known and (known[1] is not None or known[0] >= depth):
            r = known[1]
            return r if r and r[0] <= depth + 1 else None
        nxt = st.place(t, m)
        r = None
        if nxt.empty:
            if self.bad_gap(nxt):
                r = (0, 0)
            elif self.dead(nxt):
                r = (1, 0)
            else:
                for d in range(1, depth + 1):
                    r = self.refute_all(nxt, d, memo)
                    if r:
                        break
        memo[key] = (depth, r)
        return r

    def refute_all(self, st, depth, memo):
        best = None
        for cells in self.narrow(st, self.see):
            seen = set()
            while cells:
                cell = cells & -cells
                cells ^= cell
                opts = tuple(q for q in st.cands if q[1] & cell)
                if opts in seen:
                    continue
                seen.add(opts)
                work = 0
                for t, m in opts:
                    r = self.refute(st, t, m, depth - 1, memo)
                    if r is None:
                        work = None
                        break
                    if r[0] > 0:
                        work += 1 + r[1]
                if work is not None and (best is None or work < best):
                    best = work
        return None if best is None else (1 + depth, best)

    def step(self, st, max_depth, memo):
        """今の盤面で置き場所が1つに決まる所を調べ、最も浅い段で決まるものを返す。

        所は、マス（そこに入る置き方）とピース（置ける所）の2種類。
        返り値: (段, {ピース: (頭の中で置く数, 見て分からない候補の数, 所の候補の数)})。
        段は refute の段の最大。決まる所が無ければ (None, {})。
        """
        spots = [[q for q in st.cands if q[1] >> i & 1] for i in bits(st.empty)]
        if self.piece_spots:
            spots += [[q for q in st.cands if q[0] == t] for t, n in enumerate(st.left) if n == 1]
        for tier in range(max_depth + 2):
            found = {}
            for opts in spots:
                right = [q for q in opts if self.answer.get(q[1]) == q[0]]
                if len(right) != 1 or (tier >= 2 and len(opts) > self.focus):
                    continue
                work = looked = 0
                for q in opts:
                    if q is right[0]:
                        continue
                    r = self.refute(st, q[0], q[1], max(tier - 1, 0), memo)
                    if r is None or r[0] > tier:
                        break
                    if r[0] > 0:
                        work += 1 + r[1]
                        looked += 1
                else:
                    v = (work, looked, len(opts))
                    p = right[0][1]
                    if p not in found or v < found[p]:
                        found[p] = v
            if found:
                return tier, found
        return None, {}

    def solve(self, max_depth=MAX_DEPTH, together=True):
        """決まる所を置き続ける。最も浅い段で決まるピースを全部同時に置く。

        together=False は軽い所から1個ずつ、"last" は重い所から1個ずつ置く。
        """
        st = self.start
        trail = []
        while st.empty:
            memo = {}
            tier, found = self.step(st, max_depth, memo)
            if tier is None:
                return trail, sum(st.left)
            if self.remember == "board" and tier:
                st.cands = [q for q in st.cands if q[1] in self.answer or self.refute(st, *q, tier - 1, memo) is None]
            trail.append(dict(tier=tier, found=found, left=sum(st.left), entry=len(found)))
            pick = max if together == "last" else min
            for p in (found if together is True else [pick(found, key=lambda q: (found[q], q))]):
                st = st.place(self.answer[p], p)
        return trail, 0


# ---------------------------------------------------------------- 試すモデル
def trial(reader, rng, spot="narrow", gap_visible=True, cap=200):
    """頭で先を読まずに、1か所を選んで入るピースを順に置いてみて、行き詰まったら戻す解き方。

    spot: narrow は入る置き方が最も少ないマス、corner は左上から最初の空きマス、
          wall は周りの空きが最も少ないマス（くぼみや角。同点は番号の小さいマス）、
          any は毎回でたらめなマス。
    gap_visible: 広さの合わないすき間が残る置き方は、見て分かるので置かない。
    返り値: 解けるまでに置いた数（cap を超えたら None）と、外した数。
    """
    placed = removed = 0

    def go(st):
        nonlocal placed, removed
        if not st.empty:
            return True
        if spot == "narrow":
            cell = pick_cell(st.empty, st.cands)
            if cell is None:
                return False
        elif spot == "corner":
            cell = st.empty & -st.empty
        elif spot == "wall":
            near = reader.board.near
            cell = 1 << min(bits(st.empty), key=lambda i: ((near[i] & st.empty).bit_count(), i))
        else:
            cell = 1 << rng.pick(bits(st.empty))
        opts = [q for q in st.cands if q[1] & cell]
        while opts:
            t, m = opts.pop(rng.below(len(opts)))
            nxt = st.place(t, m)
            if gap_visible and nxt.empty and reader.bad_gap(nxt):
                continue
            placed += 1
            if placed > cap:
                return None
            r = go(nxt)
            if r or r is None:
                return r
            removed += 1
        return False

    return (placed if go(reader.start) else None), removed


def expected_wrong(reader, cap=NODE_CAP):
    """狭い所から試すときの、正しくない置き方を置く数の期待値（乱数を使わない）。

    候補の順がでたらめなら、正しくない候補が正しい候補より先に試されるのは半分なので、
    答えの道筋の上の、正しくない候補それぞれの下の置き方の数を足して半分にする。
    """
    nodes = 0

    def size(st):
        """この盤面を行き詰まるまで全部試すときに置く数。"""
        nonlocal nodes
        nodes += 1
        if nodes > cap:
            raise OverflowError
        cell = pick_cell(st.empty, st.cands)
        if cell is None:
            return 0
        n = 0
        for t, m in st.cands:
            if m & cell:
                nxt = st.place(t, m)
                if not reader.bad_gap(nxt):
                    n += 1 + size(nxt)
        return n

    st, total = reader.start, 0
    try:
        while st.empty:
            cell = pick_cell(st.empty, st.cands)
            for t, m in st.cands:
                if m & cell:
                    if reader.answer.get(m) == t:
                        right = (t, m)
                    else:
                        nxt = st.place(t, m)
                        if not reader.bad_gap(nxt):
                            total += 1 + size(nxt)
            st = st.place(*right)
    except OverflowError:
        return None
    return total / 2


# ---------------------------------------------------------------- 問題の特徴
def structure(board, pieces):
    """見た目と切り離しやすさ。"""
    n = len(pieces)
    touch = [[0] * n for _ in range(n)]
    for i in range(n):
        for c in bits(pieces[i]):
            for d in bits(board.near[c]):
                for j in range(n):
                    if j != i and pieces[j] >> d & 1:
                        touch[i][j] += 1
    seam, block, turn = 99, 0, 0
    for s in range(1, 1 << n):
        k = s.bit_count()
        if k < 2 or k == n:
            continue
        inside = [i for i in range(n) if s >> i & 1]
        if n - k >= 2 and s & 1:
            seam = min(seam, sum(touch[i][j] for i in inside for j in range(n) if not s >> j & 1))
        m = 0
        for i in inside:
            m |= pieces[i]
        cells = board.coords(m)
        h = max(r for r, _ in cells) - min(r for r, _ in cells) + 1
        w = max(c for _, c in cells) - min(c for _, c in cells) + 1
        if h * w == len(cells):
            block = max(block, k)
        shape = normalize(cells)
        if rotate(rotate(shape)) == shape:
            turn = max(turn, k)
    kinds = [kind_of(board.coords(p)) for p in pieces]
    mirror = sum(1 for k in set(kinds) if mirror_kind(k) != k and mirror_kind(k) in kinds) // 2
    return dict(seam=seam, block=block, turn=turn, mirror=mirror, same=n - len(set(kinds)))


def read_features(trail, stuck, n):
    """読むモデルの道筋から取る特徴。"""
    tiers = [s["tier"] for s in trail]
    easy = [min(s["found"].values()) for s in trail]
    f = dict(stuck=stuck, top=max(tiers) if tiers else -1, steps=len(trail))
    for t in range(MAX_DEPTH + 2):
        f[f"n{t}"] = tiers.count(t)
    f["look"] = sum(t >= 1 for t in tiers)       # 見て分かるだけでは進めない所の数
    f["deep"] = sum(t >= 2 for t in tiers)       # 2個目以降まで追う所の数
    f["work"] = sum(e[0] for e in easy)          # 頭の中で置く数の合計
    f["peak"] = max((e[0] for e in easy), default=0)
    f["opts"] = max((e[2] for e in easy), default=0)
    glance = sum(sum(v[0] == 0 and v[2] <= 3 for v in s["found"].values()) for s in trail)
    f["glance"] = glance / n                     # 一目で分かる所で決まるピースの割合
    f["first_tier"] = tiers[0] if tiers else -1
    f["entry"] = trail[0]["entry"] if trail else 0
    # 最初に見て分かるだけで進めなくなるまでに置けたピースの数
    f["before"] = next((n - s["left"] for s in trail if s["tier"] >= 1), n if not stuck else n - stuck)
    f["last_deep_left"] = min((s["left"] for s in trail if s["tier"] >= 2), default=0)
    return f


def analyze(board, pieces, together=True, **kw):
    """(特徴, Reader)。kw は Reader の数え方の変種。"""
    reader = Reader(board, pieces, **kw)
    trail, stuck = reader.solve(together=together)
    f = read_features(trail, stuck, len(pieces))
    f.update(H=board.H, W=board.W, cells=board.cells.bit_count(), pieces=len(pieces))
    return f, reader


# ---------------------------------------------------------------- 分類（決めた案 F）
WEIGHTS = (1, 2, 3)   # 4・5・6マスのピースを選ぶ重み
# sizes は (短い辺, 長い辺)。deep は2手先以上の読みが要る所の数。work は1か所を決めるのに頭の中で置く数の最大。
# before は、見て分かるだけで進めるピースの数の上限。spot は、いちばん狭い所の候補の数の上限。
# wrong は、狭い所から試す人が置いてしまう誤りの数の期待値 ÷ ピースの数 の下限。
LEVELS = {
    1: dict(sizes=((5, 5), (5, 6)), top=0, deep=(0, 0), work=(0, 0), before=99, spot=8, wrong=0.0),
    2: dict(sizes=((5, 6), (6, 6)), top=1, deep=(0, 0), work=(1, 6), before=3, spot=99, wrong=0.0),
    3: dict(sizes=((6, 6), (6, 7)), top=2, deep=(1, 9), work=(2, 12), before=2, spot=99, wrong=0.5),
    4: dict(sizes=((6, 7), (7, 7), (7, 8)), top=3, deep=(1, 1), work=(4, 16), before=2, spot=99, wrong=1.0),
    5: dict(sizes=((7, 8), (8, 8)), top=3, deep=(2, 9), work=(6, 24), before=1, spot=99, wrong=2.0),
}
CUT_SHARES = {1: (.10, .15, .20), 2: (.10, .15, .20), 3: (.12, .16, .20), 4: (.14, .18, .22), 5: (.16, .19, .22)}
HOLES = (0, 1, 2)


def classify(f):
    """特徴から (状態, レベル)。答えが1つであることは生成が確かめている。

    unsupported: 3手先まで読んでも止まる（試し置きが要る）か、期待値の計算を打ち切った
    unlisted-combination: どのレベルの組にも当たらない
    """
    if f["stuck"] or f["wrong"] is None:
        return "unsupported", None
    size = tuple(sorted((f["H"], f["W"])))
    for level, d in LEVELS.items():
        if (size in d["sizes"] and f["top"] == d["top"] and d["deep"][0] <= f["deep"] <= d["deep"][1]
                and (level != 4 or f["deep_each"] == 1)  # どちらの数え方でも1回だけの問題に限る
                and d["work"][0] <= f["peak"] <= d["work"][1] and f["before"] <= d["before"]
                and f["opts"] <= d["spot"] and f["wrong"] / f["pieces"] >= d["wrong"]
                and (level > 1 or f["steps"] >= 2)):
            return "classified", level
    return "unlisted-combination", None


def assess(board, pieces, **kw):
    """(状態, レベル, 特徴)。盤面とピース（答え）だけで決まる。"""
    f, reader = analyze(board, pieces, **kw)
    f["wrong"] = None if f["stuck"] else expected_wrong(reader)
    # 1個ずつ置いて数えた、2手先以上の読みが要る所の数（最大の段が3で、同時に置く数え方で1回のときだけ測る）
    f["deep_each"] = f["deep"]
    if f["top"] == 3 and f["deep"] == 1 and not f["stuck"]:
        f["deep_each"] = sum(t["tier"] >= 2 for t in reader.solve(together=False)[0])
    return (*classify(f), f)


def conditions(level):
    """レベルごとの生成条件 (H, W, 欠けと穴のマス数, 穴の数) の並び。番号の順に巡回する。"""
    out = []
    for share in CUT_SHARES[level]:
        for holes in HOLES:
            for h, w in LEVELS[level]["sizes"]:
                out.append((w, h, round(h * w * share), holes))   # 縦を長い辺にする
    return out


def problem_key(board, pieces):
    """回転と裏返しで重なる問題を同じにするキー（枠と答えの切り分け）。"""
    best = None
    for k in range(8):
        b, ps = transform(board, pieces, k)
        label = {}
        g = []
        for i in range(b.H * b.W):
            j = next((n for n, p in enumerate(ps) if p >> i & 1), None)
            g.append(0 if j is None else label.setdefault(j, len(label) + 1))
        key = (b.H, b.W, tuple(g))
        if best is None or key < best:
            best = key
    return best


def transform(board, pieces, k):
    """k % 4 回の90度回転と、k >= 4 なら左右の裏返し。"""
    b, ps = board, pieces
    for _ in range(k % 4):
        b, ps = remap(b, ps, b.W, b.H, lambda r, c, h=b.H: (c, h - 1 - r))
    if k >= 4:
        b, ps = remap(b, ps, b.H, b.W, lambda r, c, w=b.W: (r, w - 1 - c))
    return b, ps


def remap(b, ps, H, W, f):
    def go(m):
        out = 0
        for r, c in b.coords(m):
            r, c = f(r, c)
            out |= 1 << (r * W + c)
        return out
    return Board(H, W, go(b.cells)), [go(p) for p in ps]


def candidate(level, number, prefix="packing-puzzle"):
    """候補の番号から (問題か None, 状態, 実際のレベル, 特徴)。"""
    cs = conditions(level)
    H, W, cut, holes = cs[number % len(cs)]
    info = {}
    seed = f"{prefix}-{level}-{number}"
    made = generate(seed, H, W, cut, holes, weights=WEIGHTS, info=info)
    if not made:
        return None, info["why"], None, info
    status, got, f = assess(*made)
    f.update(seed=seed, cut=cut, holes=holes, nodes=info["nodes"])
    return made, status, got, f


def answer_rows(board, pieces):
    """答えを文字の格子にする。# は枠の外、A から順にピース。"""
    out = []
    for r in range(board.H):
        row = ""
        for c in range(board.W):
            i = r * board.W + c
            n = next((n for n, p in enumerate(pieces) if p >> i & 1), None)
            row += "#" if n is None else chr(65 + n)
        out.append(row)
    return out


def from_rows(rows):
    """answer_rows の逆。"""
    H, W = len(rows), len(rows[0])
    masks = defaultdict(int)
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch != "#":
                masks[ch] |= 1 << (r * W + c)
    ps = [masks[k] for k in sorted(masks)]
    return Board(H, W, sum(ps)), ps
