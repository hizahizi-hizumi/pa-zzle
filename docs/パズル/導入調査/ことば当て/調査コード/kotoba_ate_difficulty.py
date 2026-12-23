"""ことば当ての難易度の調査。文字数・回数・レベルの分け方の案を比べ、採った案の期待値を書き出す。

使い方（標準ライブラリだけ。4並列。どれも約1〜2分）:
  python3 kotoba_ate_difficulty.py start              自由に始める場合の、文字数ごとの遊び心地
  python3 kotoba_ate_difficulty.py plans              レベルの分け方の案の比較（5文字）
  python3 kotoba_ate_difficulty.py state <文字数>     最初の1語を見せる場合の、かたまり・残る言葉・回数の関係
  python3 kotoba_ate_difficulty.py knobs              ほかのつまみの候補が効くか
  python3 kotoba_ate_difficulty.py checks             採った案の問題を小さく作り、検査の量を出す
  python3 kotoba_ate_difficulty.py sense              数え方・語彙の広さでレベルが変わる割合
  python3 kotoba_ate_difficulty.py supply             レベルごとに使える答えの数
  python3 kotoba_ate_difficulty.py expected           移植の期待値 kotoba_ate_difficulty.expected.json を書く

用語:
  人の語彙     頻度の値が t 以上の言葉。t は引数（既定 3.0）。答えの候補は活用しない言葉だけ、
               調べるための言葉には動詞・形容詞も使える
  残る言葉 n   最初の1語の色に合う、人の語彙の答えの候補の数
  かたまり T   残る言葉のうち、答えと同じ1か所だけが違う言葉の数（答えを含む。場所を変えて最大）
  保証の深さ   残る言葉のどれが答えでも、よく絞る人が当て終わる回数（最悪の場合）
"""
import array
import collections
import gzip
import itertools
import json
import random
import statistics as st
import sys
import time
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).parent
SEED = 20261222
TRIES = 6  # 採った案で、自分で入れられる回数

# 採った案のレベルごとの基準表: かたまり T の範囲、残る言葉 n の範囲
LEVELS = {1: ((1, 2), (4, 12)), 2: ((1, 2), (20, 60)), 3: ((4, 5), (20, 60)), 4: ((6, 7), (20, 80)), 5: ((8, 99), (20, 100))}


def load():
    lines = gzip.open(HERE / "kotoba_ate_vocabulary_full.tsv.gz", "rt", encoding="utf-8").read().splitlines()[1:]
    return [(r[0], int(r[1]), r[2], float(r[3])) for r in (line.split("\t") for line in lines)]


ROWS = load()


def judge(guess, answer):
    """色の判定。左から 緑2・黄1・灰0 の3進数。場所の合う字を先に除いてから、残りを答えにある数だけ黄にする"""
    marks, left = [0] * len(guess), {}
    for i, (g, a) in enumerate(zip(guess, answer)):
        if g == a:
            marks[i] = 2
        else:
            left[a] = left.get(a, 0) + 1
    for i, g in enumerate(guess):
        if marks[i] == 0 and left.get(g, 0):
            marks[i] = 1
            left[g] -= 1
    value = 0
    for m in marks:
        value = value * 3 + m
    return value


def digits(value, length):
    out = []
    for _ in range(length):
        out.append(value % 3)
        value //= 3
    return out[::-1]


def members(mask):
    out = []
    while mask:
        low = mask & -mask
        out.append(low.bit_length() - 1)
        mask ^= low
    return out


