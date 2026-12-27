"""ことば当ての「問題供給」の調査。答えの候補の一覧を作り、件数・確かめる量・並びを測る。

使い方（candidates のほかは標準ライブラリだけ。4並列）:
  python3 kotoba_ate_supply.py candidates <辞書のディレクトリ> <文字数> <頻度の下限> <出力の名前>   答えの候補の一覧を書く
                                                                 5 2.5 kotoba_ate_answer_candidates.tsv
                                                                 4 3.5 kotoba_ate_answer_candidates_4.tsv
  python3 kotoba_ate_supply.py judged                            標本の判定から、確かめて残る割合を出す
  python3 kotoba_ate_supply.py fill <基準> <頻度の下限> <番号>   残る割合で間引いた一覧から、問題集を1つ作る（1回約1〜3分）
  python3 kotoba_ate_supply.py order <基準> <頻度の下限> <番号>                 fill で作った問題集の並び・単調さ・大きさ
  python3 kotoba_ate_supply.py count                             件数ごとに、解いた問題がまた出る割合

基準（確かめる問いの厳しさ）: child = 小学校高学年に説明なしで通じる、adult = 大人ならだれでも意味が分かる、
  wide = 大人でも人による言葉まで残す
"""
import collections
import csv
import gzip
import json
import math
import os
import random
import re
import statistics as st
import sys
import time
from pathlib import Path

import kotoba_ate_difficulty as D

HERE = Path(__file__).parent
SEED = 20261223
LIST = HERE / "kotoba_ate_answer_candidates.tsv"
FIXED = ("名詞", "形状詞", "副詞", "感動詞")


def patterns(word):
    return [word[:p] + "*" + word[p + 1:] for p in range(len(word))]


def relatives(words):
    """1か所だけ違う言葉の多さ（その言葉を含む。場所を変えて最大）"""
    count = collections.Counter(p for w in words for p in patterns(w))
    return {w: max(count[p] for p in patterns(w)) for w in words}


def cmd_candidates(folder, length="5", low="2.5", name=LIST.name):
    """辞書（SudachiDict 20260428 の small_lex.csv と core_lex.csv）と wordfreq 3.1.1 が要る。ほかのサブコマンドは要らない"""
    from wordfreq import get_frequency_dict

    length, low, target = int(length), float(low), HERE / name
    zipf_of = {w: math.log10(f) + 9 for w, f in get_frequency_dict("ja").items()}
    hira = lambda t: "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヴ" else c for c in t)
    entries, normal, cost = collections.defaultdict(dict), set(), collections.defaultdict(dict)
    for source in ("small", "core"):
        for r in csv.reader(open(Path(folder) / f"{source}_lex.csv", encoding="utf-8", newline="")):
            surface, value, pos, pos2, kana = r[4], int(r[3]), r[5], r[6], hira(r[11])
            if pos not in FIXED + ("動詞", "形容詞", "代名詞") or pos2 == "数詞" or not re.fullmatch("[ぁ-ゔー]+", kana):
                continue
            if pos2 == "固有名詞":  # 国の名前の読み（中国→ちゅうごく）とだけ比べる。ほかの地名と人名には珍しい読みが多く、中央・寿命まで外れる
                if r[8] == "国":
                    cost[surface][kana] = min(value, cost[surface].get(kana, 99999))
                continue
            normal.add(kana)
            cost[surface][kana] = min(value, cost[surface].get(kana, 99999))
            if len(kana) == length and pos in FIXED:
                entries[kana].setdefault(surface, pos)
    out, dropped = [], collections.Counter()
    swap = str.maketrans("じず", "ぢづ")
    for kana, surfaces in entries.items():
        top = max(zipf_of.get(s, 0) for s in surfaces)
        # その読みがいちばんふつうの読みである表記だけで、頻度の値と代表の表記を決め直す
        usual = [s for s in surfaces if cost[s][kana] <= min(cost[s].values())]
        zipf, surface = max(((zipf_of.get(s, 0), s) for s in usual), default=(0, ""))
        if top < low:
            continue
        if set(kana) & set("をぢづゔゎゐゑ"):
            dropped["使わない文字"] += 1
        elif not usual or zipf < low:
            dropped["もっとふつうの読みがある（表記を選び直すと頻度の値が下限未満）"] += 1
        elif kana.endswith("ー") and kana[:-1] in normal:
            dropped["語末の「ー」が無くても見出しがある"] += 1
        elif any(kana[:i] + kana[i].translate(swap) + kana[i + 1:] in {k for k in cost[surface]} for i in range(length) if kana[i] in "じず"):
            dropped["ぢ・づでも書ける"] += 1
        else:
            other = min((v for k, v in cost[surface].items() if k != kana), default=99999)
            out.append((kana, surface, zipf, "別の読みもある" if other - cost[surface][kana] < 1500 else "", zipf < top - 0.005))
    family = relatives([r[0] for r in out])
    out.sort(key=lambda r: (family[r[0]] < 4, -r[2], r[0]))
    lines = ["順\t読み\t表記\t頻度の値\t似た言葉の数\t注意"] + [f"{i}\t{k}\t{s}\t{z:.2f}\t{family[k]}\t{note}" for i, (k, s, z, note, _) in enumerate(out, 1)]
    target.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("候補", len(out), "機械で外した", dict(dropped), "表記を選び直した", sum(r[4] for r in out), "注意つき", sum(bool(r[3]) for r in out))


