"""ペグソリティアの図鑑の特徴を選ぶための計測。標準ライブラリだけを使う。

  python3 peg_solitaire_zukan.py collect <置き場所> <レベル> [1レベルの問題の数]
      難易度の調査の生成と分類をそのまま使い、1レベル分の問題を作って <置き場所> に書く
  python3 peg_solitaire_zukan.py measure <置き場所> [pick]
      作った問題で、特徴の案ごとに、値の分かれ方・案どうしの重なり・難易度との相関を出す
      pick を付けると、採った特徴の表だけを出す
  python3 peg_solitaire_zukan.py width <置き場所>
      採った特徴で、数をまとめる幅を比べる
  python3 peg_solitaire_zukan.py verify <置き場所>
      作った問題が難易度の調査の問題集と同じかと、採った特徴の数え方を、別の手順で確かめる

問題の選び方: レベルのペグの数ごとに同じ数ずつ。同じ形と、同じレベルの中でペグ1つを移しただけの問題は採らない。
順位相関は Spearman。同じ順位は平均の順位にする。
"""

import json
import os
import random
import statistics
import sys
import time
from multiprocessing import Pool

import peg_solitaire_difficulty as base

WORKERS = 2
CROSS = base.shape(base.BOARD)
BOARD = sum(base.bit(r, c) for r, c in CROSS)
MIDDLE = sum(base.bit(r, c) for r in (2, 3, 4) for c in (2, 3, 4))
RIM = BOARD & ~(BOARD >> 1 & BOARD << 1 & BOARD >> base.STRIDE & BOARD << base.STRIDE)
READER = base.Reader(base.BOARD)


# --- 特徴の案。どれも始まりの並びを見れば数えられる


def groups(pegs, steps):
    """steps の向きで隣り合うペグをまとめたときの、各かたまりの大きさ。"""
    left, out = set(base.cells(pegs)), []
    while left:
        todo, size = [left.pop()], 0
        while todo:
            r, c = todo.pop()
            size += 1
            for a, b in steps:
                if (r + a, c + b) in left:
                    left.remove((r + a, c + b))
                    todo.append((r + a, c + b))
        out.append(size)
    return out


SIDE4 = ((0, 1), (1, 0), (0, -1), (-1, 0))
SIDE8 = SIDE4 + ((1, 1), (1, -1), (-1, 1), (-1, -1))


def symmetric(pegs):
    """回転か反転で、盤の上の同じ並びに重なるか。"""
    c = [(r - 3, q - 3) for r, q in base.cells(pegs)]
    return int(sum(sorted(t) == sorted(c) for t in base.turned(c)) > 1)


def longest_line(pegs):
    best = {}
    for step in (1, base.STRIDE):
        run, size = pegs, 0
        while run:
            run, size = run & run >> step, size + 1
        best[step] = size
    return max(best.values())


def jumpers(pegs):
    return len({b for b in (pegs & ~n & ~over for n, over in moves(pegs))})


def moves(pegs):
    for n in READER.jumps(pegs):
        (r, c), = base.cells(n & ~pegs)
        gone = base.cells(pegs & ~n)
        over = min(gone, key=lambda p: abs(p[0] - r) + abs(p[1] - c))
        yield n, base.bit(*over)


def around(pegs):
    rows, cols = zip(*base.cells(pegs))
    return max(rows) - min(rows) + 1, max(cols) - min(cols) + 1


FEATURES = {
    "ペグの数": lambda p: p.bit_count(),
    "離れたペグ（周り8つ）": base.lonely,
    "となりにペグが無いペグ（上下左右）": lambda p: groups(p, SIDE4).count(1),
    "かたまり（上下左右）": lambda p: len(groups(p, SIDE4)),
    "かたまり（斜めも）": lambda p: len(groups(p, SIDE8)),
    "最大のかたまり（上下左右）": lambda p: max(groups(p, SIDE4)),
    "囲む四角のマス": lambda p: around(p)[0] * around(p)[1],
    "囲む四角の縦と横の組": lambda p: 10 * around(p)[0] + around(p)[1],
    "囲む四角の長い辺": lambda p: max(around(p)),
    "真ん中の9穴のペグ": lambda p: (p & MIDDLE).bit_count(),
    "腕の穴のペグ": lambda p: (p & ~MIDDLE).bit_count(),
    "端の穴のペグ": lambda p: (p & RIM).bit_count(),
    "ペグのある腕": lambda p: sum(
        any(keep(r, c) for r, c in base.cells(p))
        for keep in (lambda r, c: r < 2, lambda r, c: r > 4, lambda r, c: c < 2, lambda r, c: c > 4)
    ),
    "真ん中の穴のペグ": lambda p: int(bool(p & base.bit(3, 3))),
    "左右か上下などで対称": symmetric,
    "隣り合う組": lambda p: -base.pairs(p),
    "最長の並び": longest_line,
    "跳べるペグ": jumpers,
    "1手目に跳べる手": lambda p: len(READER.jumps(p)),
}
PICKED = ("ペグの数", "かたまり（上下左右）")
READING = {"深さ": "depth", "並び": "read", "合計": "total", "所": "traps"}