class People:
    """人が思い浮かべる言葉。先頭の count 個が答えの候補、残りは調べるためにだけ使う動詞・形容詞など"""

    def __init__(self, length, t, alpha=0.5, keep=1.0):
        known = [r for r in ROWS if r[1] == length and r[3] >= t and not set(r[0]) & set("ゔゎゐゑ")]
        plain = [r for r in known if r[2] not in ("動詞", "形容詞") and not set(r[0]) & set("をぢづ")]
        if keep < 1:  # 答えに向く言葉だけが残った一覧の代わり。外した言葉は調べるためにだけ使える
            rng = random.Random(SEED)
            plain = [r for r in plain if rng.random() < keep]
        inside = set(plain)
        rows = plain + [r for r in known if r not in inside]
        self.length, self.count = length, len(plain)
        self.words = [r[0] for r in rows]
        self.zipf = [r[3] for r in rows]
        self.index = {w: i for i, w in enumerate(self.words)}
        self.cum = list(itertools.accumulate(10 ** (alpha * (z - 3)) for z in self.zipf[: self.count]))
        self.weight = [10 ** (alpha * (z - 3)) for z in self.zipf[: self.count]]
        self.table = {}
        self.at = [collections.defaultdict(int) for _ in range(length)]
        self.has = collections.defaultdict(int)
        self.all = (1 << self.count) - 1
        for i, w in enumerate(self.words[: self.count]):
            for p, c in enumerate(w):
                self.at[p][c] |= 1 << i
            for c, k in collections.Counter(w).items():
                for j in range(1, k + 1):
                    self.has[c, j] |= 1 << i

    def row(self, g):
        r = self.table.get(g)
        if r is None:
            w = self.words[g]
            r = self.table[g] = array.array("H", (judge(w, a) for a in self.words[: self.count]))
        return r

    def filter(self, guess, value, green_only=False):
        mask, need, grey = self.all, {}, set()
        for p, (c, m) in enumerate(zip(guess, digits(value, self.length))):
            if m == 2:
                mask &= self.at[p].get(c, 0)
                need[c] = need.get(c, 0) + 1
            elif not green_only:
                mask &= ~self.at[p].get(c, 0)
                if m == 1:
                    need[c] = need.get(c, 0) + 1
                else:
                    grey.add(c)
        if green_only:
            return mask
        for c, k in need.items():
            mask &= self.has.get((c, k), 0)
        for c in grey:
            mask &= ~self.has.get((c, need.get(c, 0) + 1), 0)
        return mask

    def fill(self, pool):
        """色の判定の表を先に全部作る"""
        self.table = dict(enumerate(pool.map(self.row, range(len(self.words)), chunksize=50)))


def choose(people, mem, probe, rule="sq"):
    """よく絞る人の次の1語。同点は残る言葉、頻度の高い順。残る言葉が多いときは見比べる言葉を間引く"""
    n = len(mem)
    if n <= 2:
        return mem[0]
    best = None
    inside = mem if n <= 150 else mem[:: n // 100]
    outside = range(len(people.words)) if n <= 150 else range(0, len(people.words), 12)
    for kind, guesses in ((0, inside), (1, outside if probe else ())):
        if kind and best[0] <= (n - 1 if rule == "sq" else 1000 - n):
            break
        for g in guesses:
            row = people.row(g)
            sizes = collections.Counter([row[i] for i in mem])
            if rule == "sq":  # 次に残る言葉の数の見込み
                score = sum(v * v for v in sizes.values()) - (1 - kind)
            else:  # 最悪の場合に残る言葉の数
                score = max(sizes.values()) * 1000 - len(sizes)
            if best is None or score < best[0]:
                best = (score, kind, g)
    return best[2]


def tree(people, mem, probe, rule="sq", first=None):
    """よく絞る人が、残る言葉それぞれを何回目で当てるか"""
    out, queue = {}, [(mem, 1, first)]
    while queue:
        mem, depth, g = queue.pop()
        if g is None:
            if len(mem) == 1:
                out[mem[0]] = depth
                continue
            g = choose(people, mem, probe, rule)
        row, buckets = people.row(g), {}
        for i in mem:
            if i == g:
                out[i] = depth
            else:
                buckets.setdefault(row[i], []).append(i)
        queue.extend((b, depth + 1, None) for b in buckets.values())
    return out


def guarantee(people, mem):
    """調べる言葉も使って、どれが答えでも当て終わる回数。2つの選び方の小さい方（上からの見積もり）"""
    return min(max(tree(people, mem, True, r).values()) for r in ("sq", "max"))


def cluster(people, mem, answer):
    w = people.words[answer]
    return max(sum(people.words[i][:p] == w[:p] and people.words[i][p + 1:] == w[p + 1:] for i in mem) for p in range(people.length))


def families(people):
    count = collections.Counter(w[:p] + "*" + w[p + 1:] for w in people.words[: people.count] for p in range(people.length))
    return [max(count[w[:p] + "*" + w[p + 1:]] for p in range(people.length)) for w in people.words[: people.count]]


def naive(people, mask, answer, rng, green_only=False, even=False, log=None, cap=20):
    """色に合う言葉を、思い付いた順に入れるだけの人。当てた回数（cap まで）"""
    target = people.words[answer]
    for turn in range(1, cap + 1):
        if mask.bit_count() < 400:
            left = members(mask)
            g = rng.choices(left, None if even else [people.weight[i] for i in left])[0]
        else:
            g = None
            while g is None:
                i = rng.randrange(people.count) if even else rng.choices(range(people.count), cum_weights=people.cum)[0]
                g = i if mask >> i & 1 else None
        if g == answer:
            return turn
        value = judge(people.words[g], target)
        mask &= people.filter(people.words[g], value, green_only) & ~(1 << g)
        if log is not None:
            log.append((value, mask.bit_count()))
    return cap + 1


def level_of(t_size, n, table=LEVELS):
    for level, ((a, b), (c, d)) in table.items():
        if a <= t_size <= b and c <= n <= d:
            return level
    return None


def quant(values, ps=(0.1, 0.5, 0.9)):
    v = sorted(values)
    return "/".join(f"{v[int(p * (len(v) - 1))]:g}" for p in ps)


def ranks(v):
    order, out, i = sorted(range(len(v)), key=lambda k: v[k]), [0.0] * len(v), 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]:
            j += 1
        for k in range(i, j + 1):
            out[order[k]] = (i + j) / 2
        i = j + 1
    return out


