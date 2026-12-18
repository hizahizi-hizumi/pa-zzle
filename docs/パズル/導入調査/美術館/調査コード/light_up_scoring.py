"""美術館（light-up）採点の前提の調査。

称えたい解き方を選ぶための、問題の構造と状態の知らせの性質を測る。採点項目・計測方法・配点は決めない。
標準ライブラリだけで動く。盤は seed を固定して作る（試作の条件。難易度の設計とは別で、完成仕様ではない）。

    python3 docs/パズル/導入調査/美術館/調査コード/light_up_scoring.py

測るもの
- 構造: 白マス・答えの電球・黒マス・数字の数。入力が要るマス（電球）の少なさ。
- 印の数: 局所の推論で「置けない」と決めたとき、まだ照らされていなかったマスの数
  （印を付けて考える人が付ける印の数の目安。タップ順が 空白→電球→印 なら、どの印も一度電球を通る）。
- 間違えた電球の知らせ: 推論の途中の局面で、答えに無い照らされていないマスへ電球を置いたとき
    red    : 盤の知らせ（数字の超過）がすぐ赤くなる
    glance : 赤は出ないが、盤に見えている事実だけで矛盾が見える
             （照らせなくなった白マス、または数字の周りに電球を置ける場所が足りない）
    chainK : 局所の推論を K 巡回すと矛盾が出る
    silent : 局所の推論を回し切っても矛盾が出ない
  当てずっぽうで置いて、盤の知らせで確かめる遊び方がどれだけ安く済むかの目安。
- 局所の推論だけで解けるか（解けずに止まった盤の割合）。止まった盤は仮置きの読みが要る。

局所の推論（四つの規則）
  1. 電球の光が届くマスには置かない
  2. 数字の周りの電球が数字に達したら、残りの周りには置かない
  3. 数字の周りの置ける場所が数字ちょうどなら、すべて電球
  4. 照らされていない白マスを照らせる場所が1つだけなら、そこは電球
"""

from __future__ import annotations

import random
import statistics

DIRS = ((1, 0), (-1, 0), (0, 1), (0, -1))


# ---- 盤の作成（認識合わせの見本と同じ作り方） -------------------------------------------

def sight(grid):
    H, W = len(grid), len(grid[0])
    seg = {}
    for r in range(H):
        for c in range(W):
            if grid[r][c] != ".":
                continue
            s = {(r, c)}
            for dr, dc in DIRS:
                rr, cc = r + dr, c + dc
                while 0 <= rr < H and 0 <= cc < W and grid[rr][cc] == ".":
                    s.add((rr, cc))
                    rr += dr
                    cc += dc
            seg[(r, c)] = s
    return seg


def nbrs(grid, r, c):
    H, W = len(grid), len(grid[0])
    for dr, dc in DIRS:
        rr, cc = r + dr, c + dc
        if 0 <= rr < H and 0 <= cc < W and grid[rr][cc] == ".":
            yield (rr, cc)


class Board:
    def __init__(self, grid):
        self.grid = grid
        self.seg = sight(grid)
        self.whites = list(self.seg)
        H, W = len(grid), len(grid[0])
        self.nums = [
            (r, c, int(grid[r][c], ), list(nbrs(grid, r, c)))
            for r in range(H)
            for c in range(W)
            if grid[r][c].isdigit()
        ]
        self.num_of = {}
        for r, c, n, ns in self.nums:
            for x in ns:
                self.num_of.setdefault(x, []).append((n, ns))

    # st: cell -> 1 電球 / 0 置かない
    def consistent(self, st):
        for _, _, n, ns in self.nums:
            b = sum(1 for x in ns if st.get(x) == 1)
            u = sum(1 for x in ns if x not in st)
            if b > n or b + u < n:
                return False
        for w in self.whites:
            if st.get(w) == 1:
                if any(x != w and st.get(x) == 1 for x in self.seg[w]):
                    return False
                continue
            if any(st.get(x) == 1 for x in self.seg[w]):
                continue
            if all(st.get(x) == 0 for x in self.seg[w]):
                return False
        return True

    def step(self, st):
        """局所の推論を1巡回する。新しく決めたもの（cell -> 値）を返す。"""
        new = {}
        for w in self.whites:
            if st.get(w) == 1:
                for x in self.seg[w]:
                    if x != w and x not in st:
                        new.setdefault(x, 0)
        for _, _, n, ns in self.nums:
            b = sum(1 for x in ns if st.get(x) == 1)
            und = [x for x in ns if x not in st]
            if und and b == n:
                for x in und:
                    new.setdefault(x, 0)
            elif und and b + len(und) == n:
                for x in und:
                    new[x] = 1
        for w in self.whites:
            if any(st.get(x) == 1 for x in self.seg[w]):
                continue
            cand = [x for x in self.seg[w] if x not in st]
            if len(cand) == 1:
                new[cand[0]] = 1
        return new

    def lit(self, st):
        out = set()
        for w, v in st.items():
            if v == 1:
                out |= self.seg[w]
        return out


