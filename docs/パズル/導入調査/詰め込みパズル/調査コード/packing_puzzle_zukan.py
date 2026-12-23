#!/usr/bin/env python3
"""詰め込みパズルの「図鑑と問題の特徴」の調査: 始めたときの盤面で分かる特徴の案を比べる。

標準ライブラリだけ。難易度の分類は packing_puzzle_difficulty.py（案 F）を import して使い、定義は変えない。
製品のコードではない（.claude/rules/research-artifacts.md）。

  python3 packing_puzzle_zukan.py pool 出力.jsonl レベル 縦x横 始めの番号 終わりの番号 [並列数]
      その広さの候補だけを調べ、レベルに当たった問題を書く（縦が長い辺。中身は packing_puzzle_difficulty_pool.py make と同じ）
  python3 packing_puzzle_zukan.py measure 問題.jsonl ...      分かれ方・重なり・難易度の写し・幅の表
  python3 packing_puzzle_zukan.py check 問題.jsonl ...        作り直しと、穴の数え方の確かめ
  python3 packing_puzzle_zukan.py expected 出力.json          移植の期待値（難易度の期待値の問題について、採る特徴の値）

measure は、レベルの中で広さごとに同じ数を候補番号の順に採り、回転・裏返しで重なる枠は1回だけ使う
（難易度の資料が決めた、問題集を作るときの規則）。
"""
import json
import multiprocessing as mp
import os
import random
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from packing_puzzle_difficulty import answer_rows, candidate, conditions, from_rows, kind_of, orientations, transform  # noqa: E402
from packing_puzzle_difficulty import mirror_kind  # noqa: E402
from packing_puzzle_difficulty_compare import effort, spearman  # noqa: E402
from packing_puzzle_difficulty_pool import make_one  # noqa: E402

MAX_EXACT = 8   # frontend/src/features/zukan/zukan-filter.ts の MAX_EXACT_COUNT_OPTION_COUNT


# ---------------------------------------------------------------- 特徴の案（枠とピースの形だけから数える）
def spans(cells):
    rs, cs = [r for r, _ in cells], [c for _, c in cells]
    return sorted((max(rs) - min(rs) + 1, max(cs) - min(cs) + 1))


def features(board, pieces):
    gaps = board.regions(board.full & ~board.cells)          # 置けないマスのまとまり（縦横につながるもの）
    rim = board.full & ~sum(1 << (r * board.W + c) for r in range(1, board.H - 1) for c in range(1, board.W - 1))
    shapes = [board.coords(p) for p in pieces]
    kinds = [kind_of(s) for s in shapes]
    boxes = [spans(s) for s in shapes]
    square = [any({(r, c), (r + 1, c), (r, c + 1), (r + 1, c + 1)} <= set(s) for r, c in s) for s in shapes]
    n = len(pieces)
    return dict(
        board=board.H * board.W,                             # 枠の広さ（縦 × 横のマス）
        cells=board.cells.bit_count(),                       # ピースで埋めるマス
        pieces=n,
        cut=(board.full & ~board.cells).bit_count(),         # 置けないマス（欠けと穴）
        gaps=len(gaps),                                      # 置けないマスのまとまり
        holes=sum(not g & rim for g in gaps),                # 周りを囲まれたまとまり（穴）
        notches=sum(bool(g & rim) for g in gaps),            # 縁に触れるまとまり（欠け）
        inner=(board.full & ~board.cells & ~rim).bit_count(),   # 縁に並ばない置けないマス
        corners=sum(not board.cells >> i & 1 for i in (0, board.W - 1, (board.H - 1) * board.W, board.H * board.W - 1)),  # 欠けた角
        biggap=max((g.bit_count() for g in gaps), default=0),  # いちばん大きいまとまり
        maxsize=max(map(len, shapes)),                       # いちばん大きいピースのマス
        n4=sum(len(s) == 4 for s in shapes),
        n6=sum(len(s) == 6 for s in shapes),
        longest=max(b[1] for b in boxes),                    # いちばん長いピースの長さ
        long=sum(b[1] >= 4 for b in boxes),                  # 長さ4マス以上のピース
        bars=sum(b[0] == 1 for b in boxes),                  # まっすぐな棒
        slim=n - sum(square),                                # 2×2 のかたまりを含まない、細いピース
        fat=sum(square),                                     # 2×2 のかたまりを含むピース
        plus=sum(any({(r, c), (r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)} <= set(s) for r, c in s) for s in shapes),  # 十字を含む
        turnsym=sum(len(orientations(k)) < 4 for k in kinds),  # 半回転か90度で重なる（向きが少ない）
        mirsym=sum(mirror_kind(k) == k for k in kinds),      # 裏返しても同じ形
        mirror=sum(mirror_kind(k) != k and mirror_kind(k) in kinds for k in set(kinds)) // 2,  # 裏返しの組
        same=n - len(set(kinds)),                            # 同じ形
    )


