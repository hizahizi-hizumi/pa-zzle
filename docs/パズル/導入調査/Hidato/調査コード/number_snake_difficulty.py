"""Hidato（ナンバースネーク）の難易度の計測の部品: 盤面・生成・読むモデル・試すモデル。

標準ライブラリだけ。乱数はすべて seed を固定する。集計は number_snake_difficulty_report.py。

番号とマスは 0 始まりで、番号 0 が盤面の「1」。マスは右に番兵の列を1つ足したビット位置で持つ。
続く番号は縦・横・斜めで隣り合う。壁（隣り合う2マスの行き来を止める案）だけ walls で渡す。
"""

from itertools import combinations


class Rand:
    """ゲームのコード（frontend/src/games/problem-seed.ts）と同じ乱数列。移植で同じ問題を作れるようにする。"""

    def __init__(self, seed):
        h = 0x811C9DC5
        for ch in seed:
            h = (h ^ ord(ch)) * 0x01000193 & 0xFFFFFFFF
        self.state = h

    def random(self):
        self.state = self.state + 0x6D2B79F5 & 0xFFFFFFFF
        v = self.state
        v = (v ^ v >> 15) * (v | 1) & 0xFFFFFFFF
        v = (v ^ v + ((v ^ v >> 7) * (v | 61) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return (v ^ v >> 14) / 0x100000000

    def choice(self, values):
        return values[int(self.random() * len(values))]

    def shuffle(self, values):
        for i in range(len(values) - 1, 0, -1):
            j = int(self.random() * (i + 1))
            values[i], values[j] = values[j], values[i]


class Board:
    def __init__(self, rows, cols, walls=()):
        self.rows, self.cols, self.width = rows, cols, cols + 1
        self.size = rows * cols
        self.cells = [r * self.width + c for r in range(rows) for c in range(cols)]
        self.full = sum(1 << c for c in self.cells)
        self.walls = [(1 << a, 1 << b) for a, b in walls]
        self.each = {c: self._around(1 << c) for c in self.cells}
        for a, b in walls:
            self.each[a] &= ~(1 << b)
            self.each[b] &= ~(1 << a)

    def _around(self, m):
        w = self.width
        side = m << 1 | m >> 1
        line = m | side
        return (side | line << w | line >> w) & self.full

    def around(self, m):
        """m のどれかのマスと隣り合うマスの集まり。"""
        if not self.walls:
            return self._around(m)
        out = 0
        while m:
            low = m & -m
            out |= self.each[low.bit_length() - 1]
            m ^= low
        return out


def bits(m):
    while m:
        low = m & -m
        yield low.bit_length() - 1
        m ^= low


# ---- 完成した道 ----


def snake(board):
    w = board.width
    return [r * w + (c if r % 2 == 0 else board.cols - 1 - c)
            for r in range(board.rows) for c in range(board.cols)]


def mixed_path(board, rng, mix=30):
    """蛇行の道を、端をつなぎ替える手で混ぜる。mix はマス数に掛ける回数。"""
    path = snake(board)
    where = {c: i for i, c in enumerate(path)}
    nbs = {c: list(bits(board.each[c])) for c in board.cells}
    n = len(path)
    for _ in range(n * mix):
        if rng.random() < 0.5:
            i = where[rng.choice(nbs[path[-1]])]
            if i < n - 2:
                path[i + 1:] = path[i + 1:][::-1]
                for j in range(i + 1, n):
                    where[path[j]] = j
        else:
            i = where[rng.choice(nbs[path[0]])]
            if i > 1:
                path[:i] = path[:i][::-1]
                for j in range(i):
                    where[path[j]] = j
    return path


# ---- 盤面だけから分かる候補 ----


def gaps(pos):
    out, prev = [], None
    for k, c in enumerate(pos):
        if c >= 0:
            if prev is not None and k - prev > 1:
                out.append((prev, k))
            prev = k
    return out


def parted(board, pos):
    """両方置いてあるのに隣り合わない続き番号の組（画面では赤くなる）。無ければ None。"""
    each = board.each
    for k in range(len(pos) - 1):
        if pos[k] >= 0 and pos[k + 1] >= 0 and not each[pos[k]] >> pos[k + 1] & 1:
            return k, k + 1
    return None


def reachable(board, pos, free, ban=None):
    """まだ置いていない番号ごとに、両側の見えている数字から空きマスを通って届くマス。何歩で届くかだけを見る。

    ban は、読んで消した候補を書いておくメモ（番号 → 消したマス）。無ければ盤面だけから読む。
    戻り値は (候補の辞書, 道が切れる所の両側の番号か None)。両方置いてあって離れている続き番号も、切れる所に数える。
    """
    dead = parted(board, pos)
    if dead:
        return {}, dead
    cand = {}
    around = board.around
    for a, b in gaps(pos):
        f = 1 << pos[a]
        forward = []
        for k in range(a + 1, b):
            f = around(f) & free
            if ban:
                f &= ~ban.get(k, 0)
            forward.append(f)
        g = 1 << pos[b]
        for k in range(b - 1, a, -1):
            g = around(g) & forward[k - a - 1]
            cand[k] = g
        if not g:
            return cand, (a, b)
    return cand, None


def without_revisits(board, pos, cand, rules=("back", "beside", "again")):
    """道が同じマスを2度通る置き方を除く。変わらなくなるまで続ける。戻り値は reachable と同じ形。

    back: まだ置いていない番号の前と後ろに、別々のマスが要る（行き止まり）。
    beside: 置いてある番号の前後がどちらもまだなら、前と後ろに別々のマスが要る。使えるマスが2つだけなら、ほかの番号は入らない。
    again: 2つ先の番号が、同じマスへ戻るしかない置き方を除く。
    """
    each, out = board.each, dict(cand)
    n = len(pos)
    cells = lambda k: out[k] if k in out else 1 << pos[k]
    home = {k: (a, b) for a, b in gaps(pos) for k in range(a + 1, b)}

    def apart(k, x, side):
        """番号 k を x に置いて side へ2つ進むとき、x と違うマスへ着けるか。"""
        return any(each[y] & cells(k + 2 * side) & ~(1 << x) for y in bits(each[x] & cells(k + side)))

    def fits(k, x):
        for side in (1, -1):
            if not each[x] & cells(k + side):
                return False
            if "again" in rules and k + side in out and 0 <= k + 2 * side < n and not apart(k, x, side):
                return False
            if "beside" in rules and k + side not in out and k + 2 * side in out and not apart(k, x, side):
                return False
        both = each[x] & (cells(k - 1) | cells(k + 1))
        return "back" not in rules or bool(both & (both - 1))

    order = list(out)
    todo = set(out)  # 近くのマスが減って、見直す番号
    watch = set(range(1, n - 1)) if "beside" in rules else set()

    def shrink(k, m):
        out[k] = m
        todo.update(j for j in range(k - 2, k + 3) if j in out)
        watch.update(j for j in (k - 1, k + 1) if 0 < j < n - 1 and "beside" in rules)

    while todo or watch:
        for k in [k for k in order if k in todo]:
            todo.discard(k)
            keep = sum(1 << x for x in bits(out[k]) if fits(k, x))
            if not keep:
                return cand, home[k]
            if keep != out[k]:
                shrink(k, keep)
        for m in sorted(watch):
            watch.discard(m)
            if pos[m] < 0 or m - 1 not in out or m + 1 not in out:
                continue
            both = each[pos[m]] & (out[m - 1] | out[m + 1])
            if both.bit_count() < 2:
                return cand, home[m + 1]
            if both.bit_count() > 2:
                continue
            for k in order:
                if k not in (m - 1, m + 1) and out[k] & both:
                    if not out[k] & ~both:
                        return cand, home[k]
                    shrink(k, out[k] & ~both)
    return out, None


def candidates(board, pos, free, ban=None):
    """届くマスから、同じマスを2度通る置き方を除いたもの。"""
    cand, dead = reachable(board, pos, free, ban)
    return (cand, dead) if dead is not None else without_revisits(board, pos, cand)


def straight_candidates(board, pos, free):
    """届くかを空きマスの道ではなく、まっすぐ数えた歩数で見る版（数え方の変種）。"""
    dead = parted(board, pos)
    if dead:
        return {}, dead
    cand = {}
    for a, b in gaps(pos):
        fs, m = [], 1 << pos[a]
        for _ in range(b - a - 1):
            m |= board.around(m)
            fs.append(m)
        m = 1 << pos[b]
        for k in range(b - 1, a, -1):
            m |= board.around(m)
            cand[k] = m & fs[k - a - 1] & free
            if not cand[k]:
                return cand, (a, b)
    return cand, None


def cover(cand):
    once = twice = 0
    for m in cand.values():
        twice |= once & m
        once |= m
    return once, once & ~twice


def number_singles(cand):
    return {k: m for k, m in cand.items() if not m & (m - 1)}


def cell_singles(cand, only):
    out = {}
    if only:
        for k, m in cand.items():
            hit = m & only
            if hit:
                if hit & (hit - 1):
                    return None  # 1つの番号しか入らないマスが2つ、同じ番号を要る
                out[k] = hit
    return out


# ---- 答えが1つか ----


class Budget(Exception):
    pass


def solve(board, pos, free, budget, found, limit):
    """答えを limit 個まで found に集める。budget は [残りの局面数]。"""
    budget[0] -= 1
    if budget[0] < 0:
        raise Budget
    pos = pos[:]
    while True:
        cand, dead = candidates(board, pos, free)
        if dead is not None:
            return
        if not cand:
            if not free:
                found.append(pos)
            return
        once, only = cover(cand)
        if once != free:
            return
        moves = number_singles(cand)
        if not moves:
            moves = cell_singles(cand, only)
            if moves is None:
                return
        if not moves:
            break
        for k, m in moves.items():
            if not free & m:
                return
            free ^= m
            pos[k] = m.bit_length() - 1
    k = min(cand, key=lambda j: (cand[j].bit_count(), j))
    for c in bits(cand[k]):
        pos[k] = c
        solve(board, pos, free ^ (1 << c), budget, found, limit)
        if len(found) >= limit:
            return
    pos[k] = -1


def other_answer(board, path, pos, free, k, budget):
    """番号 k を隠した盤面に、k が別のマスへ入る答えがあるか。budget は [残りの局面数]。"""
    cand, _ = candidates(board, pos, free)
    for c in bits(cand[k] & ~(1 << path[k])):
        found = []
        pos[k] = c
        solve(board, pos, free ^ (1 << c), budget, found, 1)
        pos[k] = -1
        if found:
            return True
    return False


def dig(board, path, rng, keep, longest, nodes=400):
    """答えが1つのまま数字を隠す。keep は残す数字の割合の下限、longest は間の長さの上限。

    戻り値の3つ目は、打ち切った確かめの回数と、調べた局面の合計（打ち切った確かめは上限の数で数える）。
    """
    n = board.size
    pos, free = path[:], 0
    order = list(range(1, n - 1))
    rng.shuffle(order)
    left, over, spent = n, 0, 0
    for k in order:
        if left <= keep * n:
            break
        lo = k - 1
        while pos[lo] < 0:
            lo -= 1
        hi = k + 1
        while pos[hi] < 0:
            hi += 1
        if hi - lo - 1 > longest:
            continue
        pos[k] = -1
        free |= 1 << path[k]
        budget = [nodes]
        try:
            bad = other_answer(board, path, pos, free, k, budget)
        except Budget:
            bad, over = True, over + 1
        spent += nodes - max(budget[0], 0)
        if bad:
            pos[k] = path[k]
            free &= ~(1 << path[k])
        else:
            left -= 1
    return pos, free, (over, spent)


# ---- 読むモデル ----

MAX_DEPTH = 6
MAX_ALTS = 5  # 1つの数字で頭の中で消すマスは 5 まで（候補 6 まで）
MAX_CELL_ALTS = 2  # 1つのマスで消す数字は 2 まで
STRONG_CELL_ALTS = 5  # 見つけにくい読みまで使う人が、1つのマスで消す数字の数
HELD_SPOTS = 6  # 頭に置く数を比べる場所の数の上限（計算の打ち切り）


def step(board, pos, free, cand):
    """仮に置いた先を1段たどる。(行き詰まりの種類, None) か (None, 次の局面)。

    1段は、今決まる数字とマスを全部同時に置くこと。
    """
    once, only = cover(cand)
    moves = number_singles(cand)
    more = cell_singles(cand, only)
    if more is None:
        return "cell", None
    for k, m in more.items():
        if moves.get(k, m) != m:
            return "cell", None
        moves[k] = m
    if not moves:
        return None, None
    pos = pos[:]
    for k, m in moves.items():
        if not free & m:
            # 2つの数字が同じマスを要る。間に置いた数字が無ければ、同じ道の中の行き詰まり
            j = next(i for i, x in moves.items() if x == m)
            lo, hi = min(j, k), max(j, k)
            same = all(pos[i] < 0 or i in moves for i in range(lo, hi + 1))
            return ("own" if same else "gap"), None
        free ^= m
        pos[k] = m.bit_length() - 1
    return None, (pos, free)


def clash(board, pos, free, home, ban=None):
    """見て分かる行き詰まり。own: 仮に置いた数字の間、gap: 別の間、cell: 取り残されるマス。"""
    cand, dead = candidates(board, pos, free, ban)
    if dead is not None:
        return ("own" if home[0] <= dead[0] and dead[1] <= home[1] else "gap"), cand
    once, _ = cover(cand)
    if once != free:
        return "cell", cand
    return None, cand


def read(board, given, opts=None):
    """軽い読みから順に、同じ段で決まるものを同時に置いて解く。

    段: 1 数字の読み（届くマスが1つ） / 2 マスの読み（入る数字が1つ、同じマスを2度通る置き方を除くと入れるマスが1つ）
        / 3 仮に置くとすぐ行き詰まる（深さ0）/ 4〜 深さ d まで先をたどる。
    opts は数え方の変種。戻り値の log は手順ごとの記録。
    """
    opts = opts or {}
    max_depth = opts.get("depth", MAX_DEPTH)
    pos = given[:]
    free = board.full
    for c in pos:
        if c >= 0:
            free ^= 1 << c
    log = []
    ban = {} if opts.get("memo") else None
    while free:
        near, dead = (straight_candidates if opts.get("straight") else reachable)(board, pos, free)
        assert dead is None
        singles = number_singles(near)
        # 歩数だけで見る人と、同じマスを2度通る置き方に気づかない人は、その候補のままで進む
        cand = near if opts.get("straight") or opts.get("no_exit") else candidates(board, pos, free, ban)[0]
        if "rules" in opts:
            cand = without_revisits(board, pos, near, opts["rules"])[0]
        if opts.get("ends_only"):
            singles = {k: m for k, m in singles.items() if pos[k - 1] >= 0 or pos[k + 1] >= 0} or singles
        cells = {} if opts.get("no_cell") else basic_singles(cand)
        if opts.get("merge"):
            moves, stage = {**singles, **cells}, 1
        elif opts.get("cell_first"):
            alone = cell_singles(cand, cover(cand)[1])
            moves, stage = (alone, 2) if alone else (singles, 1) if singles else (cells, 2)
        else:
            moves, stage = (singles, 1) if singles else (cells, 2)
        entry = {"stage": stage, "open": len(cand)}
        for name, more in GROUP_READS.items():
            if not moves and opts.get(name):
                moves, entry["stage"] = more(board, pos, cand), 2
        if not moves and opts.get("hard"):
            moves, entry["stage"] = hard_reads(board, pos, free, cand), 2
        if not moves:
            hit, gone = look_ahead(board, pos, free, cand, max_depth, opts, ban)
            if hit is None:
                if ban is None or not gone:
                    return log, len(cand)
                # どの数字も1つに絞れない。消した候補を書いておいて続ける
                for k, c in gone:
                    ban[k] = ban.get(k, 0) | 1 << c
                notes = sum((ban.get(k, 0)).bit_count() for k in cand)
                log.append({"stage": 0, "open": len(cand), "moves": [], "notes": notes})
                continue
            moves, info = hit
            if opts.get("one"):  # 1か所だけ決めて、基本の読みへ戻る
                k = opts["one"].choice(sorted(moves))
                moves = {k: moves[k]}
            entry.update(info)
            entry["stage"] = 3 + info["depth"]
            entry["width"] = sum(m.bit_count() for m in cand.values()) / len(cand)
        entry["moves"] = sorted(moves)
        entry["cells"] = [moves[k].bit_length() - 1 for k in entry["moves"]]
        log.append(entry)
        for k, m in moves.items():
            free ^= m
            pos[k] = m.bit_length() - 1
    return log, 0


def basic_singles(cand):
    """入れるマスが1つだけの数字と、入る数字が1つだけのマス。"""
    return {**number_singles(cand), **cell_singles(cand, cover(cand)[1])}


def reread(board, pos, cand, gone):
    """gone（番号 → 消すマス）を除いて読み直し、決まるもの。"""
    less = {k: m & ~gone.get(k, 0) for k, m in cand.items()}
    if less == cand or not all(less.values()):
        return {}
    less, dead = without_revisits(board, pos, less)
    return basic_singles(less) if dead is None else {}


def full_groups(cand, size):
    """size 個の番号が、ちょうど size マスを使い切る組ごとの、ほかの番号から消すマス。"""
    small = [k for k, m in cand.items() if m.bit_count() <= size]
    for group in combinations(small, size):
        m = 0
        for k in group:
            m |= cand[k]
        if m.bit_count() == size:
            yield {k: m for k in cand if k not in group}


def twin_cells(cand):
    """入る番号が同じ2つだけの2マスごとの、その2つの番号から消すマス。"""
    fits = {}
    for k, m in cand.items():
        for c in bits(m):
            fits.setdefault(c, []).append(k)
    for c, d in combinations(sorted(fits), 2):
        if len(fits[c]) == 2 and fits[c] == fits[d]:
            yield {k: cand[k] & ~(1 << c | 1 << d) for k in fits[c]}


def by_groups(groups):
    """組を1つずつ使って決まるものを、全部集める読み（数え方の変種）。"""
    def more(board, pos, cand):
        out = {}
        for gone in groups(cand):
            out.update(reread(board, pos, cand, gone))
        return out
    return more


GROUP_READS = {
    "pair": by_groups(lambda cand: full_groups(cand, 2)),
    "triple": by_groups(lambda cand: full_groups(cand, 3)),
    "two": by_groups(twin_cells),
}


def hard_reads(board, pos, free, cand):
    """見つけにくい読みを1つ使って決まるもの。組の読みと、すぐ行き詰まる候補を1つ消した読み直し。"""
    out = {}
    for more in GROUP_READS.values():
        out.update(more(board, pos, cand))
    tried = {}
    for t in targets_of(board, pos, cand, MAX_ALTS, STRONG_CELL_ALTS):
        for k, c in t:
            if (k, c) not in tried:
                q = pos[:]
                q[k] = c
                tried[k, c] = clash(board, q, free ^ 1 << c, (0, 0))[0]
    for (k, c), kind in tried.items():
        if kind:
            out.update(reread(board, pos, cand, {k: 1 << c}))
    return out


def strong_ahead(board, given):
    """見つけにくい読みまで全部使う人が、それでも先をたどる回数。"""
    log, left = read(board, given, {"hard": 1, "cell_alts": STRONG_CELL_ALTS, "merge": 1})
    assert not left
    return sum(e["stage"] >= 3 and e["depth"] >= 1 for e in log)


def targets_of(board, pos, cand, alts, cell_alts, middle=False):
    """1つだけ残せば決まる候補の組。置いてある番号の隣の番号と、マスの側から。"""
    out, by_cell = [], {}
    for k, m in cand.items():
        if (middle or pos[k - 1] >= 0 or pos[k + 1] >= 0) and m.bit_count() <= alts + 1:
            out.append([(k, c) for c in bits(m)])
        for c in bits(m):
            by_cell.setdefault(c, []).append((k, c))
    return out + [v for v in by_cell.values() if len(v) <= cell_alts + 1]


def look_ahead(board, pos, free, cand, max_depth, opts, ban=None):
    """1つの数字（かマス）の候補を、残り1つになるまで頭の中で消せる所を探す。

    戻り値は (決まる数字と記録か None, 消せた候補)。
    """
    homes = {}
    for a, b in gaps(pos):
        for k in range(a + 1, b):
            homes[k] = (a, b)
    cell_alts = -1 if opts.get("no_cell_target") else opts.get("cell_alts", MAX_CELL_ALTS)
    targets = targets_of(board, pos, cand, opts.get("alts", MAX_ALTS), cell_alts, opts.get("middle"))
    live, why = {}, {}
    for t in targets:
        for k, c in t:
            if (k, c) not in live:
                q = pos[:]
                q[k] = c
                live[k, c] = (q, free ^ (1 << c))
    for depth in range(max_depth + 1):
        for key, (q, f) in list(live.items()):
            kind, sub = clash(board, q, f, homes[key[0]], ban)
            if kind is None:
                kind, nxt = step(board, q, f, sub)
                if kind is None:
                    if nxt is None:
                        del live[key]  # これ以上たどれない（か、解けた）
                        why[key] = None
                    else:
                        live[key] = nxt
                    continue
                # 次の段で同じマス・同じ数字を2つが要る。1段たどって見つかる行き詰まりと数える
                why[key] = (depth + 1, kind)
            else:
                why[key] = (depth, kind)
            del live[key]
        moves, loads, kinds, drops = {}, [], [], []
        for t in targets:
            stay = [key for key in t if not (why.get(key) and why[key][0] <= depth)]
            if len(stay) == 1:
                k, c = stay[0]
                moves[k] = 1 << c
                gone = [why[key] for key in t if key != stay[0]]
                loads.append(len(gone))
                drops.append([key for key in t if key != stay[0]])
                kinds.append(tuple(sorted({w[1] for w in gone if w[0] == depth} or {w[1] for w in gone})))
        if moves:
            best = min(loads)
            return (moves, {
                "depth": depth, "load": best, "spots": len(moves),
                "kinds": sorted({x for load, ks in zip(loads, kinds) if load == best for x in ks}),
                "drops": [d for load, d in zip(loads, drops) if load == best],
            }), None
    return None, [key for key, w in why.items() if w]


def chain_length(board, pos, free, key, limit=5, nodes=400):
    """仮の1つが行き詰まるまでに、頭の中で続けて置く数字の最少の数（仮の1つを除く）。

    limit か調べる局面数を超えたら limit + 1 を返す。
    """
    k, c = key
    q = pos[:]
    q[k] = c
    layer, seen = [(q, free ^ (1 << c))], set()
    for length in range(limit + 1):
        following = []
        for q, f in layer:
            kind, cand = clash(board, q, f, (0, 0))
            if kind:
                return length
            once, only = cover(cand)
            moves = number_singles(cand)
            for j, m in (cell_singles(cand, only) or {}).items():
                moves.setdefault(j, m)
            for j, m in moves.items():
                r = q[:]
                r[j] = m.bit_length() - 1
                if tuple(r) not in seen:
                    seen.add(tuple(r))
                    following.append((r, f ^ m))
        nodes -= len(following)
        if nodes < 0:
            break
        layer = following
    return limit + 1


def held(board, given, log):
    """先をたどる手詰まりごとに、頭に置く数字の数（仮の1つを含む）の [最大, 合計, 消す候補の数]。

    同じ重さの場所が並ぶときは、頭に置く数がいちばん少ない場所を採る。
    """
    pos, free = given[:], board.full
    for c in pos:
        if c >= 0:
            free ^= 1 << c
    out = []
    for e in log:
        if e["stage"] >= 3 and e["depth"] >= 1:
            best = None
            for drop in e["drops"][:HELD_SPOTS]:
                ls = [1 + chain_length(board, pos, free, key) for key in drop]
                one = [max(ls), sum(ls), len(ls)]
                best = one if best is None or one < best else best
            out.append(best)
        for k, c in zip(e["moves"], e["cells"]):
            pos[k] = c
            free ^= 1 << c
    return out


def read_answer(board, given, log):
    """読むモデルが置いたマスを、手順の記録から取り出す。"""
    pos = given[:]
    for e in log:
        for k, c in zip(e["moves"], e["cells"]):
            pos[k] = c
    return pos


# ---- 試すモデル ----


def naive_order(board, given, rng, count_ahead, cap):
    """1から順に、隣の空きマスへ置いて進む。行き止まりで1つ戻る。戻した個数を返す。

    count_ahead が偽なら赤（次の見えている数字と離れる）だけを見る。真なら歩数も数えて届かないマスを避ける。
    """
    n = board.size
    seen = {k: c for k, c in enumerate(given) if c >= 0}
    nxt = [0] * n
    last = n - 1
    for k in range(n - 1, -1, -1):
        if k in seen:
            last = k
        nxt[k] = last
    ball = {}
    if count_ahead:
        for k, c in seen.items():
            m = 1 << c
            rings = [m]
            for _ in range(n):
                m |= board.around(m)
                rings.append(m)
                if m == board.full:
                    break
            ball[k] = rings
    free = board.full
    for c in seen.values():
        free ^= 1 << c
    back = 0
    path = [given[0]]
    options = []

    def choices(k, at, free):
        if k in seen:
            return [seen[k]] if board.each[at] >> seen[k] & 1 else []
        m = board.each[at] & free
        t = nxt[k]
        if t == k + 1:
            m &= board.each[seen[t]]
        elif count_ahead:
            rings = ball[t]
            m &= rings[min(t - k, len(rings) - 1)]
        out = list(bits(m))
        rng.shuffle(out)
        return out

    options.append(choices(1, path[0], free))
    while True:
        k = len(path)
        if options[-1]:
            c = options[-1].pop()
            path.append(c)
            if k not in seen:
                free ^= 1 << c
            if k == n - 1:
                return back
            options.append(choices(k + 1, c, free))
            continue
        options.pop()
        c = path.pop()
        if len(path) not in seen:
            free ^= 1 << c
            back += 1
            if back >= cap:
                return None


def naive_try(board, given, rng, cap):
    """基本の読み（数字とマス）で進み、止まったら候補の少ない数字を盤に置いて試す。

    赤・置けない数字・入る数字の無いマスが出たら、その試しを全部戻す。(外れた試しの数, 戻した数字の数)。
    """
    wrong = undone = 0
    pos, free = given[:], board.full
    for c in pos:
        if c >= 0:
            free ^= 1 << c
    stack = []
    while True:
        bad = False
        while True:
            cand, dead = candidates(board, pos, free)
            if dead is not None or cover(cand)[0] != free:
                bad = True
                break
            if not free:
                break
            kind, nxt = step(board, pos, free, cand)
            if kind:
                bad = True
                break
            if nxt is None:
                break
            pos, free = nxt
        if not bad:
            if not free:
                return wrong, undone
            low = min(m.bit_count() for m in cand.values())
            k = rng.choice([j for j, m in cand.items() if m.bit_count() == low])
            opts = list(bits(cand[k]))
            rng.shuffle(opts)
            stack.append((pos, free, k, opts))
        else:
            wrong += 1
            undone += stack[-1][1].bit_count() - free.bit_count()
            if wrong >= cap:
                return None
            while not stack[-1][3]:
                stack.pop()
                wrong += 1
        pos0, free0, k, opts = stack[-1]
        c = opts.pop()
        pos = pos0[:]
        pos[k] = c
        free = free0 ^ (1 << c)


def in_order(board, given):
    """並びの端から順に、次の数字が歩数で届くマスが1つに決まる限り置く。止まるまでに置けた割合。"""
    pos, free = given[:], board.full
    for c in pos:
        if c >= 0:
            free ^= 1 << c
    total = free.bit_count()
    for k in range(1, board.size):
        if pos[k] < 0:
            m = reachable(board, pos, free)[0].get(k, 0)
            if not m or m & (m - 1):
                break
            pos[k] = m.bit_length() - 1
            free ^= m
    return 1 - free.bit_count() / total if total else 1.0


# ---- 特徴 ----


def entry_share(board, given):
    """解き始めに、数字の読みとマスの読みを1回ずつ当てて決まる数字の割合（入口の広さ）。"""
    log, _ = read(board, given, {"merge": 1, "depth": -1})
    return len(log[0]["moves"]) / sum(c < 0 for c in given) if log else 0.0


def longest_run(log):
    """一度（同じ段）に決まる連番のうち最も長いもの。"""
    best = 0
    for e in log:
        run, prev = 0, None
        for k in e["moves"]:
            run = run + 1 if prev is not None and k == prev + 1 else 1
            best, prev = max(best, run), k
    return best


def features(board, given, log, left):
    n = board.size
    hidden = sum(1 for c in given if c < 0)
    gs = [b - a - 1 for a, b in gaps(given)]
    stalls = [e for e in log if e["stage"] >= 3]
    first = next((i for i, e in enumerate(log) if e["stage"] >= 3), len(log))
    f = {
        "size": n, "hidden": hidden, "shown": round(1 - hidden / n, 3),
        "long": max(gs), "gaps": len(gs), "left": left,
        "top": max(e["stage"] for e in log) if log and not left else 0,
        "rounds": len(log),
        "cellreads": sum(1 for e in log if e["stage"] == 2),
        "stalls": len(stalls),
        "s0": sum(1 for e in stalls if e["depth"] == 0),
        "s1": sum(1 for e in stalls if e["depth"] >= 1),
        "s2": sum(1 for e in stalls if e["depth"] >= 2),
        "s3": sum(1 for e in stalls if e["depth"] >= 3),
        "depth": max((e["depth"] for e in stalls), default=-1),
        "load": max((e["load"] for e in stalls), default=0),
        "spots": min((e["spots"] for e in stalls), default=0),
        "spotrate": round(min((e["spots"] / e["open"] for e in stalls), default=1), 3),
        "width": round(max((e["width"] for e in stalls), default=0), 2),
        "entry": round(entry_share(board, given), 4),
        "before": round(sum(len(e["moves"]) for e in log[:first]) / hidden, 3),
        "kinds": sorted({x for e in stalls for x in e["kinds"]}),
        "run": longest_run(log),
        "order": round(max(in_order(board, given), in_order(board, given[::-1])), 3),
    }
    return f


def make(rows, cols, seed, keep, longest, mix=30, walls=0):
    """1候補を作る。戻り値は (盤面, 答えの道, 見えている数字, (打ち切りの回数, 調べた局面の合計))。"""
    rng = Rand(f"{rows}x{cols}:{round(keep * 100)}:{longest}:{mix}:{round(walls * 100)}:{seed}")
    board = Board(rows, cols)
    path = mixed_path(board, rng, mix)
    if walls:
        used = {frozenset(p) for p in zip(path, path[1:])}
        pairs = [(a, b) for a in board.cells for b in bits(board.each[a])
                 if a < b and frozenset((a, b)) not in used and b - a in (1, board.width)]
        rng.shuffle(pairs)
        board = Board(rows, cols, pairs[:round(walls * len(pairs))])
    given, _, over = dig(board, path, rng, keep, longest)
    return board, path, given, over


# ---- 分類（採った案。値は暫定） ----

LEVELS = {
    # 一辺、仮に置いて確かめる回数の下限（すぐ行き詰まるものと先をたどるものの合計）、先をたどる仮置きの回数、頭に置く数字の最大。
    # strong は、見つけにくい読みまで使う人が先をたどる回数の下限
    1: {"sides": (5, 5), "total": 0, "ahead": (0, 0), "held": (0, 0)},
    2: {"sides": (5, 6), "total": 0, "ahead": (0, 0), "held": (0, 0)},
    3: {"sides": (6, 7), "total": 2, "ahead": (0, 0), "held": (0, 0), "strong": 0},
    4: {"sides": (7, 8), "total": 3, "ahead": (1, 2), "held": (2, 3), "strong": 1},
    5: {"sides": (8, 8), "total": 5, "ahead": (3, 6), "held": (3, 6), "strong": 2},
}
L2_CELLS = 2  # L2 で、マスの側から読む回数の下限
L1_LONGEST = 3  # L1 の間の長さの上限
ENTRY = {1: (0.4, 0.75), 2: (0, 0.75)}  # 入口の広さ。上限は、始めの1回でほとんど決まる盤面を外す
# レベルごとに巡回する生成条件（残す割合の下限, 間の長さの上限）
CONDITIONS = {
    1: [(k, g) for k in (0.65, 0.6, 0.55, 0.5) for g in (2, 3)],
    2: [(k, g) for k in (0.6, 0.55, 0.5, 0.45) for g in (3, 5, 99)],
    3: [(k, g) for k in (0.5, 0.45, 0.4, 0.35) for g in (4, 6, 99)],
    4: [(k, g) for k in (0.45, 0.4, 0.35, 0) for g in (5, 8, 99)],
    5: [(k, g) for k in (0.4, 0.35, 0) for g in (5, 8, 99)],
}


def facts(board, given, opts=None, strong=None):
    """分類に使う量。解けなければ None（評価不能）。strong は、数え方によらない量なので、測ってあれば渡す。"""
    return facts_of(board, given, *read(board, given, opts), strong)


def facts_of(board, given, log, left, strong=None):
    """読み終えた記録から、分類に使う量を取り出す。"""
    if left:
        return None
    stalls = [e for e in log if e["stage"] >= 3]
    if strong is None:
        strong = strong_ahead(board, given) if any(e["depth"] >= 1 for e in stalls) else 0
    return {
        "strong": strong,
        "now": sum(e["depth"] == 0 for e in stalls),
        "ahead": sum(e["depth"] >= 1 for e in stalls),
        "held": max((h[0] for h in held(board, given, log)), default=0),
        "cells": sum(e["stage"] == 2 for e in log),
        "longest": max((b - a - 1 for a, b in gaps(given)), default=0),
        "entry": round(entry_share(board, given), 4),
        "ordered": max(in_order(board, given), in_order(board, given[::-1])) == 1,
    }


def kind_of(f):
    """盤面の大きさを見ない分類。どの組にも当たらなければ None。1か最後から順に置くだけで解ける盤面も外す。"""
    if f["ordered"]:
        return None
    total = f["now"] + f["ahead"]
    if total == 0:
        level = 1 if f["cells"] == 0 else 2
        if level == 1 and f["longest"] > L1_LONGEST or level == 2 and f["cells"] < L2_CELLS:
            return None
        return level if ENTRY[level][0] <= f["entry"] <= ENTRY[level][1] else None
    for level in (3, 4, 5):
        row = LEVELS[level]
        if row["total"] <= total and row["strong"] <= f["strong"] and all(row[x][0] <= f[x] <= row[x][1] for x in ("ahead", "held")):
            return level
    return None


def classify(board, f):
    """レベル、"unsupported"（評価不能）、"unlisted"（提供範囲外）のどれか。"""
    if f is None:
        return "unsupported"
    level = kind_of(f)
    if level is None or board.rows != board.cols:
        return "unlisted"
    lo, hi = LEVELS[level]["sides"]
    return level if lo <= board.rows <= hi else "unlisted"


def generate(level, number, sides=None):
    """レベルの生成条件を巡回して、候補番号 number の1候補を作る。"""
    lo, hi = sides or LEVELS[level]["sides"]
    side = lo + number % (hi - lo + 1)
    turn = CONDITIONS[level]
    keep, longest = turn[number // (hi - lo + 1) % len(turn)]
    board, path, given, over = make(side, side, number, keep, longest)
    return board, path, given, over, (keep, longest)


# ---- 同型 ----


def canonical(rows, cols, given, width=None):
    """回転・裏返し・数字の向きの反転でそろえた、見えている数字の並び。"""
    w = width or cols + 1
    n = rows * cols
    cells = [(k, c // w, c % w) for k, c in enumerate(given) if c >= 0]
    out = []
    for flip in range(8):
        if rows != cols and flip & 1:
            continue
        moved = []
        for k, r, c in cells:
            if flip & 1:
                r, c = c, r
            h, v = (cols, rows) if flip & 1 else (rows, cols)
            if flip & 2:
                r = h - 1 - r
            if flip & 4:
                c = v - 1 - c
            moved.append((k, r, c))
        out.append(tuple(sorted(moved)))
        out.append(tuple(sorted((n - 1 - k, r, c) for k, r, c in moved)))
    return min(out)
