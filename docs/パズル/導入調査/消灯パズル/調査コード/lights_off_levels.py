"""消灯パズルの問題の作り方と、レベルを分ける特徴。標準ライブラリだけ。"""
import random

from lights_off_model import Board, popcount
from lights_off_reading import TRIALS, Reader, bits, chase_first_pass, chase_fixed_form, straight_share

MAX_DEPTH = 3


def make_board(size, holes, rng, inner=True):
    """穴の無い正方形か、穴を散らした正方形。inner なら穴は外周に置かない。穴どうしは上下左右で隣り合わせない。

    どのマスも、変わる相手(自分を含む)が3マス以上ある形だけにする。6×6 で穴7つ以上は作れない(止まらなくなる)。
    """
    if not holes:
        return Board(["#" * size] * size)
    low, high = (1, size - 1) if inner else (0, size)
    places = [(r, c) for r in range(low, high) for c in range(low, high)]
    while True:
        rng.shuffle(places)
        chosen = []
        for r, c in places:
            if all(abs(r - a) + abs(c - b) > 1 for a, b in chosen):
                chosen.append((r, c))
                if len(chosen) == holes:
                    break
        else:
            continue
        gone = set(chosen)
        board = Board(["".join("." if (r, c) in gone else "#" for c in range(size)) for r in range(size)])
        if board.connected() and min(popcount(f) for f in board.footprint) >= 3:
            return board


def make_presses(board, count, cluster, rng):
    """押すマスを count か所選ぶ。割合 cluster で、もう選んだマスと跡が重なる所から選ぶ。"""
    chosen = 1 << rng.randrange(board.n)
    while popcount(chosen) < count:
        near = 0
        if rng.random() < cluster:
            for p in bits(chosen):
                for q in bits(board.footprint[p]):
                    near |= board.footprint[q]
        pool = [q for q in bits((near or board.full) & ~chosen)] or [q for q in bits(board.full & ~chosen)]
        chosen |= 1 << rng.choice(pool)
    return chosen


def reading_features(board, lights, minimum, separated=True, pairs=False, **options):
    return summarize(Reader(board, separated, pairs).read(lights, minimum, MAX_DEPTH, **options), minimum)


def summarize(result, minimum):
    """読みの段の並びから、特徴を取り出す。"""
    steps = result["steps"]
    if not result["done"]:
        return {"done": False}
    return {
        "done": True,
        "depth": max(s["depth"] for s in steps),
        "steps": len(steps),
        "deep2": sum(s["depth"] >= 2 for s in steps),
        "deep3": sum(s["depth"] >= 3 for s in steps),
        "cost": max(s["cost"] for s in steps),
        "total": sum(s["cost"] for s in steps),
        "entry": len(steps[0]["presses"]) if steps[0]["depth"] == 1 else 0,
        "hidden": minimum - steps[0]["groups"],
        "last_deep": max((s["left"] for s in steps if s["depth"] >= 2), default=0),
    }


def shape_features(board, lights, presses):
    """答えを知ったうえで測る、盤の見た目の量。"""
    marks = [board.footprint[p] for p in bits(presses)]
    intact = sum(m & lights == m and all(not (m & o) for o in marks if o != m) for m in marks)
    full = [q for q in range(board.n) if board.footprint[q] & lights == board.footprint[q]]
    gain = [popcount(lights) - popcount(lights ^ f) for f in board.footprint]
    top = max(gain)
    best = [q for q in range(board.n) if gain[q] == top]
    return {
        "lit": popcount(lights),
        "intact": intact,
        "false_cross": sum(not presses >> q & 1 for q in full),
        "decoy": sum(g >= 3 and not presses >> q & 1 for q, g in enumerate(gain)),
        "best_wrong": round(sum(not presses >> q & 1 for q in best) / len(best), 3),
    }


