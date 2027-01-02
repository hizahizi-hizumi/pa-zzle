"""問題供給の調査。件数の案を比べ、答えの字と熟語の使い回し、並び、大きさを測る。標準ライブラリだけで動く。

使い方: python3 wado_kaichin_supply.py <サブコマンド>
- judged   2人目の判定（wado_kaichin_supply_words.tsv）の集計と、割れた語を除いた後に残る候補の数
- limits   使い回しの決まりごとに、置ける数
- spare    語をさらに外しても、推奨の件数がそろうか
- counts   件数の案ごとに、置けるか・全部集める日数・大きさ
- draw     ランダム出題で、次の1問が初めてである割合
- order    推奨の案の、並べ方の比較
- pool     推奨の案の問題集を表示する

レベルの分け方は wado_kaichin_difficulty.py をそのまま使う。
候補の数え上げ（約35秒）は、一時ディレクトリに保存して次から使う。
"""
import collections
import gzip
import hashlib
import itertools
import json
import random
import sys
import tempfile
import time
from pathlib import Path

import wado_kaichin_difficulty as D

SEED = 1350
HERE = Path(__file__).resolve().parent
LEVELS = (1, 2, 3, 4, 5)
KEEP = 400  # 答えの字とレベルの組ごとに、無作為に残す候補の数
PICK = (240, 180, 140, 110, 90)
PLANS = {
    "A 全レベル100": (100,) * 5,
    "B 全レベル150": (150,) * 5,
    "C 全レベル200": (200,) * 5,
    "D 推奨": PICK,
    "E 1を減らし5を増やす": (200, 200, 150, 120, 100),
    "F 1と2を増やす": (250, 200, 150, 120, 80),
    "G 上限まで": (250, 200, 150, 120, 100),
    "H ほかのゲームに近い数": (500, 500, 500, 300, 150),
}
# 使い回しの決まり。緩い順
REUSE = {
    "again": "同じ熟語は1レベルで1回",
    "pair": "同じ漢字と同じ答えの組は全体で1回",
    "level": "上の2つの両方",
    "game": "同じ熟語は全体で1回",
}


def second_reader():
    rows = (HERE / "wado_kaichin_supply_words.tsv").read_text(encoding="utf-8").splitlines()[1:]
    return {w: (j, why) for w, _, j, why in (r.split("\t") for r in rows)}


def words(p):
    c, left, right = p
    return [k + c for k in left] + [c + k for k in right]


def candidates():
    """レベルと答えの字ごとの候補。2人とも残した語だけで作れる問題。"""
    usable = {w for w, (j, _) in second_reader().items() if j == "o"}
    source = b"".join((HERE / n).read_bytes() for n in (
        "wado_kaichin_supply_words.tsv", "wado_kaichin_common_words.tsv", "wado_kaichin_accepted_words.txt", "wado_kaichin_difficulty.py", Path(__file__).name))
    cache = Path(tempfile.gettempdir()) / f"wado_kaichin_supply_{hashlib.sha256(source).hexdigest()[:16]}.json"
    if not cache.exists():
        found, rng = {lv: {} for lv in LEVELS}, random.Random(SEED)
        for c in D.CENTERS:
            left = [k for k in sorted(D.BEFORE_O[c]) if k + c in usable]
            right = [k for k in sorted(D.AFTER_O[c]) if c + k in usable]
            by = collections.defaultdict(list)
            for a in itertools.combinations(left, 2):
                for b in itertools.combinations(right, 2):
                    p = (c, a, b)
                    if len(set(a + b)) == 4 and D.unique(p):
                        lv = D.adopted(D.analyze(p))
                        if lv:
                            by[lv].append(p)
            for lv, x in by.items():
                found[lv][c] = [len(x), rng.sample(x, min(KEEP, len(x)))]
        cache.write_text(json.dumps(found, ensure_ascii=False), encoding="utf-8")
    raw = json.loads(cache.read_text(encoding="utf-8"))
    total = {lv: sum(n for n, _ in raw[str(lv)].values()) for lv in LEVELS}
    return {lv: {c: [(c, tuple(a), tuple(b)) for _, a, b in x] for c, (_, x) in raw[str(lv)].items()} for lv in LEVELS}, total


def keys(p, lv, reuse):
    """同じ鍵を持つ問題は一緒に置けない。決まりの意味は REUSE。"""
    if reuse == "game":
        return words(p)
    pair, level = [(w, p[0]) for w in words(p)], [(lv, w) for w in words(p)]
    return {"again": level, "pair": pair, "level": pair + level}[reuse]


