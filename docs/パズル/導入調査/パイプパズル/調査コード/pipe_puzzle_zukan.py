"""パイプパズルの「図鑑と問題の特徴」の調査。標準ライブラリだけで動く。

図鑑の問題の特徴（GAME-009「問題の特徴」。始めたときの盤面で分かるもの）の案を比べる。製品のコードではない。
問題の作り方・読むモデル・レベルの基準は pipe_puzzle_difficulty.py のものを読み込んで使い、変えない。

使い方（<OUT> は作った問題の置き場所。リポジトリには入れない）:
  python3 pipe_puzzle_zukan.py make <OUT> <組> <組の数> [レベル…]   問題を足す。seed ごとに決まり、途中で止めても続きから作れる。全部で1コア70分ほど
  python3 pipe_puzzle_zukan.py check <OUT>…     数え方の確かめ（回転・反転で同じ値か、三つまたと行き止まりの関係など）
  python3 pipe_puzzle_zukan.py measure <OUT>…   案ごとの3つの物差し
  python3 pipe_puzzle_zukan.py board <OUT>…     同じ大きさの盤面の中での、値の分かれ方と読みの量との相関
  python3 pipe_puzzle_zukan.py widths <OUT>…    まとめる幅ごとの選択肢（zukan-filter.ts と同じまとめ方）
  python3 pipe_puzzle_zukan.py start <OUT>…     最初の向きに依存する量と、まっすぐの数から求めたタップの見込みとの比較
  python3 pipe_puzzle_zukan.py sets <OUT>…      特徴の組ごとに、どれだけ絞れるか
<OUT> は難易度の期待値の問題に足して測る。渡さなければ期待値の問題だけ、先頭に new と書けば <OUT> の問題だけで測る。
"""

from __future__ import annotations

import json
import random
import sys
from collections import Counter
from pathlib import Path
from statistics import median

sys.path.insert(0, str(Path(__file__).parent))
import pipe_puzzle_difficulty as pd  # noqa: E402

SEED = "20270102-zukan"
COUNT = {1: 100, 2: 100, 3: 110, 4: 60, 5: 50}  # レベルごと、大きさ1つあたりの始める木の数
MAX_EXACT = 8  # 値がこの種類数までなら値ごと、超えたら幅ごと（zukan-filter.ts）

NAMES = {
    "cells": "盤面の大きさ",
    "dead": "行き止まりの数（三つまた＋2）",
    "straight": "まっすぐの数",
    "curve": "曲がりの数",
    "cornerDead": "四隅の行き止まりの数（四隅の曲がりは 4 − この数）",
    "edgeDead": "外周の行き止まりの数",
    "innerDead": "外周にない行き止まりの数",
    "edgeStraight": "外周のまっすぐの数",
    "edgeTee": "外周の三つまたの数",
    "edgeFixed": "外周のまっすぐと三つまた、四隅の曲がりの数（見ただけで向きが決まる）",
    "deadPairs": "隣り合う行き止まりの組の数",
    "deadCluster": "行き止まりのかたまりの最大",
    "teeCluster": "三つまたのかたまりの最大",
    "straightCluster": "まっすぐのかたまりの最大",
    "noTeeLines": "三つまたの無い行と列の数",
    "noDeadLines": "行き止まりの無い行と列の数",
    "sameRun": "同じ種類が縦か横に続く最長",
}


def traits(cols: int, rows: int, kind: str) -> dict[str, int]:
    """始めたときの盤面の、パイプの種類の並びだけから数える。答えの向きは使わない。"""
    nb = pd.Topo.of(cols, rows).nb
    n = cols * rows
    rim = [sum(j < 0 for j in nb[i]) for i in range(n)]

    def cluster(k: str) -> int:
        left, best = {i for i in range(n) if kind[i] == k}, 0
        while left:
            todo, size = [left.pop()], 0
            while todo:
                i = todo.pop()
                size += 1
                for j in nb[i]:
                    if j in left:
                        left.remove(j)
                        todo.append(j)
            best = max(best, size)
        return best

    lines = [kind[y * cols : (y + 1) * cols] for y in range(rows)] + [kind[x::cols] for x in range(cols)]
    run = 1
    for v in lines:
        k = 1
        for a, b in zip(v, v[1:]):
            k = k + 1 if a == b else 1
            run = max(run, k)
    at = lambda k, r: sum(1 for i in range(n) if kind[i] == k and rim[i] in r)
    return {
        "cells": n,
        "dead": kind.count("d"),
        "tee": kind.count("t"),
        "straight": kind.count("s"),
        "curve": kind.count("c"),
        "cornerDead": at("d", (2,)),
        "cornerCurve": at("c", (2,)),
        "edgeDead": at("d", (1, 2)),
        "innerDead": at("d", (0,)),
        "edgeStraight": at("s", (1,)),
        "edgeTee": at("t", (1,)),
        "edgeFixed": at("s", (1,)) + at("t", (1,)) + at("c", (2,)),
        "deadPairs": sum(1 for i in range(n) for j in nb[i] if j > i and kind[i] == kind[j] == "d"),
        "deadCluster": cluster("d"),
        "teeCluster": cluster("t"),
        "straightCluster": cluster("s"),
        "noTeeLines": sum("t" not in v for v in lines),
        "noDeadLines": sum("d" not in v for v in lines),
        "sameRun": run,
    }