def spearman(a, b):
    return st.correlation(ranks(a), ranks(b)) if len(set(a)) > 1 and len(set(b)) > 1 else float("nan")


def share(values, limit):
    values = list(values)
    return sum(v <= limit for v in values) / len(values) if values else float("nan")


def more(a, b):
    """a から1つ、b から1つ取ったとき、a の方が大きい割合（同じは半分）"""
    ca, cb = collections.Counter(a), collections.Counter(b)
    return sum(x * y * (1 if i > j else 0.5 if i == j else 0) for i, x in ca.items() for j, y in cb.items()) / len(a) / len(b)


PEOPLE = None


def ready(length, t=3.0, table=True, keep=1.0):
    global PEOPLE
    PEOPLE = People(length, t, keep=keep)
    if table:
        with Pool(4) as pool:
            PEOPLE.fill(pool)
    return PEOPLE


def run(job, items, chunk=8):
    with Pool(4) as pool:
        return pool.map(job, items, chunksize=chunk)


# --- start ---
def start_job(k):
    people, rng = PEOPLE, random.Random(SEED * 7 + k)
    answer = rng.randrange(people.count)
    plays = []
    for _ in range(16):
        log = []
        plays.append((naive(people, people.all, answer, rng, log=log), log))
    return plays


def cmd_start():
    global PEOPLE
    print("文字数 | 答えの候補 | 平均 | 6回以内 8回以内 | 1回目に色なし | 1・2・3回目の後に残る言葉の中央値 | 残る言葉が2〜30の番の数 | 運の割合")
    for length in (3, 4, 5, 6, 7):
        PEOPLE = People(length, 3.0)
        data = run(start_job, range(400))
        games = [g for q in data for g in q]
        turns = [g[0] for g in games]
        within, total = st.mean(st.pvariance([g[0] for g in q]) for q in data), st.pvariance(turns)
        left = [st.median(g[1][k][1] for g in games if len(g[1]) > k) for k in range(3)]
        print(length, "|", PEOPLE.count, "|", f"{st.mean(turns):.1f}", "|", f"{share(turns, 6):.0%} {share(turns, 8):.0%}", "|",
              f"{sum(bool(g[1]) and g[1][0][0] == 0 for g in games) / len(games):.0%}", "|", *[f"{x:g}" for x in left], "|",
              f"{st.mean(sum(2 <= x[1] <= 30 for x in g[1]) for g in games):.1f}", "|", f"{within / total:.0%}")


