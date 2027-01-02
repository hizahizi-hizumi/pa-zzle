"""詰めリバーシの導入調査「問題供給」の計測。

標準ライブラリだけで動く。作り方・特徴・レベルは tsume_reversi_difficulty.py を import して使い、変えていない。
対局の番号 g ごとに、打ち方を g % 6 番目、seed を "6:<打ち方>:<g>" とする（難易度の移植の期待値と同じ並び）。

    python3 <このファイル> check <局数>            # 速く分ける関数が、難易度の観点の分け方と一致するか
    python3 <このファイル> mine <始め> <終わり> <保存先.jsonl>  # 対局を作り、レベルに入った問題を保存する（2プロセス）
    python3 <このファイル> near <jsonl…>          # 似た問題の対と、決まりごとに残る数
    python3 <このファイル> grow <レベル> <jsonl…>  # 対局を増やしたときに残る数（頭打ちになるか）
    python3 <このファイル> across <jsonl…>        # レベルをまたいだ、同じ対局の問題と似た問題
    python3 <このファイル> bias <件数> <jsonl…>    # 正解の1手目の場所・返す向き・空きの形の偏りと、並び
    python3 <このファイル> size <件数> <jsonl…>    # 1問の表し方ごとの問題集の大きさ
    python3 <このファイル> days                    # 件数ごとの、集め終わる日数と、次の1問が新しい割合
    python3 <このファイル> expected                # 採用した除き方と並べ方の、移植の期待値を書き出す

言葉:
- 違うマス: 回転と反転の8通りで重ね、黒・白・空きが違うマスがいちばん少ない向きでの、その数。
- 手順: いちばん短く終わる正しい手（同点は番号の小さいマス）とアプリの白で最後まで進めたときの、
  打つ色とマスの並び。8通りの向きのうち、並べていちばん小さいものにそろえる。同点の手があるときは、そのうちの1本だけを見る。
- 手順と返る石: 手順に、1手ごとに返るマスを足したもの。
"""

from __future__ import annotations

import gzip
import json
import statistics
import sys
import tempfile
import time
from collections import Counter, defaultdict
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import tsume_reversi_difficulty as base  # noqa: E402
from tsume_reversi_difficulty import LEVELS, MAX_EMPTY, NEVER, RECOUNTS, SIZE, STYLE_NAMES, UNSETTLED, Overrun, Solver, depth_of, fewest, level_of, parse, success, text, transforms  # noqa: E402

WORKERS = 2
BOARD = base.BOARDS[SIZE]


def seed_of(game: int) -> tuple[str, str]:
    style = STYLE_NAMES[game % len(STYLE_NAMES)]
    return f"{SIZE}:{style}:{game}", style


def grade(solver: Solver, b: int, w: int):
    """(レベル, 特徴)。レベルに入らないと分かった所で打ち切る。レベルは難易度の観点の settle と同じになる"""
    turns = solver.black(b, w)
    empty = (BOARD.full & ~(b | w)).bit_count()

    def left(row, keys):
        return [k for k, rule in LEVELS.items() if all(rule[key][0] <= row[key] <= rule[key][1] for key in keys)]

    row = {"turns": turns, "empty": empty}
    if not left(row, ("turns", "empty")):
        return 0, row
    top = solver.judged(b, w)
    row |= {"whites": w.bit_count(), "choices": len(top), "right": sum(t < NEVER for *_, t in top)}
    if row["choices"] < 2:
        return 0, row
    row["random"] = success(solver, b, w, lambda *_: 0)
    # どこにも外れの手が無い問題は random が 1 になる（難易度の観点の full == 0）
    if row["random"] == 1 or not any(row["random"] <= LEVELS[k]["luck"] for k in left(row, ("turns", "empty"))):
        return 0, row
    row["depth"] = depth_of(solver, b, w, cap=5)
    if not left(row, ("turns", "empty", "depth")):
        return 0, row
    row["replies"] = fewest(solver, b, w, "replies")
    row["splits"] = fewest(solver, b, w, "splits")
    row["most"] = success(solver, b, w, lambda b, w, p, f: f.bit_count())
    level = level_of(row)
    if level and any(level_of(row | {"depth": depth_of(solver, b, w, cap=5, **ways)}) != level for ways in RECOUNTS):
        return UNSETTLED, row
    return level, row


