"""パイプパズルの問題供給の調査。標準ライブラリだけで動く。

生成・読むモデル・レベルの基準は pipe_puzzle_difficulty.py を import して使い、変えていない。

使い方: python3 pipe_puzzle_supply.py <コマンド> [--cache <置き場所>] [--jobs <並列数>]

- make <レベル> <列>x<行> <始まり> <終わり>: 番号ごとに問題を1つ作り、置き場所の JSONL に足す。途中で止めても続きから作る
- yields: 作った問題の収率・時間・件数ごとの生成時間
- near: 盤全体が近い問題の対と、決まりの強さごとに除かれる数
- core [<大きさごとの数>]: 考えどころが近い問題の対と、決まりの強さごとに除かれる数
- same [<大きさごとの数>]: 考えどころがまったく同じ対で、そこの答えの向きも同じか
- pick [<件数> …]: 似た問題を除きながら、件数までそろうか
- face: 盤面の顔（種類の数）・始まり・読みの並びの重なり
- order: 並べ方の比べ
- size: 1問の持ち方と件数ごとの JSON・gzip の大きさ
- days: 件数ごとの日数と、新しい問題に当たる割合（計算だけ）
- recheck: 問題集の全問を種類だけから確かめ直す時間
- vary [<L3 の木の数> <L4・L5 の木の数>]: L3 の回の数・まっすぐの割合の下限を上げたときの収率と重なり
- check: 近さの計算を、素朴な計算と比べ、回転・反転で0になることを見る
- expected: 移植の期待値（近さの値）を書く

番号 k の問題は random.Random("20270102-supply-<レベル>-<列>x<行>-<k>") から作る。難易度の調査の問題とは乱数が違う。
"""

from __future__ import annotations

import argparse
import gzip
import json
import random
import sys
import tempfile
import time
from collections import Counter, defaultdict
from itertools import combinations
from multiprocessing import Pool
from pathlib import Path
from statistics import median

sys.path.insert(0, str(Path(__file__).parent))
import pipe_puzzle_difficulty as D  # noqa: E402

CACHE = Path(tempfile.gettempdir()) / "pipe_puzzle_supply"
JOBS = 2
COUNTS = (200, 300, 500, 1000)
EXPECTED = Path(__file__).with_name("pipe_puzzle_supply.expected.json")


# ---------------------------------------------------------------- 作る


def produce(a: tuple[int, int, int, int]) -> dict:
    level, c, r, k = a
    began = time.process_time()
    f, used = D.make(D.Topo.of(c, r), D.LEVELS[level], random.Random(f"{D.SEED}-supply-{level}-{c}x{r}-{k}"))
    row = {"level": level, "cols": c, "rows": r, "seed": k, "read": used, "cpu": round(time.process_time() - began, 3), "kind": None}
    if f:
        D.luck(f)
        row |= {"kind": f["kind"], "answer": "".join(f"{m:x}" for m in f["answer"])} | {x: f[x] for x in D.KEEP}
    return row


def path_of(level: int, c: int, r: int) -> Path:
    return CACHE / f"L{level}-{c}x{r}.jsonl"


def rows_of(level: int, c: int, r: int) -> list[dict]:
    p = path_of(level, c, r)
    if not p.exists():
        return []
    return sorted((json.loads(x) for x in p.read_text().splitlines()), key=lambda x: x["seed"])


def cmd_make(level: str, size: str, lo: str, hi: str) -> None:
    c, r = map(int, size.split("x"))
    CACHE.mkdir(parents=True, exist_ok=True)
    done = {x["seed"] for x in rows_of(int(level), c, r)}
    todo = [(int(level), c, r, k) for k in range(int(lo), int(hi)) if k not in done]
    with path_of(int(level), c, r).open("a") as out, Pool(JOBS) as p:
        for x in p.imap_unordered(produce, todo, chunksize=1):
            out.write(json.dumps(x, separators=(",", ":")) + "\n")
            out.flush()


def streams():
    return [(lv, c, r) for lv, sizes in D.ADOPTED.items() for c, r in sizes]


def solved(level: int, c: int, r: int) -> list[dict]:
    return [x for x in rows_of(level, c, r) if x["kind"]]


