"""24ゲーム（make-24）の問題供給の計測。標準ライブラリだけで動く。

使い方: python3 make-24_supply.py <サブコマンド> [CSV]

check          難易度の観点の結果（make-24_difficulty.expected.json）と同じ分類になるか
styles         使う数の範囲ごとの、件数・似た問題・解き味
days CSV       件数の案ごとの、全部集めるのにかかる時間と日数
draw           ランダム出題で、次の1問が初めての問題である割合
pick [CSV]     L1 の件数と選び方の比べ
first [CSV]    L1 の問題が、いちばん気づきやすい作り方で何を思いつけば解けるか
order          並びの比べ
size           問題集の形ごとの大きさと、問題 ID の重なり
expected       推奨する問題集を make-24_supply.expected.json に書く

分類は同じディレクトリの make-24_difficulty.py を読み込んで使い、変えない。
CSV は make-24_difficulty.py と同じ、人が解いた時間の表（任意。days では必須）。
選び方と並びの乱数は、製品の createProblemSeededRandom と shuffleProblemValues の写しで、seed 固定。
"""

import gzip
import importlib.util
import json
import math
import statistics
import sys
from collections import Counter
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("make24_difficulty", HERE / "make-24_difficulty.py")
D = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(D)

LEVELS = (1, 2, 3, 4, 5)
SHUFFLE_SEED = "make-24-pool-1"
WINDOW = 2  # 並びで、最後の計算が直前の何問と同じにならないようにするか
FAR_WINDOW = 10  # 並びで、直前の何問と3つの数が同じにならないようにするか
L1_COUNT = 300

# 仮の値。1問 = 考える時間 × 人の係数 ＋ 押す時間 ＋ 次の問題へ移る時間
PRESS_SECONDS = 9 * 0.75
NEXT_SECONDS = 5.0
PACES = (1, 2, 3)
DAILY_MINUTES = 10


@lru_cache(maxsize=None)
def every(top):
    return tuple(p for p in D.puzzles(top) if D.analyse(p)["level"] > 0)


def level_groups(top):
    return {level: [p for p in every(top) if D.analyse(p)["level"] == level] for level in LEVELS}


def easiest(p):
    return D.analyse(p)["way"]


# ---- 似ているかの測り方 ----
def last_step(p):
    """24を作る最後の計算。3×8・8×9÷3・「掛けた数 ± 手札」（掛けた数だけを書く）・足し引きだけ。"""
    node = easiest(p)[1]

    def text(v):
        return str(v[0]) if v[1] == 1 else f"{v[0]}/{v[1]}"

    if node[0] == "n":
        return "24"
    if node[0] == "*":
        top = sorted((D.val(x) for x in node[1]), key=lambda v: v[0] / v[1])
        return "×".join(map(text, top)) + "".join("÷" + text(D.val(x)) for x in node[2])
    made = sorted(text(D.val(x)) for x in D.children(node) if x[0] != "n")
    return "±" + ",".join(made) if made else "足し引きだけ"


def frame(p):
    """数を消した式の形。何もしない札（×1 や ＋0 になる札）は数えない。"""
    def text(node):
        if node[0] == "n":
            return "n"
        return f"({node[0]}{','.join(sorted(map(text, node[1])))}|{','.join(sorted(map(text, node[2])))})"

    return text(easiest(p)[1])


def kind(p):
    """何もしない札がある問題（考える数が3つに減る）は、全部で1つの種類とみなす。"""
    return "何もしない札" if easiest(p)[2] else (frame(p), last_step(p))


def shared(p, q):
    return sum((Counter(p) & Counter(q)).values())


def clashes(p, before):
    """直前までの並び before の次に p を置くと似て見える理由の数。"""
    return sum(last_step(p) == last_step(q) for q in before[-WINDOW:]) + sum(shared(p, q) >= 3 for q in before[-FAR_WINDOW:])


def collision(group, key):
    """2問を続けて選んだとき、同じ key になる割合（直前の問題は除く）。"""
    n = len(group)
    return sum(c * (c - 1) for c in Counter(map(key, group)).values()) / (n * (n - 1))


