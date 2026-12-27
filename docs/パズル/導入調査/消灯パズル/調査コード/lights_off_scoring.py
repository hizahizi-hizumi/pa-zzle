"""消灯パズルの採点の前提の計測。標準ライブラリだけ、seed 固定。

再現: python3 <ルート>/docs/パズル/導入調査/消灯パズル/調査コード/lights_off_scoring.py

盤は n×n。押すとそのマスと上下左右が反転する。点は奇数回押したマス。
押した回数 = 残った点 + 2 × 消した点（1回の押しで点は1つ付くか1つ消えるため）。
「後から消した点」は、そのマスを押した後に別のマスを押してから、点を消したもの。
続けて同じマスを押し戻した分は「その場で戻した点」とし、分けて数える。
"""

import random
from functools import lru_cache

SEED = 20261227
PROBLEMS = 200
PEEL_PRESS_LIMIT = 2000
PRESS_SECONDS = (0.5, 1.0)
# 盤の大きさごとの、最少の点の数
CASES = ((5, 4), (5, 6), (5, 8), (6, 5), (6, 8), (6, 12), (7, 6), (7, 10), (7, 16))


@lru_cache(None)
def masks(n):
    result = []
    for r in range(n):
        for c in range(n):
            m = 0
            for dr, dc in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                if 0 <= r + dr < n and 0 <= c + dc < n:
                    m |= 1 << ((r + dr) * n + c + dc)
            result.append(m)
    return result


def cells(bits):
    while bits:
        low = bits & -bits
        yield low.bit_length() - 1
        bits ^= low


def lights(n, presses):
    out = 0
    for i in cells(presses):
        out ^= masks(n)[i]
    return out


def chase_presses(n, lit):
    """上の段から順に、点いている明かりのすぐ下を押す。押した順の並びと残りの明かり。"""
    order = []
    for r in range(n - 1):
        for c in range(n):
            if lit >> (r * n + c) & 1:
                i = (r + 1) * n + c
                order.append(i)
                lit ^= masks(n)[i]
    return order, lit


@lru_cache(None)
def top_table(n):
    """いちばん上の段の押し方（ビット）→ 追った後に残る最後の段。"""
    table = {}
    for top in range(1 << n):
        _, rest = chase_presses(n, lights(n, top))
        table.setdefault(rest, []).append(top)
    return table


@lru_cache(None)
def quiet_patterns(n):
    """押しても明かりが変わらない組み合わせ（空も含む）。"""
    result = []
    for top in top_table(n)[0]:
        order, _ = chase_presses(n, lights(n, top))
        bits = top
        for i in order:
            bits ^= 1 << i
        result.append(bits)
    return result


class Play:
    def __init__(self, n, lit):
        self.n, self.lit = n, lit
        self.dots = self.total = self.later = self.instant = 0
        self.last = None

    def press(self, i):
        if self.dots >> i & 1:
            if self.last == i:
                self.instant += 1
            else:
                self.later += 1
        self.dots ^= 1 << i
        self.lit ^= masks(self.n)[i]
        self.total += 1
        self.last = i

    def reset(self, start):
        self.later += self.dots.bit_count()
        self.dots, self.lit, self.last = 0, start, None

    def chase(self):
        order, _ = chase_presses(self.n, self.lit)
        for i in order:
            self.press(i)

    def top(self, bits):
        for i in cells(bits):
            self.press(i)


def procedure_table(n, start, by_reset=False):
    """最後の段の残り方から上の段の直し方を引く表を覚えている人。"""
    p = Play(n, start)
    p.chase()
    if p.lit:
        fix = min(top_table(n)[p.lit], key=int.bit_count)
        if by_reset:
            p.reset(start)
        p.top(fix)
        p.chase()
    assert p.lit == 0
    return p


def procedure_naive(n, start, rng):
    """表を知らず、上の段の押し方を1つずつ替えて追い直す人（試す順は無作為、同じ押し方は試さない）。"""
    p = Play(n, start)
    p.chase()
    tries = list(range(1, 1 << n))
    rng.shuffle(tries)
    current = 0
    for top in tries:
        if not p.lit:
            break
        p.top(current ^ top)
        current = top
        p.chase()
    assert p.lit == 0
    return p