# --- 最初の語を見せる問題 ---
def make(people, answer, openers):
    mask = people.all
    for o in openers:
        mask &= people.filter(people.words[o], judge(people.words[o], people.words[answer]))
    return mask


def state_job(k, openers=1, top=150):
    people, rng = PEOPLE, random.Random(SEED + k)
    answer, *shown = rng.sample(range(people.count), openers + 1)
    mask = make(people, answer, shown)
    mem = members(mask)
    if not 3 <= len(mem) <= top:
        return None
    plain = tree(people, mem, False)
    probe = tree(people, mem, True)
    return dict(k=k, answer=answer, shown=shown, n=len(mem), t=cluster(people, mem, answer), plain=plain[answer], plain_max=max(plain.values()),
                probe=probe[answer], safe=min(max(probe.values()), max(tree(people, mem, True, "max").values())),
                naive=[naive(people, mask, answer, random.Random(k * 100 + j)) for j in range(20)],
                even=[naive(people, mask, answer, random.Random(k * 100 + j), even=True) for j in range(10)],
                green=[naive(people, mask, answer, random.Random(k * 100 + j), True) for j in range(20)])


def cmd_state(length):
    t0, people = time.time(), ready(length)
    size = {4: 4000, 5: 4000, 6: 3000}[length]
    data = [r for r in run(state_job, range(size)) if r]
    print(f"{length}文字 答えの候補 {people.count} 作った組 {size} 残る言葉が3〜150の組 {len(data)}")
    print("回数 | T | 組 | 必ず当てられる | n中央値 | 以下は必ず当てられる組: 思い付いた順 緑だけ 調べずに絞る人 調べて絞る人の回数")
    for tries in (5, 6, 7):
        for lo, hi in ((1, 2), (3, 3), (4, 5), (6, 6), (7, 8), (9, 9), (10, 12), (13, 99)):
            g = [r for r in data if lo <= r["t"] <= hi]
            h = [r for r in g if r["safe"] <= tries]
            if h:
                print(tries, "|", f"{lo}〜{hi}", "|", len(g), "|", f"{len(h) / len(g):.0%}", "|", st.median(r["n"] for r in h), "|",
                      f"{share((x for r in h for x in r['naive']), tries):.0%} {share((x for r in h for x in r['green']), tries):.0%}",
                      f"{share((r['plain'] for r in h), tries):.0%} {st.mean(r['probe'] for r in h):.1f}")
    print(f"{time.time() - t0:.0f}秒")


# --- plans ---
def free_tree_job(k):
    people, rng = PEOPLE, random.Random(SEED + k)
    first = rng.choices(range(people.count), cum_weights=people.cum)[0]
    everyone = list(range(people.count))
    return tree(people, everyone, False, first=first), tree(people, everyone, True, first=first)


def free_play_job(answer):
    rng = random.Random(SEED + answer)
    return [naive(PEOPLE, PEOPLE.all, answer, rng) for _ in range(12)]


def two_job(k):
    return state_job(k, 2)


def report_plan(name, levels, tries, note=""):
    """levels: レベル -> [(思い付いた順の回数の一覧, よく絞る人の最悪の回数)]"""
    flat = {lv: [x for r in rows for x in r[0]] for lv, rows in levels.items()}
    everything = [x for v in flat.values() for x in v]
    mean = st.mean(everything)
    between = sum(len(v) * (st.mean(v) - mean) ** 2 for v in flat.values()) / len(everything)
    per = {lv: quant([st.mean(r[0]) for r in rows]) for lv, rows in levels.items()}
    print(f"## {name}（{tries}回まで）{note}")
    for lv, rows in levels.items():
        print(f"  L{lv} 組 {len(rows)} 思い付いた順で当たる {share(flat[lv], tries):.0%} 平均 {st.mean(flat[lv]):.1f}回 問題ごとの平均の10/50/90% {per[lv]} "
              f"よく絞れば必ず当たる {sum(r[1] <= tries for r in rows) / len(rows):.0%}")
    lv = sorted(flat)
    print("  隣の上のレベルの方が回数が掛かる割合", *[f"{more(flat[b], flat[a]):.0%}" for a, b in zip(lv, lv[1:])],
          f"| 回数のばらつきのうちレベルで決まる割合 {between / st.pvariance(everything):.0%}")


