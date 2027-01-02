"""ペグソリティアの問題集の件数・似た問題の除き方・並び・1問の持ち方を決めるための計測。標準ライブラリだけを使う。

  python3 peg_solitaire_supply.py whole 9      ペグ9個までの、1つにできる並びを全部数え、当てはまるレベルに分ける
                                               （whole 11 11 227800 なら、ペグ11個だけを、でたらめな順の先頭から227,800個だけ分ける）
  python3 peg_solitaire_supply.py gather 9 N   ペグ9個の候補を N 個作って分ける（続きから足す）
  python3 peg_solitaire_supply.py check        速くした分け方が、難易度の調査の分け方と同じ答えを出すか
  python3 peg_solitaire_supply.py growth       候補を増やしたときの、採れる数の伸び
  python3 peg_solitaire_supply.py similar      今の決まりで採った問題集に残る、似た問題
  python3 peg_solitaire_supply.py sizes        件数と似た問題の除き方ごとに、そろうか
  python3 peg_solitaire_supply.py wider        L2・L3 のペグの数を1つ広げると、問題の中身が増えるか
  python3 peg_solitaire_supply.py counts       件数の候補ごとに、同じ山場をいくつまで許せばそろうか
  python3 peg_solitaire_supply.py final        採る案で問題集を作り、全問を別の手順で測り直す
  python3 peg_solitaire_supply.py order        並べ方ごとの偏り
  python3 peg_solitaire_supply.py bytes        1問の持ち方と件数ごとのファイルサイズ
  python3 peg_solitaire_supply.py play         件数ごとの日数・次の1問が新しい確率・台紙の高さ

whole と gather の結果は、一時ディレクトリの peg_solitaire_supply/ に置き、ほかの命令はそれを読む。
問題の作り方・レベルの分け方は peg_solitaire_difficulty.py をそのまま使う。
"""

import gzip
import json
import os
import pickle
import random
import statistics
import sys
import tempfile
import time
from multiprocessing import Pool

import peg_solitaire_difficulty as base

WORKERS = 2
STORE = os.path.join(tempfile.gettempdir(), "peg_solitaire_supply")
LEVELS = base.LEVELS


# --- 分類。当てはまらないと分かった所で止めるだけで、答えは base.level_of(base.measure) と同じ


def classify(reader, s):
    n = s.bit_count()
    options = reader.jumps(s)
    losing = sum(reader.notice(x) is not None for x in options)
    if not losing:
        return None
    depth = next((d for d in range(7) if reader.sure(s, "natural", d)), None)
    for level, row in LEVELS.items():
        low, high = row["depth"]
        if depth is None or not low <= depth <= high or not row["pegs"][0] <= n <= row["pegs"][1]:
            continue
        read, traps, total, _ = reader.burden(s, "natural", depth)
        if not (row["read"][0] <= read <= row["read"][1] and row["traps"][0] <= traps <= row["traps"][1]):
            return None
        if any(reader.sure(s, style, d) for style in reader.styles for d in range(low)):
            return None
        if not any(reader.sure(s, "gather", d) for d in range(low, high + 1)):
            return None
        if reader.chance(s, "", 0) > base.EASY_RANDOM:
            return None
        return level, depth, read, traps, total, len(options), losing
    return None


READER = None


def _classify(states):
    global READER
    READER = READER or base.Reader(base.BOARD)
    out = []
    for key, s in states:
        row = classify(READER, s)
        if row:
            out.append((key, s, *row))
        READER.trim()
    return out


def _candidates(job):
    pegs, start, count = job
    reader = base.Reader(base.BOARD)
    return _classify(
        [(i, reader.make(random.Random(f"{base.SEED}:{base.BOARD}:{pegs}:0.0:{i}"), pegs)) for i in range(start, start + count)]
    )


def path_of(name):
    os.makedirs(STORE, exist_ok=True)
    return os.path.join(STORE, name + ".json")


def save(name, data):
    with open(path_of(name), "w", encoding="utf-8") as out:
        json.dump(data, out)