def count_solutions(bd, limit=2):
    sols = []

    def propagate(st):
        while True:
            if not bd.consistent(st):
                return False
            new = bd.step(st)
            if not new:
                return True
            st.update(new)

    def rec(st):
        if len(sols) >= limit or not propagate(st):
            return
        if all(w in st for w in bd.whites):
            sols.append(frozenset(w for w in bd.whites if st[w] == 1))
            return
        best = None
        for w in bd.whites:
            if any(st.get(x) == 1 for x in bd.seg[w]):
                continue
            cand = [x for x in bd.seg[w] if x not in st]
            if best is None or len(cand) < len(best):
                best = cand
        if best is None:
            x = next(w for w in bd.whites if w not in st)
            for v in (1, 0):
                s2 = dict(st)
                s2[x] = v
                rec(s2)
            return
        for i, x in enumerate(best):
            s2 = dict(st)
            s2[x] = 1
            for y in best[:i]:
                s2[y] = 0
            rec(s2)

    rec({})
    return sols


def make(H, W, density, numfrac, seed):
    rng = random.Random(seed)
    g = [["."] * W for _ in range(H)]
    for r in range(H):
        for c in range(W):
            if rng.random() < density:
                g[r][c] = "#"
                g[H - 1 - r][W - 1 - c] = "#"
    seg = sight(g)
    bulbs, lit = set(), set()
    cells = list(seg)
    rng.shuffle(cells)
    for w in cells:
        if w not in lit:
            bulbs.add(w)
            lit |= seg[w]
    for r in range(H):
        for c in range(W):
            if g[r][c] == "#":
                g[r][c] = str(sum(1 for x in nbrs(g, r, c) if x in bulbs))
    if len(count_solutions(Board(g))) != 1:
        return None
    blacks = [(r, c) for r in range(H) for c in range(W) if g[r][c].isdigit()]
    rng.shuffle(blacks)
    target = int(len(blacks) * numfrac)
    removed = 0
    for r, c in blacks:
        if len(blacks) - removed <= target:
            break
        old = g[r][c]
        g[r][c] = "#"
        if len(count_solutions(Board(g))) == 1:
            removed += 1
        else:
            g[r][c] = old
    sols = count_solutions(Board(g))
    return g, set(sols[0])


# ---- 測る ------------------------------------------------------------------------

def display_knowledge(bd, bulbs):
    """盤に見えている事実だけからの知識: 電球、照らされたマス、数字が満ちた周り。"""
    st = {b: 1 for b in bulbs}
    lit = bd.lit(st)
    for x in lit:
        st.setdefault(x, 0)
    for _, _, n, ns in bd.nums:
        if sum(1 for x in ns if x in bulbs) == n:
            for x in ns:
                st.setdefault(x, 0)
    return st


def classify_wrong(bd, bulbs, cell, max_rounds=30):
    """答えに無い照らされていないマス cell に電球を置いたときの知らせを分類する。"""
    nb = bulbs | {cell}
    for _, _, n, ns in bd.nums:
        if sum(1 for x in ns if x in nb) > n:
            return "red"
    st = display_knowledge(bd, nb)
    if not bd.consistent(st):
        return "glance"
    for k in range(1, max_rounds + 1):
        new = bd.step(st)
        if not new:
            return "silent"
        if any(st.get(x, v) != v for x, v in new.items()):
            return f"chain{k}"
        st.update(new)
        if not bd.consistent(st):
            return f"chain{k}"
    return "silent"


def replay(bd, sol):
    """局所の推論で解き進め、各巡回の局面で間違えた電球の知らせと、付ける印の数を数える。"""
    st = {}
    marks = 0
    kinds = {"visible": {}, "open": {}, "stall": {}}
    guess_p = []
    stall_p = None
    rounds = 0
    while True:
        bulbs = {x for x, v in st.items() if v == 1}
        lit = bd.lit(st)
        shown = display_knowledge(bd, bulbs)
        unlit_free = [w for w in bd.whites if w not in lit and w not in bulbs]
        # 盤の知らせ（照らされた・数字が満ちて薄くなった）からはまだ置けないと分からないマス
        und = [w for w in unlit_free if w not in shown]
        if und:
            guess_p.append(sum(1 for w in und if w in sol) / len(und))
        new = bd.step(st)
        for w in unlit_free:
            if w in sol:
                continue
            k = classify_wrong(bd, bulbs, w)
            # visible: 満ちて薄くなった数字の隣（盤を見れば置けないと分かるマス）
            # open: 盤の知らせからは分からないマス（推論が進む局面）
            # stall: 同じく、局所の推論が止まった局面
            group = "visible" if w in shown else ("open" if new else "stall")
            kinds[group][k] = kinds[group].get(k, 0) + 1
        if not new:
            if und:
                stall_p = sum(1 for w in und if w in sol) / len(und)
            break
        rounds += 1
        for x, v in new.items():
            if v == 0 and x not in lit:
                marks += 1
        st.update(new)
    solved = all(w in st for w in bd.whites)
    return {
        "solved": solved,
        "rounds": rounds,
        "marks": marks,
        "kinds": kinds,
        "guess_p": statistics.mean(guess_p) if guess_p else None,
        "stall_p": stall_p,
    }


