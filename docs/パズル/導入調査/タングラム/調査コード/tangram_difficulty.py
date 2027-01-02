"""タングラムの難易度の調査: 影の生成・埋め方の数・読むモデル・試すモデル。

標準ライブラリだけで動く。長さの単位 u は小さい三角形の短い辺。
座標は (a + b√2) / √2 の整数の組 (a, b) で正確に持つ。点は4つの整数を1つの整数に詰めて持つので、
平行移動は足し算、同じ点かどうかは等号で決まる。重なりの判定だけ小数を使う（値の間隔に比べて誤差は十分小さい）。

向きは45度刻みの 0〜7。ピースの向きは2組に分かれる。
組0: 長さが 1・2 の辺が縦横を向き、√2・2√2 の辺が斜めを向く。組1: その逆。
"""
import json
import math
import random
import sys
import time
from collections import Counter

R2 = math.sqrt(2)
EPS = 1e-6
M = 1 << 12
KINDS = "BMSQP"
SET = (2, 1, 2, 1, 1)
AREA2 = (4, 2, 1, 2, 2)  # 面積 × 2
# 組0の向き。頂点は u 単位の整数。B 大・M 中・S 小・Q 正方形・P 平行四辺形
BASE = {
    "B": [(0, 0), (2, 0), (0, 2)],
    "M": [(0, 0), (1, 1), (-1, 1)],
    "S": [(0, 0), (1, 0), (0, 1)],
    "Q": [(0, 0), (1, 0), (1, 1), (0, 1)],
    "P": [(0, 0), (1, 0), (2, 1), (1, 1)],
}


def pack(p):
    (ax, bx), (ay, by) = p
    return ((ax * M + bx) * M + ay) * M + by


