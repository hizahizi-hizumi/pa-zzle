"""テントと木（tents）採点の前提の調査。

称えたい解き方と、「張った」「外した」の意味を決めるために、問題の構造・状態の知らせ・操作の性質を測る。
採点項目・計測方法・配点は決めない。標準ライブラリだけで動く。盤は seed を固定して作る
（比べるための試作の条件で、レベルの設計でも完成仕様でもない）。

    python3 docs/パズル/導入調査/テントと木/調査コード/tents_scoring.py [盤の大きさ ...]

盤の作り方: テントを互いに接しないように無作為に置き、1つずつ隣に木を付ける。答えが1つで、
下の基本・行列の組・組み合わせ・先読みで解ける盤だけを残す。基本だけで解ける盤と、基本では止まる盤に分ける。

基本の読み（1巡回で同時に当てる）
  1. 木の上下左右でないマスには張れない（最初から）
  2. テントのまわり8マスには張れない
  3. 数がそろった行・列の残りには張れない。残りのマス数が足りない数と同じなら全部テント
  4. テントが隣に無い木の、張れる所が1つだけなら、そこはテント
基本で止まったら、行列の並べ方の組 → 木とテントの1対1の組み合わせ → 仮に決めて矛盾を見る先読み、の順に使う。

測るもの
  A 構造: 入力の量、2本以上の木に接するテント、木とテントの組の付け方が2通り以上ある盤
  B 間違えたテントの知らせ: 解いている途中の盤（張れないと分かったマスには草がある）で、答えに無いマスへ
    テントを張ったとき、赤が出るか。赤の決め方を4通り比べる（左から順に当たったものに数える）
      R1 = 数字の超過・テントどうしの接触・木の無い所（見本の判定から、木が余る判定を除いたもの）
      R2a = R1 + 木のまわりが、草に加えて、ほかのテントのまわり8マスでふさがったとき
      R2b = R2a + そろった行・列でふさがったときも含める
      R3 = R2b + 木とテントを1対1に組めなくなったとき
    赤にならない分は、盤に見えている事実だけで矛盾が見えるか（glance）、基本の読みを K 巡回で矛盾するか、
    基本の読みでは矛盾しないか（silent）に分ける
  C 当てずっぽうに張ったテントが答えに当たる割合
  D 草の付け方と通り抜けるテント: 草を1マスずつタップで付けるとき、上下左右につながる2マス以上はなぞるときの数
  E 数え方の比較: 解き方・直し方の型を操作の列にして、外したテントの数え方ごとの数を出す
"""

from __future__ import annotations

import random
import statistics
import sys
import time

CONDITIONS = {6: (7, 200), 8: (12, 200), 10: (20, 200)}  # 大きさ: (木の数, 種類ごとの盤の数)


class Contradiction(Exception):
    pass


def bits(m):
    while m:
        b = m & -m
        yield b.bit_length() - 1
        m ^= b


class Geometry:
    def __init__(self, n):
        self.n = n
        self.full = (1 << n * n) - 1
        self.orth, self.near = [], []
        for i in range(n * n):
            r, c = divmod(i, n)
            o = k = 0
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    if (a or b) and 0 <= r + a < n and 0 <= c + b < n:
                        j = 1 << (r + a) * n + c + b
                        k |= j
                        if not (a and b):
                            o |= j
            self.orth.append(o)
            self.near.append(k)
        idx = [[r * n + c for c in range(n)] for r in range(n)]
        idx += [[r * n + c for r in range(n)] for c in range(n)]
        self.lines = [sum(1 << i for i in l) for l in idx]
        plain = [p for p in range(1 << n) if not p & p << 1]
        # 行・列ごとに、テントの数 -> 並べ方
        self.patterns = []
        for l in idx:
            by = {}
            for p in plain:
                by.setdefault(p.bit_count(), []).append(sum(1 << l[k] for k in bits(p)))
            self.patterns.append(by)