def load(name):
    with open(path_of(name), encoding="utf-8") as f:
        return json.load(f)


def gather(pegs, goal):
    try:
        data = load(f"sample{pegs}")
    except FileNotFoundError:
        data = {"tried": 0, "seconds": 0, "hits": []}
    begin, step = time.time(), 50
    jobs = [(pegs, i, step) for i in range(data["tried"], goal, step)]
    with Pool(WORKERS) as pool:
        for part in pool.imap(_candidates, jobs):
            data["hits"] += part
            data["tried"] += step
            if time.time() - begin > 560:
                break
        pool.terminate()
    data["seconds"] += time.time() - begin
    save(f"sample{pegs}", data)
    print(f"ペグ{pegs} 候補{data['tried']} 当たり{len(data['hits'])} {data['seconds']:.0f}秒（{WORKERS}本）")


# --- 1つにできる並びの全部


def whole(most, first=6, limit=10**9):
    """1つのペグから逆向きに跳ばして出会う並びを、盤の回転・反転でそろえて全部数える。"""
    holes = base.shape(base.BOARD)
    index = {p: i for i, p in enumerate(holes)}
    turns = []
    for k in range(1, 8):
        images = []
        for r, c in holes:
            for _ in range(k % 4):
                r, c = c, 6 - r
            images.append(1 << index[(r, 6 - c) if k >= 4 else (r, c)])
        tables = []
        for part in range(0, 33, 11):
            table = [0] * 2048
            for v in range(1, 2048):
                low = v & -v
                table[v] = table[v ^ low] | images[part + low.bit_length() - 1]
            tables.append(table)
        turns.append(tables)

    def least(x):
        a, b, c = x & 2047, x >> 11 & 2047, x >> 22
        return min(x, *(t[0][a] | t[1][b] | t[2][c] for t in turns))

    backs = []  # (跳んだ後のペグの穴, 空いている2つの穴)
    for r, c in holes:
        for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            if (r + 2 * a, c + 2 * b) in index:
                backs.append((1 << index[r, c], 1 << index[r + a, c + b] | 1 << index[r + 2 * a, c + 2 * b]))
    masks = [base.bit(*p) for p in holes]
    now = {least(1 << i) for i in range(33)}
    for pegs in range(2, most + 1):
        begin = time.time()
        now = {least(x ^ to | two) for x in now for to, two in backs if x & to and not x & two}
        print(f"ペグ{pegs}: 盤の回転・反転でそろえた並び {len(now):,}（{time.time() - begin:.0f}秒）", flush=True)
        if pegs < first:
            continue
        begin = time.time()
        states = [(x, sum(m for i, m in enumerate(masks) if x >> i & 1)) for x in sorted(now)]
        random.Random(base.SEED).shuffle(states)
        hits, tried = [], 0
        with Pool(WORKERS) as pool:
            for part in pool.imap(_classify, [states[i : i + 200] for i in range(0, len(states), 200)]):
                hits += part
                tried = min(tried + 200, len(states))
                if tried >= limit:
                    break
            pool.terminate()
        save(f"whole{pegs}", {"all": len(states), "tried": tried, "seconds": time.time() - begin, "hits": hits})
        print(
            f"  調べた {tried:,} 当たり "
            + " ".join(f"L{k} {sum(h[2] == k for h in hits):,}" for k in LEVELS)
            + f"（{time.time() - begin:.0f}秒、{WORKERS}本）",
            flush=True,
        )


# --- 似た問題
#
# 山場      外れる所のうち、読む並びが最も多い所の並び。L1 には無い
# k 手で合流  2問をそれぞれ自然な手で k 回まで跳び進めると、同じ形の並びになり、外れる所がまだその先に残っている
#           （片方がもう片方の途中から始まる問題も含む）。L1 は外れる所が無いので、形が同じになれば合流とする