# ---------------------------------------------------------------- 問題


def cmd_make(out: str, part: str, parts: str, *levels: str) -> None:
    path = Path(out)
    done = set()
    if path.exists():
        for x in path.read_text().splitlines():
            r = json.loads(x)
            done.add((r["level"], r["cols"], r["rows"], r["seed"]))
    jobs = [(lv, c, r, k) for lv in map(int, levels or "12345") for k in range(COUNT[lv]) for c, r in pd.ADOPTED[lv]]
    jobs = [j for i, j in enumerate(jobs) if i % int(parts) == int(part) and j not in done]
    with path.open("a") as f:
        for lv, c, r, k in jobs:
            g, used = pd.make(pd.Topo.of(c, r), pd.LEVELS[lv], random.Random(f"{SEED}-{lv}-{c}x{r}-{k}"))
            row = {"level": lv, "cols": c, "rows": r, "seed": k, "read": used, "kind": None}
            if g:
                pd.luck(g)
                row |= {"kind": g["kind"], "answer": "".join(f"{m:x}" for m in g["answer"])} | {x: g[x] for x in pd.KEEP}
            f.write(json.dumps(row, separators=(",", ":")) + "\n")
            f.flush()


def load(files: list[str]) -> dict[int, list[dict]]:
    """採った大きさの問題を、レベルごとに。回転・反転で重なる問題は1つだけ残す。"""
    rows = [] if files[:1] == ["new"] else json.loads(pd.POOL.read_text())["problems"]
    for p in files[files[:1] == ["new"] :]:
        rows += [json.loads(x) for x in Path(p).read_text().splitlines()]
    by: dict[int, list[dict]] = {lv: [] for lv in pd.LEVELS}
    seen = set()
    for r in rows:
        lv, size = r["level"], (r["cols"], r["rows"])
        if not r["kind"] or size not in pd.ADOPTED[lv]:
            continue
        key = min(pd.turn_kind(*size, r["kind"]))
        if key in seen:
            continue
        seen.add(key)
        by[lv].append({**r, "x": traits(*size, r["kind"]), "sum": sum(h[1] for h in r["hyp"]), "ans": [int(v, 16) for v in r["answer"]]})
    return by


def amount(lv: int) -> str:
    """レベルの中で差の付く読みの量。L1 は決まる段、L2 は輪・閉じた形の回、L3 から上は頭に置く数の合計。"""
    return {1: "steps", 2: "shape_times"}.get(lv, "sum")


def sizes(v: list[dict]) -> list[list[dict]]:
    got: dict[tuple[int, int], list[dict]] = {}
    for f in v:
        got.setdefault((f["cols"] * f["rows"], f["cols"]), []).append(f)
    return [got[k] for k in sorted(got)]


def inside(v: list[dict], a, b) -> float:
    """同じ大きさの盤面の中での順位相関を、問題の数で重みづけて平均する。"""
    got = [(len(g), pd.rank([a(f) for f in g], [b(f) for f in g])) for g in sizes(v)]
    got = [(n, r) for n, r in got if r == r]
    return sum(n * r for n, r in got) / sum(n for n, _ in got) if got else float("nan")


def sign(v: float) -> str:
    return "—" if v != v else f"{v:+.2f}"