def rows():
    out = []
    for line in LIST.read_text(encoding="utf-8").splitlines()[1:]:
        _, kana, surface, zipf, family, note = line.split("\t")
        out.append((kana, surface, float(zipf), int(family), note))
    return out


def stratum(family, zipf):
    return ("1-3", "4-7", "8-")[(family >= 4) + (family >= 8)], ("2.5", "3.0", "3.5")[(zipf >= 3) + (zipf >= 3.5)]


# 調査役（AI 1人）が層ごとに50語を読んだ判定。書いていない番号は child で残る言葉
#   c 大人ならだれでも意味が分かるが、小学生には説明が要る   b 大人でも人による   t 専門語   o 古語
#   r その読み・書き方がふつうでない   g 性・犯罪・死や病気などの重い題材   p 固有名詞   u 単独の言葉として不自然   f 外国語のまま
JUDGED = {
    ("1-3", "2.5"): "1b2r4f5b6b9f10c12c13f14f15t16g18c20t21b22b23b24b27b28t29b31o32c33b34c35u36b39t45g46f47c",
    ("1-3", "3.0"): "2f6b7b10f11c13c14c15c16u17u20t23b25c26c28b30g32f33c34c35u37c38b40c43u44f46f47f48c",
    ("1-3", "3.5"): "4c5c7g11g13c19b20b21c26c29c30c32c39b40c41c45c47c48c",
    ("4-7", "2.5"): "0b1b2b3r4b5b6b7o10b11o12b13b14t15c16c17b18p20t21c22b23t24b25o26f27b28t29c30r31g33b34b35c36c37b38b39b41b42b43c44r45g46b47c48b49b",
    ("4-7", "3.0"): "0c2c3b4b5c6p7b9r10b11b12c13g14b16b18c21p22f23b24c25b26g27c28c29b30c31r32c33f34c35b36c37r38b39f41b42c43f44c45b47c48c49c",
    ("4-7", "3.5"): "1c2g7c8c13b17b19c23c24c26c28b29f36b38c41c43c44b45c47c48c49g",
    ("8-", "2.5"): "0t1b4g5b6r7c8b9b10b11c13b14b16b17b18b19b20b21b22b23b24t25b26b27p28u29b30c31b32c33b34b35b36b37r38c39b40t41o42b43b44b45g46b47c48g",
    ("8-", "3.0"): "0u1c2b3c4b5g6b7c8b9b10b11c12b13b15c16c17b19c20b21b22c24c25c26c27u28b29c32c34b36b37b39b40b41b43c44b47c48b",
    ("8-", "3.5"): "1c2c3b6c7c8c13c15c16r18c19c22c23c25c29c32c36t37b38c45b48c49c",
}
KEEP = {"child": "", "adult": "c", "wide": "cb"}


def survive():
    """層ごとの、確かめて残る割合"""
    out = {}
    for key, text in JUDGED.items():
        codes = collections.Counter(re.findall("[a-z]", text))
        for bar, extra in KEEP.items():
            out[bar, key] = 1 - sum(v for c, v in codes.items() if c not in extra) / 50
    return out