def bucket(kind):
    if kind in ("red", "glance", "silent"):
        return kind
    k = int(kind[5:])
    return "chain1" if k == 1 else "chain2" if k == 2 else "chain3+"


CONDITIONS = [
    # 名前, 縦, 横, 黒マスの密度, 数字を残す割合, 盤の数, seed の始まり
    ("7x7 数字多め", 7, 7, 0.20, 0.8, 40, 1000),
    ("7x7 数字少なめ", 7, 7, 0.20, 0.4, 40, 2000),
    ("10x10 数字多め", 10, 10, 0.20, 0.7, 25, 3000),
    ("10x10 数字少なめ", 10, 10, 0.20, 0.35, 25, 4000),
]


def main():
    print("条件: 黒マスは点対称、答えはランダムな極大の電球配置、数字は一意を保つ範囲で消す。")
    print("     盤を作れなかった seed は飛ばす（各条件で必要な数がそろうまで seed を進める）。")
    for name, H, W, d, nf, want, seed0 in CONDITIONS:
        recs = []
        seed = seed0
        while len(recs) < want and seed < seed0 + 2000:
            res = make(H, W, d, nf, seed)
            seed += 1
            if not res:
                continue
            g, sol = res
            bd = Board(g)
            rep = replay(bd, sol)
            rep.update(
                whites=len(bd.whites),
                bulbs=len(sol),
                blacks=sum(ch != "." for row in g for ch in row),
                numbers=len(bd.nums),
            )
            recs.append(rep)
        print(f"\n== {name}（{len(recs)} 盤、seed {seed0}〜{seed - 1}）")

        def med(key):
            return statistics.median(r[key] for r in recs)

        print(
            f"白マス 中央値 {med('whites')} / 答えの電球 中央値 {med('bulbs')}"
            f"（白マスに対する割合 中央値 {statistics.median(r['bulbs'] / r['whites'] for r in recs):.2f}）"
            f" / 黒マス {med('blacks')} / 数字 {med('numbers')}"
        )
        solved = [r for r in recs if r["solved"]]
        print(f"局所の推論だけで解けた盤: {len(solved)}/{len(recs)}")
        print(
            f"印の数（照らされる前に置けないと決めたマス） 中央値 {med('marks')}"
            f" 最小 {min(r['marks'] for r in recs)} 最大 {max(r['marks'] for r in recs)}"
            f" / 答えの電球に対する比 中央値 {statistics.median(r['marks'] / r['bulbs'] for r in recs):.2f}"
        )
        order = ["red", "glance", "chain1", "chain2", "chain3+", "silent"]
        labels = {
            "visible": "満ちて薄くなった数字の隣のマス",
            "open": "盤の知らせからは分からないマス（推論が進む局面）",
            "stall": "盤の知らせからは分からないマス（推論が止まった局面）",
        }
        for group, label in labels.items():
            tot = {}
            for r in recs:
                for k, v in r["kinds"][group].items():
                    b = bucket(k)
                    tot[b] = tot.get(b, 0) + v
            n = sum(tot.values())
            if not n:
                print(f"間違えた電球の知らせ / {label}: 0 件")
                continue
            print(
                f"間違えた電球の知らせ / {label}（計 {n} 件）: "
                + " / ".join(f"{k} {tot.get(k, 0) / n:.1%}" for k in order)
            )
        gp = [r["guess_p"] for r in recs if r["guess_p"] is not None]
        print(f"まだ決めていないマスから当てずっぽうで選んで答えの電球に当たる割合（盤ごとの局面平均の中央値）: {statistics.median(gp):.2f}")
        sp = [r["stall_p"] for r in recs if r["stall_p"] is not None]
        if sp:
            print(f"  同じ割合、推論が止まった局面だけ（{len(sp)} 盤の中央値）: {statistics.median(sp):.2f}")


if __name__ == "__main__":
    main()