# ---------------------------------------------------------------- 読みの量（難易度の観点が決めたもの）
READS = {
    "重さ": lambda r: r["peak"], "重さ計": lambda r: r["work"], "2手先以上": lambda r: r["deep"], "見て不明": lambda r: r["look"],
    "候補": lambda r: r["opts"], "誤り/個": lambda r: r["wrong"] / r["pieces"], "誤り": lambda r: r["wrong"], "最初に止まるまで": lambda r: r["before"], "試す/個": effort,
}


def pool(path, level, size, start, stop, procs):
    cs = conditions(level)
    numbers = [n for n in range(start, stop) if cs[n % len(cs)][:2] == size]
    hit = 0
    with mp.Pool(procs) as p, open(path, "w") as out:
        for r in p.imap(make_one, [(level, n) for n in numbers], chunksize=16):
            if r["level"] == level:
                hit += 1
                out.write(json.dumps(r) + "\n")
                out.flush()
    print(f"L{level} {size[0]}x{size[1]} 番号 {start}〜{stop - 1} の {len(numbers)} 候補から {hit} 問")


def frame_key(board):
    return min((b.H, b.W, b.cells) for b in (transform(board, [], k)[0] for k in range(8)))


def load(paths):
    """レベルごとに、広さで同数・枠の重なりなしで採った問題。"""
    rows = {}
    for p in paths:
        for x in open(p):
            r = json.loads(x)
            if r["level"] == r["want"]:
                rows[(r["want"], r["n"])] = r
    group, frames, dropped, joined = defaultdict(list), set(), Counter(), Counter()
    for (lv, _), r in sorted(rows.items()):
        board, pieces = from_rows(r["rows"])
        key = (lv, frame_key(board))
        if key in frames:
            dropped[lv] += 1
            continue
        frames.add(key)
        r["z"] = features(board, pieces)
        assert r["z"]["cut"] == r["cut"], r["seed"]
        joined[lv] += r["z"]["holes"] != r["holes"]
        group[(lv, board.H, board.W)].append(r)
    out = {}
    for lv in sorted({k[0] for k in group}):
        mine = {k: v for k, v in group.items() if k[0] == lv}
        n = min(map(len, mine.values()))
        out[lv] = [r for v in mine.values() for r in v[:n]]
        print(f"L{lv}", {f"{k[1]}x{k[2]}": len(v) for k, v in sorted(mine.items())}, "→ 広さごとに", n, "計", len(out[lv]), "枠の重なりで除いた", dropped[lv],
              "生成条件の穴の数と盤面の穴の数が違う", joined[lv])
    return out