def only_sums(p):
    return not any(D.real_product(x) for x in D.walk(easiest(p)[1]))


def small_top_up(p):
    """手札に、12以下のつくった数を足し引きして合わせるだけ（19＋10÷2 など。足し引きだけも含む）。"""
    node = easiest(p)[1]
    return node[0] == "+" and all(D.val(x)[0] <= 12 * D.val(x)[1] for x in D.children(node) if x[0] != "n")


def percent(group, test):
    return f"{sum(map(test, group)) / len(group):.0%}" if group else "—"


# ---- 製品と同じ順の付け方 ----
def seed(p):
    return ".".join(map(str, p))


def seeded_random(text):
    """frontend/src/games/problem-seed.ts の createProblemSeededRandom と同じ。"""
    mask = 0xFFFFFFFF
    state = 0x811C9DC5
    for char in text:
        state = (state ^ ord(char)) * 0x01000193 & mask

    def draw():
        nonlocal state
        state = state + 0x6D2B79F5 & mask
        value = state
        value = (value ^ value >> 15) * (value | 1) & mask
        value ^= value + ((value ^ value >> 7) * (value | 61) & mask) & mask
        return ((value ^ value >> 14) & mask) / 2**32

    return draw


def shuffled(group):
    """数の小さい順に並べてから、shuffleProblemValues と同じ手順で混ぜる。"""
    result, draw = sorted(group), seeded_random(SHUFFLE_SEED)
    for i in range(len(result) - 1, 0, -1):
        j = math.floor(draw() * (i + 1))
        result[i], result[j] = result[j], result[i]
    return result


def one_per_look(group):
    """打ち消す数だけが違う問題（5×5−9÷9 と 5×5−10÷10 など）を1つだけ残す。"""
    kept = {}
    for p in shuffled(group):
        kept.setdefault(D.fingerprint(easiest(p)), p)
    return list(kept.values())


def spread(group, count):
    """式の形と最後の計算の種類を1問ずつ巡って count 問を選ぶ。"""
    queues = {}
    for p in shuffled(group):
        queues.setdefault(kind(p), []).append(p)
    chosen, turn = [], 0
    while len(chosen) < min(count, len(group)):
        for queue in queues.values():
            if turn < len(queue) and len(chosen) < count:
                chosen.append(queue[turn])
        turn += 1
    return chosen


def mix(group):
    """混ぜた順に見て、直前の問題と似ていない最初の問題を次に置く。無ければ、似る理由が最も少ないもの。
    最後の計算が偏った残りを最後に固めないよう、残りが多すぎる種類は先に置く。"""
    rest, result = shuffled(group), []
    while rest:
        name, most = Counter(map(last_step, rest)).most_common(1)[0]
        clear = [p for p in rest if not clashes(p, result)]
        if most * (WINDOW + 1) >= len(rest):
            clear = [p for p in clear if last_step(p) == name] or clear
        choice = clear[0] if clear else min(rest, key=lambda p: clashes(p, result))
        rest.remove(choice)
        result.append(choice)
    return result


def recommended():
    groups = level_groups(13)
    pool = {level: one_per_look(groups[level]) for level in LEVELS}
    pool[1] = spread(pool[1], L1_COUNT)
    return {level: mix(pool[level]) for level in LEVELS}


# ---- 問題 ID（frontend/src/games/problem-id.ts の createProblemId と同じ） ----
def problem_id(p):
    text = json.dumps({"conditions": {}, "generatorVersion": "1", "seed": seed(p)}, separators=(",", ":"))
    mask = 0xFFFFFFFF
    one, two = 0xDEADBEEF, 0x41C6CE57
    for char in text:
        one = (one ^ ord(char)) * 2654435761 & mask
        two = (two ^ ord(char)) * 1597334677 & mask
    one = (one ^ one >> 16) * 2246822507 & mask
    one ^= (two ^ two >> 13) * 3266489909 & mask
    two = (two ^ two >> 16) * 2246822507 & mask
    two ^= (one ^ one >> 13) * 3266489909 & mask
    digits = "0123456789abcdefghijklmnopqrstuv"

    def lane(value):
        value >>= 7
        return "".join(digits[value >> shift & 31] for shift in (20, 15, 10, 5, 0))

    return lane(two) + lane(one)