class Puzzle:
    def __init__(self, geo, trees, tents):
        self.g, self.trees, self.answer = geo, trees, tents
        self.nums = [(l & tents).bit_count() for l in geo.lines]
        self.tree_list = list(bits(trees))
        near_tree = 0
        for t in self.tree_list:
            near_tree |= geo.orth[t]
        self.start_no = geo.full & ~near_tree | trees

    def unmatched(self, left, cells, target):
        """left の各要素を、隣の cells に1対1で組めるか。"""
        owner = {}

        def find(x, seen):
            for y in bits(self.g.orth[x] & cells & target):
                if y in seen:
                    continue
                seen.add(y)
                if y not in owner or find(owner[y], seen):
                    owner[y] = x
                    return True
            return False

        return any(not find(x, set()) for x in left)

    def matchable(self, T, N):
        if self.unmatched(self.tree_list, self.g.full & ~N, self.g.full):
            return False
        return not self.unmatched(list(bits(T)), self.trees, self.g.full)

    def check(self, T, N):
        for l, m in zip(self.g.lines, self.nums):
            a = (l & T).bit_count()
            if a > m or a + (l & ~T & ~N).bit_count() < m:
                raise Contradiction
        if T & N:
            raise Contradiction
        for t in self.tree_list:
            if not self.g.orth[t] & ~N:
                raise Contradiction

    def basic(self, T, N):
        """基本の読みを1巡回する。(新しいテント, 新しく張れないと分かったマス) を返す。"""
        nt = nn = 0
        for i in bits(T):
            if self.g.near[i] & T:
                raise Contradiction
            nn |= self.g.near[i]
        for l, m in zip(self.g.lines, self.nums):
            u = l & ~T & ~N
            if not u:
                continue
            a = (l & T).bit_count()
            if a == m:
                nn |= u
            elif a + u.bit_count() == m:
                nt |= u
        for t in self.tree_list:
            o = self.g.orth[t]
            if not o & T:
                u = o & ~N
                if u.bit_count() == 1:
                    nt |= u
        nt &= ~T
        nn &= ~N
        if nt & nn:
            raise Contradiction
        return nt, nn

    def close(self, T, N):
        while True:
            self.check(T, N)
            nt, nn = self.basic(T, N)
            if not nt | nn:
                return T, N
            T |= nt
            N |= nn

    def line_sets(self, T, N):
        nt = nn = 0
        for l, m, by in zip(self.g.lines, self.nums, self.g.patterns):
            if not l & ~T & ~N:
                continue
            both, any_ = l, 0
            for p in by.get(m, ()):
                if p & N or p & l & T != l & T:
                    continue
                both &= p
                any_ |= p
            if not any_ and m:
                raise Contradiction
            nt |= both & ~T
            nn |= l & ~any_ & ~N
        return nt, nn

    def pairs(self, T, N):
        for i in bits(self.g.full & ~T & ~N):
            b = 1 << i
            if not self.matchable(T | b, N):
                return 0, b
            if not self.matchable(T, N | b):
                return b, 0
        return 0, 0

    def look(self, T, N):
        for i in bits(self.g.full & ~T & ~N):
            b = 1 << i
            for t2, n2, res in ((T | b, N, (0, b)), (T, N | b, (b, 0))):
                try:
                    self.solve(t2, n2, False)
                except Contradiction:
                    return res
        return 0, 0

    def stronger(self, T, N, look=True):
        nt, nn = self.line_sets(T, N)
        if nt | nn:
            return nt, nn
        if not self.matchable(T, N):
            raise Contradiction
        nt, nn = self.pairs(T, N)
        if nt | nn or not look:
            return nt, nn
        return self.look(T, N)

    def solve(self, T, N, look=True):
        while True:
            T, N = self.close(T, N)
            if (T | N) == self.g.full:
                if not self.matchable(T, N):
                    raise Contradiction
                return T, N
            nt, nn = self.stronger(T, N, look)
            if not nt | nn:
                return T, N
            T |= nt
            N |= nn


