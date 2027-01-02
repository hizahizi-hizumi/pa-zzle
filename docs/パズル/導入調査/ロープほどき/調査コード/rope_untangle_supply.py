#!/usr/bin/env python3
"""ロープほどき（ゲーム ID rope-untangle）の問題供給の観点の調査コード。

レベルの条件（rope_untangle_difficulty.py の LEVELS）と候補の番号の付け方（rope_untangle_difficulty_pool.py）は変えずに使い、
上下の見分けの選別（rope_untangle_mobile.py の visible_edge）を足して、作る条件（穴・空き・動かせない端の数）ごとに問題を集める。
標準ライブラリだけを使う。採る問題は候補の番号だけで決まり、計算機の速さに依らない。

  stream <置き場所> <レベル> <条件の番号> <集める数> [秒=55]  候補を番号順に調べ、<置き場所>/L<レベル>-<条件>.jsonl へ追記する。同じ命令で続きから進む
  all10 / all12 [秒]      レベル1の穴10（穴12）・空き2の盤を全部並べ、条件に合う違う問題が何問あるかを数える
  yields <置き場所>       条件ごとの収率・時間・500問に要る量
  near <置き場所>         同じ問題・ロープ1本だけ違う問題
  build <置き場所> <件数> <near の決まり: same|strict|loose>  問題集を組み立て、条件ごとの数・並べ方・大きさを比べる
  deals <置き場所> <件数> 条件への配り方ごとの、図鑑の特徴（ロープ・重なり・動かせない端）の偏りと時間
  play                    件数ごとの日数と、次の1問が新しい確率
  expected [check]        移植の期待値（rope_untangle_supply.expected.json）を書き出す。check を付けると今の期待値と比べる
  check <置き場所> [条件ごとの数=20]  早く打ち切る選び方が元の分類と同じか、採った問題を別に書いたルールで最後まで解けるか
"""
import gzip
import itertools
import json
import math
import pathlib
import sys
import time
from collections import Counter, defaultdict

import rope_untangle_difficulty as core
import rope_untangle_mobile as mobile
from rope_untangle_difficulty import LEVELS, OUT, Board, analyze, classify, symmetric_key
from rope_untangle_difficulty_pool import candidate, conditions
from rope_untangle_difficulty_verify import moves as other_moves, start as other_start

WIDTH, GAP = 10, 3  # ロープの太さ 10px、重なりで下のロープを切る隙間 3px
_ring: dict = {}


def legible(holes, s) -> bool:
    """始めの盤のどの重なりも、どちらが上か見分けられるか（楕円・中心へ40%寄せる2次曲線・iPhone 6 相当）。"""
    ring = _ring.get(holes) or _ring.setdefault(holes, mobile.Board("ellipse", "q40", holes))
    ropes = [divmod(r, holes) for r in s]
    for i, j in itertools.combinations(range(len(ropes)), 2):
        if mobile.interleaved(ropes[i], ropes[j]):
            hit = mobile.crossings(ring.path(*ropes[i]), ring.path(*ropes[j]))[0]
            if mobile.visible_strand(ring, ropes, i, j, hit[0], WIDTH, GAP, 10) < WIDTH:
                return False
    return True


def admit(board: Board, s, level):
    """analyze と classify で level になる盤だけ特徴を返す。外れると分かった所でやめるので速い。採る盤は同じ。"""
    band = LEVELS[level]
    board.forget()
    fits = lambda k, v: band[k][0] <= v <= band[k][1]
    if board.crossings(s) == 0:
        return None
    f = {"horizon_x": core.horizon(board, s, board.crossings)}
    if not fits("horizon", f["horizon_x"]):
        return None
    f["horizon"] = f["horizon_x"] if f["horizon_x"] == 1 else core.horizon(board, s, board.tangle)
    if not fits("horizon", f["horizon"]):
        return None
    f["horizon_open"] = core.horizon(board, s, board.obstruction) if band["open"] > 1 else 1
    if f["horizon_open"] < band["open"]:
        return None
    f["detour_x"] = 0 if f["horizon_x"] == 1 else core.detours(board, s, board.crossings)
    f["detour"] = 0 if f["horizon"] == 1 else core.detours(board, s, board.tangle)
    if not (fits("detour", f["detour"]) and fits("detour", f["detour_x"])):
        return None
    if (f["horizon_x"] == 1 and core.solvable(board, s, OUT) > 0) != band["out"]:
        return None
    if band["out"] and core.out_any_order(board, s):
        return None
    try:
        f["moves"] = board.distance(s)
    except core.TooHeavy:
        return None
    if not fits("moves", f["moves"]) or board.pins and core.solvable(board, s, core.ANY, core.SOLVE_CAP) <= 0:
        return None
    if band["trial"] is not None:
        f["trial"] = core.trial_share(board, s, 2, 2 * f["moves"])
        if f["trial"] >= band["trial"]:
            return None
    return f