def unpack(k):
    out = []
    for _ in range(4):
        r = (k + M // 2) % M - M // 2
        out.append(r)
        k = (k - r) // M
    by, ay, bx, ax = out
    return ax, bx, ay, by


def xy(k):
    ax, bx, ay, by = unpack(k)
    return ax + bx * R2, ay + by * R2


def turn45(p):
    """45度回す。x' = (x - y)/√2, y' = (x + y)/√2。a + b√2 を √2 で割ると b + (a/2)√2。"""
    (ax, bx), (ay, by) = p
    a, b, c, d = ax - ay, bx - by, ax + ay, bx + by
    assert a % 2 == 0 and c % 2 == 0
    return (b, a // 2), (d, c // 2)


def spans(pts):
    out = []
    for f in (lambda x, y: x, lambda x, y: y, lambda x, y: x + y, lambda x, y: x - y):
        v = [f(x, y) for x, y in pts]
        out += [min(v), max(v)]
    return tuple(out)


def overlap(a, b):
    """辺がどれも45度の倍数を向くので、4つの向きのどれかで離れていれば重ならない。"""
    return (a[1] > b[0] + EPS and b[1] > a[0] + EPS and a[3] > b[2] + EPS and b[3] > a[2] + EPS
            and a[5] > b[4] + EPS and b[5] > a[4] + EPS and a[7] > b[6] + EPS and b[7] > a[6] + EPS)


def direction(dx, dy):
    return round(math.atan2(dy, dx) / (math.pi / 4)) % 8


def length(k, s):
    """点の差 k が向き s を向くときの長さ m + n√2 の (m, n)。2つの辺の和にならない半端は None。"""
    ax, bx, ay, by = unpack(k)
    if s % 2:  # 斜め: 差は (d, ±d)、長さは d
        m, n = ax, bx
    else:
        a, b = (ax, bx) if s % 4 == 0 else (ay, by)
        if a % 2:
            return None
        m, n = b, a // 2
    return (m, n) if m + n * R2 > 0 else (-m, -n)


def ring(s, size):
    m = 0
    for i in range(size):
        m |= 1 << (s + i) % 8
    return m


class Shape:
    """向きを決めたピース。頂点0からの差で持つ。corner は頂点ごとの (始まりの向き, 大きさ, 覆う所)。"""

    def __init__(self, kind, pts, cls, flip, r):
        self.kind, self.cls, self.flip, self.r = kind, cls, flip, r
        self.off = [pack(p) for p in pts]
        o = self.off[0]
        self.off = [v - o for v in self.off]
        fl = [xy(v) for v in self.off]
        area = sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(fl, fl[1:] + fl[:1]))
        if area < 0:
            self.off = self.off[:1] + self.off[:0:-1]
            fl = [xy(v) for v in self.off]
        self.sp = spans(fl)
        n = len(fl)
        self.corner = []
        self.edge = []  # 頂点 i から i+1 への (向き, 長さ)
        for i in range(n):
            (x, y), (x1, y1), (x0, y0) = fl[i], fl[(i + 1) % n], fl[i - 1]
            s, e = direction(x1 - x, y1 - y), direction(x0 - x, y0 - y)
            self.corner.append((s, (e - s) % 8, ring(s, (e - s) % 8)))
            self.edge.append((s, length(self.off[(i + 1) % n] - self.off[i], s)))


def make_shapes():
    out, seen = [], set()
    for k, name in enumerate(KINDS):
        for flip in (0, 1) if name == "P" else (0,):
            pts = [((0, -x if flip else x), (0, y)) for x, y in BASE[name]]
            for r in range(8):
                s = Shape(k, pts, r % 2, flip, r)
                low = min(s.off, key=lambda v: (round(xy(v)[1], 6), round(xy(v)[0], 6)))
                key = (k, tuple(sorted(v - low for v in s.off)))
                if key not in seen:
                    seen.add(key)
                    out.append(s)
                pts = [turn45(p) for p in pts]
    return out


SHAPES = make_shapes()
# 頂点の置き方: 点にこの角を当てる (形, 頂点, 始まりの向き, 大きさ, 覆う所)
AT = [(i, j, *s.corner[j]) for i, s in enumerate(SHAPES) for j in range(len(s.off))]


class Piece:
    __slots__ = ("id", "shape", "kind", "cls", "pts", "fl", "sp", "at", "bits")

    def __init__(self, shape, origin):
        s = SHAPES[shape]
        self.shape, self.kind, self.cls = shape, s.kind, s.cls
        self.pts = [origin + v for v in s.off]
        self.fl = [xy(p) for p in self.pts]
        x, y = self.fl[0]
        a = s.sp
        self.sp = (a[0] + x, a[1] + x, a[2] + y, a[3] + y, a[4] + x + y, a[5] + x + y, a[6] + x - y, a[7] + x - y)
        self.at = {p: s.corner[i] for i, p in enumerate(self.pts)}

    def cover(self, p, q):
        """点 p（小数 q）のまわりの8つの向きのうち、このピースが覆う所。"""
        c = self.at.get(p)
        if c:
            return c[2]
        x, y = q
        a = self.sp
        if x < a[0] - EPS or x > a[1] + EPS or y < a[2] - EPS or y > a[3] + EPS:
            return 0
        fl, n = self.fl, len(self.fl)
        side = None
        for i in range(n):
            (x1, y1), (x2, y2) = fl[i], fl[(i + 1) % n]
            c = (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)
            if c < -EPS:
                return 0
            if c < EPS:
                side = SHAPES[self.shape].corner[i][0]
        return 255 if side is None else ring(side, 4)


def runs(mask):
    """覆う所の、つながった並び (始まり, 大きさ)。全部なら始まり 0・大きさ 8。"""
    if mask == 255:
        return [(0, 8)]
    out = []
    for s in range(8):
        if mask >> s & 1 and not mask >> (s - 1) % 8 & 1:
            n = 1
            while mask >> (s + n) % 8 & 1:
                n += 1
            out.append((s, n))
    return out


UNIT = [(math.cos(i * math.pi / 4), math.sin(i * math.pi / 4)) for i in range(8)]


def trace(masks, fl):
    """まわりを1周して [(点, 向き)]（まっすぐな点は除く）。穴・くびれがあれば None。"""
    edge = {}
    for p, m in masks.items():
        if m == 255:
            continue
        r = runs(m)
        if len(r) != 1:
            return None
        edge[p] = r[0]
    start = min(edge)
    p, out, seen = start, [], 0
    while True:
        s, n = edge[p]
        seen += 1
        if n != 4:
            out.append((p, s, n))
        x, y = fl[p]
        ux, uy = UNIT[s]
        best = None
        for q in edge:
            if q == p:
                continue
            dx, dy = fl[q][0] - x, fl[q][1] - y
            if abs(dx * uy - dy * ux) < EPS:
                t = dx * ux + dy * uy
                if t > EPS and (best is None or t < best[0]):
                    best = (t, q)
        p = best[1]
        if p == start:
            break
        if seen > len(edge):
            return None
    return out if seen == len(edge) else None


def outline_key(out):
    """回転・裏返しで同じ影が同じ値になる鍵。辺の長さと角の並び。"""
    n = len(out)
    seq = []
    for i, (p, s, size) in enumerate(out):
        seq.append((size, length(out[(i + 1) % n][0] - p, s) or ("half", out[(i + 1) % n][0] - p)))
    a = [(seq[i][0], seq[i][1]) for i in range(n)]
    b = [(seq[-i][0], seq[-i - 1][1]) for i in range(n)]
    flat = lambda q: tuple(str(x) for y in q for x in y)
    return min(flat(q[i:] + q[:i]) for q in (a, b) for i in range(n))


class Shadow:
    def __init__(self, tiles):
        """tiles: [(形, 点0)]"""
        self.tiles = [Piece(*t) for t in tiles]
        self.fl = {}
        masks = {}
        for t in self.tiles:
            for p, q in zip(t.pts, t.fl):
                self.fl[p] = q
        self.mask = masks
        for p, q in self.fl.items():
            self.shadow_at(p)
        self.out = trace(masks, self.fl)
        if self.out is None:
            return
        n = len(self.out)
        self.walls = [spans([self.fl[self.out[i][0]], self.fl[self.out[(i + 1) % n][0]]]) for i in range(n)]
        self.pieces = []
        self.index = {}
        self.at_point = {}
        self.pair = {}

    def shadow_at(self, p):
        m = self.mask.get(p)
        if m is None:
            q = self.fl.get(p)
            if q is None:
                q = self.fl[p] = xy(p)
            m = 0
            for t in self.tiles:
                m |= t.cover(p, q)
                if m == 255:
                    break
            self.mask[p] = m
        return m

    def get(self, shape, origin):
        """影からはみ出さない置き方の番号。はみ出すなら -1。"""
        key = (shape, origin)
        i = self.index.get(key)
        if i is None:
            x, y = xy(origin)
            a = SHAPES[shape].sp
            sp = (a[0] + x, a[1] + x, a[2] + y, a[3] + y, a[4] + x + y, a[5] + x + y, a[6] + x - y, a[7] + x - y)
            i = -1
            if not any(overlap(sp, w) for w in self.walls):
                i = len(self.pieces)
                p = Piece(shape, origin)
                p.id = i
                for v, q in zip(p.pts, p.fl):
                    self.fl.setdefault(v, q)
                self.pieces.append(p)
            self.index[key] = i
        return i

    def around(self, p):
        """点 p に角を当てる、影からはみ出さない置き方。"""
        c = self.at_point.get(p)
        if c is None:
            m = self.shadow_at(p)
            c = []
            for shape, j, _, _, cov in AT:
                if cov & ~m:
                    continue
                i = self.get(shape, p - SHAPES[shape].off[j])
                if i >= 0:
                    c.append(i)
            self.at_point[p] = c
        return c

    def clash(self, i, j):
        k = (i, j) if i < j else (j, i)
        r = self.pair.get(k)
        if r is None:
            r = self.pair[k] = overlap(self.pieces[i].sp, self.pieces[j].sp)
        return r


LENGTHS = sorted((m + n * R2, m, n) for m in range(13) for n in range(9) if (m, n) != (0, 0))


def fits_length(L, e, blur):
    """長さ L の辺から長さ e の辺を取った残りを、1 と √2 の和で作れるか。

    blur は目で見分けられない長さの差（u 単位）。0 なら正確に読む。
    """
    if L[0] >= e[0] and L[1] >= e[1]:
        return True
    if not blur:
        return False
    v = L[0] + L[1] * R2
    return any(abs(w - v) <= blur and m >= e[0] and n >= e[1] for w, m, n in LENGTHS)


class State:
    """残りの所。free は、まだ空きのある点ごとの空いている向き。cands は、今ある点に角が来る置き方。"""

    __slots__ = ("placed", "left", "free", "cands", "corners", "listed", "gone", "follow", "searched", "branch", "ok")

    def __init__(self, placed, left, free, cands):
        self.placed, self.left, self.free, self.cands = placed, left, free, cands
        self.corners = self.listed = self.gone = None
        self.ok = None
        self.follow, self.searched, self.branch = 99, 0, {}


class Solver:
    """1つの影の局面を持つ。length_rule は、両端が出っ張った辺の長さから合わないピースを外すか。
    told は、ピースの種類ごとに許す向きの組（None なら全部）。"""

    def __init__(self, shadow, length_rule=False, told=None, follow=3, branch=3, keen=False, blur=0.0, flip=None, cap=60000):
        self.sh = shadow
        self.length_rule, self.told = length_rule, told
        self.follow_limit, self.branch_limit, self.keen = follow, branch, keen
        self.blur, self.flip = blur, flip
        self.states = {}
        self.cap = cap
        free = {p: m for p, m in shadow.mask.items() if p in {o[0] for o in shadow.out}}
        cands = []
        seen = set()
        for p in free:
            for i in shadow.around(p):
                if i not in seen and self.allowed(i):
                    seen.add(i)
                    cands.append(i)
        self.start = self.finish(State(frozenset(), SET, free, cands))
        self.states[self.start.placed] = self.start

    def allowed(self, i):
        q = self.sh.pieces[i]
        if self.flip is not None and q.kind == 4 and SHAPES[q.shape].flip not in self.flip:
            return False
        return self.told is None or q.cls in self.told[q.kind]

    def place(self, st, i):
        placed = st.placed | {i}
        known = self.states.get(placed)
        if known:
            return known
        if len(self.states) > self.cap:
            raise OverflowError
        sh = self.sh
        q = sh.pieces[i]
        left = list(st.left)
        left[q.kind] -= 1
        free = {}
        for p, m in st.free.items():
            m &= ~q.cover(p, sh.fl[p])
            if m:
                free[p] = m
        cands = []
        for c in st.cands:
            if left[sh.pieces[c].kind] and not sh.clash(c, i):
                cands.append(c)
        new = [p for p in q.pts if p not in st.free]
        if new:
            have = set(cands)
            for p in new:
                m = sh.shadow_at(p)
                for j in placed:
                    m &= ~sh.pieces[j].cover(p, sh.fl[p])
                if not m:
                    continue
                free[p] = m
                for c in sh.around(p):
                    if c in have or not left[sh.pieces[c].kind] or not self.allowed(c):
                        continue
                    if any(sh.clash(c, j) for j in placed):
                        continue
                    have.add(c)
                    cands.append(c)
        nxt = self.finish(State(placed, tuple(left), free, cands))
        self.states[placed] = nxt
        return nxt

    def far(self, st, p, s, left_side):
        """点 p から向き s へ伸びる境目の辺の (長さ, 先の端が出っ張っているか)。空きは left_side なら進む向きの左。"""
        sh = self.sh
        x, y = sh.fl[p]
        ux, uy = UNIT[s]
        on = []
        for q in st.free:
            if q != p:
                dx, dy = sh.fl[q][0] - x, sh.fl[q][1] - y
                if abs(dx * uy - dy * ux) < EPS and dx * ux + dy * uy > EPS:
                    on.append((dx * ux + dy * uy, q))
        on.sort()
        for _, q in on:
            m = st.free[q]
            n = 0
            while n < 8 and m >> ((s + 3 - n) if left_side else (s + 4 + n)) % 8 & 1:
                n += 1
            if n != 4:
                return q, n < 4
        return None, False

    def finish(self, st):
        """見る所（出っ張った角の向きごとと、残り1枚のピースごと）と、そこに入る置き方を並べる。"""
        sh = self.sh
        if not any(st.left):
            st.corners, st.gone = [], False
            return st
        corners = []
        for p, m in st.free.items():
            for s, n in runs(m):
                if n < 4:
                    corners.append((p, s, n))
        if self.length_rule:
            drop = set()
            for p, s, n in corners:
                for ray, left_side in ((s, True), ((s + n) % 8, False)):
                    q, convex = self.far(st, p, ray, left_side)
                    if not convex:
                        continue
                    L = length(q - p, ray)
                    for c in st.cands:
                        k = sh.pieces[c].at.get(p)
                        if not k:
                            continue
                        if left_side:
                            if k[0] != ray:
                                continue
                        elif (k[0] + k[1]) % 8 != ray:
                            continue
                        if L is None:
                            drop.add(c)
                            continue
                        e = self.edge_from(c, p, left_side)
                        if not fits_length(L, e, self.blur):
                            drop.add(c)
            if drop:
                st.cands = [c for c in st.cands if c not in drop]
        spots = {}
        for p, s, n in corners:
            for i in range(n):
                bit = 1 << (s + i) % 8
                o = tuple(c for c in st.cands if (k := sh.pieces[c].at.get(p)) and k[2] & bit)
                spots[o] = None
        st.corners = sorted(spots, key=lambda o: (len(o), o))
        st.gone = not st.corners or not st.corners[0]
        if self.keen and not st.gone:
            rest = self.drop_reserved(st.cands, st.corners, st)
            if len(rest) < len(st.cands):
                st.cands = rest
                return self.finish(st)
        return st

    def spots(self, st):
        """読むときに見る所。出っ張った角と、残り1枚の種類のピース。

        ピースの置ける所は、今ある角に角を合わせる所だけを数える。後からできる角にしか合わないピースもあるので、
        数え漏れで誤った結論になる（最後まで埋まる局面なのに、埋まる置き方が1つも入っていない）ときは使わない。
        """
        if st.listed is None:
            spots = dict.fromkeys(st.corners)
            if any(st.left):
                ok = self.completable(st)
                for k in range(5):
                    if st.left[k] == 1:
                        o = tuple(c for c in st.cands if self.sh.pieces[c].kind == k)
                        if not ok or any(self.completable(self.place(st, c)) for c in o):
                            spots[o] = None
            st.listed = sorted(spots, key=lambda o: (len(o), o))
        return st.listed

    def look(self, st):
        """今の盤面で見る所。spots に、2枚残っている種類のピースの置ける所も足す（大きい三角形から決める解き方）。"""
        out = dict.fromkeys(self.spots(st))
        for k in range(5):
            if st.left[k] == 2:
                o = tuple(c for c in st.cands if self.sh.pieces[c].kind == k)
                if any(self.completable(self.place(st, c)) for c in o):
                    out[o] = None
        return list(out)

    def dead(self, st):
        return st.gone or (any(st.left) and not self.spots(st)[0])

    def edge_from(self, c, p, left_side):
        q = self.sh.pieces[c]
        s = SHAPES[q.shape]
        j = q.pts.index(p)
        return s.edge[j][1] if left_side else s.edge[j - 1][1]

    def drop_reserved(self, cands, spots, st):
        """1枚しか残っていない種類のピースしか入らない所があれば、そのピースのほかの置き方を除く。"""
        sh = self.sh
        out = set()
        for o in spots:
            ks = {sh.pieces[c].kind for c in o}
            if len(ks) == 1:
                k = next(iter(ks))
                if st.left[k] == 1:
                    keep = set(o)
                    out |= {c for c in cands if sh.pieces[c].kind == k and c not in keep}
        return [c for c in cands if c not in out] if out else cands

    # ---- 全部調べる
    def completable(self, st):
        if st.ok is None:
            if not any(st.left):
                st.ok = True
            elif st.gone:
                st.ok = False
            else:
                st.ok = any(self.completable(self.place(st, c)) for c in st.corners[0])
        return st.ok

    def solutions(self, limit=200):
        out = []

        def go(st):
            if not any(st.left):
                out.append(st.placed)
                return
            if st.gone:
                return
            for c in st.corners[0]:
                go(self.place(st, c))
                if len(out) >= limit:
                    return
        go(self.start)
        return out

    # ---- 読む（詰め込みパズルの human-solver.ts と同じ段・重さ）
    def follows(self, st, limit):
        if self.dead(st):
            return 0
        if limit <= 0 or not any(st.left):
            return 99
        if st.searched < limit and st.follow == 99:
            best = 99
            for c in {o[0] for o in self.spots(st) if len(o) == 1}:
                best = min(best, 1 + self.follows(self.place(st, c), min(limit, best - 1) - 1))
            st.follow, st.searched = min(best, 99), limit
        return st.follow if st.follow <= limit else 99

    def branches(self, st, limit):
        if limit <= 0 or not any(st.left):
            return 999
        if limit in st.branch:
            return st.branch[limit]
        best = 999
        for o in self.spots(st):
            if 2 <= len(o) <= self.branch_limit:
                w = 0
                for c in o:
                    f = self.follows(self.place(st, c), limit - 1)
                    w += 1 + (999 if f == 99 else f)
                    if w >= best:
                        break
                best = min(best, w)
        for c in {o[0] for o in self.spots(st) if len(o) == 1}:
            best = min(best, 1 + self.branches(self.place(st, c), limit - 1))
        st.branch[limit] = best
        return best

    def refute(self, st, c, depth):
        """(段, 続けて置く数)。段1 は置くとすぐ入るものの無い所が残る。段0（見て分かる）はタングラムでは別に数える。"""
        if depth < 1:
            return None
        nxt = self.place(st, c)
        if self.dead(nxt):
            return 1, 0
        if depth < 2:
            return None
        f = self.follows(nxt, 1 if depth == 2 else self.follow_limit)
        if f != 99:
            return (2 if f == 1 else 3), f
        if depth < 4:
            return None
        w = self.branches(nxt, self.follow_limit)
        return None if w >= 999 else (4, w)

    def read(self):
        """決まる所を置き続ける。返り値: 段・重さの道筋と、止まったときに残ったピースの数。

        埋め方が2通り以上ある影では、残った置き方がどれも最後まで埋まるなら「決まった」とみなす（人に有利な数え方）。
        """
        st = self.start
        trail = []
        while any(st.left):
            free = set(self.drop_reserved(st.cands, self.spots(st), st))
            found = None
            for depth in range(5):
                found = {}
                for o in self.look(st):
                    good = [c for c in o if self.completable(self.place(st, c))]
                    if not good:
                        continue
                    w = look = 0
                    for c in o:
                        if c in good:
                            continue
                        r = self.refute(st, c, depth)
                        if r is None:
                            break
                        if c in free:
                            w += 1 + r[1]
                            look += 1
                    else:
                        v = (w, look, len(o))
                        g = min(good)
                        if g not in found or v < found[g]:
                            found[g] = v
                if found:
                    break
            if not found:
                return trail, sum(st.left)
            order = sorted(found, key=lambda c: (found[c], c))
            trail.append((depth, *found[order[0]], sum(st.left)))
            for c in order:
                if c in st.cands:
                    nxt = self.place(st, c)
                    if self.completable(nxt):
                        st = nxt
        return trail, 0

    def read_all(self, cap=6000):
        """先を追う深さと枝の数に上限を置かない読み方。段では「止まる」影も、全部追うと何個置くかが出る。

        1つの所を絞る重さは、正しくない置き方それぞれについて、行き詰まるまでに頭の中で置く数の合計
        （いつもいちばん狭い所を見る）。重さが最小の所から決めていく。返り値: (重さの最大, 重さの合計)。
        """
        memo = {}

        def size(st):
            n = memo.get(st.placed)
            if n is None:
                if len(memo) > cap:
                    raise OverflowError
                n = 0 if self.dead(st) else sum(1 + size(self.place(st, c)) for c in self.spots(st)[0])
                memo[st.placed] = n
            return n

        st, peak, total = self.start, 0, 0
        while any(st.left):
            free = set(self.drop_reserved(st.cands, self.spots(st), st))
            best = None
            for o in self.look(st):
                good = [c for c in o if self.completable(self.place(st, c))]
                if not good:
                    continue
                w = 0
                for c in o:
                    if c in free and c not in good:
                        w += 1 + size(self.place(st, c))
                        if best and w >= best[0]:
                            break
                if best is None or (w, len(o), min(good)) < best:
                    best = (w, len(o), min(good))
            peak, total = max(peak, best[0]), total + best[0]
            st = self.place(st, best[2])
        return peak, total

    # ---- 試す
    def expected_wrong(self, cap=4000):
        """いちばん狭い所から、でたらめな順に置いて戻す人が、正しくない置き方を置く数の期待値。"""
        memo = {}
        count = 0

        def size(st):
            nonlocal count
            if st.placed in memo:
                return memo[st.placed]
            count += 1
            if count > cap:
                raise OverflowError
            n = 0 if st.gone else sum(1 + size(self.place(st, c)) for c in st.corners[0])
            memo[st.placed] = n
            return n

        st, total = self.start, 0
        while any(st.left):
            o = st.corners[0]
            good = [c for c in o if self.completable(self.place(st, c))]
            for c in o:
                if c not in good:
                    total += (1 + size(self.place(st, c))) / (len(good) + 1)
            st = self.place(st, min(good))
        return total


    def flush(self, st, c):
        """置き方 c のまわりのうち、残りの所の境目（影の輪郭と置いたピース）にぴったり沿う割合。"""
        q = self.sh.pieces[c]
        total = sum(contact(q, self.sh.pieces[j]) for j in st.placed)
        n = len(q.fl)
        around = 0
        for i in range(n):
            a, b = q.fl[i], q.fl[(i + 1) % n]
            around += math.dist(a, b) / R2
            s = SHAPES[q.shape].corner[i][0]
            for (p0, d, _), (p1, _, _) in zip(self.sh.out, self.sh.out[1:] + self.sh.out[:1]):
                if d == s:
                    total += along(a, b, self.sh.fl[p0], self.sh.fl[p1], s)
        return total / around

    def greedy(self, rng, big_first):
        """見えた形から置く人。輪郭にいちばんぴったり沿う置き方を選び続け、戻さない。

        big_first は、残りのうちいちばん大きいピースから置く。返り値は (埋まったか, 最初に誤ったときの残りの数)。
        """
        st, wrong = self.start, 0
        while any(st.left):
            cs = st.cands
            if not cs:
                return False, wrong
            if big_first:
                top = max(AREA2[self.sh.pieces[c].kind] for c in cs)
                cs = [c for c in cs if AREA2[self.sh.pieces[c].kind] == top]
            v = {c: (round(self.flush(st, c), 4), AREA2[self.sh.pieces[c].kind]) for c in cs}
            m = max(v.values())
            st = self.place(st, rng.choice([c for c in cs if v[c] == m]))
            if not wrong and not self.completable(st):
                wrong = sum(st.left) + 1
        return True, 0


# ---------------------------------------------------------------- 影の生成
def generate(rng, mix=False, picks=8, tries=300):
    """7枚を、角と角を合わせて1枚ずつつなぐ。候補を picks 個出し、接する辺がいちばん長いものを採る。

    picks を大きくすると、まとまった（角の少ない）影になる。mix は向きの組を混ぜる。
    """
    order = [k for k in range(5) for _ in range(SET[k])]
    rng.shuffle(order)
    tiles = []
    for k in order:
        q = attach(rng, tiles, k, mix, picks, tries)
        if q is None:
            return None
        tiles.append(q)
    return [(t.shape, t.pts[0]) for t in tiles]


CORNERS = {(k, mix): [(i, j, cov) for i, j, _, _, cov in AT if SHAPES[i].kind == k and (mix or SHAPES[i].cls == 0)]
           for k in range(5) for mix in (False, True)}


def attach(rng, tiles, k, mix, picks, tries):
    corners = CORNERS[k, bool(mix)]
    if not tiles:
        return Piece(rng.choice(corners)[0], 0)
    masks = []
    for p, q in sorted({p: q for t in tiles for p, q in zip(t.pts, t.fl)}.items()):
        m = 0
        for t in tiles:
            m |= t.cover(p, q)
        if m != 255:
            masks.append((p, m))
    best, seen = None, 0
    for _ in range(tries):
        i, j, cov = rng.choice(corners)
        p, m = rng.choice(masks)
        if cov & m:
            continue
        q = Piece(i, p - SHAPES[i].off[j])
        if any(overlap(q.sp, t.sp) for t in tiles):
            continue
        c = sum(contact(q, t) for t in tiles)
        if c < .9:
            continue
        seen += 1
        if best is None or c > best[0] + EPS:
            best = (c, q)
        if seen >= picks:
            break
    return best and best[1]


def vary(rng, g, picks=2, tries=200):
    """影の埋め方から1〜3枚を外し、別の所へ付け直した影。条件に当たる影の近くを探すために使う。"""
    tiles = [Piece(*t) for t in g]
    rng.shuffle(tiles)
    n = rng.randint(1, 3)
    off, tiles = tiles[:n], tiles[n:]
    for t in off:
        q = attach(rng, tiles, t.kind, True, picks, tries)
        if q is None:
            return None
        tiles.append(q)
    return [(t.shape, t.pts[0]) for t in tiles]


def contact(a, b):
    """接している辺の長さ（u 単位）。"""
    if not all(a.sp[i + 1] > b.sp[i] - EPS and b.sp[i + 1] > a.sp[i] - EPS for i in (0, 2, 4, 6)):
        return 0
    total = 0
    for i in range(len(a.fl)):
        s = SHAPES[a.shape].corner[i][0]
        for j in range(len(b.fl)):
            if SHAPES[b.shape].corner[j][0] == (s + 4) % 8:
                total += along(a.fl[i], a.fl[(i + 1) % len(a.fl)], b.fl[(j + 1) % len(b.fl)], b.fl[j], s)
    return total


def along(a0, a1, b0, b1, s):
    """同じ直線の上にある2つの辺の、重なる長さ（u 単位）。向きはどちらも s。"""
    ux, uy = UNIT[s]
    if abs((b0[0] - a0[0]) * uy - (b0[1] - a0[1]) * ux) > EPS:
        return 0
    f = lambda q: q[0] * ux + q[1] * uy
    return max(0, min(f(a1), f(b1)) - max(f(a0), f(b0))) / R2


def size_of(sh):
    """影の横・縦（u 単位）。45度ずつの向きのうち、8.6×7.6 にいちばん収まりやすいもの。"""
    sp = spans([sh.fl[o[0]] for o in sh.out])
    a = ((sp[1] - sp[0]) / R2, (sp[3] - sp[2]) / R2)
    b = ((sp[5] - sp[4]) / 2, (sp[7] - sp[6]) / 2)
    return min((tuple(sorted(q, reverse=True)) for q in (a, b)), key=lambda q: max(q[0] / 8.6, q[1] / 7.6))


if __name__ == "__main__":
    pass