def generate(geo, k, rng):
    """1回試す。接しない k 個のテントと、1つずつの木。"""
    n2 = geo.n * geo.n
    order = list(range(n2))
    rng.shuffle(order)
    T = count = 0
    for i in order:
        if not geo.near[i] & T:
            T |= 1 << i
            count += 1
            if count == k:
                break
    if count < k:
        return None
    trees = 0
    tl = list(bits(T))
    rng.shuffle(tl)
    for t in tl:
        free = list(bits(geo.orth[t] & ~T & ~trees))
        if not free:
            return None
        trees |= 1 << rng.choice(free)
    return Puzzle(geo, trees, T)


def collect(n, seed):
    k, want = CONDITIONS[n]
    geo, rng = Geometry(n), random.Random(seed)
    out, tried = {"基本だけで解ける": [], "基本では止まる": []}, 0
    while any(len(v) < want for v in out.values()):
        p = generate(geo, k, rng)
        tried += 1
        if p is None:
            continue
        T, N = p.close(0, p.start_no)
        kind = "基本だけで解ける" if (T | N) == geo.full else "基本では止まる"
        if len(out[kind]) >= want:
            continue
        # 読みは正しい推論だけなので、解き切れれば答えは1つ
        T, N = p.solve(T, N)
        if (T | N) == geo.full:
            assert T == p.answer
            out[kind].append(p)
    return out, tried


# ---- A 構造 ----------------------------------------------------------------


def pairings(p, limit=2):
    """答えのテントと木の組の付け方の数（limit で打ち切り）。"""
    tents = sorted(bits(p.answer), key=lambda t: (p.g.orth[t] & p.trees).bit_count())

    def rec(k, used):
        if k == len(tents):
            return 1
        total = 0
        for t in bits(p.g.orth[tents[k]] & p.trees & ~used):
            total += rec(k + 1, used | 1 << t)
            if total >= limit:
                break
        return total

    return rec(0, 0)


# ---- B 間違えたテントの知らせ、C 当たる割合、D 草 ---------------------------


def visible_no(p, T, N):
    """盤に見えている事実だけで張れないと分かるマス（草・木・テントの隣・そろった行と列）。"""
    out = N
    for i in bits(T):
        out |= p.g.near[i]
    for l, m in zip(p.g.lines, p.nums):
        if (l & T).bit_count() >= m:
            out |= l
    return out & ~T


def red_kind(p, T, N, cell):
    b = 1 << cell
    T2 = T | b
    if p.g.near[cell] & T or not p.g.orth[cell] & p.trees:
        return "R1"
    if any((l & T2).bit_count() > m for l, m in zip(p.g.lines, p.nums) if l & b):
        return "R1"
    V = N
    for i in bits(T2):
        V |= p.g.near[i]
    if any(not p.g.orth[t] & ~(V & ~T2) for t in p.tree_list):
        return "R2a"
    V = visible_no(p, T2, N)
    if any(not p.g.orth[t] & ~V for t in p.tree_list):
        return "R2b"
    if not p.matchable(T2, V):
        return "R3"
    for l, m in zip(p.g.lines, p.nums):
        if (l & T2).bit_count() + (l & ~T2 & ~V).bit_count() < m:
            return "glance"
    N2 = V
    for r in range(1, 40):
        try:
            p.check(T2, N2)
            nt, nn = p.basic(T2, N2)
            if not nt | nn:
                return "silent"
            T2 |= nt
            N2 |= nn
            p.check(T2, N2)
        except Contradiction:
            return "chain1-2" if r <= 2 else "chain3+"
    return "silent"


KINDS = ["R1", "R2a", "R2b", "R3", "glance", "chain1-2", "chain3+", "silent"]


def components(p, m):
    out = []
    while m:
        comp = m & -m
        while True:
            grow = comp
            for i in bits(comp):
                grow |= p.g.orth[i] & m
            if grow == comp:
                break
            comp = grow
        out.append(comp)
        m &= ~comp
    return out