# --- 問題を作る


def _candidates(job):
    """深さだけを先に見て、当たらない候補を早く捨てる。採否は難易度の調査の level_of と同じになる。"""
    level, pegs, start, count = job
    low, high = base.LEVELS[level]["depth"]
    out = []
    for i in range(start, start + count):
        s = READER.make(random.Random(f"{base.SEED}:{base.BOARD}:{pegs}:0.0:{i}"), pegs)
        sure = READER.sure(s, "natural", high) and (low == 0 or not READER.sure(s, "natural", low - 1))
        if sure:
            f = READER.measure(s)
            if base.level_of(f) == level:
                out.append({"id": i, "state": s, **f})
        READER.trim()
    return start + count, out


def collect(where, level, per_level=150):
    low, high = base.LEVELS[level]["pegs"]
    want, taken, figures = per_level // (high - low + 1), [], set()
    near = set()
    for pegs in range(low, high + 1):
        begin, got, tried = time.time(), 0, 0
        jobs = ((level, pegs, i, 50) for i in range(0, 40000, 50))
        with Pool(WORKERS) as pool:  # そろったら抜けて、残りの候補を捨てる
            for tried, found in pool.imap(_candidates, jobs):
                for f in found:
                    key, subs = base.figure(f["state"]), base.one_removed(f["state"])
                    if got < want and key not in figures and not subs & near:
                        got += 1
                        figures.add(key)
                        near |= subs
                        taken.append({"level": level, **f})
                if got == want:
                    break
        print(f"L{level} ペグ{pegs}: 候補{tried} 採用{got}（{time.time() - begin:.0f}秒）", flush=True)
    with open(os.path.join(where, f"L{level}.json"), "w", encoding="utf-8") as out:
        json.dump(taken, out)


def load(where):
    chosen = {}
    for level in base.LEVELS:
        path = os.path.join(where, f"L{level}.json")
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                chosen[level] = json.load(f)
            for f in chosen[level]:
                f.update({name: of(f["state"]) for name, of in FEATURES.items()})
    return chosen


# --- 計測


def rho(a, b):
    if len(set(a)) < 2 or len(set(b)) < 2:
        return None
    return statistics.correlation(base.ranks(a), base.ranks(b))


def show(x):
    return "  ―  " if x is None else f"{x:+.2f}"


def column(g, key):
    return [f[key] for f in g]


def interval(a, b, rng, times=1000):
    got = []
    for _ in range(times):
        at = [rng.randrange(len(a)) for _ in a]
        x = rho([a[i] for i in at], [b[i] for i in at])
        if x is not None:
            got.append(x)
    got.sort()
    return f"{got[int(0.025 * len(got))]:+.2f}〜{got[int(0.975 * len(got))]:+.2f}"


def counts(values):
    return " ".join(f"{v}:{values.count(v)}" for v in sorted(set(values)))