def cmd_judged():
    pool = collections.defaultdict(list)
    for r in rows():
        pool[stratum(r[3], r[2])].append(r)
    if "-v" in sys.argv:
        for key in sorted(pool):
            picked = random.Random(f"{SEED}-{'8+' if key[0] == '8-' else key[0]}-{key[1]}").sample(pool[key], 50)
            print(key, " ".join(f"{i}:{r[0]}/{r[1]}" for i, r in enumerate(picked)))
    rate = survive()
    print("似た言葉の数・頻度の値 | 候補 | 残る割合 child adult wide")
    for key in sorted(pool):
        print(*key, "|", len(pool[key]), "|", *[f"{rate[b, key]:.0%}" for b in KEEP])
    for bar in KEEP:
        for low in ("3.0", "2.5"):
            keys = [k for k in pool if k[1] >= low]
            total = sum(len(pool[k]) * rate[bar, k] for k in keys)
            var = sum(len(pool[k]) ** 2 * (q := (50 * rate[bar, k] + 1) / 52) * (1 - q) / 50 * (1 - 50 / len(pool[k])) for k in keys)
            many = sum(len(pool[k]) * rate[bar, k] for k in keys if k[0] != "1-3")
            print(bar, f"頻度の値 {low} 以上を読む量 {sum(len(pool[k]) for k in keys)}語 → 残る {total:.0f} ±{1.96 * math.sqrt(var):.0f}（うち似た言葉が4つ以上の候補 {many:.0f}）")
    codes = collections.Counter(c for t in JUDGED.values() for c in re.findall("[a-z]", t))
    print("判定の内訳（450語）", dict(codes))


# --- 問題集を作る ---
def vocabulary(bar, low, number):
    """残る割合で間引いた一覧を、難易度の調査コードの人の語彙に差し替える。外した言葉と動詞・形容詞は調べるためにだけ使える"""
    rng = random.Random(f"{SEED}-{bar}-{number}")
    bar, _, cut = bar.partition("*")  # adult*0.85 は、2人目がさらに15%を外したとき
    rate = {k: v * float(cut or 1) for k, v in survive().items()}
    kept, rest = [], []
    for kana, surface, zipf, family, _ in rows():
        keep = rng.random() < rate[bar, stratum(family, zipf)] and zipf >= low
        (kept if keep else rest).append((kana, 5, "名詞" if keep else "動詞", zipf))
    known = {r[0] for r in kept + rest}
    verbs = [r for r in D.ROWS if r[1] == 5 and r[2] in ("動詞", "形容詞") and r[3] >= 3 and r[0] not in known]
    D.ROWS = kept + [r for r in rest if r[3] >= 3] + verbs
    return D.ready(5, 0)


OPENERS = {1: 4, 2: 4, 3: 8, 4: 8, 5: 8}  # 答えごとに集める最初の1語の数


def solvable(people, mem, left):
    """残り left 回で、残る言葉のどれが答えでも当てられる手順が見つかるか。見つかれば保証の深さは必ず left 以下。
    難易度の調査の guarantee より調べる言葉を4分の1に減らして速くした版で、見落とす側にだけ外れる（供給を少なめに数える）"""
    n = len(mem)
    if n <= left:
        return True
    if left <= 1:
        return False
    best = None
    for g in mem + list(range(n % 4, len(people.words), 4)):
        row = people.row(g)
        sizes = collections.Counter([row[i] for i in mem])
        score = (max(sizes.values()), sum(v * v for v in sizes.values()))
        if best is None or score < best[0]:
            best = (score, g)
        if score[0] == 1:
            break
    if best[0][0] == n:
        return False
    row, parts = people.row(best[1]), {}
    for i in mem:
        if i != best[1]:
            parts.setdefault(row[i], []).append(i)
    return all(solvable(people, b, left - 1) for b in sorted(parts.values(), key=len, reverse=True))


def options(answer):
    """答え1つについて、レベルごとに使える最初の1語を集める"""
    people, rng = D.PEOPLE, random.Random(SEED * 5 + answer)
    got, tried = collections.defaultdict(list), collections.Counter()
    top = FAMILY[answer]
    reach = {lv for lv, ((a, _), _) in D.LEVELS.items() if top >= a}
    for opener in rng.sample(range(people.count), min(1000, people.count)):
        open_levels = {lv for lv in reach if len(got[lv]) < OPENERS[lv] and tried[lv] < 12}
        if not open_levels:
            break
        if opener == answer:
            continue
        mask = D.make(people, answer, [opener])
        n = mask.bit_count()
        if not 4 <= n <= 100:
            continue
        mem = D.members(mask)
        t = D.cluster(people, mem, answer)
        level = D.level_of(t, n)
        if level in open_levels:
            tried[level] += 1
            if solvable(people, mem, D.TRIES):
                got[level].append((opener, t, n))
    return {lv: v for lv, v in got.items() if v}


FAMILY = None