def replay(p):
    """読みで解き進める。局面ごとに B・C・D を測り、(テント, 草) の組を順に返す。"""
    T, N = 0, p.start_no
    kinds = {g: dict.fromkeys(KINDS, 0) for g in ("visible", "進む局面", "止まる局面")}
    hits = {"進む局面": [], "止まる局面": []}
    grass = p.start_no & ~p.trees
    steps = [(0, grass)]
    flash = passed = 0
    for i in bits(grass):  # 草にする途中のテントで赤が出るか
        passed += 1
        flash += red_kind(p, 0, p.trees, i) == "R1"
    while (T | N) != p.g.full:
        nt, nn = p.basic(T, N)
        group = "進む局面" if nt | nn else "止まる局面"
        if not nt | nn:
            nt, nn = p.stronger(T, N)
        seen = visible_no(p, T, N)
        open_ = p.g.full & ~T & ~seen
        if open_:
            hits[group].append((open_ & p.answer).bit_count() / open_.bit_count())
        for i in bits(p.g.full & ~T & ~N & ~p.answer):
            kinds["visible" if seen >> i & 1 else group][red_kind(p, T, N, i)] += 1
        for i in bits(nn):
            passed += 1
            flash += red_kind(p, T, N, i) == "R1"
        steps.append((nt, nn))
        T |= nt
        N |= nn
    return {"kinds": kinds, "hits": hits, "steps": steps, "passed": passed, "flash": flash}


# ---- E 数え方の比較 --------------------------------------------------------


class Session:
    """操作の列から、外したテントを数え方ごとに数える。

    D1 盤からテントが消えるたびに1つ
    D2 ほかのマスへ移る（タップ・なぞり）か盤面を戻した時点で残っていたテントを「張った」とし、
       それが消えたら、消し方によらず1つ（同じテントは1回だけ）
    D3 D2 と同じだが、待ったと盤面を戻すで消えた分は数えない
    D4 待ったと盤面を戻すを押した回数
    """

    def __init__(self):
        self.b, self.hist, self.cur = {}, [], None
        self.next = 0
        self.cell_of = {}
        self.settled, self.removed, self.removed_tap = set(), set(), set()
        self.d1 = self.d4 = self.taps = 0

    def leave(self):
        if self.cur is not None:
            v = self.b.get(self.cur[0])
            if isinstance(v, int):
                self.settled.add(v)
        self.cur = None
        self.scan(True)

    def scan(self, by_tap):
        gone = self.settled - {v for v in self.b.values() if isinstance(v, int)} - self.removed
        self.removed |= gone
        if by_tap:
            self.removed_tap |= gone

    def tap(self, i):
        self.taps += 1
        if self.cur is None or self.cur[0] != i:
            self.leave()
            v = self.b.get(i)
            self.cur = (i, v if isinstance(v, int) else None)
        self.hist.append((dict(self.b), self.cur))
        v = self.b.get(i)
        if v is None:
            if self.cur[1] is None:
                self.cur = (i, self.next)
                self.cell_of[self.next] = i
                self.next += 1
            self.b[i] = self.cur[1]
        elif v == "g":
            del self.b[i]
        else:
            self.b[i] = "g"
            self.d1 += 1

    def drag(self, cells):
        self.taps += 1
        self.leave()
        self.hist.append((dict(self.b), None))
        for i in cells:
            self.b.setdefault(i, "g")

    def undo(self):
        self.d4 += 1
        before = {v for v in self.b.values() if isinstance(v, int)}
        self.b, self.cur = self.hist.pop()
        self.d1 += len(before - {v for v in self.b.values() if isinstance(v, int)})
        self.scan(False)

    def restart(self):
        self.d4 += 1
        if self.cur is not None and isinstance(self.b.get(self.cur[0]), int):
            self.settled.add(self.b[self.cur[0]])
        self.d1 += sum(isinstance(v, int) for v in self.b.values())
        self.b, self.hist, self.cur = {}, [], None
        self.scan(False)

    def counts(self, answer):
        self.leave()
        right = sum(answer >> self.cell_of[v] & 1 for v in self.removed)
        return (self.d1, len(self.removed), right, len(self.removed_tap), self.d4, self.taps)


def put_grass(s, p, nn, how):
    if how == "tap":
        for i in bits(nn):
            s.tap(i)
            s.tap(i)
    elif how == "drag":
        for c in components(p, nn):
            cells = list(bits(c))
            if len(cells) == 1:
                s.tap(cells[0])
                s.tap(cells[0])
            else:
                s.drag(cells)