def read(path):
    rows, last = [], {"k": 0, "spent": 0.0, "hard": 0, "dup": 0, "dim": 0}
    if path.exists():
        for line in path.read_text().splitlines():
            try:
                row = json.loads(line)
            except ValueError:  # 途中で切れた行
                break
            if "ropes" in row:
                rows.append(row)
            else:
                last = row
    return [r for r in rows if r["k"] < last["k"]], last


def stream(where, level, cond, goal, secs=55):
    path = pathlib.Path(where) / f"L{level}-{cond}.jsonl"
    rows, last = read(path)
    path.write_text("".join(json.dumps(r) + "\n" for r in rows) + json.dumps(last) + "\n")
    conds = conditions(level)
    seen = {json.dumps(r["key"]) for r in rows}
    began, t0 = time.time(), time.process_time()
    state, got = dict(last), len(rows)
    with path.open("a") as out:
        while got < goal and time.time() - began < secs:
            k = state["k"]
            board, s, _ = candidate(level, cond + len(conds) * k, conds)
            state["k"] = k + 1
            f = admit(board, s, level)
            if f is None:
                continue
            state["hard"] += 1  # レベルに合った数
            key = json.loads(json.dumps(symmetric_key(board.M, s, board.norm, board.pins)))
            if json.dumps(key) in seen:
                state["dup"] += 1
                continue
            if not legible(board.M, s):
                state["dim"] += 1
                continue
            seen.add(json.dumps(key))
            got += 1
            row = {"k": k, "i": cond + len(conds) * k, "holes": board.M, "ropes": list(s), "pins": sorted(board.pins),
                   "x": board.crossings(s), **f, "key": key}
            out.write(json.dumps(row) + "\n")
        state["spent"] = round(last["spent"] + time.process_time() - t0, 2)
        out.write(json.dumps(state) + "\n")
    print(f"L{level} {conds[cond]} 採用{got} {state}")


# ---- レベル1の小さい盤を全部並べる ----

def layouts(holes, ropes):
    """穴の選び方とつなぎ方の全部。"""
    def match(ends):
        if not ends:
            yield ()
            return
        for j in range(1, len(ends)):
            for rest in match(ends[1:j] + ends[j + 1:]):
                yield (ends[0] * holes + ends[j],) + rest
    for used in itertools.combinations(range(holes), 2 * ropes):
        yield from match(used)


def turned(holes, ropes):
    """回転と裏返しの写しの全部（並びは保つ）。"""
    for flip in (1, -1):
        for turn in range(holes):
            out = []
            for r in ropes:
                a, b = divmod(r, holes)
                a, b = (flip * a + turn) % holes, (flip * b + turn) % holes
                out.append(min(a, b) * holes + max(a, b))
            yield out, flip, turn


def every(holes, secs=1e9):
    board, ropes, began = Board(holes), (holes - 2) // 2, time.time()
    seen, count, shapes = set(), Counter(), set()
    reps = [t for t in layouts(holes, ropes) if min(tuple(sorted(u)) for u, _, _ in turned(holes, t)) == tuple(sorted(t))]
    print(f"穴{holes}・ロープ{ropes}: 回転と裏返しをまとめた置き方 {len(reps)}")
    for n, t in enumerate(reps):
        for s in {board.norm(p) for p in itertools.permutations(t)}:
            count["盤"] += 1
            if admit(board, s, 1) is None:
                continue
            key = symmetric_key(holes, s, board.norm)
            if key in seen:
                continue
            seen.add(key)
            shapes.add(t)
            count["レベル1の違う問題"] += 1
            count["見分けられる"] += legible(holes, s)
            count["向きを回せば見分けられる"] += any(legible(holes, board.norm(u)) for u, _, _ in turned(holes, s))
        if time.time() - began > secs:
            print(f"打ち切り {n + 1}/{len(reps)}")
            break
    print(dict(count), "置き方の種類", len(shapes), f"{time.time() - began:.0f}秒")
    kept = [s for s, _ in seen]
    print("ロープ1本だけ違う問題を除いて残る数", {rule: len(thin([{"holes": holes, "ropes": list(s), "pins": []} for s in kept], rule)) for rule in ("strict", "loose")})


