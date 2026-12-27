"""ことば当ての難易度の調査。文字数・回数・レベルの分け方の案を比べ、採った案の期待値を書き出す。

使い方（標準ライブラリだけ。4並列。どれも約1〜2分）:
  python3 kotoba_ate_difficulty.py start              自由に始める場合の、文字数ごとの遊び心地
  python3 kotoba_ate_difficulty.py plans              レベルの分け方の案の比較（5文字）
  python3 kotoba_ate_difficulty.py state <文字数>     最初の1語を見せる場合の、かたまり・残る言葉・回数の関係
  python3 kotoba_ate_difficulty.py knobs              ほかのつまみの候補が効くか
  python3 kotoba_ate_difficulty.py lengths <文字数> <頻度の下限×10> <回数> [1=4文字に合わせた基準表]  4文字と5文字を、採った案と同じ条件で比べる
  python3 kotoba_ate_difficulty.py robust <4か5>       思い浮かべる言葉が増えたときの崩れ方を、4文字と5文字で比べる
  python3 kotoba_ate_difficulty.py estimate            4文字の、一覧ができる前の見積もり
  python3 kotoba_ate_difficulty.py final <4か5>        答えの一覧で、製品へ移す形の問題を小さく作り、検査の量を出す
  python3 kotoba_ate_difficulty.py probes <4か5>       調べる言葉の範囲と同点の扱いで、保証と目安が変わる割合
  python3 kotoba_ate_difficulty.py options <4か5> <0〜3>  使える答えを4つに分けて集める。途中の結果は環境変数 KOTOBA_CACHE（既定 /tmp）
  python3 kotoba_ate_difficulty.py place <4か5>        options の4つから、各レベル200問を置く
  python3 kotoba_ate_difficulty.py top                レベル5の採る条件の案の比較（5文字の答えの一覧）
  python3 kotoba_ate_difficulty.py sense <0〜4> [4か5]  数え方・語彙の広さでレベルが変わる割合（答えの一覧から1つずつ変える）
  python3 kotoba_ate_difficulty.py supply             レベルごとに使える答えの数と、頻度の下限との関係（5文字の答えの一覧）
  python3 kotoba_ate_difficulty.py expected <4か5>    移植の期待値 kotoba_ate_difficulty.expected.json を書く

用語:
  人の語彙     思い浮かべる言葉。final・probes・options・place・sense・expected は、製品へ移す形（ready_form）で、
               答えの一覧の「採る」の全体。調べるための言葉もこの中から選ぶ。
               top・supply は5文字の一覧に、頻度の値 2.5 以上のほかの言葉も調べるために足した形。
               ほかは一覧ができる前の計測で、頻度の値で切った活用しない言葉
  残る言葉 n   最初の1語の色に合う、人の語彙の答えの候補の数
  かたまり T   残る言葉のうち、答えと同じ1か所だけが違う言葉の数（答えを含む。場所を変えて最大）
  目安の回数   よく絞る人が、残る言葉のそれぞれを当てる回数の平均の切り上げ（target）
  保証の深さ   残る言葉のどれが答えでも、よく絞る人が当て終わる回数（最悪の場合。guarantee）
  決めた案は4文字（基準表は FOUR）。LEVELS は比べた5文字の基準表
"""
import array
import collections
import gzip
import itertools
import json
import math
import os
import random
import statistics as st
import sys
import time
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).parent
SEED = 20261222
TRIES = 6  # 自分で入れられる回数

# 5文字のレベルごとの基準表: かたまり T の範囲、残る言葉 n の範囲。4文字の決めた案は FOUR
LEVELS = {1: ((1, 2), (4, 12)), 2: ((1, 2), (20, 60)), 3: ((4, 5), (20, 60)), 4: ((6, 7), (20, 80)), 5: ((8, 99), (20, 100))}


def load():
    lines = gzip.open(HERE / "kotoba_ate_vocabulary_full.tsv.gz", "rt", encoding="utf-8").read().splitlines()[1:]
    return [(r[0], int(r[1]), r[2], float(r[3])) for r in (line.split("\t") for line in lines)]


def surfaces():
    lines = gzip.open(HERE / "kotoba_ate_vocabulary_full.tsv.gz", "rt", encoding="utf-8").read().splitlines()[1:]
    return {r[0]: r[4] for r in (line.split("\t") for line in lines)}


def answer_list(length=5):
    """答えになる言葉の一覧（2人の判定がそろって残した言葉）"""
    name = {4: "kotoba_ate_answers_4.tsv", 5: "kotoba_ate_answers.tsv"}[length]
    lines = (HERE / name).read_text(encoding="utf-8").splitlines()[1:]
    return [(r[1], length, "名詞", float(r[3])) for r in (line.split("\t") for line in lines) if r[6] == "採る"]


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

    def __init__(self, length, t, alpha=0.5, keep=1.0, chosen=None, kana_order=False):
        """chosen を渡すと、その言葉を答えの候補にし、t 以上のほかの言葉は調べるためにだけ使う"""
        known = [r for r in ROWS if r[1] == length and r[3] >= t and not set(r[0]) & set("ゔゎゐゑ")]
        plain = [r for r in known if r[2] not in ("動詞", "形容詞") and not set(r[0]) & set("をぢづ")]
        if keep < 1:  # 答えに向く言葉だけが残った一覧の代わり。外した言葉は調べるためにだけ使える
            rng = random.Random(SEED)
            plain = [r for r in plain if rng.random() < keep]
        if chosen is not None:
            plain = sorted(chosen, key=lambda r: r[0] if kana_order else (-r[3], r[0]))
        inside = {r[0] for r in plain}
        rows = plain + [r for r in known if r[0] not in inside]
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
    """調べる言葉も使って、どれが答えでも当て終わる回数。2つの選び方で当て終わる最悪の回数の、小さい方（上からの見積もり）。
    選び方 sq は target の手順。max は同じ手順で、比べる量を「いちばん大きい組の大きさ、同じなら組の数の多い順」に替える。
    max でも、同点は C にある言葉、一覧の並びの先（C にある言葉から1を引くことはしない）"""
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