def options(values, width):
    """zukan-filter.ts の listCountOptions と同じまとめ方。(最小, 最大, 件数) の並び。"""
    count = Counter(values)
    if len(count) <= MAX_EXACT or width is None:
        return [(v, v, k) for v, k in sorted(count.items())]
    group = defaultdict(list)
    for v in values:
        group[v // width].append(v)
    return [(min(g), max(g), len(g)) for _, g in sorted(group.items())]


def show(opts):
    n = sum(o[2] for o in opts)
    return " ".join(f"{a if a == b else f'{a}〜{b}'}:{k / n:.0%}" for a, b, k in opts)


def interval(x, y, reps=400):
    rng = random.Random(20261223)
    n = len(x)
    vals = []
    for _ in range(reps):
        i = [rng.randrange(n) for _ in range(n)]
        vals.append(spearman([x[j] for j in i], [y[j] for j in i]))
    vals.sort()
    return f"[{vals[reps // 40]:.2f}, {vals[-reps // 40 - 1]:.2f}]"


def rho(x, y):
    return spearman(x, y) if len(set(x)) > 1 and len(set(y)) > 1 else None


def cell(v):
    return "  — " if v is None else f"{v:+.2f}"


def measure(paths, picks):
    data = load(paths)
    names = list(next(iter(data.values()))[0]["z"])
    flat = [r for v in data.values() for r in v]
    print("\n[1 レベルの中の値と割合]")
    for k in names:
        print(k)
        for lv, rs in data.items():
            o = options([r["z"][k] for r in rs], None)
            print(f"   L{lv} {len(o)}種 最多 {max(q[2] for q in o) / len(rs):.0%}  {show(o)}")
    print("\n[2 特徴どうしの順位相関 レベルごと]")
    for i, a in enumerate(picks):
        for b in picks[i + 1:]:
            print(f"   {a:>8} × {b:<8}", " ".join(cell(rho([r["z"][a] for r in rs], [r["z"][b] for r in rs])) for rs in data.values()))
    print("\n[3 レベルとの順位相関 / レベルの中の、読みの量との順位相関（L1〜L5）]")
    for k in names:
        print(f"{k}  レベル {cell(rho([r['z'][k] for r in flat], [r['level'] for r in flat]))}")
        for name, f in READS.items():
            print(f"     {name}", " ".join(cell(rho([r["z"][k] for r in rs], [f(r) for r in rs])) for rs in data.values()))
    print("\n[3b 絞った案の、0.2 以上の相関の信頼区間 95%]")
    for k in picks:
        for name, f in READS.items():
            for lv, rs in data.items():
                x, y = [r["z"][k] for r in rs], [f(r) for r in rs]
                v = rho(x, y)
                if v is not None and abs(v) >= .2:
                    print(f"   {k} L{lv} {name} {v:+.2f} {interval(x, y)}")
    print("\n[3c 同じ広さの中での、特徴と読みの量の順位相関（絞った案）]")
    for k in picks:
        for lv, rs in data.items():
            for s in sorted({(r["H"], r["W"]) for r in rs}):
                mine = [r for r in rs if (r["H"], r["W"]) == s]
                print(f"   {k} L{lv} {s[0]}x{s[1]} n={len(mine)}", " ".join(f"{name}{cell(rho([r['z'][k] for r in mine], [f(r) for r in mine]))}" for name, f in READS.items()))
    print("\n[4 まとめる幅]")
    for k in picks:
        for w in (None, 2, 3, 4):
            for lv, rs in data.items():
                o = options([r["z"][k] for r in rs], w)
                if w is None or len(set(r["z"][k] for r in rs)) > MAX_EXACT:
                    print(f"   {k} 幅{w} L{lv} {len(o)}個 最多 {max(q[2] for q in o) / len(rs):.0%}  {show(o)}")


def outside_holes(rows):
    """穴の数を別の書き方で数える: 外から縦横にたどれない「#」のまとまりの数。"""
    H, W = len(rows), len(rows[0])
    gap = {(r, c) for r in range(H) for c in range(W) if rows[r][c] == "#"}

    def fill(start, inside):
        seen, stack = {start}, [start]
        while stack:
            r, c = stack.pop()
            for q in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if q not in seen and inside(q):
                    seen.add(q)
                    stack.append(q)
        return seen
    left = gap - fill((-1, -1), lambda q: q in gap or -1 <= q[0] <= H and -1 <= q[1] <= W and not (0 <= q[0] < H and 0 <= q[1] < W))
    n = 0
    while left:
        left -= fill(next(iter(left)), left.__contains__)
        n += 1
    return n


def check(paths):
    """作り直して同じ問題になるか、穴の数え方が別の書き方と合うか、斜めに触れる穴の多さ。"""
    data = load(paths)
    for lv, rs in data.items():
        same = sum(answer_rows(*candidate(lv, r["n"])[0]) == r["rows"] for r in rs[::10])
        holes = sum(outside_holes(r["rows"]) == r["z"]["holes"] for r in rs)
        near = two = 0
        for r in rs:
            board, _ = from_rows(r["rows"])
            gone = {divmod(i, board.W) for i in range(board.H * board.W) if not board.cells >> i & 1}
            gaps = [set(board.coords(g)) for g in board.regions(board.full & ~board.cells)]
            inner = [g for g in gaps if all(0 < y < board.H - 1 and 0 < x < board.W - 1 for y, x in g)]
            near += any((y + a, x + b) in gone - g for g in inner for y, x in g for a in (-1, 1) for b in (-1, 1))
            two += any(len(g) > 1 for g in inner)
        n = len(rs)
        print(f"L{lv} 作り直しで一致 {same}/{len(rs[::10])} 穴の数え方が一致 {holes}/{n} 穴がほかの置けないマスと斜めに触れる {near / n:.0%} 2マス以上の穴がある {two / n:.0%}")


# 採る特徴と、比べて次点にしたもの（inner）。board は [縦, 横]
CHOSEN = ("holes", "longest", "pieces", "inner")


def expected(path):
    src = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "packing_puzzle_difficulty.expected.json")))
    cases = []
    for c in src["cases"]:
        if c["rows"]:
            board, pieces = from_rows(c["rows"])
            z = features(board, pieces)
            cases.append(dict(seed=c["seed"], rows=c["rows"], features=dict(board=[board.H, board.W], **{k: z[k] for k in CHOSEN})))
    json.dump(dict(source="packing_puzzle_difficulty.expected.json の cases のうち問題のあるもの", cases=cases), open(path, "w"), ensure_ascii=False, indent=1)
    print(len(cases), {k: dict(sorted(Counter(c["features"][k] for c in cases).items())) for k in CHOSEN})


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "pool":
        pool(a[1], int(a[2]), tuple(map(int, a[3].split("x"))), int(a[4]), int(a[5]), int(a[6]) if len(a) > 6 else 2)
    elif a[0] == "measure":
        picks = next((x[5:].split(",") for x in a if x.startswith("pick=")), ["board", "pieces", "cut", "gaps", "holes", "notches", "long", "slim", "mirsym"])
        measure([x for x in a[1:] if not x.startswith("pick=")], picks)
    elif a[0] == "check":
        check(a[1:])
    else:
        expected(a[1])