def cmd_plans():
    t0, people = time.time(), ready(5)
    fam = families(people)
    trees = run(free_tree_job, range(8), 1)
    plays = dict(zip(range(people.count), run(free_play_job, range(people.count), 40)))
    worst = [max(t[1][i] for t in trees) for i in range(people.count)]
    plain = [st.mean(t[0][i] for t in trees) for i in range(people.count)]
    rarity = collections.Counter(c for w in people.words[: people.count] for c in set(w))
    rare = [st.mean(rarity[c] for c in set(w)) for w in people.words[: people.count]]
    half = [[st.mean(t[0][i] for t in part) for i in range(people.count)] for part in (trees[:4], trees[4:])]
    band = lambda x, edges: 1 + sum(x >= e for e in edges)

    def group(key):
        out = collections.defaultdict(list)
        for i in range(people.count):
            lv = key(i)
            if lv:
                out[lv].append((plays[i], worst[i]))
        return dict(sorted(out.items()))

    print(f"{time.time() - t0:.0f}秒")
    report_plan("A 似た言葉の多さだけ・自由に始める", group(lambda i: {1: 1, 2: 2, 3: 2, 4: 3, 5: 3, 6: 4, 7: 4}.get(fam[i], 5)), 8)
    edges = (4, 4.75, 5.5, 7)
    report_plan("B よく絞る人の平均の回数・自由に始める", group(lambda i: band(plain[i], edges)), 8)
    moved = sum(band(half[0][i], edges) != band(half[1][i], edges) for i in range(people.count)) / people.count
    print(f"  始めの言葉を取り替えるとレベルが変わる答え {moved:.0%}")
    middle = st.median(rare)
    def with_rarity(i):
        big = {1: 0, 2: 0, 3: 0, 4: 1, 5: 1, 6: 2, 7: 2}.get(fam[i], 3)
        return (1 if rare[i] >= middle else 2) if big == 0 else big + 2
    report_plan("C 似た言葉の多さと文字の珍しさ・自由に始める", group(with_rarity), 8)
    print("  文字の珍しさの向き: L1 はよくある文字、L2 は珍しい文字")
    def shown(rows, table=LEVELS):
        out = collections.defaultdict(list)
        for r in rows:
            lv = r and level_of(r["t"], r["n"], table)
            if lv:
                out[lv].append((r["naive"], r["safe"], r))
        return dict(sorted(out.items()))
    drawn = run(state_job, range(3600))
    one = shown(drawn)
    only_t = {1: ((1, 1), (3, 150)), 2: ((2, 3), (3, 150)), 3: ((4, 5), (3, 150)), 4: ((6, 7), (3, 150)), 5: ((8, 99), (3, 150))}
    one_t = shown(drawn, only_t)
    two = shown(run(two_job, range(2400)))
    report_plan("D 最初の1語を見せ、かたまり T と残る言葉 n で分ける", {k: [r[:2] for r in v] for k, v in one.items()}, 6)
    report_plan("D' さらに、必ず当てられる組だけにする（採った案）", {k: [r[:2] for r in v if r[1] <= 6] for k, v in one.items()}, 6)
    report_plan("E 最初の1語を見せ、T だけで分ける", {k: [r[:2] for r in v] for k, v in one_t.items()}, 6)
    report_plan("F 最初の2語を見せ、T と n で分ける", {k: [r[:2] for r in v if r[1] <= 5] for k, v in two.items()}, 5, " 必ず当てられる組だけ")
    print(f"{time.time() - t0:.0f}秒")