# ---- サブコマンド ----
def cmd_check(_):
    data = json.loads((HERE / "make-24_difficulty.expected.json").read_text(encoding="utf-8"))
    rows = {tuple(r[:4]): r[7] for r in data["problems"]}
    print("食い違い", sum(D.analyse(p)["level"] != level for p, level in rows.items()), "/", len(rows))
    print("件数", {level: len(g) for level, g in level_groups(13).items()})


def cmd_styles(_):
    for top in (10, 13, 15, 20):
        print(f"\n1〜{top}")
        for level, group in level_groups(top).items():
            print(f"  L{level} {len(group)}問",
                  "打ち消す数だけ違う問題を除くと", len(one_per_look(group)),
                  "| 式の形", len(set(map(frame, group))), "種",
                  "| 続けて同じ最後の計算", f"{collision(group, last_step):.0%}",
                  "| 足し引きだけ", percent(group, only_sums),
                  "| 小さい数を足して合わせるだけ", percent(group, small_top_up),
                  "| 重い暗算", percent(group, lambda p: D.heavy(easiest(p))),
                  "| 重い暗算を除くと", sum(not D.heavy(easiest(p)) for p in group),
                  "| 段5", percent(group, lambda p: D.analyse(p)["form"] == 5),
                  "| 14以上を含む", percent(group, lambda p: p[3] > 13))


def think_seconds(human):
    """14以上を含む問題は記録が無いので、同じ形の段・同じ入口の問題の平均を当てる。"""
    def band(p):
        info = D.analyse(p)
        return info["form"], D.is_narrow(info["form"], info["misses"])

    bands = {}
    for p in every(13):
        bands.setdefault(band(p), []).append(human[p][0])
    return lambda p: human[p][0] if p in human else statistics.mean(bands[band(p)])


def plans():
    narrow, middle, wide = level_groups(13), level_groups(15), level_groups(20)

    def cut(groups, counts):
        return {level: spread(one_per_look(groups[level]), count) for level, count in zip(LEVELS, counts)}

    top = 10**6
    light = {level: [p for p in g if p[3] <= 13 or not D.heavy(easiest(p))] for level, g in middle.items()}
    return {
        "A 1〜13・全レベル同じ（52）": cut(narrow, (52,) * 5),
        "B 1〜13・全部（似た問題だけ除く）": cut(narrow, (top,) * 5),
        "C 1〜13・L1 だけ 300 に絞る": cut(narrow, (L1_COUNT, top, top, top, top)),
        "D 1〜15・全レベル同じ（150）": cut(middle, (150,) * 5),
        "E 1〜15・L1 300、ほかは全部（増える分の重い暗算は除く）": cut(light, (L1_COUNT, top, top, top, top)),
        "F L5 だけ 1〜15": cut({**narrow, 5: middle[5]}, (L1_COUNT, top, top, top, top)),
        "G L5 だけ 1〜20": cut({**narrow, 5: wide[5]}, (L1_COUNT, top, top, top, 500)),
        "H 1〜20・全レベル同じ（500）": cut(wide, (500,) * 5),
    }


def cmd_days(args):
    human = D.human_times(args[0])
    think = think_seconds(human)
    print(f"1問 = 人の時間 × 係数 ＋ 押す {PRESS_SECONDS}秒 ＋ 次へ {NEXT_SECONDS}秒。1日 {DAILY_MINUTES}分。同じ問題には当たらないとする")
    for name, pool in plans().items():
        print(f"\n{name}  件数 {[len(pool[level]) for level in LEVELS]} 計 {sum(map(len, pool.values()))}")
        for pace in PACES:
            hours = [sum(think(p) * pace + PRESS_SECONDS + NEXT_SECONDS for p in pool[level]) / 3600 for level in LEVELS]
            print(f"  係数{pace}: 時間", [round(h, 1) for h in hours], "計", round(sum(hours), 1),
                  "| 日数", [round(h * 60 / DAILY_MINUTES) for h in hours], "計", round(sum(hours) * 60 / DAILY_MINUTES))
        print("  1日10問なら", [math.ceil(len(pool[level]) / 10) for level in LEVELS], "日、1日3問なら", [math.ceil(len(pool[level]) / 3) for level in LEVELS], "日")
        print("  14以上を含む割合", [percent(pool[level], lambda p: p[3] > 13) for level in LEVELS],
              "重い暗算", [percent(pool[level], lambda p: D.heavy(easiest(p))) for level in LEVELS])