def place(data, quota, uses=1):
    """答えを uses 回まで（同じレベルでは1回）使い、各レベル quota まで置ける数を最大にする"""
    owner = {}  # (答え, 何回目) -> レベル
    def put(slot, seen):
        i = slot[0]
        for lv in sorted((lv for lv in data[i] if lv >= 3), reverse=True):
            if lv in seen or any(owner.get((i, u)) == lv for u in range(uses) if u != slot[1]):
                continue
            seen.add(lv)
            held = [s for s, v in owner.items() if v == lv]
            if len(held) < quota or any(put(s, seen) for s in held):
                owner[slot] = lv
                return True
        return False
    order = sorted((i for i in range(len(data)) if data[i]), key=lambda i: (len(data[i]), i))
    for u in range(uses):
        for i in order:
            put((i, u), set())
    # レベル1・2は使える答えが余るので、似た言葉の少ない答えから置き、上のレベルと答えの種類を分ける
    used = {i for i, _ in owner}
    spare = sorted((i for i in range(len(data)) if i not in used and data[i]), key=lambda i: (FAMILY[i] >= 4, random.Random(f"{SEED}-{i}").random()))
    for lv in (1, 2):
        for i in [i for i in spare if lv in data[i]][:quota]:
            owner[i, 0] = lv
            spare.remove(i)
    return owner


def assign_openers(data, owner):
    """最初の1語をどの問題でも別の言葉にする（二部グラフの割り当て）"""
    holder = {}
    def take(slot, seen):
        for opener, t, n in data[slot[0]][owner[slot]]:
            if opener in seen:
                continue
            seen.add(opener)
            if opener not in holder or take(holder[opener][0], seen):
                holder[opener] = (slot, t, n)
                return True
        return False
    missing = [s for s in sorted(owner) if not take(s, set())]
    return {slot: (o, t, n) for o, (slot, t, n) in holder.items()}, missing


def cmd_fill(bar, low, number):
    global FAMILY
    t0 = time.time()
    people = vocabulary(bar, float(low), number)
    FAMILY = D.families(people)
    data = D.run(options, range(people.count), 20)
    can = {lv: sum(lv in d for d in data) for lv in D.LEVELS}
    line = [f"{bar} {low} #{number}: 一覧 {people.count}語", f"レベルに使える答え {list(can.values())}"]
    for uses in (1, 2):
        owner = place(data, 200, uses)
        got = collections.Counter(owner.values())
        line.append(f"{uses}回まで使う {[got[lv] for lv in D.LEVELS]}")
        if uses == 1:
            single = owner
    openers, missing = assign_openers(data, single)
    line.append(f"別々の最初の1語が付かない問題 {len(missing)}")
    levels = {lv: [] for lv in D.LEVELS}
    for slot, (o, t, n) in sorted(openers.items()):
        levels[single[slot]].append([people.words[o], people.words[slot[0]], t, n])
    path = Path(CACHE) / f"fill_{bar}_{low}_{number}.json"
    path.write_text(json.dumps({"list": people.words[: people.count], "levels": levels}, ensure_ascii=False), encoding="utf-8")
    print(" | ".join(line), f"| {time.time() - t0:.0f}秒", flush=True)


# --- 並び・単調さ・大きさ ---
def clash(a, b):
    """並べて出したくない組。1か所だけ違う答え、終わりの3文字か始めの3文字が同じ答え"""
    a, b = a[1], b[1]
    return sum(x != y for x, y in zip(a, b)) == 1 or a[-3:] == b[-3:] or a[:3] == b[:3]


def arrange(items, number, gap=5):
    """seed で混ぜてから、手前 gap 問とぶつからないものを前から順に置く。置けるものが無ければ、ぶつかりが最も遠いものを置く"""
    left, out = sorted(items), []
    random.Random(f"{SEED}-order-{number}").shuffle(left)
    # 似た答えの多いものほど置きにくいので、残りの中でぶつかる相手の多いものを先に考える
    crowd = {tuple(x): sum(clash(x, y) for y in left if y is not x) for x in left}
    while left:
        near = out[-gap:][::-1]
        free = [x for x in left if not any(clash(x, y) for y in near)]
        if free:
            heavy = [x for x in free if crowd[tuple(x)] * 5 > len(left)]
            pick = (heavy or free)[0]
        else:
            pick = max(left, key=lambda x: next(i for i, y in enumerate(near) if clash(x, y)))
        left.remove(pick)
        out.append(pick)
    return out