def cmd_yields() -> None:
    out, each = [], {}
    for lv, c, r in streams():
        rows = rows_of(lv, c, r)
        if not rows:
            continue
        good = [x for x in rows if x["kind"]]
        cpu, read = sum(x["cpu"] for x in rows), sum(x["read"] for x in rows)
        each[lv, c, r] = cpu / max(1, len(good))
        out.append([lv, f"{c}×{r}", len(rows), len(good), f"{100 * len(good) / len(rows):.0f}%", f"{read / max(1, len(good)):.0f}", f"{1000 * cpu / read:.1f}", f"{cpu / max(1, len(good)):.1f}", D.trio([x["cpu"] for x in rows], 1)])
    D.table(["L", "盤", "始めた木", "問題", "割合", "1問あたりの候補", "1候補ミリ秒", "1問あたり秒", "1本の木の秒"], out)
    rows = []
    for n in COUNTS:
        per = []
        for lv, sizes in D.ADOPTED.items():
            got = [each[lv, c, r] for c, r in sizes if (lv, c, r) in each]
            per.append(sum(got) / len(got) * n / 60 if len(got) == len(sizes) else float("nan"))
        rows.append([n] + [f"{x:.1f}" for x in per] + [f"{sum(per) / 60:.1f} 時間"])
    print("大きさごとに同じ数を採るとき、件数ごとの CPU 時間（分。1プロセス）\n")
    D.table(["件数"] + [f"L{lv}" for lv in D.LEVELS] + ["合計"], rows)


# ---------------------------------------------------------------- 近さ


def maps(c: int, r: int) -> list[list[int]]:
    """同じ縦横のままの回転・反転で、マスの移る先。長方形は4つ、正方形は8つ。先頭はそのまま。"""
    got = []
    for swap in (False, True) if c == r else (False,):
        for fx in (False, True):
            for fy in (False, True):
                m = []
                for i in range(c * r):
                    x, y = i % c, i // c
                    x, y = c - 1 - x if fx else x, r - 1 - y if fy else y
                    m.append(x * c + y if swap else y * c + x)
                got.append(m)
    return got


def spots(c: int, cells: list[int], kind: str) -> list[dict[str, list[int]]]:
    """パイプの集まりの、回転・反転の8通り。種類ごとの場所を x + 64y で持つので、差が同じなら同じだけずれている。"""
    got = []
    for swap in (False, True):
        for fx in (1, -1):
            for fy in (1, -1):
                f: dict[str, list[int]] = {}
                for i in cells:
                    x, y = i % c, i // c
                    f.setdefault(kind[i], []).append((y if swap else x) * fx + 64 * (x if swap else y) * fy)
                got.append(f)
    return got


class Shape:
    """近さを測るための姿。種類の並び・答えのつなぎ目・考えどころを、向きごとに持つ。

    考えどころは、その問題で要る読みより1つ浅い読みを使い切っても、向きが決まらないパイプ。
    tier 0: 端と隣だけで解ける（考えどころは無い）。1: 輪・閉じた形が要る。2: 仮に向ける読みが要る。
    """

    __slots__ = ("size", "n", "tier", "kind", "link", "core", "core_n", "open", "open_n", "key")

    def __init__(self, x: dict):
        c, r, kind = x["cols"], x["rows"], x["kind"]
        t = D.Topo.of(c, r)
        self.size, self.n = (c, r), t.n
        n = t.n
        answer = [int(v, 16) for v in x["answer"]]
        edges = [(i, t.nb[i][d]) for i in range(n) for d in (1, 2) if answer[i] >> d & 1]
        s = D.State(t, kind)
        first = [i for i in range(n) if not (v := D.look(s, i)) & (v - 1)]
        D.local(s)
        left = [i for i in range(n) if s.cand[i] & (s.cand[i] - 1)]
        D.settle(s)
        core = [i for i in range(n) if s.cand[i] & (s.cand[i] - 1)]
        self.tier = 2 if core else 1 if left else 0
        core = core or left
        at = {k: q * n for q, k in enumerate("dsct")}
        self.kind, self.link, self.open = [], [], []
        for m in maps(c, r):
            self.kind.append(sum(1 << at[kind[i]] + m[i] for i in range(n)))
            self.open.append(sum(1 << at[kind[i]] + m[i] for i in first))
            self.link.append(sum(1 << 2 * min(m[i], m[j]) + (abs(m[i] - m[j]) != 1) for i, j in edges))
        self.core = spots(c, core, kind)
        self.core_n, self.open_n = len(core), len(first)
        self.key = min(self.kind)


def core_apart(a: Shape, b: Shape) -> int:
    """考えどころで違うパイプの数。回転・反転と、盤の中でのずれをそろえ、いちばん重なる所で比べる。"""
    best = 0
    for f in b.core:
        votes = Counter(p - q for k, v in a.core[0].items() if k in f for p in v for q in f[k])
        if votes:
            best = max(best, max(votes.values()))
    return max(a.core_n, b.core_n) - best