def cmd_draw(_):
    print("件数 | 10 / 20 / 50 / 100回遊んだ後、次の1問が初めての割合 | 9割を切るまでの回数 | 全部に当たるまでの回数の平均（未挑戦に絞れば件数と同じ回数）")
    for n in (52, 67, 187, 195, 300, 500):
        fresh = [f"{(1 - 1 / n) ** m:.0%}" for m in (10, 20, 50, 100)]
        print(n, "|", " / ".join(fresh), "|", math.ceil(math.log(0.9) / math.log(1 - 1 / n)), "|", round(n * sum(1 / k for k in range(1, n + 1))))
    print("直前の問題を避ける分は入れていない")


def cmd_pick(args):
    human = D.human_times(args[0]) if args else None
    group = level_groups(13)[1]
    unique = one_per_look(group)
    print("L1", len(group), "打ち消す数だけ違う問題を除く", len(unique), "式の形と最後の計算の種類", len(set(map(kind, unique))))
    print("最後の計算", Counter(map(last_step, unique)).most_common(8))
    for name, pick in (("全部から（混ぜた順の先頭）", lambda n: shuffled(group)[:n]), ("似た問題を除いてから（混ぜた順の先頭）", lambda n: shuffled(unique)[:n]), ("似た問題を除き、種類を巡る", lambda n: spread(unique, n))):
        print(name)
        for n in (200, 300, 400, 500, len(unique)):
            chosen = pick(n)
            looks = Counter(D.fingerprint(easiest(p)) for p in chosen)
            line = [f"  {n}問", "打ち消す数だけ違う組に入る", sum(c for c in looks.values() if c > 1),
                    "| 続けて同じ種類", f"{collision(chosen, kind):.1%}", "同じ最後の計算", f"{collision(chosen, last_step):.1%}",
                    "| いちばん多い種類", Counter(map(kind, chosen)).most_common(1)[0][1],
                    "| 足し引きだけ", percent(chosen, only_sums), "| 何もしない札", percent(chosen, lambda p: bool(easiest(p)[2]))]
            if human:
                line += ["| 人の時間(中央・90%点)", D.quantiles([human[p][0] for p in chosen], (0.5, 0.9))]
            print(*line)


def cmd_first(args):
    human = D.human_times(args[0]) if args else None
    show_first(human)


def show_first(human):
    """L1 の一言に合うか。3×8 の形・足し引きだけ・掛けた数に足し引き、に分ける。"""
    def group_of(p):
        way = easiest(p)
        if only_sums(p):
            if way[1][2]:
                return "足し引きだけ（引き算あり）"
            return "3枚を足すと24で、残りの1を掛けて消す" if way[2] else "足し引きだけ（n÷n の1を足す）"
        return "3×8・4×6・2×12 の形" if last_step(p) in ("3×8", "4×6", "2×12") else "掛けた数に足し引き"

    for name, group in (("分類の L1", level_groups(13)[1]), ("問題集の L1", recommended()[1])):
        kinds = {}
        for p in group:
            kinds.setdefault(group_of(p), []).append(p)
        print(name, len(group), "問、4つを全部足すと24", sum(sum(p) == 24 for p in group))
        for kind_name, part in sorted(kinds.items(), key=lambda item: -len(item[1])):
            print(f"  {kind_name} {len(part)}問（{len(part) / len(group):.0%}）", f"人の時間の中央 {statistics.median(human[p][0] for p in part):.1f}秒" if human else "", "例", [f"{seed(p)} {D.show_way(easiest(p))}" for p in part[:5]])
        only = [p for p in group if only_sums(p) and all(not any(D.real_product(x) for x in D.walk(w[1])) for w in D.ways(p))]
        print("  作り方の全部が足し引きだけ", len(only), f"（{len(only) / len(group):.0%}）")


