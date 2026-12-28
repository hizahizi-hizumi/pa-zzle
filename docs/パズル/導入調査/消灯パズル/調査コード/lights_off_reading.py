"""消灯パズルの読むモデル(形と残りの数から押すマスを決める)と試すモデル(素朴な解き方)。標準ライブラリだけ。

読むモデルは「明かり・残りの数・点(押したマス)」だけを見る。答えは見ない。
点いているマスを1つ選び、そのマスを変えられるマス(自分と上下左右)のうち、1か所を残して全部「押すと無理」と
分かれば、残った1か所は必ず押す。「押すと無理」は、頭の中で d 手先まで押して確かめる。

ひと目で無理と分かること(glance):
  - 残り0なのに明かりがある
  - 残り1なのに、明かりが1か所の跡(十字・端で欠けた十字・角の形・穴の隣で欠けた形)と違う
  - 明かりの数が 残り×5 より多い
  - 1回の押しでは一緒に消せないほど離れた明かりが、残りの数より多い
"""
import random

from lights_off_model import DIRECTIONS, Chase, popcount

INF = 10 ** 9


def bits(x):
    while x:
        low = x & -x
        yield low.bit_length() - 1
        x ^= low


class Reader:
    def __init__(self, board, separated=True, pairs=False):
        """separated: 離れた明かりの組を数える。pairs: 残り2のとき、2か所を押した跡の形も見分ける。"""
        self.board, self.fp, self.separated = board, board.footprint, separated
        self.single = set(board.footprint)
        self.double = {a ^ b for a in self.single for b in self.single} if pairs else None
        # 1回の押しで一緒に変えられるマスどうし(自分を含む)
        self.near = []
        for i in range(board.n):
            mask = 0
            for j in bits(self.fp[i]):
                mask |= self.fp[j]
            self.near.append(mask)
        self.pack_memo = {}
        self.memo = {}
        self.nodes = 0

    def groups(self, lights):
        """1回の押しでは一緒に消せない明かりの組の、いちばん多い数。必要な押しの数の下限になる。"""
        if not lights:
            return 0
        known = self.pack_memo.get(lights)
        if known is not None:
            return known
        best, pick = None, None
        for i in bits(lights):
            near = self.near[i] & lights
            size = popcount(near)
            if best is None or size < best:
                best, pick = size, near
                if size == 1:
                    break
        value = 1 + max(self.groups(lights & ~self.near[j]) for j in bits(pick))
        self.pack_memo[lights] = value
        return value

    def glance(self, lights, left):
        """ひと目で無理と分かるか。"""
        if not lights:
            return left > 0
        if left <= 0:
            return True
        if left == 1:
            return lights not in self.single
        if left == 2 and self.double is not None and lights not in self.double:
            return True
        if popcount(lights) > 5 * left:
            return True
        return self.separated and self.groups(lights) > left

    def refute(self, lights, left, used, depth):
        """この局面が無理だと depth 手先までで示すのに、頭の中で押すマスの数の最小。示せなければ INF。"""
        if self.glance(lights, left):
            return 1
        if depth == 1:
            return INF
        key = (lights, left, used, depth)
        known = self.memo.get(key)
        if known is not None:
            return known
        self.nodes += 1
        best = INF
        options = sorted((popcount(self.fp[c] & ~used), c) for c in bits(lights))
        for _, c in options:
            total = 1
            for q in bits(self.fp[c] & ~used):
                total += self.refute(lights ^ self.fp[q], left - 1, used | 1 << q, depth - 1)
                if total >= best:
                    break
            if total < best:
                best = total
        self.memo[key] = best
        return best

    def decided(self, lights, left, used, depth, excluded=0):
        """depth 手先までの読みで必ず押すと分かるマス -> 頭の中で押すマスの数の最小。"""
        blocked = used | excluded
        cost = {}
        found = {}
        for c in bits(lights):
            open_cells, total = [], 0
            for q in bits(self.fp[c] & ~blocked):
                if q not in cost:
                    cost[q] = self.refute(lights ^ self.fp[q], left - 1, used | 1 << q, depth)
                if cost[q] >= INF:
                    open_cells.append(q)
                    if len(open_cells) > 1:
                        break
                else:
                    total += cost[q]
            if len(open_cells) == 1:
                p = open_cells[0]
                found[p] = min(found.get(p, INF), total)
        return found, cost

    def read(self, lights, left, max_depth=3, one_by_one=False, remember=False):
        """段(ステップ)の並び。1段ごとに、いちばん浅い深さで分かる押すマスを全部押す。

        one_by_one: 1段で1か所(いちばん軽いもの、同点は番号順)だけ押す。
        remember: 「押すと無理」と分かったマスを覚えておく。
        """
        self.memo = {}
        steps, used, excluded = [], 0, 0
        while lights:
            for depth in range(1, max_depth + 1):
                found, cost = self.decided(lights, left, used, depth, excluded)
                if found or (remember and self._new(cost, excluded)):
                    break
            else:
                return {"done": False, "steps": steps, "left": left}
            if remember:
                excluded |= sum(1 << q for q, v in cost.items() if v < INF)
            if found:
                if one_by_one:
                    p = min(found, key=lambda q: (found[q], q))
                    found = {p: found[p]}
                steps.append({"depth": depth, "cost": min(found.values()), "presses": sorted(found),
                              "lit": popcount(lights), "groups": self.groups(lights), "left": left,
                              "candidates": len(cost)})
                for p in found:
                    lights ^= self.fp[p]
                    used |= 1 << p
                    left -= 1
            else:
                steps.append({"depth": depth, "cost": min(v for v in cost.values()), "presses": [],
                              "lit": popcount(lights), "groups": self.groups(lights), "left": left,
                              "candidates": len(cost)})
        return {"done": True, "steps": steps, "left": left}

    @staticmethod
    def _new(cost, excluded):
        return any(v < INF and not excluded >> q & 1 for q, v in cost.items())