# ---- 似た問題 ----

_norm: dict = {}


def near_keys(row, rule):
    """この問題から1本を抜いた残りを、回転と裏返しでそろえた鍵。1つでも同じ鍵を持つ2問は、ロープ1本だけが違う。

    strict: 残りのロープの上下と、動かせない端も同じ。loose: 置き方だけを見る。same: 1本も抜かない（同じ問題だけ）
    """
    holes, ropes, pins = row["holes"], row["ropes"], row["pins"]
    norm = (_norm.get(holes) or _norm.setdefault(holes, Board(holes))).norm
    out = set()
    for i in [None] if rule == "same" else range(len(ropes)):
        rest = [r for j, r in enumerate(ropes) if j != i]
        left = [h for h in pins if any(h in divmod(r, holes) for r in rest)]
        best = None
        for t, flip, turn in turned(holes, rest):
            t = tuple(sorted(t)) if rule == "loose" else (norm(t), tuple(sorted((flip * h + turn) % holes for h in left)))
            if best is None or t < best:
                best = t
        out.add((holes, best))
    return out


def thin(rows, rule, used=None, most=10 ** 9):
    """順に見て、前に採った問題とロープ1本以内しか違わない問題を飛ばす。most 問でやめる。"""
    used, kept = set() if used is None else used, []
    for row in rows:
        if len(kept) >= most:
            break
        keys = near_keys(row, rule)
        if not keys & used:
            used |= keys
            kept.append(row)
    return kept


def load(where):
    return {(level, c): read(pathlib.Path(where) / f"L{level}-{c}.jsonl")
            for level in LEVELS for c in range(len(conditions(level)))}


def name(level, c):
    return "%d/%d:%d" % conditions(level)[c]