def cmd_order(_):
    pool = recommended()
    for level in LEVELS:
        group = pool[level]
        ways = {
            "数の小さい順": sorted(group),
            "やさしい順（形の段・外す回数）": sorted(group, key=lambda p: (D.analyse(p)["form"], D.analyse(p)["misses"], p)),
            "混ぜるだけ": shuffled(group),
            "混ぜて、直前と似せない": group,
        }
        print(f"L{level} {len(group)}問")
        for name, order in ways.items():
            n = len(order)
            print(f"  {name}: 直前{WINDOW}問のどれかと最後の計算が同じ",
                  f"{sum(any(last_step(p) == last_step(q) for q in order[max(0, i - WINDOW):i]) for i, p in enumerate(order)) / n:.0%}",
                  f"直前{FAR_WINDOW}問のどれかと3つの数が同じ",
                  f"{sum(any(shared(p, q) >= 3 for q in order[max(0, i - FAR_WINDOW):i]) for i, p in enumerate(order)) / n:.0%}",
                  "| 番号との順位相関 形の段", round(D.spearman(list(range(n)), [D.analyse(p)["form"] for p in order]), 2),
                  "外す回数", round(D.spearman(list(range(n)), [D.analyse(p)["misses"] for p in order]), 2))


def pool_json(pool, row):
    lines = []
    for level in LEVELS:
        lines.append(f'    "{level}": [\n' + ",\n".join("      " + json.dumps(row(p), separators=(",", ":")) for p in pool[level]) + "\n    ]")
    return ('{\n  "generatorVersion": "1",\n  "levels": {\n' + ",\n".join(lines) + "\n  }\n}\n").encode()


def cmd_size(_):
    shapes = {
        "数の組だけ": seed,
        "数の組＋形の段・届く最初の計算・選べる最初の計算": lambda p: [seed(p), D.analyse(p)["form"], D.analyse(p)["good"], D.analyse(p)["total"]],
        "さらに作り方の例": lambda p: [seed(p), D.analyse(p)["form"], D.analyse(p)["good"], D.analyse(p)["total"], D.show_way(easiest(p))],
    }
    for name, pool in plans().items():
        print(name, sum(map(len, pool.values())), "問")
        for shape, row in shapes.items():
            raw = pool_json(pool, row)
            print(f"  {shape}: {len(raw):,} B、gzip {len(gzip.compress(raw, 9, mtime=0)):,} B")
    for top in (13, 20):
        ids = [problem_id(p) for p in every(top)]
        print(f"1〜{top} の問題 ID の重なり", len(ids) - len(set(ids)), "/", len(ids))
    print("ID の例", {seed(p): problem_id(p) for p in ((1, 3, 4, 6), (3, 3, 8, 8))})


def cmd_expected(_):
    pool = recommended()
    output = {
        "version": 3,
        "about": "推奨する問題集（使う数 1〜13）。並びは問題集の並び。分類は make-24_difficulty.expected.json と同じ",
        "randomness": f"createProblemSeededRandom({SHUFFLE_SEED!r}) と shuffleProblemValues",
        "l1Count": L1_COUNT,
        "orderWindow": {"lastStep": WINDOW, "threeSharedNumbers": FAR_WINDOW},
        "counts": {str(level): len(pool[level]) for level in LEVELS},
        "sampleProblemIds": {seed(pool[level][0]): problem_id(pool[level][0]) for level in LEVELS},
    }
    head = json.dumps(output, ensure_ascii=False, indent=1)[:-2]
    body = ",\n".join(f'  "{level}": ' + json.dumps([seed(p) for p in pool[level]], separators=(",", ":")) for level in LEVELS)
    text = head + ',\n "levels": {\n' + body + "\n }\n}\n"
    json.loads(text)
    (HERE / "make-24_supply.expected.json").write_text(text, encoding="utf-8")
    print(output["counts"], sum(output["counts"].values()))


if __name__ == "__main__":
    globals()["cmd_" + sys.argv[1]](sys.argv[2:])