def ready_list(change=None, table=True):
    """答えの一覧を人の語彙にする。change は一覧を変えて試すための関数"""
    global PEOPLE
    chosen = answer_list()
    PEOPLE = People(5, 2.5, chosen=change(chosen) if change else chosen)
    if table:
        with Pool(4) as pool:
            PEOPLE.fill(pool)
    return PEOPLE


TABLE = LEVELS  # 分類に使う基準表。ready_form が文字数に合う表に替える


def ready_form(length, change=None, probe_t=None, kana_order=True):
    """製品へ移す形の人の語彙。答えの一覧だけを思い浮かべ、調べる言葉もこの中から選ぶ。
    並びはかなの文字コードの順で、同点のときに先の言葉を選ぶ。頻度の値は、思い付いた順の人の重みにだけ使う。
    probe_t を渡すと、頻度の値がそれ以上のほかの言葉でも調べる（比べるため）"""
    global PEOPLE, TABLE
    TABLE = {4: FOUR, 5: LEVELS}[length]
    chosen = answer_list(length)
    PEOPLE = People(length, probe_t or 99, chosen=change(chosen) if change else chosen, kana_order=kana_order)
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


# --- four ---
GOOD = None  # 答えと最初の1語に使える言葉の番号


def four_draw(k):
    people, rng = PEOPLE, random.Random(SEED + k)
    answer, opener = rng.sample(GOOD, 2)
    mask = make(people, answer, [opener])
    n = mask.bit_count()
    return dict(k=k, answer=answer, opener=opener, n=n, t=cluster(people, members(mask), answer)) if 4 <= n <= 100 else None


def four_study(r):
    safe = guarantee(PEOPLE, members(make(PEOPLE, r["answer"], [r["opener"]])))
    return study(PEOPLE, {**r, "safe": safe}) if safe <= TRIES else None


def four_supply(answer):
    people, rng = PEOPLE, random.Random(SEED * 3 + answer)
    got, tried = set(), collections.Counter()
    for opener in rng.sample(GOOD, 700):
        if len(got) == 5:
            break
        mask = make(people, answer, [opener]) if opener != answer else 0
        if not 4 <= mask.bit_count() <= 100:
            continue
        mem = members(mask)
        level = level_of(cluster(people, mem, answer), len(mem), FOUR)
        if level and level not in got and tried[level] < 8:
            tried[level] += 1
            if safe_within(people, mem, TRIES):
                got.add(level)
    return got