def mine_games(job):
    first, last = job
    began, rows, tally = time.process_time(), [], Counter()
    for game in range(first, last):
        tally["games"] += 1
        for b, w in reversed(base.play(BOARD, *seed_of(game))):
            if (BOARD.full & ~(b | w)).bit_count() > MAX_EMPTY:
                break
            if w & BOARD.corner:
                continue
            tally["positions"] += 1
            solver = Solver(BOARD)
            try:
                if not 2 <= solver.black(b, w) < NEVER:
                    continue
                level, row = grade(solver, b, w)
            except Overrun:
                tally["overrun"] += 1
                continue
            tally[f"L{level}"] += 1
            if level > 0:
                rows.append({"game": game, "level": level, "board": text(SIZE, b, w)} | row)
    tally["ms"] = round(1000 * (time.process_time() - began))
    return rows, tally


def mine(pool, first, last, out):
    step, tally, began = 500, Counter(), time.time()
    with open(out, "a", encoding="utf-8") as file:
        for rows, counted in pool.imap(mine_games, [(i, min(last, i + step)) for i in range(first, last, step)]):
            tally.update(counted)
            file.writelines(json.dumps(r) + "\n" for r in rows)
    print(dict(tally), f"{time.time() - began:.0f}秒（{WORKERS}プロセス）")


def check(pool, games):
    tally, wrong = Counter(), 0
    got = [r for rows, _ in pool.imap(mine_games, [(i, i + 200) for i in range(0, games, 200)]) for r in rows]
    fast = {(r["game"], r["board"]): r["level"] for r in got}
    slow = {}
    for game in range(games):
        for row, *_ in base.problems(BOARD, [seed_of(game)], MAX_EMPTY, tally):
            if row["level"] > 0:
                slow[game, row["board"]] = row["level"]
    print(f"{games}局: 速い分け方 {len(fast)}問、難易度の観点の分け方 {len(slow)}問、食い違い {len(fast.items() ^ slow.items())}")


# ---- 似た問題 ----


def load(paths):
    rows = [json.loads(line) for path in paths for line in open(path, encoding="utf-8")]
    return sorted(rows, key=lambda r: r["game"])  # 同じ対局の中は、終わりに近い局面が先のまま


def line_of(b, w):
    """手順。(マスの並び, マスと返るマスの並び)。黒のマスは正、白のマスは負"""
    solver, cells, flips = Solver(BOARD), [], []
    while w:
        options = solver.judged(b, w)
        if options:
            p, f, _ = min(options, key=lambda o: (o[2], o[0]))
            b, w = b | p | f, w & ~f
            cells.append(p.bit_length())
            flips.append((p, f))
        while w and solver.moves(w, b):
            p, f = solver.reply(b, w)
            b, w = b & ~f, w | p | f
            cells.append(-p.bit_length())
            flips.append((-p, f))
            if solver.moves(b, w):
                break
    return tuple(cells), tuple(flips)


def describe(board_text):
    b, w = parse(board_text)
    views = list(zip(transforms(SIZE, b), transforms(SIZE, w)))
    lines = [line_of(*view) for view in views]
    solver = Solver(BOARD)
    right = sum(p for p, _, t in solver.judged(b, w) if t < NEVER)
    return {
        "views": views,
        "first": list(transforms(SIZE, right)),
        "line": min(x[0] for x in lines),
        "flips": min(x[1] for x in lines),
    }


def describe_all(pool, rows):
    for row, more in zip(rows, pool.imap(describe, [r["board"] for r in rows], 50)):
        row |= more
    return rows