def clashes(seq, gap):
    return sum(clash(seq[i], seq[j]) for i in range(len(seq)) for j in range(i + 1, min(len(seq), i + gap + 1)))


def cmd_order(bar, low, number):
    data = json.loads((Path(CACHE) / f"fill_{bar}_{low}_{number}.json").read_text(encoding="utf-8"))
    answers = {x[1] for v in data["levels"].values() for x in v}
    pool, value = {}, {r[0]: r[2] for r in rows()}
    print("L | 問 | ぶつかる組（隣 / 5問以内）混ぜただけ → 並べた後 | 終わり3文字の種類 最多 | 上位5つの終わりの割合 | ゃゅょを含む答え | 同じ場所だけ違う言葉のうち、ほかの問題の答え（同じレベル / 全レベル）")
    for lv, items in data["levels"].items():
        mixed = [clashes(random.Random(k).sample(items, len(items)), g) for g in (1, 5) for k in range(20)]
        pool[lv] = seq = arrange(items, number)
        ends = collections.Counter(x[1][-3:] for x in items)
        same, every, total = 0, 0, 0
        level_answers = {x[1] for x in items}
        for opener, answer, t, n in items:
            color = D.judge(opener, answer)
            left = [w for w in data["list"] if D.judge(opener, w) == color]
            p = max(range(5), key=lambda p: sum(w[:p] == answer[:p] and w[p + 1:] == answer[p + 1:] for w in left))
            kin = [w for w in left if w != answer and w[:p] == answer[:p] and w[p + 1:] == answer[p + 1:]]
            same, every, total = same + sum(w in level_answers for w in kin), every + sum(w in answers for w in kin), total + len(kin)
        print(lv, "|", len(items), "|", f"{st.mean(mixed[:20]):.1f} / {st.mean(mixed[20:]):.1f} → {clashes(seq, 1)} / {clashes(seq, 5)}", "|", len(ends), ends.most_common(1)[0], "|",
              f"{sum(c for _, c in ends.most_common(5)) / len(items):.0%}", [e for e, _ in ends.most_common(5)], "|", f"{sum(bool(set(x[1]) & set('ゃゅょ')) for x in items) / len(items):.0%}", "|",
              f"{same / max(total, 1):.0%} / {every / max(total, 1):.0%}")
        zipfs = sorted(value[x[1]] for x in items)
        print("   答えの頻度の値 10/50/90%", *[f"{zipfs[int(q * len(zipfs))]:.1f}" for q in (.1, .5, .9)], "| 始めの8問の答え", " ".join(x[1] for x in seq[:8]))
    size = lambda x: (len(b := json.dumps(x, ensure_ascii=False, separators=(",", ":")).encode()), len(gzip.compress(b, 9)))
    surface = {r[0]: r[1] for r in rows()}
    print("問題集の大きさ（JSON / gzip）: 最初の1語と答え", size([[x[0], x[1]] for v in pool.values() for x in v]),
          "＋表記", size([[x[0], x[1], surface[x[1]]] for v in pool.values() for x in v]),
          "＋表記・T・n", size([[x[0], x[1], surface[x[1]], *x[2:]] for v in pool.values() for x in v]), "答えの一覧すべて", size(data["list"]))
    openers = {x[0] for v in pool.values() for x in v}
    print("最初の1語", len(openers), "種類。ほかの問題の答えでもあるもの", len(openers & answers))


def cmd_count():
    print("件数 | 20・50・100・200問遊んだ後の次の1問が新しい割合 | 20問・50問までに、解いた問題が1回でも出る割合（直前の問題だけ除く均等な抽選）")
    for size in (100, 200, 300, 500):
        rng = random.Random(SEED)
        fresh, again = collections.Counter(), collections.Counter()
        for _ in range(4000):
            seen, last, hit = set(), None, False
            for turn in range(1, 202):
                x = rng.randrange(size)
                while x == last:
                    x = rng.randrange(size)
                fresh[turn] += x not in seen
                hit |= x in seen
                again[turn] += hit
                seen.add(x)
                last = x
        print(size, "|", " ".join(f"{fresh[k + 1] / 4000:.0%}" for k in (20, 50, 100, 200)), "|", " ".join(f"{again[k] / 4000:.0%}" for k in (20, 50)))


CACHE = os.environ.get("KOTOBA_CACHE", "/tmp")  # 問題集の途中の結果を置く場所

if __name__ == "__main__":
    name, *rest = [a for a in sys.argv[1:] if not a.startswith("-")]
    globals()["cmd_" + name](*rest)