def peel(n, start, limit, rng):
    """明かりが多く減るマスから押し、見えている最少の数だけ押して残ったら、最後の点から戻して別を試す人。

    残りの押しで消し切れない数の明かりが残ったら、そこで戻る。
    """
    p = Play(n, start)
    seen = set()

    class Stop(Exception):
        pass

    def go(left):
        if not p.lit:
            return True
        if left == 0 or p.lit.bit_count() > 5 * left or (p.dots, left) in seen:
            return False
        seen.add((p.dots, left))
        options = []
        for i, m in enumerate(masks(n)):
            if not p.dots >> i & 1 and m & p.lit:
                on = (m & p.lit).bit_count()
                options.append((m.bit_count() - 2 * on, rng.random(), i))
        for _, _, i in sorted(options):
            if p.total >= PEEL_PRESS_LIMIT:
                raise Stop
            p.press(i)
            if go(left - 1):
                return True
            p.press(i)
        return False

    try:
        return p if go(limit) else None
    except Stop:
        return None


def make_problem(n, k, rng):
    while True:
        x = sum(1 << i for i in rng.sample(range(n * n), k))
        answers = sorted((x ^ q).bit_count() for q in quiet_patterns(n))
        if answers[0] == k:
            return lights(n, x), answers


def pct(values, q):
    values = sorted(values)
    return values[min(len(values) - 1, int(q * len(values)))]


def trio(values):
    return "/".join(str(pct(values, q)) for q in (0.1, 0.5, 0.9))


def share(flags):
    flags = list(flags)
    return f"{100 * sum(flags) / len(flags):.0f}%"


def main():
    print("## 答えの数")
    for n in range(3, 10):
        quiet = quiet_patterns(n)
        sizes = sorted(q.bit_count() for q in quiet if q)
        print(f"{n}x{n}: 答え {len(quiet)} 通り / 明かりが変わらない組の点の数 {sizes[:3]}{'…' if len(sizes) > 3 else ''}")

    for n, k in CASES:
        rng = random.Random(f"{SEED}-{n}-{k}")
        problems = [make_problem(n, k, rng) for _ in range(PROBLEMS)]
        print(f"\n## {n}x{n} 最少 {k}（{PROBLEMS}問）")
        ties = share(a.count(a[0]) > 1 for _, a in problems)
        print(f"最少の答えが2つ以上ある問題 {ties}")
        gaps = [a[1] - a[0] for _, a in problems if len(a) > 1]
        if gaps:
            print(f"2番目に少ない答えとの差 {trio(gaps)}")
        plays = {
            "手順・表あり": [procedure_table(n, s) for s, _ in problems],
            "手順・表あり・盤面を戻して直す": [procedure_table(n, s, True) for s, _ in problems],
            "手順・表なし": [procedure_naive(n, s, rng) for s, _ in problems],
            "減るマスから押して試す": [peel(n, s, k, rng) for s, _ in problems],
        }
        for name, group in plays.items():
            done = [p for p in group if p]
            if not done:
                print(f"{name}: 解けた 0%")
                continue
            extra = [p.dots.bit_count() - k for p in done]
            later = [p.later for p in done]
            instant = [p.instant for p in done]
            total = [p.total for p in done]
            assert all(p.total == p.dots.bit_count() + 2 * (p.later + p.instant) or "戻して" in name for p in done)
            line = (
                f"{name}: 解けた {len(done) * 100 // len(group)}%"
                f" | 押した回数 {trio(total)}"
                f" | 余分な点 {trio(extra)} 0の割合 {share(e == 0 for e in extra)}"
                f" | 後から消した点 {trio(later)} 0の割合 {share(v == 0 for v in later)}"
                f" | その場で戻した点 {trio(instant)}"
                f" | 余分な点＋後から消した点が2以下 {share(e + v <= 2 for e, v in zip(extra, later))}"
            )
            print(line)
            if "手順・表" in name and "戻して" not in name:
                even = [
                    f"押す1回{sec}秒なら {trio([round((t - k) * sec / k, 1) for t in total])}秒"
                    for sec in PRESS_SECONDS
                ]
                print("   読む人が時間で並ぶ、点1つあたりの読む時間: " + "、".join(even))


if __name__ == "__main__":
    main()