def compare(x, y):
    """(違うマス, その向きで空きが同じか, その向きで正しい1手目が同じか)。同じ数の向きが複数あれば、空きと1手目が合う向き"""
    b, w = x["views"][0]
    best = (99, False, False)
    for i, (p, q) in enumerate(y["views"]):
        gap = ((b ^ p) | (w ^ q)).bit_count()
        if gap <= best[0]:
            found = (gap, b | w == p | q, x["first"][0] == y["first"][i])
            if gap < best[0] or found[1:] > best[1:]:
                best = found
    return best


def same_empties(x, y):
    """空きの形と正しい1手目が同じになる向きでの、違うマスのいちばん少ない数。無ければ 99"""
    b, w = x["views"][0]
    return min([99] + [((b ^ p) | (w ^ q)).bit_count() for i, (p, q) in enumerate(y["views"]) if b | w == p | q and x["first"][0] == y["first"][i]])


# 決まりの案。x と y が似ているなら True
RULES = {
    "同じ問題だけ": lambda x, y: compare(x, y)[0] == 0,
    "違うマス2以下": lambda x, y: compare(x, y)[0] <= 2,
    "違うマス3以下（難易度の観点）": lambda x, y: compare(x, y)[0] <= 3,
    "違うマス5以下": lambda x, y: compare(x, y)[0] <= 5,
    "手順が同じ": lambda x, y: x["line"] == y["line"],
    "違うマス3以下か、空きと1手目が同じ": lambda x, y: compare(x, y)[0] <= 3 or same_empties(x, y) < 99,
    "違うマス3以下か、手順が同じ": lambda x, y: x["line"] == y["line"] or compare(x, y)[0] <= 3,
    "違うマス5以下か、手順が同じ": lambda x, y: x["line"] == y["line"] or compare(x, y)[0] <= 5,
}
RULE = "違うマス3以下か、手順が同じ"


def keep(rows, rule, target=10**9, quota=True):
    """1局からレベルごとに1問まで、似た問題を除いて、対局の番号の順に採る。(採った問題, 理由ごとの除いた数)"""
    chosen, dropped, games, kinds = [], Counter(), set(), Counter()
    for row in rows:
        if len(chosen) >= target:
            break
        if row["game"] in games:
            dropped["同じ対局"] += 1
            continue
        kind = row["replies"] > 0
        share = round(target * base.REPLIED[row["level"]]) if quota else 0
        if quota and target < 10**9 and kinds[kind] >= (share if kind else target - share):
            continue
        if any(rule(row, other) for other in chosen):
            dropped["似ている"] += 1
            continue
        games.add(row["game"])
        kinds[kind] += 1
        chosen.append(row)
    return chosen, dropped


def near(pool, paths, limit=600):
    for level in range(1, 6):
        rows = describe_all(pool, [r for r in load(paths) if r["level"] == level][:limit])
        rows, _ = keep(rows, lambda *_: False, quota=False)
        gaps, line, flips, shape, both = Counter(), 0, 0, Counter(), 0
        for i, x in enumerate(rows):
            for y in rows[:i]:
                gap, empties, first = compare(x, y)
                gaps[gap] += 1
                same = x["line"] == y["line"]
                line += same
                flips += x["flips"] == y["flips"]
                both += same and gap <= 5
                if same_empties(x, y) < 99:
                    shape[min(9, same_empties(x, y))] += 1
        print(f"L{level} {len(rows)}問、対 {sum(gaps.values())}: 違うマスの数ごとの対 " + " ".join(f"{k}:{gaps[k]}" for k in range(0, 11)))
        print(f"   手順が同じ対 {line}（うち違うマス5以下 {both}）、返る石まで同じ {flips}、空きと1手目が同じ対の違うマス {dict(sorted(shape.items()))}（9 は9以上）")
        print(f"   手順の種類 {len({r['line'] for r in rows})}、いちばん多い手順 {Counter(r['line'] for r in rows).most_common(3)}")
        print("   残る数 " + " / ".join(f"{name} {len(keep(rows, rule, quota=False)[0])}" for name, rule in RULES.items()))