class ClueReader(Reader):
    """「手順では消えない」という問題の選び方に気づいた人の読み。

    選び方から、向きごとに、手順で押さないマス(clues の1つの集まり)のうち少なくとも1つは必ず答えに入る。
    まだどれも押していない集まりで、1か所を残して全部「押すと無理」と分かれば、その1か所を押す。
    """

    def __init__(self, board, clues):
        super().__init__(board)
        self.clues = clues

    def decided(self, lights, left, used, depth, excluded=0):
        found, cost = super().decided(lights, left, used, depth, excluded)
        for clue in self.clues:
            if clue & used:
                continue
            open_cells, total = [], 0
            for q in bits(clue):
                if q not in cost:
                    cost[q] = self.refute(lights ^ self.fp[q], left - 1, used | 1 << q, depth)
                if cost[q] >= INF:
                    open_cells.append(q)
                    if len(open_cells) > 1:
                        break
                else:
                    total += cost[q]
            if len(open_cells) == 1:
                found[open_cells[0]] = min(found.get(open_cells[0], INF), total)
        return found, cost


def procedure_clues(board, behind_holes):
    """向きごとの、手順で押さないマスの集まり。behind_holes なら穴のすぐ先だけ、そうでなければいちばん手前の段も含む。"""
    out = []
    for dr, dc in DIRECTIONS.values():
        edge = min(r * dr + c * dc for r, c in board.cells)
        out.append(sum(1 << i for i, (r, c) in enumerate(board.cells) if (r - dr, c - dc) not in board.index
                       and not (behind_holes and r * dr + c * dc == edge)))
    return out


# ---- 試すモデル(素朴な解き方)。見えるもの(明かり・点・残りの数)だけを使い、上限の押す回数で打ち切る ----

def _gain(board, lights, q):
    return popcount(lights) - popcount(lights ^ board.footprint[q])


def try_greedy(board, lights, minimum, rng, cap):
    """いちばん多く明かりが減るマスを押し続ける。同点は無作為。減らなくなっても、いちばんましなマスを押す。"""
    taps, last = 0, None
    while lights and taps < cap:
        top = max(_gain(board, lights, q) for q in range(board.n) if q != last)
        last = rng.choice([q for q in range(board.n) if q != last and _gain(board, lights, q) == top])
        lights ^= board.footprint[last]
        taps += 1
    return lights == 0, taps, 0