def place(cand, targets, answers, reuse, seed=SEED, steps=150000):
    """置けた問題。足りないレベルに、ぶつかりの少ない候補を入れる。ぶつかる問題が1つだけで、そのレベルが
    入れるレベルより足りていれば入れ替える（2%は足りていなくても入れ替える）。置ける数の下限で、最大ではない。"""
    rng = random.Random(seed)
    chars = {lv: sorted(cand[lv]) for lv in LEVELS}
    held, owner, mine = {}, {}, collections.defaultdict(list)
    size, serial = collections.Counter(), 0
    fill = lambda lv: size[lv] / targets[lv - 1]
    best = (-1, None)
    for _ in range(steps):
        short = [lv for lv in LEVELS if size[lv] < targets[lv - 1]]
        if not short:
            break
        lv = rng.choice(short)
        c = rng.choice(chars[lv])
        full = mine[lv, c] if len(mine[lv, c]) >= answers[lv - 1] else []
        pick = None
        for _ in range(6):
            p = rng.choice(cand[lv][c])
            clash = {owner[k] for k in keys(p, lv, reuse) if k in owner}
            if full and not clash & set(full):
                clash.add(rng.choice(full))
            if pick is None or len(clash) < len(pick[1]):
                pick = (p, clash)
            if not clash:
                break
        p, clash = pick
        if len(clash) > 1 or any(fill(held[i][0]) < fill(lv) and rng.random() > 0.02 for i in clash):
            continue
        for i in clash:
            v, q = held.pop(i)
            size[v] -= 1
            mine[v, q[0]].remove(i)
            for k in keys(q, v, reuse):
                del owner[k]
        serial += 1
        held[serial] = (lv, p)
        size[lv] += 1
        mine[lv, c].append(serial)
        for k in keys(p, lv, reuse):
            owner[k] = serial
        if len(held) > best[0]:
            best = (len(held), list(held.values()))
    return {lv: [p for v, p in best[1] if v == lv] for lv in LEVELS}


# ---- 並び ----

APART = {"answer": 50, "clue": 5}


def near(a, b, distance):
    """近くに置かない組か。同じ答えは50問、見えている漢字が同じ・片方の答えがもう片方に見えている、は5問離す。"""
    if a[0] == b[0]:
        return distance <= APART["answer"]
    return distance <= APART["clue"] and bool(set(a[1] + a[2]) & set(b[1] + b[2]) or a[0] in b[1] + b[2] or b[0] in a[1] + a[2])


def clashes(row):
    return sum(near(row[i], row[j], j - i) for i in range(len(row)) for j in range(i + 1, min(len(row), i + 51)))


def arrange(row, seed=SEED):
    """混ぜた後、ぶつかる組が減る入れ替えだけを続ける。"""
    rng = random.Random(seed)
    row = sorted(row)
    rng.shuffle(row)

    def cost(i):
        return sum(near(row[i], row[j], abs(i - j)) for j in range(max(0, i - 50), min(len(row), i + 51)) if j != i)

    for _ in range(200):
        bad = [i for i in range(len(row)) if cost(i)]
        if not bad:
            break
        for i in bad:
            for j in rng.sample(range(len(row)), 30):
                before = cost(i) + cost(j)
                row[i], row[j] = row[j], row[i]
                if cost(i) + cost(j) < before:
                    break
                row[i], row[j] = row[j], row[i]
    return row


# ---- 時間と大きさ ----

def seconds(p, each):
    """1問の秒数（仮定）。思い浮かべる字の数は難易度の模型の中央。入れるのに 5.2回×0.75秒、次へ移るのに5秒。"""
    return D.play(p)[1] * each + 5.2 * 0.75 + 5


def size(pool):
    rows = {lv: [[p[0], "".join(p[1] + p[2])] for p in x] for lv, x in pool.items()}
    raw = json.dumps({"generatorVersion": "1", "levels": rows}, ensure_ascii=False, separators=(",", ":")).encode()
    return len(raw), len(gzip.compress(raw, mtime=0))


# ---- サブコマンド ----

def judged():
    rows = second_reader()
    print("読んだ語", len(rows), collections.Counter(j for j, _ in rows.values()))
    for kind in "udkng":
        part = [w for w, (j, _) in rows.items() if j == kind]
        print(kind, rows[part[0]][1], len(part), " ".join(part))
    cand, total = candidates()
    print("残る候補", total, "答えの字", {lv: len(x) for lv, x in cand.items()})