def grow(pool, level, paths):
    rows = describe_all(pool, [r for r in load(paths) if r["level"] == level])
    step = 120_000 if level > 2 else 40_000
    marks = range(step, max(r["game"] for r in rows) + step, step)
    raw = [sum(r["game"] < m for r in rows) for m in marks]
    print(f"L{level}: レベルに入った数（同じ対局の2問目からを含む） {raw}、{step}局ごと")
    for name in ("同じ問題だけ", "違うマス3以下（難易度の観点）", RULE, "違うマス5以下か、手順が同じ"):
        chosen, dropped = keep(rows, RULES[name], quota=False)
        counts = [sum(r["game"] < m for r in chosen) for m in marks]
        reached = {n: chosen[n - 1]["game"] + 1 for n in (200, 300, 500, 1000, 2000) if len(chosen) >= n}
        fresh = [b - a for a, b in zip([0] + counts, counts)]
        print(f"   {name}: 残る {counts} / 区切りごとの増え {fresh} / 除いた {dict(dropped)} / その数に届く対局 {reached}")


def across(pool, paths):
    """レベルをまたいで、同じ対局から採れた問題と、似た問題"""
    rows = [r for r in load(paths) if r["game"] < 120_000]
    by = defaultdict(list)
    for r in rows:
        by[r["game"]].append(r)
    several = [v for v in by.values() if len({r["level"] for r in v}) > 1]
    print(f"120,000局のうち、問題が採れた対局 {len(by)}、2つ以上のレベルの問題が採れた対局 {len(several)}")
    print("   組み合わせ " + " ".join(f"L{a}とL{b}:{n}" for (a, b), n in Counter(tuple(sorted({r["level"] for r in v})[:2]) for v in several).most_common()))
    kept = {k: keep(describe_all(pool, [r for r in rows if r["level"] == k]), RULES[RULE], quota=False)[0][:200] for k in range(1, 6)}
    for a in range(1, 6):
        for b in range(a + 1, 6):
            pairs = [(x, y) for x in kept[a] for y in kept[b] if RULES[RULE](x, y)]
            if pairs:
                print(f"   L{a}とL{b}（各{len(kept[a])}・{len(kept[b])}問）で似ている対 {len(pairs)}、うち同じ対局 {sum(x['game'] == y['game'] for x, y in pairs)}")


# ---- 偏りと並び ----

PLACES = {(0, 0): "角", (0, 1): "角の隣の辺", (0, 2): "辺の中ほど", (1, 1): "角の斜め内側", (1, 2): "内側", (2, 2): "中央"}


def place(bit):
    y, x = divmod(bit.bit_length() - 1, SIZE)
    return PLACES[tuple(sorted((min(y, SIZE - 1 - y), min(x, SIZE - 1 - x))))]


def regions(empty):
    """縦横につながる空きの塊の大きさ"""
    cells, sizes = {divmod(i, SIZE) for i in range(SIZE * SIZE) if empty >> i & 1}, []
    while cells:
        stack, size = [cells.pop()], 1
        while stack:
            y, x = stack.pop()
            for c in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if c in cells:
                    cells.remove(c)
                    stack.append(c)
                    size += 1
        sizes.append(size)
    return sorted(sizes, reverse=True)


def ways(p, flipped):
    """返す向き: 横・縦・斜め"""
    y, x = divmod(p.bit_length() - 1, SIZE)
    found = set()
    for i in range(SIZE * SIZE):
        if flipped >> i & 1:
            u, v = divmod(i, SIZE)
            found.add(((u > y) - (u < y), (v > x) - (v < x)))
    return found


def percent(counter, total=None):
    total = total or sum(counter.values())
    return " ".join(f"{k} {100 * v / total:.0f}%" for k, v in counter.most_common())