def apart(a: Shape, b: Shape) -> tuple[int, int]:
    """(種類が違うマスの数, 違うつなぎ目の数)。同じ大きさの2問を、それぞれ、いちばん近くなる向きで比べる。"""
    k, e = a.kind[0], a.link[0]
    return a.n - max((k & m).bit_count() for m in b.kind), a.n - 1 - max((e & m).bit_count() for m in b.link)


CELLS, LINKS, CORE = 0.2, 0.1, 0.25  # 似た問題とみなす上限
STRAIGHT = 0.08  # まっすぐの割合の下限。L3 から上は難易度の基準にもある


def too_near(a: Shape, b: Shape) -> bool:
    if a.size == b.size:
        cells, links = apart(a, b)
        if cells <= CELLS * a.n or links <= LINKS * (a.n - 1):
            return True
    return a.tier == b.tier > 0 and core_apart(a, b) <= CORE * max(a.core_n, b.core_n)


def greedy(count: int, hits: list[tuple[int, int]]) -> set[int]:
    """番号の順に見て、もう採った問題と近ければ除く。返すのは除いた番号。"""
    near = defaultdict(list)
    for i, j in hits:
        near[j].append(i)
    out: set[int] = set()
    for j in range(count):
        if any(i not in out for i in near[j]):
            out.add(j)
    return out


def cmd_near() -> None:
    sizes = defaultdict(list)
    for lv, c, r in streams():
        sizes[c, r] += [(lv, Shape(x)) for x in solved(lv, c, r)]
    rules = ((0, 0), (0.1, 0.05), (0.2, 0.1), (0.25, 0.15), (0.3, 0.2), (0.35, 0.25))
    dist, cut = [], []
    for (c, r), g in sorted(sizes.items(), key=lambda v: v[0][0] * v[0][1]):
        if len(g) < 2:
            continue
        n = c * r
        near = [[n, n] for _ in g]
        pairs = []
        for (i, (_, a)), (j, (_, b)) in combinations(enumerate(g), 2):
            v = apart(a, b)
            pairs.append((i, j, v))
            for q in (i, j):
                near[q] = [min(near[q][0], v[0]), min(near[q][1], v[1])]
        dist.append([
            f"{c}×{r}", "・".join(f"L{k} {v}" for k, v in sorted(Counter(lv for lv, _ in g).items())), len(g) - len({s.key for _, s in g}),
            f"{min(v[0] for v in near)}", D.trio([v[0] for v in near]), f"{100 * min(v[0] for v in near) / n:.0f}%",
            f"{min(v[1] for v in near)}", D.trio([v[1] for v in near]), f"{100 * min(v[1] for v in near) / (n - 1):.0f}%",
        ])
        cut.append([f"{c}×{r}", len(g)] + [len(greedy(len(g), [(i, j) for i, j, v in pairs if v[0] <= a * n or v[1] <= b * (n - 1)])) for a, b in rules])
    print("盤全体: いちばん近い相手との違い（回転・反転でそろえる。最小と、10/50/90 パーセンタイル）\n")
    D.table(["盤", "問題", "同じ問題", "種類が違うマス 最小", "分布", "最小の割合", "違うつなぎ目 最小", "分布", "最小の割合"], dist)
    print("盤全体: 決まり（種類が違うマスの割合・違うつなぎ目の割合 のどちらかがそれ以下なら除く）ごとに、番号の順に採ったとき除かれる数\n")
    D.table(["盤", "問題"] + [f"{100 * a:.0f}・{100 * b:.0f}%" for a, b in rules], cut)


def core_row(a: tuple[int, list[dict]]) -> list[object]:
    lv, rows = a
    g = [Shape(x) for x in rows]
    marks = (0, 0.1, 0.2, 0.25, 0.3, 0.35)
    hits = []
    low = [1.0] * len(g)
    for (i, a_), (j, b_) in combinations(enumerate(g), 2):
        big = max(a_.core_n, b_.core_n)
        if a_.tier != b_.tier or min(a_.core_n, b_.core_n) < 0.5 * big:
            continue
        v = core_apart(a_, b_) / big
        low[i], low[j] = min(low[i], v), min(low[j], v)
        if v <= marks[-1]:
            hits.append((i, j, v))
    names = Counter(f"{x['cols']}×{x['rows']}" for x in rows)
    return [lv, "・".join(f"{k} {v}" for k, v in names.items()), D.trio([s.core_n for s in g]), f"{100 * min(low):.0f}%・{D.trio([100 * v for v in low])}"] + [len(greedy(len(g), [(i, j) for i, j, v in hits if v <= m])) for m in marks]