RULES = {
    "今の決まり": ("moved",),
    "＋ペグが1つ多いだけを除く": ("moved", "added"),
    "＋1手で合流も除く": ("moved", "added", "join1"),
    "＋2手で合流も除く": ("moved", "added", "join1", "join2"),
    "＋山場が同じも除く": ("moved", "added", "join1", "join2", "crux"),
}


def code(fig):
    return sum(1 << 7 * r + c for r, c in fig)


def figure(s):
    return code(base.figure(s))


class Problem:
    """当たりの1問と、似た問題を見つけるための形。"""

    def __init__(self, hit, reader):
        self.key, self.state, self.level, self.depth, self.read, self.traps, self.total, self.first, self.losing = hit
        self.pegs = self.state.bit_count()
        self.figure = figure(self.state)
        self.removed = {code(f) for f in base.one_removed(self.state)}
        self.reader, self.spots, self.route, now = reader, {}, [], {self.state}
        while now:
            ahead = {s for s in now if self.level == 1 or self.ahead(s)}
            self.route.append({figure(s) for s in ahead})
            now = {n for s in now for n in self.picks(s)}
        most = max(self.spots.values(), default=0)
        self.crux = {f for f, n in self.spots.items() if n == most}
        self.crux_pegs = max((f.bit_count() for f in self.crux), default=0)
        del self.reader

    def picks(self, s):
        return self.reader.picks(s, "natural", self.depth)[0] if s & s - 1 else []

    def ahead(self, s):
        """この並びか、自然な手で進んだ先に、外れる所があるか。"""
        if not s & s - 1:
            return False
        reader = self.reader
        chosen, best = reader.picks(s, "natural", self.depth)
        look = reader.styles["natural"]
        wrong = [n for n in reader.jumps(s) if reader.notice(n) and reader.notice(n) < self.depth and look(s, n) <= best]
        if wrong:
            self.spots[figure(s)] = len(frozenset().union(*map(reader.refute, wrong)))
        return any([self.ahead(n) for n in chosen]) or bool(wrong)

    def tags(self, rule):
        """同じ札を持つ2問は、似た問題とする。"""
        kinds = RULES[rule]
        out = {("moved", x) for x in self.removed}
        if "added" in kinds:  # 自分の形の札が、ペグの1つ多い問題の「1つ除いた形」とぶつかる
            out.add(("moved", self.figure))
        for k in (1, 2):
            if f"join{k}" in kinds:
                out |= {("join", x) for now in self.route[: k + 1] for x in now}
        if "crux" in kinds:
            out |= {("crux", x) for x in self.crux}
        return out


def _annotate(hits):
    reader, out = base.Reader(base.BOARD), []
    for hit in hits:
        out.append(Problem(hit, reader))
        reader.trim()
    return out


def problems(suffix=""):
    """レベルとペグの数の組ごとの当たり。全部を数えた並びから、でたらめな順。"""
    cells, tried = {}, {}
    for pegs in range(6, 12):
        try:
            data = load(f"whole{pegs}{suffix}")
        except FileNotFoundError:
            continue
        tried[pegs] = (data["tried"], data["all"], data["seconds"])
        for hit in data["hits"]:
            cells.setdefault((hit[2], pegs), []).append(hit)
    kept = os.path.join(STORE, f"annotated{suffix}.pickle")  # 2回目からは、形を調べ直さない
    if os.path.exists(kept):
        with open(kept, "rb") as f:
            before, out = pickle.load(f)
        if before == tried:
            return out, tried
    with Pool(WORKERS) as pool:
        for cell, hits in cells.items():
            parts = pool.imap(_annotate, [hits[i : i + 100] for i in range(0, len(hits), 100)])
            cells[cell] = [p for part in parts for p in part]
    cells = dict(sorted(cells.items()))
    with open(kept, "wb") as f:
        pickle.dump((tried, cells), f)
    return cells, tried