def pools(pool, target, paths):
    """上のレベルから順に採る。1局からは、全レベルを合わせて1問まで。似た問題は、全レベルの中で除く"""
    rows, found, games, taken = load(paths), {}, set(), []
    rule = RULES[RULE]
    for level in range(5, 0, -1):
        part = []
        for r in rows:
            if r["level"] == level and r["game"] not in games:
                part.append(r)
                if level < 3 and len(part) >= 6 * target:
                    break
        describe_all(pool, part)
        before = list(taken)
        part = [r for r in part if not any(rule(r, other) for other in before)]
        found[level], dropped = keep(part, rule, target)
        print(f"L{level}: 候補 {len(part)}、採った {len(found[level])}、最後の対局 {found[level][-1]['game']}、除いた {dict(dropped)}")
        games |= {r["game"] for r in found[level]}
        taken += found[level]
    return dict(sorted(found.items()))


def bias(pool, target, paths):
    for level, rows in pools(pool, target, paths).items():
        right, legal, sides, kinds, counts, shapes, number, big = (Counter() for _ in range(8))
        wrong_counts = Counter()
        for r in rows:
            b, w = parse(r["board"])
            judged = Solver(BOARD).judged(b, w)
            good = [o for o in judged if o[2] < NEVER]
            for p, f, t in judged:
                legal[place(p)] += 1 / len(judged)
                if t >= NEVER:
                    wrong_counts[len(ways(p, f))] += 1 / (len(judged) - len(good))
            for p, f, _ in good:
                part = 1 / len(good)
                right[place(p)] += part
                y, x = divmod(p.bit_length() - 1, SIZE)
                sides["上" if y < 3 else "下"] += part
                sides["左" if x < 3 else "右"] += part
                found = ways(p, f)
                counts[len(found)] += part
                for name in {"横" if not a else "縦" if not c else "斜め" for a, c in found}:
                    kinds[name] += part
            empty = BOARD.full & ~(b | w)
            shapes[min(transforms(SIZE, empty))] += 1
            sizes = regions(empty)
            number[min(5, len(sizes))] += 1
            big[sizes[0]] += 1
        n = len(rows)
        print(f"L{level} {n}問")
        print(f"   正しい1手目の場所 {percent(right)} | 置ける所全部 {percent(legal)}")
        print(f"   盤の中の向き {percent(sides, n)} | 返す向き {percent(kinds, n)} | 返す向きの数 正しい手 {percent(Counter(dict(sorted(counts.items()))))} 外れの手 {percent(wrong_counts)}")
        print(f"   空きの塊の数 {percent(number)} | いちばん大きい塊 {percent(big)}")
        print(f"   空きの形の種類 {len(shapes)}、いちばん多い形 {[v for _, v in shapes.most_common(5)]}、手順の種類 {len({r['line'] for r in rows})}")
        ready = [(o, sum(x[2] < NEVER for x in j) / len(j)) for r in rows for j in [Solver(BOARD).judged(*parse(r["board"]))] for o in j if o[0] & BOARD.corner]
        print(f"   始めに置ける角 {len(ready)}か所のうち正しい {100 * sum(o[2] < NEVER for o, _ in ready) / len(ready):.0f}%（同じ問題で、乱数で選んだときに正しい割合 {100 * statistics.mean(v for _, v in ready):.0f}%）、正しい1手目が1つだけの問題 {100 * sum(r['right'] == 1 for r in rows) // n}%")
        gaps, close = [99] * n, 0
        for i in range(n):
            for j in range(i):
                gap, _, first = compare(rows[i], rows[j])
                gaps[i], gaps[j] = min(gaps[i], gap), min(gaps[j], gap)
                close += gap <= 5 and first
        print(f"   いちばん似た問題との違うマス 10/50/90% {base.spread(gaps)}、違うマス4か5で正しい1手目も同じ対 {close}")
        flows = Counter("".join("黒" if c > 0 else "白" for c in r["line"]) for r in rows)
        print(f"   打つ順の型 {len(flows)}種、多い順 {percent(Counter(dict(flows.most_common(4))), n)}")
        styles = Counter(r["game"] % 6 for r in rows)
        print("   打ち方ごと " + " ".join(f"{STYLE_NAMES[k]} {100 * v / n:.0f}%" for k, v in sorted(styles.items())))
        # 並び: 対局の番号の順と、白が打つ問題を均等に混ぜる順
        for name, order in (("対局の番号の順", rows), ("比で均等に混ぜる順", mixed(rows)), ("20問ごとに混ぜる順", blocks(rows, level))):
            parts = [order[i * n // 5 : (i + 1) * n // 5] for i in range(5)]
            guess = Counter((i % 4, r["replies"] > 0) for i, r in enumerate(order))
            told = sum(max(guess[i, False], guess[i, True]) for i in range(4))
            run = best = 1
            for x, y in zip(order, order[1:]):
                run = run + 1 if (x["replies"] > 0) == (y["replies"] > 0) else 1
                best = max(best, run)
            print(
                f"   {name}: 5つに分けた 白が必ず打つ {[round(100 * statistics.mean(r['replies'] > 0 for r in p)) for p in parts]}%"
                f" 手数の平均 {[round(statistics.mean(r['turns'] for r in p), 1) for p in parts]} 空き {[round(statistics.mean(r['empty'] for r in p), 1) for p in parts]} 白が打つかどうかが同じ続き {best}、番号を4で割った余りから白が打つか当たる割合 {100 * told // n}%"
            )


def mixed(rows):
    """白が必ず打つ問題と打たない問題を、それぞれ対局の番号の順のまま、数の比で均等に混ぜる"""
    groups = [[r for r in rows if (r["replies"] > 0) == kind] for kind in (False, True)]
    return [r for _, _, r in sorted((((i + 0.5) / len(g), k, r) for k, g in enumerate(groups) for i, r in enumerate(g)), key=lambda x: x[:2])]


def blocks(rows, level, width=20):
    """比で均等に混ぜた後、20問ごとの中だけで、決まった seed で並べ替える"""
    order, random, out = mixed(rows), base.Random(f"order:{level}"), []
    for i in range(0, len(order), width):
        part = order[i : i + width]
        random.shuffle(part)
        out += part
    return out


# ---- 大きさと日数 ----


def packed(board_text):
    """黒と白のビットを36進にして / でつないだ文字列"""

    def digits(n):
        out = ""
        while n:
            n, d = divmod(n, 36)
            out = "0123456789abcdefghijklmnopqrstuvwxyz"[d] + out
        return out or "0"

    return "/".join(digits(c) for c in parse(board_text))


FORMS = {
    "対局の番号・盤の文字列・作業の量4つ": lambda r: [r["game"], r["board"].replace("/", ""), r["turns"], r["choices"], r["replies"], r["depth"]],
    "対局の番号・盤の文字列": lambda r: [r["game"], r["board"].replace("/", "")],
    "対局の番号・36進の盤・作業の量4つ": lambda r: [r["game"], packed(r["board"]), r["turns"], r["choices"], r["replies"], r["depth"]],
    "対局の番号だけ": lambda r: r["game"],
}


def size(pool, target, paths):
    by = pools(pool, target, paths)
    print("件数 " + " ".join(f"L{k} {len(v)}" for k, v in by.items()))
    for name, form in FORMS.items():
        data = {"generatorVersion": "1", "levels": {k: [form(r) for r in blocks(v, k)] for k, v in by.items()}}
        raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
        print(f"   {name}: JSON {len(raw) / 1000:.0f} KB、gzip {len(gzip.compress(raw, 9, mtime=0)) / 1000:.0f} KB")


def days():
    """台紙の高さは zukan-sheet-layout.ts の式で、画面の幅390px のときのマスの分だけ"""
    for n in (100, 200, 300, 500, 1000):
        square = 30 if n <= 250 else 24
        columns = (390 - 24 - int(390 / 7.6)) // square
        chance = [(1 - 1 / n) ** plays for plays in (30, 100, 300)]
        print(f"{n}問: 1日1/3/5/10問で集め終わる日数 {n}/{-(-n // 3)}/{-(-n // 5)}/{-(-n // 10)}、30/100/300回の後に次が新しい {' '.join(f'{100 * c:.0f}%' for c in chance)}、1問で進む割合 {100 / n:.2f}%、台紙 {columns}列×{-(-n // columns)}行 {-(-n // columns) * square}px")


def expected(pool, games=36_000, target=30):
    """対局 0〜games-1 から、採用した決まりで各レベル target 問を採り、並べた結果と、除いた問題"""
    with tempfile.NamedTemporaryFile(suffix=".jsonl") as file:
        mine(pool, 0, games, file.name)
        rows = load([file.name])
    wanted, left = [], Counter()
    for r in rows:  # L1・L2 は数が多いので、対局の番号の小さい方から 6×target 問だけを候補にする
        if r["level"] > 2 or left[r["level"]] < 6 * target:
            left[r["level"]] += 1
            wanted.append(r)
    describe_all(pool, wanted)
    taken, by, dropped = {}, {}, []
    for level in range(5, 0, -1):
        by[level], kinds = [], Counter()
        quota = round(target * base.REPLIED[level])
        for r in (r for r in wanted if r["level"] == level):
            if len(by[level]) >= target:
                break
            kind, why = r["replies"] > 0, None
            if kinds[kind] >= (quota if kind else target - quota):
                continue  # 配分が埋まった側は、除いた問題に数えない
            others = [other for part in by.values() for other in part]
            if r["game"] in taken:
                why = f"同じ対局（L{taken[r['game']]}）"
            elif near_one := next((o for o in others if compare(r, o)[0] <= 3), None):
                why = f"違うマス3以下（L{near_one['level']}）"
            elif same_one := next((o for o in others if r["line"] == o["line"]), None):
                why = f"手順が同じ（L{same_one['level']}）"
            if why:
                dropped.append({"level": level, "game": r["game"], "board": r["board"], "why": why})
                continue
            taken[r["game"]] = level
            kinds[kind] += 1
            by[level].append(r)
    data = {
        "note": "対局 0〜games-1 を作り、L5 から L1 の順に、対局の番号の小さい方から採る。1局から採るのは全レベルで1問。全レベルの採った問題と、違うマスが3以下か手順が同じものを除く。白が必ず打つ問題と打たない問題を比で均等に混ぜ、20問ごとの中を seed order:<レベル> で並べ替えた後の順。why のかっこは、比べた相手のレベル",
        "games": games,
        "levelCounts": {str(k): v for k, v in sorted(Counter(r["level"] for r in rows).items())},
        "chosen": {str(k): [{"game": r["game"], "board": r["board"], "line": list(r["line"])} for r in blocks(v, k)] for k, v in sorted(by.items())},
        "dropped": dropped,
    }
    path = Path(__file__).with_suffix(".expected.json")
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print({k: len(v) for k, v in sorted(by.items())}, Counter((d["level"], d["why"]) for d in dropped))


if __name__ == "__main__":
    name, *rest = sys.argv[1:]
    with Pool(WORKERS) as workers:
        if name == "check":
            check(workers, int(rest[0]))
        elif name == "mine":
            mine(workers, int(rest[0]), int(rest[1]), rest[2])
        elif name == "near":
            near(workers, rest)
        elif name == "grow":
            grow(workers, int(rest[0]), rest[1:])
        elif name == "across":
            across(workers, rest)
        elif name == "bias":
            bias(workers, int(rest[0]), rest[1:])
        elif name == "size":
            size(workers, int(rest[0]), rest[1:])
        elif name == "days":
            days()
        elif name == "expected":
            expected(workers)