def analyze(board, presses):
    """presses が最少の消し方の1つのときの特徴。最少でなければ None。"""
    minimum = popcount(presses)
    sizes = [popcount(presses ^ k) for k in board.coset]
    if min(sizes) < minimum:
        return None
    lights = board.lights(presses)
    out = {"k": minimum, "answers": len(board.coset), "ways": sizes.count(minimum)}
    out.update(shape_features(board, lights, presses))
    out.update(reading_features(board, lights, minimum))
    out["pass1"] = chase_first_pass(board, lights)
    if out["done"]:
        out["fixed"] = chase_fixed_form(board, lights)
        out["greedy"] = straight_share(board, lights, minimum)
        out["cross"] = straight_share(board, lights, minimum, "十字の真ん中")
    return out


def canonical(board, lights):
    """回転・反転で同じ問題を1つのキーにまとめる。"""
    size = len(board.rows)
    grid = [[board.rows[r][c] if (r, c) not in board.index else str(lights >> board.index[r, c] & 1)
             for c in range(size)] for r in range(size)]
    keys = []
    for _ in range(4):
        grid = [list(row) for row in zip(*grid[::-1])]
        keys.append("/".join(map("".join, grid)))
        keys.append("/".join("".join(row[::-1]) for row in grid))
    return min(keys)


# ---- レベルの分け方の案。どれも特徴の辞書を受け取り、当たるレベルか 0(どれにも当たらない)を返す ----

HARDEST_COST = 24  # 1か所を決めるのに頭の中で押すマスの数の上限(読み切れる範囲の線)


def scheme_count(f):
    """押す数だけ。"""
    return next((lv for lv, (a, b) in enumerate(((3, 4), (5, 5), (6, 7), (8, 9), (10, 12)), 1) if a <= f["k"] <= b), 0)


def scheme_depth(f):
    """読みの深さと、深い読みで止まる回数。"""
    if f["depth"] == 1:
        return 1
    if f["depth"] == 2:
        return min(f["deep2"], 3) + 1
    return 5


def scheme_hidden(f):
    """見えている固まりの数と押す数の差と、十字のまま残る跡。"""
    if f["hidden"] == 0:
        return 1 if f["intact"] else 2
    return min(f["hidden"], 3) + 2


def scheme_cost(f):
    """1か所を決めるのに頭の中で押すマスの数(いちばん重い所)。"""
    return next((lv for lv, top in enumerate((2, 4, 8, 14, 10 ** 9), 1) if f["cost"] <= top), 0)


def scheme_mixed(f):
    """読みの深さ・固まりの数との差・解き始めの手がかり。"""
    if f["depth"] == 1:
        return 1 if f["hidden"] == 0 else 2 if f["hidden"] == 1 else 0
    if f["depth"] == 2:
        if f["entry"] >= 1:
            return 3
        return 4 if f["entry"] == 0 and f["deep2"] >= 2 and f["hidden"] >= 1 else 0
    return 5 if f["entry"] == 0 and f["hidden"] >= 2 and f["deep2"] >= 2 and f["cost"] <= HARDEST_COST else 0


def scheme_decoy(f):
    """scheme_mixed に、読み違いの誘い(いちばん多く減るマスの過半が答えでない)を L4・L5 に足す。"""
    level = scheme_mixed(f)
    return level if level < 4 or f["best_wrong"] >= 0.5 else 0


def scheme_chase(f):
    """scheme_mixed に、光を追う手順がどの向きでも1回目では消えないことを L3〜L5 に足す。"""
    level = scheme_mixed(f)
    return level if level < 3 or f["pass1"] == 0 else 0


def scheme_adopted(f):
    """採った案。scheme_chase に、見た目だけで最少の数を押しても消えないことを L4・L5 に、消える確率が半分以下を L3 に足す。"""
    level = scheme_chase(f)
    if level < 3:
        return level
    straight = max(f["greedy"], f["cross"])
    return level if straight == 0 or (level == 3 and straight <= 0.5) else 0


SCHEMES = {"押す数だけ": scheme_count, "深さと回数": scheme_depth, "固まりとの差": scheme_hidden,
           "1か所の重さ": scheme_cost, "深さ・固まり・入口": scheme_mixed, "同＋誘い": scheme_decoy,
           "同＋手順よけ": scheme_chase, "採った案": scheme_adopted}