def options(values: list[int], width: int | None) -> list[tuple[str, int]]:
    c = Counter(values)
    if width is None or len(c) <= MAX_EXACT:
        return [(str(k), c[k]) for k in sorted(c)]
    g: dict[int, list[int]] = {}
    for k in sorted(c):
        g.setdefault(k // width, []).append(k)
    return [(f"{v[0]}〜{v[-1]}" if v[0] != v[-1] else str(v[0]), sum(c[k] for k in v)) for v in g.values()]


# ---------------------------------------------------------------- 計測


def cmd_check(*files: str) -> None:
    by = load(list(files))
    n = bad = 0
    for v in by.values():
        for f in v:
            n += 1
            x = f["x"]
            assert x["dead"] == x["tee"] + 2, "行き止まり = 三つまた + 2"
            assert x["cornerDead"] + x["cornerCurve"] == 4, "四隅は行き止まりか曲がりだけ"
            assert x["dead"] + x["tee"] + x["straight"] + x["curve"] == x["cells"]
            assert x["edgeFixed"] == f["edge"], "見ただけで向きが決まる数が、読むモデルの端だけの読みと同じ"
            bad += sum(traits(c, r, k) != x for c, r, k in pd.turn_kind(f["cols"], f["rows"], f["kind"]))
    print(f"{n} 問 × 回転・反転8通り。値が変わったもの {bad}")


def cmd_measure(*files: str) -> None:
    by = load(list(files))
    print("問題の数（列×行）: " + "、".join(f"L{lv} " + "・".join(f"{g[0]['cols']}×{g[0]['rows']}:{len(g)}" for g in sizes(v)) for lv, v in by.items()) + "\n")
    head = [f"L{lv}" for lv in by]
    pd.table(["値の種類 / いちばん多い値の割合"] + head, [
        [name] + [f"{len(c)} / {100 * max(c.values()) / len(v):.0f}%" for v in by.values() for c in [Counter(f["x"][k] for f in v)]] for k, name in NAMES.items()
    ])
    pd.table(["読みの量との順位相関（全部 / 同じ大きさの中）"] + head, [
        [name] + [f"{sign(pd.rank([f['x'][k] for f in v], [f[amount(lv)] for f in v]))} / {sign(inside(v, lambda f: f['x'][k], lambda f: f[amount(lv)]))}" for lv, v in by.items()]
        for k, name in NAMES.items()
    ])
    keys = ("cells", "dead", "straight", "curve", "cornerDead", "edgeStraight", "edgeFixed", "deadPairs", "deadCluster")
    pd.table(["特徴どうしの順位相関（全部 / 同じ大きさの中）"] + head, [
        [f"{NAMES[a].split('（')[0]} × {NAMES[b].split('（')[0]}"] + [f"{sign(pd.rank([f['x'][a] for f in v], [f['x'][b] for f in v]))} / {sign(inside(v, lambda f: f['x'][a], lambda f: f['x'][b]))}" for v in by.values()]
        for i, a in enumerate(keys) for b in keys[i + 1 :]
    ])
    also = {"depth": "何段先まで", "hold": "頭に置く数", "times": "仮に向ける回", "stuck": "仮に向けないと残る数", "luck": "当てて通る見込み", "steps": "決まる段", "shape_times": "輪・閉じた形の回"}
    pd.table(["ほかの読みの量との順位相関（同じ大きさの中）"] + head, [
        [f"{NAMES[k].split('（')[0]} × {name}"] + [sign(inside(v, lambda f: f["x"][k], lambda f: f[q])) for v in by.values()]
        for k in ("dead", "straight", "cornerDead", "edgeStraight", "deadPairs") for q, name in also.items()
    ])


def cmd_board(*files: str) -> None:
    by = load(list(files))
    rows = []
    for lv, v in by.items():
        for g in sizes(v):
            for k in ("dead", "straight", "cornerDead"):
                c = Counter(f["x"][k] for f in g)
                rows.append([lv, f"{g[0]['rows']}行×{g[0]['cols']}列", len(g), NAMES[k].split("（")[0], " ".join(f"{a}:{c[a]}" for a in sorted(c)), f"{100 * max(c.values()) / len(g):.0f}%",
                             sign(pd.rank([f["x"][k] for f in g], [f[amount(lv)] for f in g]))])
    pd.table(["L", "盤面", "問", "特徴", "値:問題の数", "いちばん多い値", "読みの量との順位相関"], rows)


def cmd_widths(*files: str) -> None:
    by = load(list(files))
    rows = []
    for k in ("dead", "tee", "straight", "curve", "cornerDead", "edgeStraight", "deadPairs"):
        for w in (None, 2, 3, 4):
            if w and max(len({f["x"][k] for f in v}) for v in by.values()) <= MAX_EXACT:
                continue
            row = [NAMES.get(k, "三つまたの数").split("（")[0], w or "値ごと"]
            for v in by.values():
                o = options([f["x"][k] for f in v], w)
                row.append(f"{len(o)}個、最大{100 * max(n for _, n in o) / len(v):.0f}%: " + " ".join(f"{a}:{n}" for a, n in o))
            rows.append(row)
    pd.table(["特徴", "幅"] + [f"L{lv}" for lv in by], rows)


def cmd_start(*files: str) -> None:
    """最初の向きを4つから均等に選んだときの量。水の出る所は盤面の真ん中に置く。"""
    by = load(list(files))
    draws = 20
    got: dict[int, list[dict]] = {}
    for lv, v in by.items():
        for f in v:
            t = pd.Topo.of(f["cols"], f["rows"])
            src = (t.rows // 2) * t.cols + t.cols // 2
            rng = random.Random(f"{SEED}-start-{f['kind']}")
            taps, wet, right = [], [], []
            for _ in range(draws):
                face = [pd.spin(m, rng.randrange(4)) for m in f["ans"]]
                taps.append(pd.taps(face, f["ans"]))
                wet.append(pd.flood(t, face, src))
                right.append(sum(a == b for a, b in zip(face, f["ans"])))
            got.setdefault(lv, []).append({**f, "taps": taps, "wet": wet, "right": right})
    rows = []
    for k, name in (("taps", "必要なタップ"), ("wet", "最初に水が届いているパイプ"), ("right", "最初から向きが合っているパイプ")):
        for lv, v in got.items():
            one = [f[k][0] for f in v]
            c = Counter(one)
            spread = median(pd.pct(f[k], 0.9) - pd.pct(f[k], 0.1) for f in v)
            rows.append([name, lv, pd.trio(one), len(c), f"{100 * max(c.values()) / len(v):.0f}%", f"{spread:.0f}"] + [
                sign(pd.rank(one, b)) for b in ([f["x"]["cells"] for f in v], [f["x"]["dead"] for f in v], [f["x"]["straight"] for f in v], [f[amount(lv)] for f in v], [f[k][1] for f in v])
            ])
    pd.table(["量", "L", "10/50/90%", "値の種類", "いちばん多い値", "同じ問題で最初の向きだけを変えた幅（10〜90%、中央値）", "盤面と", "行き止まりと", "まっすぐと", "読みの量と", "同じ問題の別の向きと"], rows)
    guess = lambda f: 1.5 * f["x"]["cells"] - f["x"]["straight"]  # まっすぐは平均0.5回、ほかは平均1.5回
    pd.table(["タップの見込み（1.5×マスの数 − まっすぐの数）"] + [f"L{lv}" for lv in got], [
        ["20通りの最初の向きの平均との差（最大）"] + [f"{max(abs(sum(f['taps']) / draws - guess(f)) for f in v):.1f}" for v in got.values()],
        ["まっすぐの数 × 20通りの平均（同じ大きさの中の順位相関）"] + [sign(inside(v, lambda f: f["x"]["straight"], lambda f: sum(f["taps"]))) for v in got.values()],
        ["まっすぐの数 × 1通りの最初の向き（同じ大きさの中の順位相関）"] + [sign(inside(v, lambda f: f["x"]["straight"], lambda f: f["taps"][0])) for v in got.values()],
    ])


SETS = (("cells", "straight"), ("cells", "dead"), ("cells", "cornerDead"), ("cells", "straight", "cornerDead"), ("cells", "dead", "straight"), ("cells", "dead", "cornerDead"), ("cells", "straight", "deadPairs"), ("cells", "straight", "deadCluster"))
WIDTH = 3


def cmd_sets(*files: str) -> None:
    """無作為に選んだ1問と、図鑑で同じ選択肢に当たる問題の割合（小さいほど絞れる）。幅は絞り込みの実装と同じ規則で付ける。"""
    by = load(list(files))

    def key(v: list[dict], k: str):
        wide = k != "cells" and len({f["x"][k] for f in v}) > MAX_EXACT
        return lambda f: (f["cols"], f["rows"]) if k == "cells" else f["x"][k] // (WIDTH if wide else 1)

    rows = []
    for ks in SETS:
        row: list[object] = ["・".join(NAMES[k].split("（")[0] for k in ks)]
        for v in by.values():
            fs = [key(v, k) for k in ks]
            c = Counter(tuple(g(f) for g in fs) for f in v)
            row.append(f"{100 * sum(n * n for n in c.values()) / len(v) ** 2:.0f}%（最大{100 * max(c.values()) / len(v):.0f}%）")
        rows.append(row)
    pd.table(["特徴の組"] + [f"L{lv}" for lv in by], rows)


if __name__ == "__main__":
    globals()["cmd_" + sys.argv[1]](*sys.argv[2:])