def cmd_core(each: str = "250") -> None:
    """考えどころの重なり。大きさごとに先頭の each 問ずつを混ぜて比べる。"""
    jobs = [(lv, blend([solved(lv, c, r)[: int(each)] for c, r in sizes])) for lv, sizes in D.ADOPTED.items() if lv > 1]
    with Pool(JOBS) as p:
        out = p.map(core_row, jobs[::-1], chunksize=1)[::-1]
    print("考えどころ: いちばん近い相手との違いと、違う割合がそれ以下なら除くときに除かれる数（盤の大きさをまたいで比べる）\n")
    D.table(["L", "問題", "考えどころの本数", "最小・分布", "0%（同じ）", "10%", "20%", "25%", "30%", "35%"], out)


def picked(level: int, want: int) -> tuple[list[dict], dict[str, Counter]]:
    """似た問題を除きながら、大きさごとに同じ数を、番号の順に採る。"""
    sizes = D.ADOPTED[level]
    quota = [want // len(sizes) + (i < want % len(sizes)) for i in range(len(sizes))]
    kept: list[tuple[dict, Shape]] = []
    parts, why = [], {}
    for (c, r), q in zip(sizes, quota):
        part, box = [], Counter()
        for x in solved(level, c, r):
            if len(part) == q:
                break
            s = Shape(x)
            box["見た"] += 1
            if x["kind"].count("s") < STRAIGHT * s.n:
                box["まっすぐ"] += 1
                continue
            if any(too_near(s, t) for _, t in kept):
                whole = any(s.size == t.size and ((v := apart(s, t))[0] <= CELLS * s.n or v[1] <= LINKS * (s.n - 1)) for _, t in kept)
                box["盤全体" if whole else "考えどころ"] += 1
                continue
            kept.append((x, s))
            part.append(x)
        parts.append(part)
        why[f"{c}×{r}"] = box
    return blend(parts), why


def pick_row(a: tuple[int, int]) -> list[list[object]]:
    lv, want = a
    got, why = picked(lv, want)
    have = Counter(f"{x['cols']}×{x['rows']}" for x in got)
    return [[lv, want, k, have[k], v["見た"], v["まっすぐ"], v["盤全体"], v["考えどころ"], f"{100 * (v['盤全体'] + v['考えどころ']) / max(1, v['見た']):.1f}%"] for k, v in why.items()]


def cmd_pick(*wants: str) -> None:
    jobs = [(lv, int(w)) for w in wants or ("500",) for lv in D.LEVELS]
    with Pool(JOBS) as p:
        out = [row for g in p.map(pick_row, jobs, chunksize=1) for row in g]
    D.table(["L", "ほしい数", "盤", "採れた", "見た問題", "まっすぐが少なくて除いた", "盤全体が近くて除いた", "考えどころが近くて除いた", "近くて除いた割合"], out)


# ---------------------------------------------------------------- 顔


def cmd_face() -> None:
    rows, more = [], []
    for lv, c, r in streams():
        g = solved(lv, c, r)
        if not g:
            continue
        n = c * r
        mix = Counter((x["kind"].count("s"), x["kind"].count("t")) for x in g)
        ends = [100 * (x["kind"].count("d") + x["kind"].count("t")) / n for x in g]
        rows.append([
            lv, f"{c}×{r}", len(g), D.trio([100 * x["kind"].count("s") / n for x in g]), D.trio([100 * x["kind"].count("c") / n for x in g]), D.trio([100 * x["kind"].count("t") / n for x in g]),
            D.trio([100 * x["kind"].count("d") / n for x in g]), f"{min(ends):.0f}〜{max(ends):.0f}", len(mix), f"{100 * mix.most_common(1)[0][1] / len(g):.0f}%",
            f"{100 * sum(v * (v - 1) for v in mix.values()) / max(1, len(g) * (len(g) - 1)):.1f}%",
            f"{100 * sum(u * (v - (a == b)) for a, u in mix.items() for b, v in mix.items() if abs(a[0] - b[0]) + abs(a[1] - b[1]) <= 1) / max(1, len(g) * (len(g) - 1)):.0f}%",
            f"{100 * sum(x['kind'].count('s') < 0.08 * n for x in g) / len(g):.0f}%",
        ])
        shapes = [Shape(x) for x in g]
        pick = list(combinations(range(len(g)), 2))
        if len(pick) > 20000:
            pick = random.Random(D.SEED).sample(pick, 20000)
        same = sum(shapes[i].open_n == shapes[j].open_n and max((shapes[i].open[0] & m).bit_count() for m in shapes[j].open) == shapes[i].open_n for i, j in pick)
        flow = Counter(tuple((h[0], h[1]) for h in x["hyp"]) for x in g)
        more.append([lv, f"{c}×{r}", D.trio([s.open_n for s in shapes]), f"{100 * same / len(pick):.2f}%", len(flow) if lv > 2 else "—", f"{100 * flow.most_common(1)[0][1] / len(g):.0f}%" if lv > 2 else "—", D.trio([100 * s.core_n / n for s in shapes])])
    D.table(["L", "盤", "問", "まっすぐ %", "曲がり %", "三つまた %", "行き止まり %", "行き止まりと三つまたの和 %", "種類の数の組", "いちばん多い組", "2問の組が同じ見込み", "2問の顔が近い見込み", "まっすぐが8%未満"], rows)
    D.table(["L", "盤", "端だけで決まるパイプ", "始まりが同じ対", "仮に向ける並び（段・本数）の種類", "いちばん多い並び", "考えどころ %"], more)


# ---------------------------------------------------------------- 並び


def blend(parts: list[list[dict]]) -> list[dict]:
    """大きさごとの列を、番号の順を保ったまま、件数の比で均等に混ぜる。"""
    tagged = [((i + 0.5) / len(p), q, x) for q, p in enumerate(parts) for i, x in enumerate(p)]
    return [x for _, _, x in sorted(tagged, key=lambda v: v[:2])]


def face_of(x: dict) -> tuple[int, int, int]:
    return x["cols"] * x["rows"], x["kind"].count("s"), x["kind"].count("t")


def loose(a: dict, b: dict) -> bool:
    """続けて遊ぶと同じ顔に見えうるか。同じ大きさで、まっすぐと三つまたの数の違いが合わせて1以下。"""
    p, q = face_of(a), face_of(b)
    return p[0] == q[0] and abs(p[1] - q[1]) + abs(p[2] - q[2]) <= 1


def spaced(rows: list[dict], gap: int = 3) -> list[dict]:
    """均等に混ぜた順から、直前の gap 問と顔が近い問題を後へ送る。大きさの順は崩さない。"""
    sizes = [x["cols"] * x["rows"] for x in rows]
    wait = defaultdict(list)
    for x in rows:
        wait[x["cols"] * x["rows"]].append(x)
    got: list[dict] = []
    for n in sizes:
        w = wait[n]
        at = next((i for i, x in enumerate(w) if not any(loose(x, y) for y in got[-gap:])), 0)
        got.append(w.pop(at))
    return got


def cmd_order() -> None:
    out = []
    for lv, sizes in D.ADOPTED.items():
        got, _ = picked(lv, 500)
        parts = [sorted((x for x in got if (x["cols"], x["rows"]) == v), key=lambda x: x["seed"]) for v in sizes]
        m = min(map(len, parts))
        if not m:
            continue
        parts = [p[:m] for p in parts]
        mixed = blend(parts)
        plans = {
            "大きさごとに固める": [x for p in parts for x in p],
            "できた順（番号順に大きさを交互）": [x for z in zip(*parts) for x in z],
            "読みの軽い順": sorted(mixed, key=lambda x: (D.load_sum(x), x["shape_times"], x["steps"])),
            "均等に混ぜる": mixed,
            "均等に混ぜ、顔の近い問題を離す": spaced(mixed),
        }
        for name, v in plans.items():
            run = best = 1
            for a, b in zip(v, v[1:]):
                run = run + 1 if (a["cols"], a["rows"]) == (b["cols"], b["rows"]) else 1
                best = max(best, run)
            close = sum(any(loose(v[i], v[j]) for j in range(max(0, i - 3), i)) for i in range(len(v)))
            q = len(v) // 5
            out.append([lv, name, len(v), best, "・".join(f"{median(x['cols'] * x['rows'] for x in v[i * q:(i + 1) * q]):.0f}" for i in range(5)), "・".join(f"{median(x['steps'] if lv < 3 else D.load_sum(x) for x in v[i * q:(i + 1) * q]):.0f}" for i in range(5)), f"{100 * close / len(v):.0f}%"])
    D.table(["L", "並べ方", "問", "同じ大きさの続き", "5等分したときのマスの数（中央値）", "同じく、決まる段（L1・L2）か頭に置く数の合計", "前の3問に顔の近い問題がある"], out)


# ---------------------------------------------------------------- 大きさ


def entry(x: dict, form: str) -> list[object]:
    """問題集の1問。face は最初の向き（種類も分かる）。"""
    rng = random.Random(f"{x['seed']}-{x['cols']}-{x['level']}")
    answer = [int(v, 16) for v in x["answer"]]
    face = [D.spin(m, rng.randrange(4)) for m in answer]
    text = "".join(f"{m:x}" for m in face)
    lines = "/".join(text[i : i + x["cols"]] for i in range(0, len(text), x["cols"]))
    seed = f"{x['level']}{x['cols']}{x['rows']:02d}{x['seed']:04d}"
    nums = [D.taps(face, answer), x["stuck"], D.load_sum(x)]
    if form == "最初の向き":
        return [seed, lines, *nums]
    if form == "最初の向きと答え":
        return [seed, lines, x["answer"], *nums]
    if form == "種類だけ（最初の向きは番号から作る）":
        return [seed, x["kind"], *nums]
    return [seed, x["cols"], x["rows"]]


def cmd_size() -> None:
    out = []
    for form in ("最初の向き", "最初の向きと答え", "種類だけ（最初の向きは番号から作る）", "番号だけ（遊ぶ時に作る）"):
        row = [form]
        for n in COUNTS:
            raw = packed = 0.0
            for lv, sizes in D.ADOPTED.items():
                pool = blend([solved(lv, c, r) for c, r in sizes])
                take = pool[: min(n, len(pool))]
                text = ",\n".join("      " + json.dumps(entry(x, form), separators=(",", ":")) for x in take)
                raw += len(text) * n / len(take)
                packed += len(gzip.compress(text.encode(), 9, mtime=0)) * n / len(take)
            row.append(f"{raw / 1000:.0f} / {packed / 1000:.0f}")
        out.append(row)
    D.table(["1問に持つもの（KB。JSON / gzip）"] + [f"各{n}問" for n in COUNTS], out)


def cmd_days() -> None:
    out = []
    for n in COUNTS:
        fresh = [100 * (1 - 1 / n) ** k for k in (30, 100, 300)]
        luck = n * sum(1 / i for i in range(1, n + 1))
        out.append([n, 5 * n, *[f"{n / d:.0f}" for d in (1, 3, 5, 10)], *[f"{v:.0f}%" for v in fresh], f"{luck:.0f}", *[f"{n * m / 60:.0f}" for m in (1, 3, 5)]])
    D.table(["1レベル", "合計の枠", "1日1問", "3問", "5問", "10問", "30回後に新しい", "100回後", "300回後", "全状態から抽選で全部に当たるまでの回数", "1問1分で全部の時間", "3分", "5分"], out)


# ---------------------------------------------------------------- 確かめ直し


def again(x: dict) -> tuple[float, float, bool]:
    t = D.Topo.of(x["cols"], x["rows"])
    a = time.process_time()
    f = D.features(D.read(t, x["kind"]))
    ok = D.level_of(f) == x["level"] and "".join(f"{m:x}" for m in f["answer"]) == x["answer"] and D.steady(f, D.LEVELS[x["level"]])
    b = time.process_time()
    one = D.count_answers(x["cols"], x["rows"], x["kind"]) == 1
    return b - a, time.process_time() - b, ok and one


def cmd_recheck(each: str = "20") -> None:
    out = []
    for lv, sizes in D.ADOPTED.items():
        g = [x for c, r in sizes for x in solved(lv, c, r)[: int(each)]]
        with Pool(JOBS) as p:
            v = p.map(again, g, chunksize=2)
        read, count = sum(a for a, _, _ in v) / len(v), sum(b for _, b, _ in v) / len(v)
        out.append([lv, len(g), sum(not ok for _, _, ok in v), f"{1000 * read:.0f}", f"{1000 * count:.0f}", f"{500 * (read + count):.0f}"])
    D.table(["L", "問", "合わない", "読み直し（10通り）ミリ秒", "答えの数え上げミリ秒", "500問の秒"], out)


# ---------------------------------------------------------------- 散らす費用

VARY = (
    ("L3 の仮に向ける回を3〜4に", 3, 7, 7, {"times": (3, 4)}),
    ("L3 の仮に向ける回を3〜4に", 3, 7, 9, {"times": (3, 4)}),
    ("まっすぐを15%以上に", 3, 7, 7, {"straight_share": (0.15, 1)}),
    ("まっすぐを15%以上に", 4, 8, 8, {"straight_share": (0.15, 1)}),
    ("まっすぐを15%以上に", 5, 8, 10, {"straight_share": (0.15, 1)}),
)


def varied(a: tuple[int, int]) -> dict:
    v, k = a
    _, lv, c, r, more = VARY[v]
    began = time.process_time()
    f, used = D.make(D.Topo.of(c, r), D.LEVELS[lv] | more, random.Random(f"{D.SEED}-vary-{v}-{k}"))
    row = {"v": v, "cols": c, "rows": r, "read": used, "cpu": time.process_time() - began, "kind": None}
    return row | {"kind": f["kind"], "answer": "".join(f"{m:x}" for m in f["answer"]), "hyp": f["hyp"]} if f else row


def crowd(g: list[dict]) -> str:
    s = [Shape(x) for x in g]
    return f"{100 * len(greedy(len(s), [(i, j) for i, j in combinations(range(len(s)), 2) if core_apart(s[i], s[j]) <= CORE * max(s[i].core_n, s[j].core_n)])) / max(1, len(s)):.0f}%"


def flow_top(g: list[dict]) -> str:
    return f"{100 * Counter(tuple((h[0], h[1]) for h in x['hyp']) for x in g).most_common(1)[0][1] / len(g):.0f}%"


def cmd_vary(easy: str = "150", hard: str = "20") -> None:
    jobs = [(v, k) for v, x in enumerate(VARY) for k in range(int(easy) if x[1] == 3 else int(hard))]
    with Pool(JOBS) as p:
        got = p.map(varied, jobs, chunksize=1)
    out = []
    for v, (name, lv, c, r, _) in enumerate(VARY):
        g = [x for x in got if x["v"] == v]
        ok = [x for x in g if x["kind"]]
        base = rows_of(lv, c, r)
        was = [x for x in base if x["kind"]]
        same = was[: len(ok)]
        out.append([
            name, f"L{lv} {c}×{r}", len(g), len(ok), f"{sum(x['cpu'] for x in base) / len(was):.1f} → {sum(x['cpu'] for x in g) / max(1, len(ok)):.1f}",
            f"{flow_top(same)} → {flow_top(ok)}", f"{crowd(same)} → {crowd(ok)}", f"{D.trio([100 * x['kind'].count('s') / c / r for x in was])} → {D.trio([100 * x['kind'].count('s') / c / r for x in ok])}",
        ])
    D.table(["条件", "盤", "始めた木", "問題", "1問あたり秒", "いちばん多い並び", "考えどころが近くて除かれる割合", "まっすぐ %"], out)


# ---------------------------------------------------------------- 検算と期待値


STEP = ((0, -1), (1, 0), (0, 1), (-1, 0))  # 上・右・下・左


def core_answers(x: dict) -> list[dict[int, tuple[str, frozenset[int]]]]:
    """考えどころの各パイプの、場所 → (種類, 答えでつながる先の場所のずれ)。回転・反転の8通り。"""
    c, kind, answer = x["cols"], x["kind"], [int(v, 16) for v in x["answer"]]
    s = D.State(D.Topo.of(c, x["rows"]), kind)
    D.local(s)
    left = [i for i in range(len(kind)) if s.cand[i] & (s.cand[i] - 1)]
    D.settle(s)
    cells = [i for i in range(len(kind)) if s.cand[i] & (s.cand[i] - 1)] or left
    got = []
    for swap in (False, True):
        for fx in (1, -1):
            for fy in (1, -1):
                def to(u: int, v: int) -> int:
                    return (v if swap else u) * fx + 64 * (u if swap else v) * fy
                got.append({to(i % c, i // c): (kind[i], frozenset(to(*STEP[d]) for d in range(4) if answer[i] >> d & 1)) for i in cells})
    return got


def cmd_same(each: str = "250") -> None:
    """考えどころがまったく同じ対で、そこの答えの向きも同じか。重ね方がいくつもあるときは、同じになる重ね方が1つでもあれば同じとする。"""
    out = []
    for lv in (2, 3):
        c_r = D.ADOPTED[lv]
        g = [(Shape(x), core_answers(x)) for c, r in c_r for x in solved(lv, c, r)[: int(each)]]
        pairs = same = 0
        for (a, p), (b, q) in combinations(g, 2):
            if a.tier != b.tier or a.core_n != b.core_n or core_apart(a, b):
                continue
            pairs += 1
            own = p[0]
            for f in q:
                gap = min(own) - min(f)
                if {k + gap: v for k, v in f.items()} == own:
                    same += 1
                    break
        out.append([lv, len(g), pairs, same])
    D.table(["L", "問題", "考えどころが同じ対", "うち答えの向きも同じ"], out)


def plain(a: dict, b: dict) -> tuple[int, int]:
    """近さを、文字の並びと向きの表からそのまま数える。"""
    c, n = a["cols"], a["cols"] * a["rows"]

    def links(m: list[int], x: dict) -> set[frozenset[int]]:
        ans = [int(v, 16) for v in x["answer"]]
        nb = D.Topo.of(x["cols"], x["rows"]).nb
        return {frozenset((m[i], m[nb[i][d]])) for i in range(n) for d in range(4) if ans[i] >> d & 1}

    best, far = n, n
    own = links(list(range(n)), a)
    for m in maps(c, a["rows"]):
        best = min(best, sum(a["kind"][m[i]] != b["kind"][i] for i in range(n)))
        far = min(far, len(own - links(m, b)))
    return best, far


def moved(x: dict, k: int) -> dict:
    """盤を k 番目の向きへ移した写し。向きは答えのつなぎ目から引き直す。"""
    n = x["cols"] * x["rows"]
    t, m = D.Topo.of(x["cols"], x["rows"]), maps(x["cols"], x["rows"])[k]
    ans = [int(v, 16) for v in x["answer"]]
    out = [0] * n
    for i in range(n):
        for d in range(4):
            if ans[i] >> d & 1:
                out[m[i]] |= 1 << t.nb[m[i]].index(m[t.nb[i][d]])
    return x | {"kind": D.kinds(out), "answer": "".join(f"{v:x}" for v in out)}


def cmd_check() -> None:
    bad = zero = pairs = forms = 0
    rng = random.Random(D.SEED)
    for lv, c, r in streams():
        g = solved(lv, c, r)
        if len(g) < 2:
            continue
        for _ in range(150):
            a, b = rng.sample(g, 2)
            pairs += 1
            bad += apart(Shape(a), Shape(b)) != plain(a, b)
        for x in g[:20]:
            for k in range(1, len(maps(c, r))):
                p, q = Shape(x), Shape(moved(x, k))
                forms += 1
                zero += apart(p, q) != (0, 0) or core_apart(p, q) != 0
    print(f"素朴な計算と違う {bad} / {pairs} 対、向きを変えた写しで0にならない {zero} / {forms}\n")


def cmd_expected() -> None:
    """移植の期待値。難易度の期待値の問題どうしと、つなぎ目を作り変えた近い写しの、近さの値。"""
    data = [x for x in json.loads(D.POOL.read_text())["problems"] if x["kind"] and (x["cols"], x["rows"]) in D.ADOPTED[x["level"]]]
    rng = random.Random(D.SEED)
    rows = []
    for lv, c, r in streams():
        g = [x for x in data if (x["level"], x["cols"], x["rows"]) == (lv, c, r)]
        for _ in range(3):
            a, b = rng.sample(g, 2)
            rows.append((a, b))
        a = g[0]
        t, mask = D.Topo.of(c, r), [int(v, 16) for v in a["answer"]]
        for steps in (1, 3, 6):
            while True:
                m = mask
                for _ in range(steps):
                    m = D.swap(t, m, rng)
                f = D.read(t, D.kinds(m))
                if f["ok"]:
                    break
            b = {"cols": c, "rows": r, "kind": f["kind"], "answer": "".join(f"{v:x}" for v in m)}
            rows.append((a, moved(b, rng.randrange(len(maps(c, r))))))
    out = []
    for a, b in rows:
        p, q = Shape(a), Shape(b)
        k, e = apart(p, q)
        out.append({"cols": a["cols"], "rows": a["rows"], "kinds": [a["kind"], b["kind"]], "answers": [a["answer"], b["answer"]], "tier": [p.tier, q.tier], "core": [p.core_n, q.core_n], "cells": k, "links": e, "coreApart": core_apart(p, q), "near": too_near(p, q)})
    head = {
        "version": 1,
        "about": "2問の近さ。cells は種類が違うマス、links は違うつなぎ目の数で、盤のいちばん近くなる向き（長方形4つ・正方形8つ）で比べる。core は考えどころのパイプの数、coreApart はその違いで、向き8つとずれのいちばん重なる所で比べる。tier は 0 端と隣だけ・1 輪や閉じた形が要る・2 仮に向ける読みが要る",
        "near": "cells がマスの20%以下、links がつなぎ目（マスの数−1）の10%以下、tier が同じ1か2で coreApart が多い方の core の25%以下、のどれか",
    }
    EXPECTED.write_text(json.dumps(head, ensure_ascii=False, indent=1)[:-2] + ',\n "pairs": [\n' + ",\n".join("  " + json.dumps(x, separators=(",", ":")) for x in out) + "\n ]\n}\n")
    print(f"{len(out)} 対、近い {sum(x['near'] for x in out)}")


def main() -> None:
    global CACHE, JOBS
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("name")
    ap.add_argument("rest", nargs="*")
    ap.add_argument("--cache", type=Path, default=CACHE)
    ap.add_argument("--jobs", type=int, default=JOBS)
    a = ap.parse_args()
    CACHE, JOBS = a.cache, a.jobs
    began = time.time()
    globals()["cmd_" + a.name](*a.rest)
    print(f"（{a.name}: {time.time() - began:.0f} 秒）")


if __name__ == "__main__":
    main()