def run_trials(board, lights, minimum, seed, repeat=5, factor=10):
    """素朴な解き方ごとの [解けた割合, 最少の1.5倍以内で解けた割合, 解けたときの回数÷最少の中央値, 戻した回数の平均]。"""
    out = {}
    for name, solve in TRIALS.items():
        runs = [solve(board, lights, minimum, random.Random(f"{seed}/{name}/{i}"), factor * minimum) for i in range(repeat)]
        solved = sorted(taps / minimum for ok, taps, _ in runs if ok)
        out[name] = [len(solved) / repeat, sum(x <= 1.5 for x in solved) / repeat,
                     solved[len(solved) // 2] if solved else None, sum(u for _, _, u in runs) / repeat]
    return out


# ---- 採った案の、レベルごとの基準表(暫定値)と生成 ----

STANDARDS = {
    1: {"size": (5, 5), "holes": (0, 0), "k": (3, 5)},
    2: {"size": (5, 6), "holes": (0, 0), "k": (4, 7)},
    3: {"size": (6, 7), "holes": (0, 0), "k": (6, 9)},
    4: {"size": (6, 7), "holes": (3, 4), "k": (6, 10)},
    5: {"size": (6, 7), "holes": (4, 6), "k": (6, 11)},
}
# 問題集に採るときに外す、帯の中の弱すぎる問題と重すぎる問題の線(合計 total の範囲)。レベルの判定には使わない
PICK_TOTAL = {1: (2, 6), 2: (4, 12), 3: (8, 24), 4: (14, 45), 5: (20, 55)}
CLUSTERS = (0.0, 0.5, 0.9)


def classify(f, holes_matter=True):
    """特徴(size・holes を含む)の状態とレベル。holes_matter を外すと、穴に関わる条件(穴の数と fixed)を見ない。

    invalid: 最少の数が違う。unsupported: 3手先までの読みでは決まらない(最少の消し方が2通り以上の問題もここ)。
    """
    if f is None:
        return "invalid", 0
    if not f["done"]:
        return "unsupported", 0
    level = scheme_adopted(f)
    if level == 1 and not 1 <= f["intact"] < f["k"]:
        level = 0
    if level >= 4 and holes_matter and f["fixed"]:
        level = 0
    if level:
        for name, (low, high) in STANDARDS[level].items():
            if (holes_matter or name != "holes") and not low <= f[name] <= high:
                level = 0
                break
    return ("classified", level) if level else ("out-of-range", 0)


def picked(level, f):
    """レベルに当たった問題を、問題集に採るか。"""
    low, high = PICK_TOTAL[level]
    return low <= f["total"] <= high


def conditions(level, holes=None):
    """生成条件の巡回。holes を渡すと、穴の数だけをその範囲に替える(穴の無い場合との比較用)。"""
    table = STANDARDS[level]
    sizes, ks = ((range(low, high + 1)) for low, high in (table["size"], table["k"]))
    low, high = holes or table["holes"]
    return [(size, hole, k, cluster) for k in ks for hole in range(low, high + 1) for size in sizes for cluster in CLUSTERS]


def draw(level, index, seed, holes=None):
    """候補番号 index の盤・押すマス・生成条件。番号ごとに乱数を分けるので、並列でも同じ結果になる。"""
    turn = conditions(level, holes)
    size, hole, k, cluster = turn[index % len(turn)]
    rng = random.Random(f"lights-off/{seed}/{level}/{holes}/{index}")
    board = make_board(size, hole, rng)
    return board, make_presses(board, k, cluster, rng), {"size": size, "holes": hole, "cluster": cluster}


def procedure_solves(level, board, presses, holes_matter=True):
    """読む前に、手順で消えるのでこのレベルに当たらないと分かるか。classify の pass1 と fixed の条件と同じ。"""
    if level < 3:
        return False
    lights = board.lights(presses)
    return bool(chase_first_pass(board, lights) or level >= 4 and holes_matter and chase_fixed_form(board, lights))


def candidate(level, index, seed, holes=None):
    """候補番号 index の問題を、特徴まで求めて返す。"""
    board, presses, condition = draw(level, index, seed, holes)
    f = analyze(board, presses)
    if f is not None:
        f.update(condition)
    return board, presses, f