def cmd_estimate():
    """一覧ができる前の、4文字の見積もり。思い浮かべる言葉は頻度の値3.0以上の活用しない言葉すべて。答えと最初の1語は3.5以上のうち、だれでも知っている割合だけ"""
    global PEOPLE, GOOD
    t0 = time.time()
    good, wide = known_list(4, 3.5)[0], known_list(4, 3.0)[1]
    PEOPLE = people = People(4, 3.0, chosen=wide)
    with Pool(4) as pool:
        people.fill(pool)
    GOOD = [people.index[r[0]] for r in good]
    drawn = [r for r in run(four_draw, range(40000), 400) if r]
    levels = {lv: [r for r in drawn if level_of(r["t"], r["n"], FOUR) == lv][:100] for lv in FOUR}
    done = {lv: [r for r in run(four_study, g, 2) if r] for lv, g in levels.items()}
    print("思い浮かべる言葉", people.count, "答えに使える言葉", len(GOOD), "必ず当てられる組 / 調べた組", {lv: f"{len(done[lv])}/{len(levels[lv])}" for lv in FOUR}, f"{time.time() - t0:.0f}秒")
    show_levels(people, done, TRIES)
    ids = random.Random(SEED).sample(GOOD, 320)
    data = run(four_supply, ids, 4)
    print("使える答えの数（320語の標本からの見積もり）", {lv: round(sum(lv in d for d in data) / len(ids) * len(GOOD)) for lv in FOUR}, f"{time.time() - t0:.0f}秒")
    for lv, g in done.items():
        g = sorted(g, key=lambda r: (r["t"], r["n"]))
        print(f"L{lv} 弱い・中ほど・強い", *[f"seed {r['k']} {people.words[r['opener']]}→{people.words[r['answer']]} T{r['t']} n{r['n']}" for r in (g[0], g[len(g) // 2], g[-1])])


# --- 採った案の小さい生成 ---
def safe_within(people, mem, tries):
    return any(max(tree(people, mem, True, rule).values()) <= tries for rule in ("sq", "max"))


def par(people, mask, answer, seed):
    """目安の回数（切り上げる前）。採点の前提の調査の2つの遊び方を、12回ずつの平均で"""
    total = []
    for j in range(24):
        rng, left, turn = random.Random(seed * 100 + j), members(mask), 1
        while True:
            if j % 2 or len(left) <= 2:
                g = rng.choice(left)
            else:
                g = min(rng.sample(left, min(8, len(left))), key=lambda c: sum(v * v for v in collections.Counter([people.row(c)[i] for i in left]).values()))
            if g == answer:
                break
            row = people.row(g)
            left = [i for i in left if row[i] == row[answer] and i != g]
            turn += 1
        total.append(turn)
    return st.mean(total)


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
    level = level_of(t, n, TABLE)
    if not level:
        return dict(k=k, answer=answer, opener=opener, n=n, t=t, level=None, state="範囲外")
    safe = guarantee(people, mem)
    return dict(k=k, answer=answer, opener=opener, n=n, t=t, safe=safe, level=level if safe <= TRIES else None, state="採る" if safe <= TRIES else "保証なし")


def adopted_job(k):
    return adopted(k)


def study(people, r):
    """採った組1つの、解き方ごとの結果"""
    mask, a, k = make(people, r["answer"], [r["opener"]]), r["answer"], r["k"]
    mem = members(mask)
    plain, probe = [tree(people, mem, False, rule) for rule in ("sq", "max")], tree(people, mem, True)
    return {**r, "plain": plain[0][a], "need": min(max(p.values()) for p in plain), "probe": probe[a], "par": par(people, mask, a, k), "skilled": st.mean(probe.values()),
            "naive": [naive(people, mask, a, random.Random(k * 100 + j)) for j in range(20)],
            "even": [naive(people, mask, a, random.Random(k * 100 + j), even=True) for j in range(10)],
            "green": [naive(people, mask, a, random.Random(k * 100 + j), True) for j in range(20)]}


def full_job(k):
    r = adopted(k)
    return study(PEOPLE, r) if r["level"] else r


def room(r, tries, key="par"):
    return tries - math.ceil(r[key] - 1e-9)


def target(people, mem):
    """目安の回数（決めた決め方）。次の手順で決まり、乱数も頻度の値も使わない:
    1. 残る言葉 C が1語か2語なら、かなの順で先の言葉を入れる
    2. 3語以上なら、一覧のすべての言葉 g について、g を入れたときの色ごとに C を分け、組の大きさの2乗の和を出す。
       g が C にあれば1を引く。和がいちばん小さい g を入れる。同点は C にある言葉、かなの順の先
    3. 当たるまで、分かれた組ごとに 1 と 2 を続け、C のそれぞれの言葉を何回目で当てるかを足す
    4. 和を C の語数で割り、切り上げる（整数の計算で (和 + 語数 - 1) // 語数）"""
    turns = tree(people, mem, True, "sq").values()
    return (sum(turns) + len(mem) - 1) // len(mem)


def show_levels(people, levels, tries):
    print("L | 組 | T | n | 保証の深さ | 思い付いた順: 回数以内 平均 | どれも同じ重さで選ぶ | 緑だけ | 調べずに絞る人 | 調べて絞る人 回数以内 平均 最大 | 調べないと必ずは当てられない組 | 色の付いた文字 1つも無い組 | 答えの頻度の値")
    for lv, g in levels.items():
        if not g:
            print(lv, "| 0")
            continue
        lit = [sum(m > 0 for m in digits(judge(people.words[r["opener"]], people.words[r["answer"]]), people.length)) for r in g]
        flat = lambda key: [x for r in g for x in r[key]]
        print(lv, "|", len(g), "|", quant([r["t"] for r in g], (0, .1, .5, .9, 1)), "|", quant([r["n"] for r in g], (0, .1, .5, .9, 1)), "|", quant([r["safe"] for r in g]), "|",
              f"{share(flat('naive'), tries):.0%} {st.mean(flat('naive')):.1f} | {share(flat('even'), tries):.0%} | {share(flat('green'), tries):.0%} | {share([r['plain'] for r in g], tries):.0%} |",
              f"{share([r['probe'] for r in g], tries):.0%} {st.mean(r['probe'] for r in g):.1f} {max(r['probe'] for r in g)} | {sum(r['need'] > tries for r in g) / len(g):.0%} |",
              quant(lit), f"{lit.count(0) / len(lit):.0%}", "|", quant([people.zipf[r["answer"]] for r in g]))
    print("隣の上のレベルの方が回数が掛かる割合", *[f"{more([x for r in levels[b + 1] for x in r['naive']], [x for r in levels[b] for x in r['naive']]):.0%}" if levels[b] and levels[b + 1] else "—" for b in range(1, 5)])
    # par は採点の前提の調査の2つの遊び方の平均。skilled は、調べて絞る人が残る言葉のそれぞれを当てる回数の平均（運が入らない）
    for key, name in (("par", "採点の調査の決め方"), ("skilled", "調べて絞る人の平均")):
        print(f"目安（{name}） L | 切り上げ 10/50/90% | 上限との余地 → 組の割合 | 余地が1回以下")
        for lv, g in levels.items():
            if g:
                c = collections.Counter(room(r, tries, key) for r in g)
                print(lv, "|", quant([tries - room(r, tries, key) for r in g]), "|", " ".join(f"{k}:{v / len(g):.0%}" for k, v in sorted(c.items())), "|", f"{sum(room(r, tries, key) <= 1 for r in g) / len(g):.0%}")


def spread_of_gaps(levels, times=200):
    """隣の上のレベルの方が回数が掛かる割合の幅。組を無作為に取り直した 5〜95%"""
    rng, out = random.Random(SEED), []
    counts = {lv: [r["naive"] for r in g] for lv, g in levels.items()}
    for b in range(1, 5):
        v = sorted(more([x for g in rng.choices(counts[b + 1], k=len(counts[b + 1])) for x in g], [x for g in rng.choices(counts[b], k=len(counts[b])) for x in g]) for _ in range(times))
        out.append(f"{v[times // 20]:.0%}〜{v[-times // 20 - 1]:.0%}")
    return out


# --- 答えの一覧で、製品へ移す形（4文字と5文字） ---
CACHE = Path(os.environ.get("KOTOBA_CACHE", "/tmp"))


def study_job(r):
    return study(PEOPLE, r)


def tail_report(words):
    """答えの言葉の偏り"""
    tails = collections.Counter(w[-2:] for w in words)
    return (f"ゃゅょを含む {sum(bool(set(w) & set('ゃゅょ')) for w in words) / len(words):.0%} 終わりの2文字 {len(tails)}種類 上位5つ {sum(v for _, v in tails.most_common(5)) / len(words):.0%} "
            f"{' '.join(f'{k}{v}' for k, v in tails.most_common(5))}")


def cmd_final(length):
    """答えの一覧での検査の量。レベルごとに最大250組"""
    t0, people = time.time(), ready_form(length)
    size = {4: 60000, 5: 16000}[length]
    data = [r for r in run(adopted_job, range(size), 200)]
    print(f"## {length}文字 答えの一覧", people.count, collections.Counter(r["state"] for r in data), "作った組", size, f"{time.time() - t0:.0f}秒")
    tried = {lv: [r for r in data if r["t"] and level_of(r["t"], r["n"], TABLE) == lv] for lv in TABLE}
    print("必ず当てられる組 / 調べた組", {lv: f"{sum(bool(r['level']) for r in g)}/{len(g)} {sum(bool(r['level']) for r in g) / len(g):.0%}" for lv, g in tried.items()})
    print("無作為の組で、色が1つも付かない", f"{sum(judge(people.words[r['opener']], people.words[r['answer']]) == 0 for r in data) / size:.0%}")
    levels = {lv: run(study_job, [r for r in g if r["level"]][:250], 4) for lv, g in tried.items()}
    show_levels(people, levels, TRIES)
    print("組の取り方による幅 5〜95%", *spread_of_gaps(levels))
    for low in (2, 3):
        kept = [r for lv, g in levels.items() for r in g if lv >= low]
        print(f"T と n の順位相関 レベル{low}以上 {spearman([r['t'] for r in kept], [r['n'] for r in kept]):.2f}")
    print("レベルの中の T と n の順位相関", *[f"L{lv} {spearman([r['t'] for r in g], [r['n'] for r in g]):.2f}" for lv, g in levels.items()])
    for lv, g in levels.items():
        print(f"L{lv} T と調べて絞る人の回数の順位相関 {spearman([r['t'] for r in g], [r['probe'] for r in g]):.2f}", tail_report([people.words[r["answer"]] for r in g]))
        g = sorted(g, key=lambda r: (r["t"], r["n"]))
        print("  弱い・中ほど・強い", *[f"seed {r['k']} {people.words[r['opener']]}→{people.words[r['answer']]} T{r['t']} n{r['n']} 保証{r['safe']}" for r in (g[0], g[len(g) // 2], g[-1])])
    print(f"{time.time() - t0:.0f}秒")


def probes_job(pair):
    people = PEOPLE
    a, o = (people.index[w] for w in pair)
    mem = members(make(people, a, [o]))
    trees = [tree(people, mem, True, rule).values() for rule in ("sq", "max")]
    return min(max(t) for t in trees), target(people, mem), st.mean(trees[0])


def cmd_probes(length):
    """調べる言葉の範囲と同点の扱いを変えたとき、保証と目安がどれだけ変わるか"""
    t0, people = time.time(), ready_form(length)
    data = [r for r in run(adopted_job, range({4: 24000, 5: 8000}[length]), 100) if r["t"] and level_of(r["t"], r["n"], TABLE)]
    pairs = [(lv, (people.words[r["answer"]], people.words[r["opener"]])) for lv in TABLE for r in [r for r in data if level_of(r["t"], r["n"], TABLE) == lv][:120]]
    result = {"決めた形": run(probes_job, [p for _, p in pairs], 4)}
    ready_form(length, kana_order=False)
    result["同点は頻度の高い順"] = run(probes_job, [p for _, p in pairs], 4)
    ready_form(length, probe_t=2.5)
    result["調べる言葉を頻度の値2.5以上のすべてに広げる"] = run(probes_job, [p for _, p in pairs], 4)
    for name, got in result.items():
        print(name)
        for lv in TABLE:
            ids = [i for i, (x, _) in enumerate(pairs) if x == lv]
            base = result["決めた形"]
            print(f"  L{lv} 組 {len(ids)} 必ず当てられる {sum(got[i][0] <= TRIES for i in ids) / len(ids):.0%} 平均 {st.mean(got[i][2] for i in ids):.2f} 目安が変わる {sum(got[i][1] != base[i][1] for i in ids) / len(ids):.0%}")
    print(f"{time.time() - t0:.0f}秒")


def place_job(answer):
    """答え1つについて、レベルごとに最初の1語を最大3つ"""
    people, rng = PEOPLE, random.Random(SEED * 3 + answer)
    got, tried = collections.defaultdict(list), collections.Counter()
    reach = [lv for lv, ((low, _), _) in TABLE.items() if FAMILIES[answer] >= low]
    for opener in rng.sample(range(people.count), 1500):
        if all(len(got[lv]) == 3 or tried[lv] == 16 for lv in reach):
            break
        mask = make(people, answer, [opener]) if opener != answer else 0
        if not 4 <= mask.bit_count() <= 100:
            continue
        mem = members(mask)
        t = cluster(people, mem, answer)
        lv = level_of(t, len(mem), TABLE)
        if lv and len(got[lv]) < 3 and tried[lv] < 16:
            tried[lv] += 1
            if safe_within(people, mem, TRIES):
                got[lv].append((people.words[opener], t, len(mem), target(people, mem)))
    return {lv: v for lv, v in got.items() if v}


def cmd_options(length, part):
    """使える答えを4つに分けて集める（part は 0〜3）。続けて place を動かす"""
    global FAMILIES
    t0, people = time.time(), ready_form(length)
    FAMILIES = families(people)
    ids = range(part, people.count, 4)
    found = run(place_job, ids, 10)
    (CACHE / f"kotoba_ate_options_{length}_{part}.json").write_text(json.dumps({people.words[i]: v for i, v in zip(ids, found)}, ensure_ascii=False), encoding="utf-8")
    print(part, len(found), f"{time.time() - t0:.0f}秒")


def cmd_place(length):
    """各レベル200問を、答えも最初の1語も重ねずに置く。レベルの中では頻度の値の高い答えから使う"""
    global TABLE
    TABLE, found = {4: FOUR, 5: LEVELS}[length], {}
    for part in range(4):
        found.update({w: {int(k): v for k, v in d.items()} for w, d in json.loads((CACHE / f"kotoba_ate_options_{length}_{part}.json").read_text(encoding="utf-8")).items()})
    zipf = {r[0]: r[3] for r in answer_list(length)}
    order = sorted(found, key=lambda w: (-zipf[w], w))
    print("答えの一覧", len(order), "使える答え", {lv: sum(lv in found[w] for w in order) for lv in TABLE}, "どれかで使える", sum(map(bool, found.values())))
    print("頻度の下限 | 語数 | 使える答え L1〜L5 | 答えを重ねずに置けた数")
    for low in {4: (3.5, 3.6, 3.7, 3.8, 3.9, 4.0, 4.2), 5: (2.5, 3.0, 3.1, 3.2, 3.3, 3.4, 3.5)}[length]:
        ids = [i for i, w in enumerate(order) if zipf[w] >= low]
        got = collections.Counter(fill([found[w] for w in order], ids).values())
        print(low, "|", len(ids), "|", *[sum(lv in found[order[i]] for i in ids) for lv in TABLE], "|", *[got[lv] for lv in TABLE])
    used, openers, chosen = set(), set(), {lv: [] for lv in TABLE}
    for lv in (5, 4, 3, 2, 1):
        for w in order:
            free = [o for o in found[w].get(lv, []) if o[0] not in openers] if w not in used else []
            if free and len(chosen[lv]) < 200:
                used.add(w)
                openers.add(free[0][0])
                chosen[lv].append((free[0][0], w, *free[0][1:]))
    print("答えも最初の1語も重ねずに置けた数", {lv: len(v) for lv, v in chosen.items()})
    for lv, g in chosen.items():
        lit = [digits(judge(o, w), length) for o, w, *_ in g]
        par_ = collections.Counter(x[4] for x in g)
        print(f"L{lv} 頻度の値 最小/10%/50% {quant([zipf[x[1]] for x in g], (0, .1, .5))} T {quant([x[2] for x in g])} n {quant([x[3] for x in g])} 目安 {dict(sorted(par_.items()))} 色の付いた文字 {dict(sorted(collections.Counter(length - m.count(0) for m in lit).items()))} 場所も合う {dict(sorted(collections.Counter(m.count(2) for m in lit).items()))}")
        print("   ", tail_report([x[1] for x in g]))
    (CACHE / f"kotoba_ate_set_{length}.json").write_text(json.dumps(chosen, ensure_ascii=False), encoding="utf-8")


# --- top ---
TOPS = {
    "a T8以上（今の条件）": lambda r: True,
    "b a のうち、調べないと必ずは当てられない組": lambda r: r["need"] > TRIES,
    "c T9以上": lambda r: r["t"] >= 9,
    "d T10以上": lambda r: r["t"] >= 10,
    "e a のうち、調べない場合の最悪が8回以上": lambda r: r["need"] >= TRIES + 2,
    "f a のうち、目安が5回以上": lambda r: math.ceil(r["par"] - 1e-9) >= 5,
}


def top_job(answer):
    """似た言葉が8つ以上ある答え1つについて、レベル5に当たる組を最大3つ"""
    people, rng, out, tried = PEOPLE, random.Random(SEED * 11 + answer), [], 0
    for opener in rng.sample(range(people.count), 1000):
        if len(out) == 3 or tried == 9:
            break
        mask = make(people, answer, [opener]) if opener != answer else 0
        if not 4 <= mask.bit_count() <= 100:
            continue
        mem = members(mask)
        t = cluster(people, mem, answer)
        if level_of(t, len(mem)) == 5:
            tried += 1
            safe = guarantee(people, mem)
            if safe <= TRIES:
                out.append(study(people, dict(k=answer * 1000 + tried, answer=answer, opener=opener, n=len(mem), t=t, safe=safe)))
    return out


def cmd_top():
    t0, people = time.time(), ready_list()
    many = [i for i, f in enumerate(families(people)) if f >= 8]
    data = run(top_job, many, 2)
    print("似た言葉が8つ以上ある答え", len(many), "レベル5に使える答え", sum(map(bool, data)))
    print("条件 | 組 | 使える答え（全部 / 頻度の値3.0以上 / 3.5以上） | 思い付いた順 | 調べずに絞る人 | 調べて絞る人 | 目安の平均 と 余地が1回以下（採点の調査の決め方） | 同（調べて絞る人の平均）")
    for name, ok in TOPS.items():
        g = [r for d in data for r in d if ok(r)]
        ids = {r["answer"] for r in g}
        print(name, "|", len(g), "|", *[sum(people.zipf[i] >= z for i in ids) for z in (0, 3, 3.5)], "|", f"{share([x for r in g for x in r['naive']], TRIES):.0%} | {share([r['plain'] for r in g], TRIES):.0%} |",
              f"{share([r['probe'] for r in g], TRIES):.0%} |", " | ".join(f"{st.mean(r[key] for r in g):.1f} {sum(room(r, TRIES, key) <= 1 for r in g) / len(g):.0%}" for key in ("par", "skilled")))
    print(f"{time.time() - t0:.0f}秒")


# --- lengths ---
# 語彙の調査の標本で「知っている」か「大人なら分かる」だった割合（頻度の値 3.5以上 / 3.0台 / 2.5台）。文字数どうしを同じ決め方で比べるための間引き
KNOWN = {4: (0.90, 0.85, 0.76), 5: (0.81, 0.84, 0.86)}


def table_for(tries):
    """回数を変えたときの基準表。レベル4・5の T だけ、回数の差だけずらす"""
    move = tries - 6
    return {**LEVELS, 4: ((6 + move, 7 + move), LEVELS[4][1]), 5: ((8 + move, 99), LEVELS[5][1])}


# 決めた案: 4文字のレベルごとの基準表。4文字はレベル2の残る言葉が同じ数でも難しいので、レベル2の n を狭める
FOUR = {1: ((1, 2), (4, 9)), 2: ((1, 2), (12, 25)), 3: ((4, 5), (20, 60)), 4: ((7, 8), (25, 80)), 5: ((10, 99), (30, 100))}

PLAN = None


def length_draw(k):
    people, rng = PEOPLE, random.Random(SEED + k)
    answer, opener = rng.sample(range(people.count), 2)
    mask = make(people, answer, [opener])
    n, zero = mask.bit_count(), judge(people.words[opener], people.words[answer]) == 0
    level = level_of(cluster(people, members(mask), answer), n, PLAN[1]) if 4 <= n <= 100 else None
    return zero, n, level, k


def length_study(k):
    people, rng = PEOPLE, random.Random(SEED + k)
    answer, opener = rng.sample(range(people.count), 2)
    mem = members(make(people, answer, [opener]))
    safe = guarantee(people, mem)
    r = dict(k=k, answer=answer, opener=opener, n=len(mem), t=cluster(people, mem, answer), safe=safe)
    return study(people, r) if safe <= PLAN[0] else None


def length_supply(answer):
    people, rng = PEOPLE, random.Random(SEED * 3 + answer)
    got, tried = set(), collections.Counter()
    for turn, opener in enumerate(rng.sample(range(people.count), 1000)):
        if turn == 60 and FAMILIES[answer] < 4 or len(got) == 5:
            break
        mask = make(people, answer, [opener]) if opener != answer else 0
        if not 4 <= mask.bit_count() <= 100:
            continue
        mem = members(mask)
        level = level_of(cluster(people, mem, answer), len(mem), PLAN[1])
        if level and level not in got and tried[level] < 10:
            tried[level] += 1
            if safe_within(people, mem, PLAN[0]):
                got.add(level)
    return got


def known_list(length, low):
    """頻度の値 low 以上の活用しない言葉から、だれでも知っている割合だけを残した一覧と、間引く前の全体"""
    rng = random.Random(SEED)
    base = [r for r in ROWS if r[1] == length and r[3] >= low and r[2] not in ("動詞", "形容詞") and not set(r[0]) & set("をぢづゔゎゐゑ")]
    return [r for r in base if rng.random() < KNOWN[length][0 if r[3] >= 3.5 else 1 if r[3] >= 3 else 2]], base


def closed_by(table, t, n):
    if n <= (table[1][1][1] + table[2][1][0]) // 2 and t <= 3:
        return 1
    return 2 + sum(t >= (table[lv - 1][0][1] + table[lv][0][0] + 1) // 2 for lv in (3, 4, 5))


def safe_job(k):
    people, rng = PEOPLE, random.Random(SEED + k)
    answer, opener = rng.sample(range(people.count), 2)
    mem = members(make(people, answer, [opener]))
    if not safe_within(people, mem, PLAN[0]):
        return None
    return people.words[answer], people.words[opener], sum(bool(set(people.words[i]) & set("ゃゅょ")) for i in mem) / len(mem)


def cmd_robust(length):
    """人が、一覧に無い言葉まで思い浮かべたときに、レベルと保証がどれだけ崩れるか。頻度の値3.0以上の一覧から始める"""
    global PEOPLE, PLAN
    t0, table = time.time(), FOUR if length == 4 else LEVELS
    PLAN = TRIES, table
    chosen, everything = known_list(length, 3.0)
    PEOPLE = People(length, 3.0, chosen=chosen)
    with Pool(4) as pool:
        PEOPLE.fill(pool)
    drawn = run(length_draw, range(40000), 400)
    base = {lv: [r for r in run(safe_job, [d[3] for d in drawn if d[2] == lv][:90], 2) if r] for lv in table}
    print(f"## {length}文字 一覧 {PEOPLE.count}語。レベルごとの組", {lv: len(g) for lv, g in base.items()}, "残る言葉のうち ゃゅょ を含む割合", {lv: f"{st.mean(r[2] for r in g):.0%}" for lv, g in base.items()})
    for name, wide in (("間引く前の全体（3.0以上）", everything), ("2.5以上の全体", known_list(length, 2.5)[1])):
        PEOPLE = People(length, 2.5, chosen=wide)
        with Pool(4) as pool:
            PEOPLE.fill(pool)
        print(f"{name} {PEOPLE.count}語を思い浮かべる", f"{time.time() - t0:.0f}秒")
        for lv, g in base.items():
            got = run(sense_job, [r[:2] for r in g], 2)
            step = collections.Counter(closed_by(table, x[0], x[1]) - lv for x in got)
            print(f"  L{lv} T {quant([x[0] for x in got])} n {quant([x[1] for x in got])} レベルの動き", " ".join(f"{k:+d}:{v / len(g):.0%}" for k, v in sorted(step.items())), f"保証が{TRIES}回を超える {sum(not x[2] for x in got) / len(g):.0%}", flush=True)
    print(f"{time.time() - t0:.0f}秒", flush=True)


def cmd_lengths(length, low, tries, tuned=0):
    global PEOPLE, PLAN, FAMILIES
    t0, low = time.time(), low / 10
    PLAN = tries, FOUR if tuned else table_for(tries)
    chosen, _ = known_list(length, low)
    PEOPLE = people = People(length, low, chosen=chosen)
    with Pool(4) as pool:
        people.fill(pool)
    FAMILIES = families(people)
    drawn = run(length_draw, range(40000), 400)
    print(f"## {length}文字 頻度の値 {low} 以上 自分で{tries}回 基準表 {PLAN[1]} 答えの一覧 {people.count}語 | 似た言葉の数 10/50/90% {quant(FAMILIES)} 8つ以上 {sum(f >= 8 for f in FAMILIES)}語 | 表 {time.time() - t0:.0f}秒")
    print("無作為の組: 色が1つも付かない", f"{sum(d[0] for d in drawn) / len(drawn):.0%}", "残る言葉の中央値", st.median(d[1] for d in drawn), "レベルに当たる組", f"{sum(bool(d[2]) for d in drawn) / len(drawn):.1%}")
    levels, rate = {}, {}
    for lv in LEVELS:
        ks = [d[3] for d in drawn if d[2] == lv][:140]
        got = run(length_study, ks, 2)
        levels[lv] = [r for r in got if r]
        rate[lv] = f"{len(levels[lv])}/{len(ks)}"
    print("必ず当てられる組 / 調べた組", rate)
    show_levels(people, levels, tries)
    ids = random.Random(SEED).sample(range(people.count), 480)
    data = run(length_supply, ids, 4)
    print("使える答えの数（480語の標本からの見積もり）", {lv: round(sum(lv in d for d in data) / len(ids) * people.count) for lv in LEVELS})
    text = surfaces()
    for lv in (1, 3, 5):
        words = [people.words[i] for i, d in zip(ids, data) if lv in d]
        if words:
            tails = collections.Counter(w[-2:] for w in words)
            print(f"L{lv} に使える答え: ゃゅょを含む {sum(bool(set(w) & set('ゃゅょ')) for w in words) / len(words):.0%} 漢字2字の表記 {sum(len(text[w]) == 2 and all('一' <= c <= '龥' for c in text[w]) for w in words) / len(words):.0%} 多い終わりの2文字の上位5つ {sum(v for _, v in tails.most_common(5)) / len(words):.0%}", " ".join(words[:12]))
    for r in levels[5][:3]:
        mem = members(make(people, r["answer"], [r["opener"]]))
        w = people.words[r["answer"]]
        p = max(range(length), key=lambda q: sum(people.words[i][:q] == w[:q] and people.words[i][q + 1:] == w[q + 1:] for i in mem))
        print("L5 の例", people.words[r["opener"]], "→", w, "かたまり", " ".join(people.words[i] for i in mem if people.words[i][:p] == w[:p] and people.words[i][p + 1:] == w[p + 1:]))
    print(f"{time.time() - t0:.0f}秒", flush=True)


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
    people = PEOPLE
    if any(w not in people.index for w in args) or people.index[args[0]] >= people.count:
        return None
    a, o = (people.index[w] for w in args)
    mem = members(make(people, a, [o]))
    return cluster(people, mem, a), len(mem), len(mem) <= 250 and safe_within(people, mem, TRIES)


def count_job(r):
    people, out = PEOPLE, []
    mem = members(make(people, r["answer"], [r["opener"]]))
    for rule in ("sq", "max"):
        out.append(max(tree(people, mem, True, rule).values()) > TRIES)
    return out + [level_of(max(cluster(people, mem, i) for i in mem), r["n"], TABLE) != r["level"]]


def cmd_sense(which, length=4):
    t0, people = time.time(), ready_form(length)
    base = [r for r in run(sense_pick, range({4: 16000, 5: 2500}[length]), 50) if r]
    if which == 0:
        out = run(count_job, base)
        print("組", len(base), {name: f"{sum(o[i] for o in out) / len(out):.0%}" for i, name in enumerate(("よく絞る人の選び方を、次に残る数の見込みだけにすると保証が外れる", "最悪の場合だけにすると保証が外れる", "T を残る言葉全体の最大で数えると別のレベルか範囲外"))}, f"{time.time() - t0:.0f}秒")
        return
    plain = lambda low: [r for r in ROWS if r[1] == length and r[3] >= low and r[2] not in ("動詞", "形容詞") and not set(r[0]) & set("をぢづゔゎゐゑ")]
    def widen(low):
        return lambda chosen: chosen + [r for r in plain(low) if r[0] not in {c[0] for c in chosen}]
    def drop(chosen):
        rng = random.Random(SEED)
        return [r for r in chosen if rng.random() < 0.9]
    name, change = {1: ("一覧の1割が無くなる", drop), 2: ("一覧のほかに、頻度の値の下限（4文字3.0、5文字2.5）以上の活用しない言葉すべてを思い浮かべる", widen({4: 3.0, 5: 2.5}[length])),
                    3: ("さらに0.5低い言葉まで思い浮かべる", widen({4: 2.5, 5: 2.0}[length])), 4: ("一覧のうち頻度の値の高い7割だけを思い浮かべる", lambda chosen: sorted(chosen, key=lambda r: (-r[3], r[0]))[: len(chosen) * 7 // 10])}[which]
    pairs = [(people.words[r["answer"]], people.words[r["opener"]]) for r in base]
    ready_form(length, change)
    other = run(sense_job, pairs, 4)
    print(f"{name}: 答えの候補 {people.count} → {PEOPLE.count}")
    for lv in LEVELS:
        g = [x for r, x in zip(base, other) if r["level"] == lv and x]
        step = collections.Counter(closed_by(TABLE, x[0], x[1]) - lv for x in g)
        print(f"  L{lv} 答えが残る組 {len(g)} T {quant([x[0] for x in g])} n {quant([x[1] for x in g])} レベルの動き", " ".join(f"{k:+d}:{v / len(g):.0%}" for k, v in sorted(step.items())), f"保証が{TRIES}回を超える {sum(not x[2] for x in g) / len(g):.0%}")
    print(f"{time.time() - t0:.0f}秒")


# --- supply ---
FAMILIES = None


def fill(data, ids, quota=200):
    """答えを重ねずに、どのレベルも quota 個までで置ける数を最大にする。ids の前にある答えから置く"""
    owner, held = {}, collections.Counter()

    def place(i, seen):
        for lv in sorted(data[i], reverse=True):
            if lv in seen:
                continue
            seen.add(lv)
            if held[lv] < quota:
                owner[i] = lv
                held[lv] += 1
                return True
            for j in [j for j, v in owner.items() if v == lv]:
                if place(j, seen):  # j の新しいレベルは place が数えた。空いた席に i が入る
                    owner[i] = lv
                    return True
        return False

    # 上のレベルに使える答えから先に置く。同じなら ids の順
    for i in sorted((i for i in ids if data[i]), key=lambda i: -max(data[i])):
        if len(owner) == quota * len(LEVELS):
            break
        place(i, set())
    return owner


def cmd_supply():
    global PLAN, FAMILIES
    PLAN = TRIES, LEVELS
    t0, people = time.time(), ready_list()
    FAMILIES = families(people)
    data = run(length_supply, range(people.count), 20)
    print("答えの一覧", people.count, "| 採れる答えの数", {lv: sum(lv in d for d in data) for lv in LEVELS}, "| どれかで使える", sum(map(bool, data)), f"{time.time() - t0:.0f}秒")
    print("使う答えの頻度の下限 | 語数 | 採れる答えの数 L1〜L5 | 答えを重ねずに置けた数（各200まで）")
    for low in (2.5, 2.7, 2.8, 2.9, 3.0, 3.1, 3.2, 3.3, 3.5):
        ids = [i for i in range(people.count) if people.zipf[i] >= low]
        got = collections.Counter(fill(data, ids).values())
        print(low, "|", len(ids), "|", *[sum(lv in data[i] for i in ids) for lv in LEVELS], "|", *[got[lv] for lv in LEVELS])
    for name, order in (("頻度の高い答えを優先", sorted(range(people.count), key=lambda i: -people.zipf[i])), ("優先しない（seed で混ぜる）", random.Random(SEED).sample(range(people.count), people.count))):
        owner = {}
        for lv in (5, 4, 3, 2, 1):  # 使える答えの少ないレベルから、並びの前の答えを200個ずつ取る
            for i in [i for i in order if lv in data[i] and i not in owner][:200]:
                owner[i] = lv
        print(name, "| 置けた数", *[sum(v == lv for v in owner.values()) for lv in LEVELS], "| 頻度の値の 最小/10%/50%", *[quant([people.zipf[i] for i, v in owner.items() if v == lv], (0, .1, .5)) for lv in LEVELS])
    print(f"{time.time() - t0:.0f}秒")


def expected_job(k):
    r = adopted(k)
    if r["t"] and r["state"] != "範囲外":
        mem = members(make(PEOPLE, r["answer"], [r["opener"]]))
        r["target"] = target(PEOPLE, mem)
    return r


def cmd_expected(length):
    """無作為の組は大半が範囲外なので、seed の順に、分類に当たった300組と、範囲外の先頭100組を書く"""
    people = ready_form(length)
    data = run(expected_job, range(12000), 100)
    hit = [r for r in data if r["state"] != "範囲外"][:300]
    rows = sorted(hit + [r for r in data if r["state"] == "範囲外"][:100], key=lambda r: r["k"])
    out = {"length": length, "tries": TRIES, "answers": {4: "kotoba_ate_answers_4.tsv", 5: "kotoba_ate_answers.tsv"}[length], "seedBase": SEED, "candidates": people.count,
           "levels": {lv: {"cluster": v[0], "left": v[1]} for lv, v in TABLE.items()},
           "results": [{**{k: v for k, v in r.items() if k not in ("answer", "opener")}, "answer": people.words[r["answer"]], "opener": people.words[r["opener"]],
                        "marks": digits(judge(people.words[r["opener"]], people.words[r["answer"]]), length)} for r in rows]}
    path = HERE / "kotoba_ate_difficulty.expected.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(path, len(rows), collections.Counter(r["level"] for r in rows), collections.Counter(r["state"] for r in rows))


if __name__ == "__main__":
    name, *rest = sys.argv[1:]
    globals()["cmd_" + name](*map(int, rest))