def play_read(p, steps, grass, slip=None, rng=None):
    """読んで確かめてから張る。slip は2回の押し間違いとその直し方。"""
    s = Session()
    tents = [i for t, _ in steps for i in bits(t)]
    slips = set(rng.sample(tents[1:-1], 2)) if slip else set()
    for nt, nn in steps:
        for i in bits(nt):
            if i in slips:
                free = [j for j in bits(p.g.near[i] & ~p.trees & ~p.answer) if j not in s.b]
                w = rng.choice(free) if free else None
                if w is not None:
                    s.tap(w)
                    if slip == "その場で続けて押す":
                        s.tap(w)
                        s.tap(w)
                    elif slip == "直後に待った":
                        s.undo()
                    elif slip == "次のマスを押してから気づく":
                        s.tap(i)
                        s.tap(w)
                        s.tap(w)
                        continue
                    elif slip == "草にするつもりがテントで止まり、後で草にする":
                        s.tap(i)
                        s.tap(w)
                        continue
            s.tap(i)
        put_grass(s, p, nn, grass)
    return s.counts(p.answer)


def play_guess(p, how, rng, stats=None):
    """基本で止まったら当てずっぽうに張り、矛盾したら、張った所まで取り消す。草は使わない。"""
    s = Session()
    placed = []
    tries = [0, 0]  # 当てずっぽうの数、外れの数

    def add(m):
        for i in bits(m):
            s.tap(i)
            placed.append(i)

    def forward(T, N):
        """基本の読みで張り進める。矛盾か、止まるか、全部決まるまで。"""
        while True:
            p.check(T, N)
            nt, nn = p.basic(T, N)
            if not nt | nn:
                return T, N
            add(nt)
            T |= nt
            N |= nn

    def rollback(size):
        if how == "タップで外す":
            for i in reversed(placed[size:]):
                s.tap(i)
                s.tap(i)
            del placed[size:]
        elif how == "待った":
            while len(placed) > size:
                s.undo()
                placed.pop()
        else:
            keep = placed[:size]
            s.restart()
            placed.clear()
            for i in keep:
                s.tap(i)
                placed.append(i)

    def rec(T, N):
        T, N = forward(T, N)
        if (T | N) == p.g.full:
            if not p.matchable(T, N):
                raise Contradiction
            return
        while True:
            cand = list(bits(p.g.full & ~T & ~N))
            if not cand:
                p.check(T, N)
                raise Contradiction
            i = rng.choice(cand)
            size = len(placed)
            add(1 << i)
            tries[0] += 1
            try:
                return rec(T | 1 << i, N)
            except Contradiction:
                tries[1] += 1
                rollback(size)
                N |= 1 << i
                T, N = forward(T, N)
                if (T | N) == p.g.full:
                    if not p.matchable(T, N):
                        raise Contradiction
                    return

    rec(0, p.start_no)
    assert {i for i, v in s.b.items() if isinstance(v, int)} == set(bits(p.answer))
    if stats is not None:
        stats.append(tuple(tries))
    return s.counts(p.answer)


# ---- 出力 ------------------------------------------------------------------


def med(xs):
    return statistics.median(xs)