def thin(group, rule, most=10**9, same_crux=10**9):
    """先頭から順に、採った問題と似ていないものだけを採る。同じ山場は same_crux 問まで。"""
    used, count, out = set(), {}, []
    for p in group:
        if len(out) >= most:
            break
        tags = p.tags(rule)
        if not tags & used and all(count.get(x, 0) < same_crux for x in p.crux):
            used |= tags
            for x in p.crux:
                count[x] = count.get(x, 0) + 1
            out.append(p)
    return out


def select(cells, level, want=10**9, rule="今の決まり", same_crux=10**9):
    """ペグの数を順に回し、どのペグの数も同じ数ずつ採る。尽きたペグの数の分は、残りのペグの数で埋める。"""
    groups = {pegs: iter(g) for (k, pegs), g in cells.items() if k == level}
    taken, used, count, out = dict.fromkeys(groups, 0), set(), {}, []
    while groups and len(out) < want:
        pegs = min(groups, key=lambda k: (taken[k], k))
        for p in groups[pegs]:
            tags = p.tags(rule)
            if not tags & used and all(count.get(x, 0) < same_crux for x in p.crux):
                used |= tags
                for x in p.crux:
                    count[x] = count.get(x, 0) + 1
                taken[pegs] += 1
                out.append(p)
                break
        else:
            del groups[pegs]
    return out