def try_cross(board, lights, minimum, rng, cap):
    """跡が全部点いているマス(十字・端で欠けた十字)の真ん中を押す。無ければ、点いている割合がいちばん高いマスを押す。"""
    taps, last = 0, None
    while lights and taps < cap:
        def share(q):
            return popcount(lights & board.footprint[q]) / popcount(board.footprint[q])
        top = max(share(q) for q in range(board.n) if q != last)
        last = rng.choice([q for q in range(board.n) if q != last and share(q) == top])
        lights ^= board.footprint[last]
        taps += 1
    return lights == 0, taps, 0


def try_undo(board, lights, minimum, rng, cap):
    """1手ずつの試し押し。減るマスを減る量の多い順に押し、最少の数まで押しても消えなければ1つ戻して次を試す。

    点いているマスを変えられるマスだけを押す。明かりが残り×5より多ければ、そこで戻す。
    """
    taps = undos = 0
    tie = [rng.random() for _ in range(board.n)]

    def visit(state, left, used):
        nonlocal taps, undos
        if not state:
            return True
        if left == 0 or popcount(state) > 5 * left:
            return False
        near = 0
        for c in bits(state):
            near |= board.footprint[c]
        order = sorted((q for q in bits(near & ~used)), key=lambda q: (-_gain(board, state, q), tie[q]))
        for q in order:
            if taps >= cap:
                return False
            taps += 1
            if visit(state ^ board.footprint[q], left - 1, used | 1 << q):
                return True
            if taps >= cap:
                return False
            taps += 1
            undos += 1
        return False

    return visit(lights, minimum, 0), taps, undos


def try_random(board, lights, minimum, rng, cap):
    """当てずっぽう: 点いているマスのどれかを押し続ける。"""
    taps = 0
    while lights and taps < cap:
        lights ^= board.footprint[rng.choice(list(bits(lights)))]
        taps += 1
    return lights == 0, taps, 0


TRIALS = {"当てずっぽう": try_random, "多く減るマス": try_greedy, "十字の真ん中": try_cross, "試し押しと戻し": try_undo}


def chase_first_pass(board, lights):
    """光を追う手順の1回目だけで消える向きの数(0〜4)。穴の先で途切れる明かりは残る。"""
    return sum(Chase(board, d, table=False).run(lights)[1] == 0 for d in ("下", "上", "右", "左"))


def chase_fixed_form(board, lights, names=("下", "上", "右", "左")):
    """穴の無い盤で覚えた形のまま追ったとき(変えるのはいちばん上の段だけ。穴の下のマスは押さない)に消せる向きの数。"""
    count = 0
    for name in names:
        dr, dc = DIRECTIONS[name]
        chase = Chase(board, name, table=False)
        edge = min(r * dr + c * dc for r, c in board.cells)
        reach = {0}
        for i, (_, residue) in zip(chase.free, chase.unit):
            if board.cells[i][0] * dr + board.cells[i][1] * dc == edge:
                reach |= {x ^ residue for x in reach}
        count += chase.run(lights)[1] in reach
    return count


def straight_share(board, lights, minimum, look="多く減るマス"):
    """見た目だけで押し続けて、最少の数ちょうどで消える確率。同点は等しい確率で選び、同点の選び方を全部たどる。

    look: 「多く減るマス」はいちばん多く明かりが減るマス、「十字の真ん中」は跡の点いている割合がいちばん高いマス。
    """
    fp = board.footprint
    sizes = [popcount(f) for f in fp]

    def scores(state):
        if look == "多く減るマス":
            total = popcount(state)
            return [total - popcount(state ^ f) for f in fp]
        # 割合は 60(3・4・5 の公倍数)を掛けて整数で比べる
        return [popcount(state & f) * 60 // size for f, size in zip(fp, sizes)]

    states = {(lights, -1): 1.0}
    done = 0.0
    for _ in range(minimum):
        after = {}
        for (state, last), chance in states.items():
            score = scores(state)
            if last >= 0:
                score[last] = -10 ** 9
            top = max(score)
            picks = [q for q, s in enumerate(score) if s == top]
            for q in picks:
                new = state ^ fp[q]
                if not new:
                    done += chance / len(picks)
                else:
                    after[new, q] = after.get((new, q), 0.0) + chance / len(picks)
        states = after
    return done