def report(n):
    t0 = time.time()
    groups, tried = collect(n, 1000 + n)
    print(f"\n######## {n}×{n}（木 {CONDITIONS[n][0]} 本、seed {1000 + n}、作った盤 {tried}）")
    for kind, ps in groups.items():
        recs = [replay(p) for p in ps]
        k = CONDITIONS[n][0]
        empty = n * n - k
        print(f"\n== {kind}盤（{len(ps)} 盤）")
        multi = [sum((p.g.orth[t] & p.trees).bit_count() >= 2 for t in bits(p.answer)) / k for p in ps]
        amb = sum(pairings(p) >= 2 for p in ps)
        print(
            f"A 木以外のマス {empty} / テント {k}（{k / empty:.2f}） / 草を全部付けると {empty - k}"
            f" / 2本以上の木に接するテントの割合 中央値 {med(multi):.2f} / 組の付け方が2通り以上の盤 {amb}/{len(ps)}"
        )
        for g, label in (("visible", "張れないと盤に見えているマス"), ("進む局面",) * 2, ("止まる局面",) * 2):
            tot = {q: sum(r["kinds"][g][q] for r in recs) for q in KINDS}
            c = sum(tot.values())
            if c:
                print(f"B {label}（{c} 件）: " + " / ".join(f"{q} {tot[q] / c:.1%}" for q in KINDS))
        for g in ("進む局面", "止まる局面"):
            v = [statistics.mean(r["hits"][g]) for r in recs if r["hits"][g]]
            if v:
                print(f"C 当てずっぽうが当たる割合（{g}、{len(v)} 盤の中央値）: {med(v):.2f}")
        single = []
        for p, r in zip(ps, recs):
            single.append(sum(c.bit_count() == 1 for _, g in r["steps"] for c in components(p, g)))
        tot_p, tot_f = sum(r["passed"] for r in recs), sum(r["flash"] for r in recs)
        print(
            f"D 通り抜けるテント: 全部タップ {empty - k} 個 / 続く草はなぞる 中央値 {med(single)} 個"
            f"（{min(single)}〜{max(single)}） / 通り抜けるときに赤（R1）が出る割合 {tot_f / tot_p:.1%}"
        )
        print("E 数え方ごとの数（1盤の中央値と最大）: D1 消えるたび / D2 離れた後に消えた / D2のうち答えどおりだったテント / D3 D2から待った・戻すを除く / D4 待った・戻すの回数 / 操作の回数")
        styles = [
            ("読む・草なし", lambda p, r, g: play_read(p, r["steps"], None)),
            ("読む・草をタップ", lambda p, r, g: play_read(p, r["steps"], "tap")),
            ("読む・草をなぞる", lambda p, r, g: play_read(p, r["steps"], "drag")),
        ]
        for slip in ("その場で続けて押す", "直後に待った", "次のマスを押してから気づく", "草にするつもりがテントで止まり、後で草にする"):
            styles.append((f"押し間違い2回・{slip}", lambda p, r, g, slip=slip: play_read(p, r["steps"], None, slip, g)))
        if kind == "基本では止まる":
            for how in ("タップで外す", "待った", "盤面を戻す"):
                styles.append((f"当てずっぽう・{how}", lambda p, r, g, how=how: play_guess(p, how, g)))
        for name, f in styles:
            rows = [f(p, r, random.Random(9000 + j)) for j, (p, r) in enumerate(zip(ps, recs))]
            cols = list(zip(*rows))
            print(f"  {name}: " + " / ".join(f"{med(c):g}（{max(c)}）" for c in cols))
        if kind == "基本では止まる":
            # 盤ごとに乱数を変えて20回ずつ
            for how in ("タップで外す", "待った", "盤面を戻す"):
                stats, rows = [], []
                for j, p in enumerate(ps):
                    for q in range(20):
                        rows.append(play_guess(p, how, random.Random(50000 + 100 * j + q), stats))
                m = len(rows)
                miss = sum(b > 0 for _, b in stats)
                hidden = sum(r[1] == 0 for (a, b), r in zip(stats, rows) if b)
                print(
                    f"  当てずっぽう20回ずつ（{how}、計 {m} 回）: 当てずっぽう 平均 {statistics.mean(a for a, _ in stats):.2f}"
                    f" 個、外れ 平均 {statistics.mean(b for _, b in stats):.2f} 個 / D2 平均 {statistics.mean(r[1] for r in rows):.2f}"
                    f"（うち答えどおりのテント {statistics.mean(r[2] for r in rows):.2f}） / 1度も外れない {1 - miss / m:.1%}"
                    f" / D2 が0 {sum(r[1] == 0 for r in rows) / m:.1%} / 外れたのに D2 が0 {hidden / max(1, miss):.1%}"
                )
    print(f"（{time.time() - t0:.0f} 秒）")


if __name__ == "__main__":
    for size in [int(a) for a in sys.argv[1:]] or list(CONDITIONS):
        report(size)