def share(level, goal):
    n = len(conditions(level))
    return [goal // n + (c < goal % n) for c in range(n)]


def deal(limits, goal):
    """goal 問を条件へ同じ数ずつ配る。足りない条件は採れるだけ採り、残りをほかの条件へ同じ数ずつ回す。"""
    out, left = [0] * len(limits), goal
    while left and any(o < m for o, m in zip(out, limits)):
        for c, m in enumerate(limits):
            if left and out[c] < m:
                out[c] += 1
                left -= 1
    return out


def yields(where):
    print("L 条件(穴/空き:動かせない端) 候補 レベルに合う 重複 見分けられない 採用 | 採れた割合 1候補ms 秒/問 | 500問のときの割り当てと見込みの分（95%の幅）")
    total = Counter()
    for (level, c), (rows, last) in load(where).items():
        if not last["k"]:
            continue
        n, got, need = last["k"], len(rows), share(level, 500)[c]
        low = got * (1 - 1 / (9 * got) - 1.96 / (3 * math.sqrt(got))) ** 3 if got else 0
        high = (got + 1) * (1 - 1 / (9 * (got + 1)) + 1.96 / (3 * math.sqrt(got + 1))) ** 3
        each = last["spent"] / got if got else float("inf")
        mins = [need * last["spent"] / v / 60 if v else float("inf") for v in (got or 0, high, low)]
        total[level] += mins[0]
        print(f"{level} {name(level, c):8} {n:7} {last['hard']:5} {last['dup']:4} {last['dim']:3} {got:5} | {100 * got / n:6.2f}% {1000 * last['spent'] / n:6.1f} {each:7.2f} | {need:3} {mins[0]:6.1f}（{mins[1]:.1f}〜{mins[2]:.1f}）")
    print("レベルごとの分", {k: round(v, 1) for k, v in total.items()}, "合計", round(sum(total.values()), 1))


def near(where):
    data = load(where)
    print("条件 採用 | ロープ1本だけ違う相手がいる問題: strict / loose | 回さず裏返さずに相手が見つかる（上下は見ない） | 除いて残る数: strict / loose")
    for (level, c), (rows, _) in data.items():
        line = [f"L{level} {name(level, c):8} {len(rows):4} |"]
        for rule in ("strict", "loose"):
            owners = defaultdict(set)
            for n, row in enumerate(rows):
                for key in near_keys(row, rule):
                    owners[key].add(n)
            line.append(str(len({n for v in owners.values() if len(v) > 1 for n in v})))
        fixed = defaultdict(set)
        for n, row in enumerate(rows):
            for i in range(len(row["ropes"])):
                fixed[tuple(sorted(row["ropes"][:i] + row["ropes"][i + 1:]))].add(n)
        line.append("| " + str(len({n for v in fixed.values() if len(v) > 1 for n in v})))
        line.append("| " + " / ".join(str(len(thin(rows, rule))) for rule in ("strict", "loose")))
        print(" ".join(line))
    across = defaultdict(set)
    for (level, _), (rows, _) in data.items():
        for row in rows:
            across[json.dumps([row["holes"], row["key"]])].add(level)
    print("レベルをまたいで同じ問題", sum(len(v) > 1 for v in across.values()))


# ---- 問題集を組み立てる ----

def turns(lists):
    """作る条件を順に回して並べる。数が違うときは、件数の比で均等に混ぜる。"""
    tagged = [((j + 0.5) / len(rows), c, row) for c, rows in enumerate(lists) for j, row in enumerate(rows)]
    return [row for _, _, row in sorted(tagged, key=lambda t: t[:2])]


def alike(a, b):
    """続けて出ると似て見えるか: 同じ穴の数で、回転と裏返しを含めて半分より多いロープが同じ所にある（上下は見ない）。"""
    if a["holes"] != b["holes"] or len(a["ropes"]) != len(b["ropes"]):
        return False
    mine = set(a["ropes"])
    return any(2 * len(mine & set(t)) > len(mine) for t, _, _ in turned(b["holes"], b["ropes"]))


def spread(rows, back=3):
    """並びを保ったまま、直前の back 問と似る問題を後ろへ送る。"""
    left, out = list(rows), []
    while left:
        pick = next((n for n, row in enumerate(left[:60]) if not any(alike(row, p) for p in out[-back:])), 0)
        out.append(left.pop(pick))
    return out


def order_stats(rows, back=3):
    run = longest = 1
    for a, b in zip(rows, rows[1:]):
        run = run + 1 if (a["holes"], len(a["ropes"]), len(a["pins"])) == (b["holes"], len(b["ropes"]), len(b["pins"])) else 1
        longest = max(longest, run)
    near_by = sum(any(alike(rows[n], p) for p in rows[max(0, n - back):n]) for n in range(1, len(rows)))
    fifth = max(1, len(rows) // 5)
    mean = [round(sum(r["moves"] for r in rows[n:n + fifth]) / len(rows[n:n + fifth]), 1) for n in range(0, fifth * 5, fifth)]
    return f"同じ条件の続き 最長{longest} 直前3問と似る {near_by} 最短手数の平均（5分割）{mean}"


CHARS = "0123456789abcdefghijklmnopqrstuvwxyz"


def code(row):
    """ロープを下から上へ、両端の穴を1文字ずつ。"""
    return "".join(CHARS[h] for r in row["ropes"] for h in divmod(r, row["holes"]))


def build(where, goal, rule):
    goal, used, pool = int(goal), set(), {}
    for level in LEVELS:
        files = [read(pathlib.Path(where) / f"L{level}-{c}.jsonl")[0] for c in range(len(conditions(level)))]
        want = deal([len(thin(rows, rule, set(used))) for rows in files], goal)
        got = [thin(rows, rule, used, n) for rows, n in zip(files, want)]
        print(f"L{level} {sum(map(len, got))}/{goal}", {name(level, c): len(g) for c, g in enumerate(got)},
              "要った候補", {name(level, c): g[-1]["k"] + 1 for c, g in enumerate(got) if g})
        rows = [r for g in got for r in g]
        orders = {"条件ごとにまとめる": rows, "候補の番号の順": sorted(rows, key=lambda r: r["i"]),
                  "短い順": sorted(rows, key=lambda r: (r["moves"], r["i"])), "条件を回す": turns(got), "条件を回して似た問題を離す": spread(turns(got))}
        for label, listed in orders.items():
            print("   ", label, order_stats(listed))
        pool[level] = orders["条件を回して似た問題を離す"]
    forms = {
        "候補の番号だけ": lambda r: r["i"],
        "盤（穴の数・ロープ・動かせない端）": lambda r: [r["holes"], code(r), "".join(CHARS[h] for h in r["pins"])],
        "盤＋最短手数": lambda r: [r["holes"], code(r), "".join(CHARS[h] for h in r["pins"]), r["moves"]],
        "盤＋最短手数・先読み・どける手": lambda r: [r["holes"], code(r), "".join(CHARS[h] for h in r["pins"]), r["moves"], r["horizon"], r["detour"]],
    }
    for label, form in forms.items():
        text = json.dumps({"levels": {k: [form(r) for r in v] for k, v in pool.items()}}, separators=(",", ":")).encode()
        print(f"{label}: {len(text) / 1000:.0f} KB gzip {len(gzip.compress(text, 9)) / 1000:.0f} KB")


def deals(where, goal):
    """配り方の比較。ロープ1本以内しか違わない問題（strict）は除く。時間は、要った候補の数 × 1候補の時間。"""
    goal = int(goal)
    plans = ("条件ごとに同じ数", "ロープの数ごとに同じ数", "番号の順に採れたまま")
    used = {plan: set() for plan in plans}
    for level in LEVELS:
        conds = conditions(level)
        files = [read(pathlib.Path(where) / f"L{level}-{c}.jsonl") for c in range(len(conds))]
        for plan in plans:
            if plan == "番号の順に採れたまま":
                # どれかの条件で調べ終えた番号より先は、ほかの条件の問題だけになるので使わない
                end = min(len(conds) * last["k"] for _, last in files)
                rows = sorted((r for rows, _ in files for r in rows if r["i"] < end), key=lambda r: r["i"])
                got = thin(rows, "strict", used[plan], goal)
                count = [sum(r["i"] % len(conds) == c for r in got) for c in range(len(conds))]
                mins = sum(got[-1]["k"] * last["spent"] / last["k"] for _, last in files) / 60
            else:
                limits = [len(thin(rows, "strict", set(used[plan]))) for rows, _ in files]
                if plan == plans[0]:
                    count = deal(limits, goal)
                else:
                    groups = defaultdict(list)
                    for c, (holes, empty, _) in enumerate(conds):
                        groups[(holes - empty) // 2].append(c)
                    count = [0] * len(conds)
                    for g, n in zip(groups.values(), deal([sum(limits[c] for c in g) for g in groups.values()], goal)):
                        for c, m in zip(g, deal([limits[c] for c in g], n)):
                            count[c] = m
                got, mins = [], 0
                for (rows, last), n in zip(files, count):
                    mine = thin(rows, "strict", used[plan], n)
                    got += mine
                    mins += (mine[-1]["k"] + 1) * last["spent"] / last["k"] / 60 if mine else 0
            share_of = lambda f: " ".join(f"{k}:{100 * v / len(got):.0f}%" for k, v in sorted(Counter(map(f, got)).items()))
            print(f"L{level} {plan} {len(got)}問 {dict(zip([name(level, c) for c in range(len(conds))], count))} {mins:.1f}分"
                  f" | ロープ {share_of(lambda r: len(r['ropes']))} | 重なり(幅2) {share_of(lambda r: r['x'] // 2 * 2)} | 動かせない端 {share_of(lambda r: len(r['pins']))}"
                  f" | 最短手数の平均 {sum(r['moves'] for r in got) / len(got):.2f}")


def play():
    print("件数 | 1レベルを集める日数 1日1/3/5/10問 | 100/300回遊んだ後に次が初めての割合 | 90%以上が続く回数 | 絞らず引いて全部に当たる回数の期待値")
    for n in (100, 200, 300, 500, 1000):
        new = lambda k: (1 - 1 / n) ** k
        print(n, [math.ceil(n / d) for d in (1, 3, 5, 10)], [f"{100 * new(k):.0f}%" for k in (100, 300)],
              int(math.log(.9) / math.log(1 - 1 / n)), round(n * sum(1 / k for k in range(1, n + 1))))


def replay(row):
    """別に書いたルールの上で、最短手数ちょうどで重なりが無くなるまで手を打てるか。"""
    board = Board(row["holes"]).with_pins(row["pins"])
    s, pins = tuple(row["ropes"]), frozenset(row["pins"])
    state = other_start(s, board.M)
    for _ in range(row["moves"]):
        s = board.nearer(s)[0]
        want = other_start(s, board.M)
        if want not in set(other_moves(state, board.M, pins)):
            return False
        state = want
    return not state[1]


def check(where, most=20):
    wrong = tried = 0
    for level in LEVELS:
        conds = conditions(level)
        for i in range(700_000, 700_000 + (400 if level < 4 else 900)):
            board, s, _ = candidate(level, i, conds)
            status, f = analyze(board, s)
            full = status == "analyzed" and classify(f) == level
            wrong += full != (admit(board, s, level) is not None)
            tried += 1
    print(f"早く打ち切る選び方と元の分類: {tried}候補、食い違い {wrong}")
    bad = done = 0
    for (level, _), (rows, _) in load(where).items():
        for row in rows[:int(most)]:
            done += 1
            bad += not replay(row)
    print(f"別に書いたルールで最短手数どおりに解いた問題 {done}、解けなかった {bad}")


def expected(mode=""):
    """条件ごとに始めの候補だけを調べ、採った番号・見分けられずに外した番号・ロープ1本以内の違いで飛ばした番号を残す。"""
    path = pathlib.Path(__file__).with_name("rope_untangle_supply.expected.json")
    out = {"note": "番号 i は rope_untangle_difficulty.expected.json と同じ候補の番号。used はレベルと条件の順に引き継ぐ。"
                   "admitted = レベルに合う、dim = そのうち見分けられない重なりがある、near = 残りのうち前の問題とロープ1本以内しか違わない（strict）",
           "legible": {"ringWidthPx": mobile.board_box("iphone-6")[0], "ringHeightPx": mobile.board_box("iphone-6")[1],
                       "insetPx": 22, "ropeWidthPx": WIDTH, "ropeGapPx": GAP, "minStrandPx": WIDTH}, "conditions": []}
    used = set()
    for level in LEVELS:
        conds = conditions(level)
        for c in range(len(conds)):
            count = 600 if level < 4 else 500
            row = {"level": level, "condition": name(level, c), "candidates": count, "admitted": [], "dim": [], "near": []}
            for k in range(count):
                i = c + len(conds) * k
                board, s, _ = candidate(level, i, conds)
                if admit(board, s, level) is None:
                    continue
                row["admitted"].append(i)
                if not legible(board.M, s):
                    row["dim"].append(i)
                elif not thin([{"holes": board.M, "ropes": list(s), "pins": sorted(board.pins)}], "strict", used):
                    row["near"].append(i)
            out["conditions"].append(row)
    if mode == "check":
        print("一致" if json.loads(path.read_text()) == out else "食い違い")
        return
    head = json.dumps({k: v for k, v in out.items() if k != "conditions"}, ensure_ascii=False, indent=1)[:-2]
    path.write_text(head + ',\n "conditions": [\n' + ",\n".join("  " + json.dumps(r) for r in out["conditions"]) + "\n ]\n}\n")
    assert json.loads(path.read_text()) == out
    print(path.stat().st_size, "バイト", [(r["level"], r["condition"], len(r["admitted"]), len(r["dim"]), len(r["near"])) for r in out["conditions"]])


if __name__ == "__main__":
    command, *args = sys.argv[1:]
    if command == "stream":
        stream(args[0], *map(int, args[1:5]))
    elif command in ("all10", "all12"):
        every(int(command[3:]), *map(float, args))
    else:
        {"yields": yields, "near": near, "build": build, "deals": deals, "play": play, "expected": expected, "check": check}[command](*args)