def growth():
    """候補を増やしたときの、似た問題を除いて採れる数。"""
    cells, tried = problems()
    print("1つにできる並び（盤の回転・反転でそろえた）を、でたらめな順に 1/16・1/8・1/4・1/2・全部 まで見たときに採れる数")
    for (level, pegs), group in cells.items():
        seen, every, _ = tried[pegs]
        row = [len(thin(group[: len(group) // part], "今の決まり")) for part in (16, 8, 4, 2, 1)]
        print(
            f"  L{level} ペグ{pegs:2} 並び{every:,} のうち {seen:,} を調べた 当たり{len(group):,} 形{len({p.figure for p in group}):,}"
            f" 山場の種類{len({x for p in group for x in p.crux})} | 採れる数 {row}", flush=True,
        )
    made = {}
    for pegs in (7, 8, 9):
        try:
            data = load(f"sample{pegs}")
        except FileNotFoundError:
            continue
        for level in (1, 2):
            hits = [h for h in data["hits"] if h[2] == level]
            if not hits:
                continue
            with Pool(WORKERS) as pool:
                group = [p for part in pool.map(_annotate, [hits[i : i + 100] for i in range(0, len(hits), 100)]) for p in part]
            row = [
                f"{n // 1000}千候補で{len(thin([p for p in group if p.key < n], '今の決まり'))}"
                for n in (10000, 20000, 40000, 80000, 160000) if n <= data["tried"]
            ]
            print(f"  1つのペグから逆向きにでたらめに作る候補 L{level} ペグ{pegs}: " + "、".join(row))
            made[level, pegs] = group
    for name, source in (("でたらめに作る候補", made), ("全部の並び", cells)):
        group = [p for (level, _), g in source.items() if level == 2 for p in g]
        if group:
            n = crux_count(group)
            print(
                f"  L2 の当たり全部 {name}: {len(group):,}問 山場の種類{len(n)} 多い3つの割合 {100 * sum(n[:3]) / len(group):.0f}%"
                f" 採る決まりで採れる数 {len(select(source, 2, rule=RULE, same_crux=SAME_CRUX[2]))}"
            )


def crux_count(group):
    out = {}
    for p in group:
        for x in p.crux:
            out[x] = out.get(x, 0) + 1
    return sorted(out.values(), reverse=True)


def within(group, span):
    """続けて span 問遊んだとき、同じ山場に2回以上出会う割合（番号順）と、でたらめに選んだときの割合。"""
    def again(part):
        seen = [x for p in part for x in p.crux]
        return len(seen) > len(set(seen))
    rng = random.Random(base.SEED)
    straight = [again(group[i : i + span]) for i in range(len(group) - span + 1)]
    chance = [again(rng.sample(group, span)) for _ in range(4000)]
    return statistics.fmean(straight), statistics.fmean(chance)


def similar():
    """今の決まりで500問を採ったときに残る、似た問題。"""
    cells, _ = problems()
    plan = final_pool(cells)
    for level, group in [(k, select(cells, k, 500)) for k in LEVELS] + list(plan.items()):
        if group is plan[1]:
            print("採る案の問題集")
        later, pairs = {k: 0 for k in ("added", "join1", "join2")}, {k: 0 for k in ("added", "join1", "join2")}
        for i, p in enumerate(group):
            hit = dict.fromkeys(later, 0)
            for q in group[:i]:
                added = p.figure in q.removed or q.figure in p.removed
                hit["added"] += added
                for k in (1, 2):
                    a = set().union(*p.route[: k + 1])
                    hit[f"join{k}"] += not a.isdisjoint(set().union(*q.route[: k + 1]))
            for k in later:
                later[k] += bool(hit[k])
                pairs[k] += hit[k]
        text = (
            f"  L{level} {len(group)}問 | 前の番号に似た問題がある: ペグが1つ多いだけ {later['added']}（{pairs['added']}組）"
            f" 1手で合流 {later['join1']}（{pairs['join1']}組） 2手で合流 {later['join2']}（{pairs['join2']}組）"
        )
        if level > 1:
            n = crux_count(group)
            text += (
                f" | 山場の種類{len(n)} 多い順 {n[:5]} 1回だけの山場{n.count(1)}"
                f" 山場のペグ {base.spanned([p.crux_pegs for p in group])}"
                f" | でたらめに10問遊ぶと同じ山場に2回以上出会う {100 * within(group, 10)[1]:.0f}%"
            )
        print(text, flush=True)


CAPS = (1, 2, 3, 4, 5, 8, 10**9)


def sizes():
    """似た問題の除き方ごとに、採れる数の上限。"""
    cells, tried = problems()
    print("ペグの数ごとの (調べた並び, 全部, 秒)", tried)
    for level in LEVELS:
        for rule in list(RULES)[:4]:
            row = []
            for cap in CAPS if level > 1 else CAPS[-1:]:
                group = select(cells, level, rule=rule, same_crux=cap)
                by = [sum(p.pegs == k for p in group) for k in range(LEVELS[level]["pegs"][0], LEVELS[level]["pegs"][1] + 1)]
                row.append(f"{'制限なし' if cap > 100 else cap}: {len(group)}{by}")
            print(f"  L{level} {rule} | 同じ山場の上限ごとに [ペグの数ごと] " + " ".join(row), flush=True)



def _wide(job):
    """基準表のペグの数だけを広げて分ける。"""
    level, pegs, start, count = job
    kept = LEVELS[level]["pegs"]
    LEVELS[level]["pegs"] = (pegs, pegs)
    hits = [h for h in _candidates((pegs, start, count)) if h[2] == level]
    LEVELS[level]["pegs"] = kept
    return _annotate(hits)


def wider():
    """L2・L3 のペグの数を1つ広げると、山場の種類が増えるか。逆向きにでたらめに作った候補で比べる。"""
    with Pool(WORKERS) as pool:
        for level, sizes_ in ((2, (9, 10)), (3, (10, 11))):
            known = {x for g in problems()[0].items() if g[0][0] == level for p in g[1] for x in p.crux}
            for pegs in sizes_:
                count = 20000 if pegs < 11 else 8000
                parts = pool.map(_wide, [(level, pegs, i, 100) for i in range(0, count, 100)])
                group = [p for part in parts for p in part]
                new = {x for p in group for x in p.crux} - known
                n = crux_count(group)
                print(
                    f"  L{level} ペグ{pegs} 候補{count:,} 当たり{len(group)} 山場の種類{len(n)} 多い3つの割合 {100 * sum(n[:3]) / len(group):.0f}%"
                    f" 今のペグの数に無い山場{len(new)} | 1手で合流も除いて採れる数 上限3: {len(thin(group, '＋1手で合流も除く', same_crux=3))} 上限5: {len(thin(group, '＋1手で合流も除く', same_crux=5))}",
                    flush=True,
                )


# --- 採る案: 件数・似た問題の除き方・並び

COUNTS = {1: 200, 2: 150, 3: 300, 4: 300, 5: 500}
RULE = "＋1手で合流も除く"
SAME_CRUX = {1: 10**9, 2: 3, 3: 2, 4: 2, 5: 1}


def arrange(group):
    """ペグの数を件数の割合どおりに混ぜ、同じ山場の問題は番号を離す。"""
    rng = random.Random(base.SEED)
    total, kinds = {}, {}
    for p in group:
        total[p.pegs] = total.get(p.pegs, 0) + 1
        kinds.setdefault(min(p.crux, default=p.figure), []).append(p)
    wait = {pegs: [] for pegs in total}
    for same in kinds.values():  # 同じ山場の m 問を、全体を m 等分した所に1問ずつ置く
        shift = rng.random()
        for j, p in enumerate(same):
            wait[p.pegs].append(((j + shift) / len(same), p.key, p))
    for w in wait.values():
        w.sort(key=lambda x: x[:2], reverse=True)
    done, out = dict.fromkeys(total, 0), []
    while len(out) < len(group):
        pegs = max((k for k in wait if wait[k]), key=lambda k: ((len(out) + 1) * total[k] / len(group) - done[k], -k))
        done[pegs] += 1
        # 直前の9問と同じ山場なら、後ろの問題を先に出す
        recent = {x for p in out[-9:] for x in p.crux}
        w = wait[pegs]
        at = next((i for i in range(len(w) - 1, -1, -1) if w[i][2].crux.isdisjoint(recent)), len(w) - 1)
        out.append(w.pop(at)[2])
    return out


def final_pool(cells, counts=None):
    """レベルごとに採って並べる。レベルをまたいで同じ形は入れない。"""
    out, figures = {}, set()
    for level, want in (counts or COUNTS).items():
        rest = {k: [p for p in g if p.figure not in figures] for k, g in cells.items() if k[0] == level}
        group = select(rest, level, want, RULE, SAME_CRUX[level])
        figures |= {p.figure for p in group}
        out[level] = arrange(group)
    return out


def counts():
    """レベルごとの件数の候補に、同じ山場の上限がいくつ要るかと、そのとき同じ山場に出会う割合。

    候補の順を入れ替えて8回採り、いつもそろう最小の上限を探す。
    """
    cells, _ = problems()
    for level in range(2, 6):
        mine = {k: g for k, g in cells.items() if k[0] == level}
        mixed = [{k: random.Random(f"{i}:{k}").sample(g, len(g)) for k, g in mine.items()} for i in range(8)]
        for want in (100, 150, 200, 300, 400, 500, 1000):
            for cap in (1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 30, 50, 10**9):
                if all(len(select(m, level, want, RULE, cap)) == want for m in mixed):
                    group = select(mine, level, want, RULE, cap)
                    n = crux_count(group)
                    print(
                        f"  L{level} {want}問: 同じ山場の上限 {cap if cap < 1000 else 'なし'} 山場の種類{len(n)} 最も多い山場{n[0]}問"
                        f" でたらめに10問で同じ山場に2回以上 {100 * within(group, 10)[1]:.0f}%"
                        f" ペグの数ごと {[sum(p.pegs == k for p in group) for k in range(7, 12)]}", flush=True,
                    )
                    break
            else:
                print(f"  L{level} {want}問: 1手で合流を除くと、そろわない（最多 {max(len(select(m, level, want, RULE)) for m in mixed)}問）", flush=True)


def final():
    """採る案で問題集を作り、確かめる。"""
    cells, _ = problems()
    for level, group in final_pool(cells).items():
        pegs = [sum(p.pegs == k for p in group) for k in range(6, 12)]
        n = crux_count(group)
        print(
            f"  L{level} {len(group)}問 ペグ6〜11の数 {pegs} 深さ {base.spanned([p.depth for p in group])} 読む並び {base.spanned([p.read for p in group])}"
            f" 外れる所 {base.spanned([p.traps for p in group])} 読む並びの合計 {base.spanned([p.total for p in group])}"
            + (f" | 山場の種類{len(n)} 多い順{n[:3]} でたらめに10問で同じ山場に2回以上 {100 * within(group, 10)[1]:.0f}%" if level > 1 else "")
        )
        wrong = 0
        for p in group:  # ビット演算を使わない別の手順で測り直す
            got = base.plain_measure(base.draw(p.state, base.BOARD))
            want = {"depth": p.depth, "read": p.read, "traps": p.traps, "total": p.total, "first": p.first, "losing": p.losing}
            wrong += any(got[k] != v for k, v in want.items())
            wrong += got["others"] < LEVELS[level]["depth"][0]
        print(f"     別の手順で全問を測り直した食い違い {wrong}", flush=True)
    for part in (8, 4, 2):
        fewer = {k: g if k[1] < 10 else g[: len(g) // part] for k, g in cells.items()}
        sizes_ = {k: len(g) for k, g in final_pool(fewer).items()}
        print(f"ペグ10・11個を、調べた並びの 1/{part} だけにしたときに採れる数（同じ件数で打ち切り） {sizes_}", flush=True)
    print("候補の順を入れ替えて20回採り直したときの、採れる数の上限（最少・中央・最多）")
    for level, want in COUNTS.items():
        if level == 5:
            continue
        got = []
        for i in range(20):
            mixed = {k: random.Random(f"{i}:{k}").sample(g, len(g)) for k, g in cells.items() if k[0] == level}
            got.append(len(select(mixed, level, 2 * want, RULE, SAME_CRUX[level])))
        print(f"  L{level} 要る数{want}: {min(got)}・{statistics.median(got):g}・{max(got)}（{2 * want}問で打ち切り）", flush=True)


def order():
    cells, _ = problems()
    plan = final_pool(cells)
    print("並べ方ごとの偏り。同じ山場の番号の差は、最も近い2問の差")
    for level, group in plan.items():
        picked = sorted(group, key=lambda p: p.key)
        ways = {
            "ペグの数の順": sorted(picked, key=lambda p: p.pegs),
            "でたらめ": random.Random(base.SEED).sample(picked, len(picked)),
            "採る案": group,
        }
        for name, g in ways.items():
            longest = run = 1
            for a, b in zip(g, g[1:]):
                run = run + 1 if a.pegs == b.pegs else 1
                longest = max(longest, run)
            last, near = {}, len(g)
            for i, p in enumerate(g):
                for x in p.crux:
                    near = min(near, i - last.get(x, -len(g)))
                    last[x] = i
            number = list(range(len(g)))
            print(
                f"  L{level} {name}: 同じペグの数が続く最長 {longest}、ペグの平均 前半{statistics.fmean(p.pegs for p in g[: len(g) // 2]):.2f} 後半{statistics.fmean(p.pegs for p in g[len(g) // 2 :]):.2f}"
                f"、番号と読む並びの順位相関 {base.rho(number, [p.read for p in g])}"
                + (f"、同じ山場の番号の差 {near}、続けて10問で同じ山場に2回以上 {100 * within(g, 10)[0]:.0f}%" if level > 1 else "")
            )


def bytes_():
    """1問の持ち方と件数ごとの大きさ。JSON は1問1行、gzip は既定の強さ。"""
    cells, _ = problems()
    plan = final_pool(cells)
    hole = {p: i for i, p in enumerate(base.shape(base.BOARD))}
    number = lambda s: sum(1 << hole[c] for c in base.cells(s))
    ints = lambda p: [p.depth, p.read, p.traps, p.total]
    forms = {
        "行を / で区切った文字列": lambda p: ["/".join(r.replace(" ", "") for r in base.draw(p.state, base.BOARD))],
        "行を / で区切った文字列＋整数4つ": lambda p: ["/".join(r.replace(" ", "") for r in base.draw(p.state, base.BOARD)), *ints(p)],
        "33文字の文字列＋整数4つ": lambda p: ["".join(r.replace(" ", "") for r in base.draw(p.state, base.BOARD)), *ints(p)],
        "16進の数＋整数4つ": lambda p: [f"{number(p.state):x}", *ints(p)],
    }

    def size(levels, form):
        line = lambda p: "      " + json.dumps(form(p), separators=(",", ":"))
        rows = ",\n".join(f'    "{k}": [\n' + ",\n".join(map(line, g)) + "\n    ]" for k, g in levels.items())
        raw = ('{\n  "generatorVersion": "1",\n  "levels": {\n' + rows + "\n  }\n}\n").encode()
        return f"{len(raw) / 1000:.0f}KB / gzip {len(gzip.compress(raw, mtime=0)) / 1000:.1f}KB"

    for name, form in forms.items():
        print(f"  採る案 {sum(map(len, plan.values()))}問 {name}: {size(plan, form)}")
    form = forms["行を / で区切った文字列＋整数4つ"]
    for each in (200, 300, 500):
        levels = {k: select(cells, k, each) for k in LEVELS}
        print(f"  各{each}問（計{sum(map(len, levels.values()))}、今の決まり）: {size(levels, form)}")
    games = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../../../frontend/src/games")
    for game in sorted(os.listdir(games)):
        path = os.path.join(games, game, "problem/problem-pool.json")
        if os.path.exists(path):
            with open(path, "rb") as f:
                raw = f.read()
            print(f"  既存 {game}: {[len(v) for v in json.loads(raw)['levels'].values()]} {len(raw) / 1000:.0f}KB / gzip {len(gzip.compress(raw, mtime=0)) / 1000:.1f}KB")


def play():
    """件数ごとの、集め切る日数・次の1問が新しい確率・台紙の段数。"""
    for n in (100, 150, 200, 300, 500, 1000):
        days = "・".join(f"{-(-n // k)}" for k in (3, 5, 10, 20))
        # 未挑戦だけに絞らず、全部の問題から均等に選ばれるとき
        fresh = "・".join(f"{100 * (1 - 1 / n) ** k:.0f}%" for k in (30, 100, 300))
        rows = []
        for screen in (375, 393):  # frontend/src/features/zukan/ui/zukan-sheet-layout.ts の式
            width, square = screen - 24 - int(screen / 7.6), 30 if n <= 250 else 24
            columns = width // square
            rows.append(f"幅{screen}pxで{columns}列{-(-n // columns)}段({-(-n // columns) * square}px)")
        print(f"  {n}問: 1日3・5・10・20問で {days}日 | 30・100・300回遊んだ後に次が新しい {fresh} | 10問で埋まる {1000 / n:.1f}% | " + "、".join(rows))


def check():
    reader, wrong, seen = base.Reader(base.BOARD), 0, 0
    for pegs, count in ((6, 1500), (7, 1500), (8, 1500), (9, 2000), (10, 1000), (11, 400)):
        for i in range(count):
            s = reader.make(random.Random(f"{base.SEED}:{base.BOARD}:{pegs}:0.0:{i}"), pegs)
            f = reader.measure(s)
            level, got = base.level_of(f), classify(reader, s)
            want = level and (level, f["depth"], f["read"], f["traps"], f["total"], f["first"], f["losing"])
            seen += bool(level)
            wrong += want != got
            reader.trim()
    print(f"7,900候補、当たり{seen}、食い違い{wrong}")


def main():
    args = sys.argv[1:]
    commands = {
        "whole": lambda: whole(*map(int, args[1:])), "gather": lambda: gather(int(args[1]), int(args[2])), "check": check,
        "growth": growth, "similar": similar, "sizes": sizes, "wider": wider, "counts": counts, "final": final,
        "order": order, "bytes": bytes_, "play": play,
    }
    if not args or args[0] not in commands:
        sys.exit(__doc__)
    begin = time.time()
    commands[args[0]]()
    print(f"（{time.time() - begin:.0f}秒）")


if __name__ == "__main__":
    main()