def limits():
    cand, _ = candidates()
    usable = {w for w, (j, _) in second_reader().items() if j == "o"}
    half = [min(sum(k + c in usable for k in D.BEFORE_O[c]) // 2, sum(c + k in usable for k in D.AFTER_O[c]) // 2) for c in D.CENTERS]
    print("pair で置ける数の上限（計算）: 同じ答えを全体で5問まで", sum(min(5, n) for n in half), "限りなし", sum(half))
    for reuse, text in REUSE.items():
        for plan in (PICK, (200,) * 5):
            for m in (1, 2):
                got = place(cand, plan, (m,) * 5, reuse)
                pair = collections.Counter((w, p[0]) for x in got.values() for p in x for w in words(p))
                print(text, plan, f"同じ答えは1レベルに{m}問まで", [len(x) for x in got.values()], "2回以上出る漢字と答えの組", sum(v > 1 for v in pair.values()))
    for lv in LEVELS:
        row = []
        for m in (1, 2, 3):
            only = [0.001] * 5
            only[lv - 1] = 600
            row.append(len(place(cand, only, (m,) * 5, "level")[lv]))
        print(f"L{lv} だけを置くとき（同じ答え1・2・3問まで）", row)


def spare():
    """2人の後にさらに語を無作為に外したとき、推奨の件数に足りない問題の数（3通り）"""
    cand, _ = candidates()
    good = [w for w, (j, _) in second_reader().items() if j == "o"]
    for rate in (0.01, 0.02, 0.03, 0.06, 0.1):
        for answers in ((1,) * 5, (2, 1, 1, 1, 1)):
            row = []
            for s in range(3):
                bad = set(random.Random(s).sample(good, int(len(good) * rate)))
                left = {lv: {c: y for c, x in cand[lv].items() if (y := [p for p in x if not bad & set(words(p))])} for lv in LEVELS}
                row.append(sum(PICK) - sum(len(x) for x in place(left, PICK, answers, "level").values()))
            print(f"{rate:.0%}（{int(len(good) * rate)}語）を外す", "同じ答え", answers, "足りない", row)


def counts():
    cand, _ = candidates()
    for name, plan in PLANS.items():
        for answers in ((1,) * 5, (2, 1, 1, 1, 1), (2,) * 5):
            t = time.time()
            got = place(cand, plan, answers, "level")
            full = all(len(got[lv]) == plan[lv - 1] for lv in LEVELS)
            print(name, plan, sum(plan), "同じ答え", answers, "置けた" if full else "足りない", [len(x) for x in got.values()], f"{time.time() - t:.1f}秒")
            if full:
                break
        # 足りない案も、置けた問題の平均の時間で、案の件数の日数を出す
        for each in (1.5, 3):
            days = [sum(seconds(p, each) for p in got[lv]) / len(got[lv]) * plan[lv - 1] / 600 for lv in LEVELS]
            print(f"   1字{each}秒: 1日10分での日数", " ".join(f"{d:.1f}" for d in days), f"計 {sum(days):.0f}", end="")
            print("  1問の秒数", " ".join(f"{d * 600 / n:.0f}" for d, n in zip(days, plan)))
        print("   大きさ（置けた分。素・gzip）", size(got))


def draw():
    """全部の問題から均等に引く（直前の問題だけ除く）。"""
    for n in (90, 110, 140, 180, 240, 500):
        rng, fresh, again = random.Random(SEED), {20: 0, 50: 0, 100: 0}, 0
        for _ in range(4000):
            seen, last, repeat = set(), None, False
            for i in range(101):
                q = rng.choice([x for x in (rng.randrange(n), rng.randrange(n)) if x != last] or [(last or 0) - 1])
                if i in fresh:
                    fresh[i] += q not in seen
                if i < 20:
                    repeat |= q in seen
                seen.add(q)
                last = q
            again += repeat
        print(n, "問: 20・50・100問の後の次の1問が初めて", *(f"{v / 4000:.0%}" for v in fresh.values()), "20問までに同じ問題が出る", f"{again / 4000:.0%}")


def chosen():
    cand, _ = candidates()
    got = place(cand, PICK, (1,) * 5, "level")
    return got, {lv: arrange(x, SEED + lv) for lv, x in got.items()}


def order():
    got, pool = chosen()
    print("置けた数", [len(x) for x in got.values()], "大きさ", size(pool))
    for lv in LEVELS:
        mixed = []
        for s in range(20):
            row = sorted(got[lv])
            random.Random(s).shuffle(row)
            mixed.append(clashes(row))
        steps = [D.play(p)[1] for p in pool[lv]]
        by_answer = clashes(sorted(got[lv]))
        by_step = clashes(sorted(got[lv], key=lambda p: (D.play(p)[1], p)))
        clue = collections.Counter(k for p in got[lv] for k in D.clues(p))
        print(f"L{lv} ぶつかる組: 字の順 {by_answer} 易しい順 {by_step} 混ぜるだけ {sum(mixed) / 20:.0f} 離す {clashes(pool[lv])}",
              f"番号と重さの順位相関 {D.spearman(list(range(len(steps))), steps):.2f}",
              "同じ漢字が同じ向きで出る最多", clue.most_common(1)[0][1], "答えの字", len({p[0] for p in got[lv]}))
    every = [(lv, p) for lv, x in pool.items() for p in x]
    answer = collections.Counter(p[0] for _, p in every)
    word = collections.Counter(w for _, p in every for w in words(p))
    print("全体の答えの字", len(answer), "同じ答えの最多", answer.most_common(5), "1〜6問", [sum(v == n for v in answer.values()) for n in range(1, 7)])
    print("熟語の種類", len(word), "2回出る熟語（別のレベルで、答えの字が逆）", sum(v == 2 for v in word.values()), "3回以上", sum(v > 2 for v in word.values()))


def pool():
    for lv, row in chosen()[1].items():
        print(f"L{lv}", " ".join(f"{p[1][0]}{p[1][1]}/{p[2][0]}{p[2][1]}={p[0]}" for p in row))


if __name__ == "__main__":
    globals()[sys.argv[1]]()