def measure(where, only=None):
    chosen = load(where)
    names = PICKED if only else FEATURES
    print("問題の数 " + " ".join(f"L{k} {len(g)}" for k, g in chosen.items()))
    print("1. 値の分かれ方（レベルごとの、値の種類 / 最も多い値の割合）")
    for name in names:
        row = []
        for g in chosen.values():
            v = column(g, name)
            row.append(f"{len(set(v)):2}/{100 * max(map(v.count, set(v))) / len(v):3.0f}%")
        print(f"  {name}: " + "  ".join(row))
    print("2. 難易度との順位相関。レベルの中（L2〜L5 の読む並び / L5 の深さ / 読む並びの合計）と、全レベルを通したレベルとの相関")
    every = [f for g in chosen.values() for f in g]
    for name in names:
        parts = []
        for key in ("read", "total"):
            parts.append(key + " " + " ".join(show(rho(column(g, name), column(g, key))) for k, g in chosen.items() if k > 1))
        five = chosen[5]
        print(f"  {name}: " + " | ".join(parts) + f" | 深さL5 {show(rho(column(five, name), column(five, 'depth')))}"
              f" | でたらめで解ける割合 " + " ".join(show(rho(column(g, name), column(g, "random"))) for g in chosen.values())
              + f" | レベル {show(rho(column(every, name), column(every, 'level')))}")
    print("3. 案どうしの順位相関（レベルの中。5つのレベルで絶対値が最大のもの）")
    for i, a in enumerate(names):
        row = []
        for b in list(names)[:i]:
            r = [x for g in chosen.values() if (x := rho(column(g, a), column(g, b))) is not None]
            row.append(f"{b} {show(max(r, key=abs) if r else None)}")
        if row:
            print(f"  {a}: " + " / ".join(row))
    print("4. 1手目の外れの割合との順位相関（答えの手がかりになるか）")
    for name in names:
        print(f"  {name}: " + " ".join(show(rho(column(g, name), [f["losing"] / f["first"] for f in g])) for g in chosen.values()))
    if only:
        print("5. 採った特徴の値ごとの問題の数と、読む並びの中央値")
        rng = random.Random(20270102)
        for name in names:
            for level, g in chosen.items():
                v = column(g, name)
                middle = " ".join(f"{x}:{statistics.median(f['read'] for f in g if f[name] == x):g}" for x in sorted(set(v)))
                print(f"  {name} L{level} {counts(v)}" + (f" | 読む並び {middle} | 読む並びとの相関の95%区間 {interval(v, column(g, 'read'), rng)}" if level > 1 else ""))
        for level, g in chosen.items():
            sets = [tuple(f[n] for n in names) for f in g]
            print(f"  L{level} 採った特徴の値の組 {len(set(sets))}種類、最も多い組 {max(map(sets.count, set(sets)))}問")


def width(where):
    chosen = load(where)
    for name in PICKED:
        for level, g in chosen.items():
            v = column(g, name)
            row = []
            for w in (1, 2, 3):
                part = [x // w for x in v]
                row.append(f"幅{w} {len(set(part))}個 最多{100 * max(map(part.count, set(part))) / len(v):.0f}% 最少{min(map(part.count, set(part)))}問")
            print(f"  {name} L{level} {min(v)}〜{max(v)} | " + " | ".join(row))


def verify(where):
    """難易度の調査の期待値（レベルごと15問、ペグの数ごとに先頭の5問）と並びを比べ、特徴を盤の文字から数え直す。"""
    chosen = load(where)
    with open(base.EXPECTED, encoding="utf-8") as f:
        known = [(p["level"], tuple(p["rows"])) for p in json.load(f)["problems"]]
    drawn = {(level, tuple(base.draw(f["state"], base.BOARD))) for level, g in chosen.items() for f in g}
    print(f"期待値 {len(known)}問のうち、作った問題にあるもの {sum(k in drawn for k in known)}問")
    wrong = 0
    for g in chosen.values():
        for f in g:
            rows = base.draw(f["state"], base.BOARD)
            pegs = {(r, c) for r, row in enumerate(rows) for c, x in enumerate(row) if x == "#"}
            name = {p: p for p in pegs}  # 上下左右に隣り合うペグの名前を、小さい方へそろえ続ける
            while any(name[p] > name[q] for p in pegs for q in pegs if abs(p[0] - q[0]) + abs(p[1] - q[1]) == 1):
                for p in pegs:
                    name[p] = min([name[p]] + [name[q] for q in pegs if abs(p[0] - q[0]) + abs(p[1] - q[1]) == 1])
            again = (len(pegs), sum(2 <= r <= 4 and 2 <= c <= 4 for r, c in pegs), len(set(name.values())))
            wrong += again != tuple(f[n] for n in ("ペグの数", "真ん中の9穴のペグ", "かたまり（上下左右）"))
    print(f"特徴の数え直し {sum(map(len, chosen.values()))}問、食い違い {wrong}")


def main():
    commands = {"collect": collect, "measure": measure, "width": width, "verify": verify}
    if len(sys.argv) < 3 or sys.argv[1] not in commands:
        sys.exit(__doc__)
    begin = time.time()
    rest = [int(x) if x.isdigit() else x for x in sys.argv[3:]]
    commands[sys.argv[1]](sys.argv[2], *rest)
    print(f"（{time.time() - begin:.0f}秒）")


if __name__ == "__main__":
    main()