# --- 採った案の小さい生成 ---
def adopted(k, people=None, answers=None):
    """seed k の組を1つ作って分類する。採らない組は理由を返す"""
    people = people or PEOPLE
    rng = random.Random(SEED + k)
    answer, opener = rng.sample(range(people.count), 2)
    mask = make(people, answer, [opener])
    n = mask.bit_count()
    if n > 100 or n < 4:
        return dict(k=k, answer=answer, opener=opener, n=n, t=None, level=None, state="範囲外")
    mem = members(mask)
    t = cluster(people, mem, answer)
    level = level_of(t, n)
    if not level:
        return dict(k=k, answer=answer, opener=opener, n=n, t=t, level=None, state="範囲外")
    safe = guarantee(people, mem)
    return dict(k=k, answer=answer, opener=opener, n=n, t=t, safe=safe, level=level if safe <= TRIES else None, state="採る" if safe <= TRIES else "保証なし")


def adopted_job(k):
    return adopted(k)


def full_job(k):
    r = adopted(k)
    return {**state_job(k, 1, 100), **r} if r["level"] else r


def cmd_checks():
    t0, people = time.time(), ready(5)
    size = 8000
    data = run(full_job, range(size))
    print(collections.Counter(r["state"] for r in data), "作った組", size)
    print("L | 組 | T | n | 保証の深さ | 思い付いた順: 6回以内 平均 | どれも同じ重さで選ぶ | 緑だけ | 調べずに絞る人 | 調べて絞る人 6回以内 平均 最大 | 調べないと必ずは当てられない組 | 色の付いた文字 | 答えの頻度の値")
    levels = {lv: [r for r in data if r["level"] == lv] for lv in LEVELS}
    for lv, g in levels.items():
        lit = [sum(m > 0 for m in digits(judge(people.words[r["opener"]], people.words[r["answer"]]), 5)) for r in g]
        flat = lambda key: [x for r in g for x in r[key]]
        print(lv, "|", len(g), "|", quant([r["t"] for r in g], (0, .1, .5, .9, 1)), "|", quant([r["n"] for r in g], (0, .1, .5, .9, 1)), "|", quant([r["safe"] for r in g]), "|",
              f"{share(flat('naive'), 6):.0%} {st.mean(flat('naive')):.1f} | {share(flat('even'), 6):.0%} | {share(flat('green'), 6):.0%} | {share([r['plain'] for r in g], 6):.0%} |",
              f"{share([r['probe'] for r in g], 6):.0%} {st.mean(r['probe'] for r in g):.1f} {max(r['probe'] for r in g)} | {sum(r['plain_max'] > 6 for r in g) / len(g):.0%} |",
              quant(lit), "|", quant([people.zipf[r["answer"]] for r in g]))
    print("隣の上のレベルの方が回数が掛かる割合", *[f"{more([x for r in levels[b + 1] for x in r['naive']], [x for r in levels[b] for x in r['naive']]):.0%}" for b in range(1, 5)])
    kept = [r for r in data if r["level"]]
    print("T と n の順位相関", f"{spearman([r['t'] for r in kept], [r['n'] for r in kept]):.2f}", "/ レベル2以上だけ",
          f"{spearman([r['t'] for r in kept if r['level'] > 1], [r['n'] for r in kept if r['level'] > 1]):.2f}")
    print("調べて絞る人の回数と T の順位相関（レベルごと）", *[f"L{lv} {spearman([r['t'] for r in g], [r['probe'] for r in g]):.2f}" for lv, g in levels.items()])
    for lv, g in levels.items():
        g = sorted(g, key=lambda r: (r["t"], r["n"]))
        pick = [g[0], g[len(g) // 2], g[-1]]
        print(f"L{lv} 弱い・中ほど・強い", *[f"seed {r['k']} {people.words[r['opener']]}→{people.words[r['answer']]} T{r['t']} n{r['n']} 保証{r['safe']}" for r in pick])
    print(f"{time.time() - t0:.0f}秒")


# --- knobs ---
def cmd_knobs():
    t0, people = time.time(), ready(5)
    data = [r for r in run(state_job, range(5000)) if r]
    rarity = collections.Counter(c for w in people.words[: people.count] for c in set(w))
    base = str.maketrans("がぎぐげござじずぜぞだでどばびぶべぼぱぴぷぺぽぁぃぅぇぉっゃゅょ", "かきくけこさしすせそたてとはひふへほはひふへほあいうえおつやゆよ")
    plain_words = collections.Counter(w.translate(base) for w in people.words[: people.count])
    feats = {
        "かたまり T": lambda r, w: r["t"],
        "残る言葉 n": lambda r, w: r["n"],
        "答えの文字の珍しさ（小さいほど珍しい）": lambda r, w: st.mean(rarity[c] for c in set(w)),
        "同じ文字の重なり": lambda r, w: 5 - len(set(w)),
        "濁点・小さい文字だけ違う言葉の数": lambda r, w: plain_words[w.translate(base)] - 1,
        "最初の1語の緑の数": lambda r, w: digits(judge(people.words[r["shown"][0]], w), 5).count(2),
        "最初の1語の黄の数": lambda r, w: digits(judge(people.words[r["shown"][0]], w), 5).count(1),
        "答えの頻度の値": lambda r, w: people.zipf[r["answer"]],
        "調べないときに増える最悪の回数": lambda r, w: r["plain_max"] - r["safe"],
    }
    outcome = {"思い付いた順": lambda r: st.mean(r["naive"]), "調べて絞る人": lambda r: r["probe"]}
    print(f"組 {len(data)}。順位相関。層の中は、T と n の幅をそろえた層ごとの相関を組の数で重み付けした平均")
    strata = collections.defaultdict(list)
    for r in data:
        strata[sum(r["t"] >= e for e in (2, 4, 6, 9)), sum(r["n"] >= e for e in (12, 30, 70))].append(r)
    for name, f in feats.items():
        line = []
        for who, y in outcome.items():
            v = [f(r, people.words[r["answer"]]) for r in data]
            inner = [(len(g), spearman([f(r, people.words[r["answer"]]) for r in g], [y(r) for r in g])) for g in strata.values() if len(g) >= 20]
            inner = [(a, b) for a, b in inner if b == b]
            line.append(f"{who}: 全体 {spearman(v, [y(r) for r in data]):+.2f} 層の中 {sum(a * b for a, b in inner) / sum(a for a, _ in inner):+.2f}")
        print(name, "|", " | ".join(line), "| T との相関", f"{spearman(v, [r['t'] for r in data]):+.2f}")
    print(f"{time.time() - t0:.0f}秒")


# --- sense ---
def sense_pick(k):
    r = adopted(k)
    return r if r["level"] else None


def sense_job(args):
    answer, opener = args
    people = PEOPLE
    if answer not in people.index or opener not in people.index:
        return None
    a, o = people.index[answer], people.index[opener]
    if a >= people.count or o >= len(people.words):
        return None
    mask = make(people, a, [o])
    mem = members(mask)
    if len(mem) > 400:
        return None, len(mem), None
    return cluster(people, mem, a), len(mem), guarantee(people, mem) if len(mem) <= 150 else None


def cmd_sense():
    t0, people = time.time(), ready(5)
    base = [r for r in run(sense_pick, range(6000)) if r]
    pairs = [(people.words[r["answer"]], people.words[r["opener"]]) for r in base]
    alone = collections.Counter()
    for r in base:
        mem = members(make(people, r["answer"], [r["opener"]]))
        if max(tree(people, mem, True, "sq").values()) > 6:
            alone["次に残る数の見込みだけで選ぶ"] += 1
        if max(tree(people, mem, True, "max").values()) > 6:
            alone["最悪の場合だけで選ぶ"] += 1
        big = max(cluster(people, mem, i) for i in mem)
        alone["T を答えでなく残る言葉全体の最大で数えると別のレベルか範囲外"] += level_of(big, r["n"]) != r["level"]
    print("組", len(base), {k: f"{v / len(base):.0%}" for k, v in alone.items()}, "(上の2つは、その選び方だけだと保証が6回を超える割合)")
    # 境目を閉じて（すき間を隣へ割り振って）、レベルが動いた幅を見る
    def closed(t, n):
        if n <= 15:
            return 1 if t <= 3 else 2
        return 1 + sum(t >= e for e in (1, 4, 6, 8))
    for limit, keep in ((2.5, 1), (3.5, 1), (3.0, 0.9)):
        ready(5, limit, keep=keep)
        other = run(sense_job, pairs)
        print(f"人の語彙を頻度の値 {limit} 以上の {keep:.0%}（答えの候補 {PEOPLE.count}）にしたとき")
        for lv in LEVELS:
            g = [(r, x) for r, x in zip(base, other) if r["level"] == lv and x]
            if not g:
                continue
            step = collections.Counter(closed(x[0], x[1]) - lv if x[0] else None for _, x in g)
            print(f"  L{lv} 答えが残る組 {len(g)} T {quant([x[0] for _, x in g if x[0]])} n {quant([x[1] for _, x in g])} レベルの動き {dict(sorted(step.items(), key=str))} 保証が6回を超える {sum(x[2] is None or x[2] > 6 for _, x in g) / len(g):.0%}")
    print(f"{time.time() - t0:.0f}秒")


# --- supply ---
def supply_job(answer):
    """答えごとに、最初の1語を最大1000個試して、採れるレベルを集める"""
    people, rng = PEOPLE, random.Random(SEED * 3 + answer)
    got, tried = {}, collections.Counter()
    for turn, opener in enumerate(rng.sample(range(people.count), 1000)):
        if turn == 40 and FAMILIES[answer] < 4 or len(got) == 5:
            break
        if opener == answer:
            continue
        mask = make(people, answer, [opener])
        n = mask.bit_count()
        if not 4 <= n <= 100:
            continue
        level = level_of(cluster(people, members(mask), answer), n)
        if level and level not in got and tried[level] < 25:
            tried[level] += 1
            if guarantee(people, members(mask)) <= TRIES:
                got[level] = people.words[opener]
    return got


FAMILIES = None


def cmd_supply():
    global FAMILIES
    # 語彙の調査の「答えに向く割合」に合わせて言葉を間引き、残った言葉だけを答えと残る言葉に数える
    for t, keep in ((3.0, 0.63), (2.5, 0.55)):
        t0, people = time.time(), ready(5, t, keep=keep)
        FAMILIES = families(people)
        data = run(supply_job, range(people.count), 20)
        print(f"頻度の値 {t} 以上の {keep:.0%} を残した一覧 {people.count}語: 採れる答えの数", {lv: sum(lv in d for d in data) for lv in LEVELS}, "どれかで使える", sum(map(bool, data)), f"{time.time() - t0:.0f}秒")
        owner = {}

        def place(i, seen):  # 答えを重ねずに、どのレベルも200個までで置ける数を最大にする
            for lv in sorted(data[i], reverse=True):
                if lv in seen:
                    continue
                seen.add(lv)
                held = [j for j, v in owner.items() if v == lv]
                if len(held) < 200 or any(place(j, seen) for j in held):
                    owner[i] = lv
                    return True
            return False

        for i in sorted(range(people.count), key=lambda i: len(data[i]) or 99):
            if data[i]:
                place(i, set())
        print("  答えを重ねずに置けた数（各200まで）", dict(sorted(collections.Counter(owner.values()).items())))


def cmd_expected():
    people = ready(5)
    data = run(adopted_job, range(400))
    out = {"length": 5, "tries": TRIES, "zipfMin": 3.0, "seedBase": SEED, "candidates": people.count, "words": len(people.words),
           "levels": {lv: {"cluster": v[0], "left": v[1]} for lv, v in LEVELS.items()},
           "results": [{**{k: v for k, v in r.items() if k not in ("answer", "opener")}, "answer": people.words[r["answer"]], "opener": people.words[r["opener"]],
                        "marks": digits(judge(people.words[r["opener"]], people.words[r["answer"]]), 5)} for r in data]}
    path = HERE / "kotoba_ate_difficulty.expected.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(path, collections.Counter(r["level"] for r in data))


if __name__ == "__main__":
    name, *rest = sys.argv[1:]
    globals()["cmd_" + name](*map(int, rest))
