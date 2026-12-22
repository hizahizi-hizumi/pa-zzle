#!/usr/bin/env python3
"""ぬりかべ 難易度の案の比べ（標準ライブラリだけ）。

nurikabe_difficulty.py の gen / d1 / a3 が書いた JSONL を読み、案ごとに分類して表を出す。
使い方:
  python3 nurikabe_difficulty_compare.py --gen gen_*.jsonl [--d1 d1_*.jsonl] [--a3 a3_*.jsonl]
"""

from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict


def read(paths):
    out = []
    for p in paths or []:
        with open(p) as f:
            out += [json.loads(line) for line in f if line.strip()]
    return out


def pct(vals, q):
    if not vals:
        return None
    s = sorted(vals)
    k = (len(s) - 1) * q
    lo = int(k)
    hi = min(lo + 1, len(s) - 1)
    v = s[lo] + (s[hi] - s[lo]) * (k - lo)
    return round(v, 2)


def p3(vals):
    return f"{pct(vals, .1)}/{pct(vals, .5)}/{pct(vals, .9)}" if vals else "-"


def spearman(xs, ys):
    n = len(xs)
    if n < 3:
        return None

    def ranks(v):
        idx = sorted(range(n), key=lambda i: v[i])
        r = [0.0] * n
        i = 0
        while i < n:
            j = i
            while j + 1 < n and v[idx[j + 1]] == v[idx[i]]:
                j += 1
            for k in range(i, j + 1):
                r[idx[k]] = (i + j) / 2
            i = j + 1
        return r

    rx, ry = ranks(xs), ranks(ys)
    mx, my = sum(rx) / n, sum(ry) / n
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    den = (sum((a - mx) ** 2 for a in rx) * sum((b - my) ** 2 for b in ry)) ** 0.5
    return round(num / den, 3) if den else None


# ---------------------------------------------------------------- 特徴の取り出し


def tier_of(f):
    """読むモデルの段（1〜6）。"""
    return f["max_tier"]


def base_tier(f):
    """段1・段2 を合わせて「基本」と数える段（1〜5）。"""
    t = f["max_tier"]
    return 1 if t <= 2 else t - 1


def trial_chain(f):
    return f.get("t6_chain_max", 0)


# ---------------------------------------------------------------- 案

# 盤の大きさの許す範囲（レベルごと。隣と重ねる）
SIZE_RANGE = {1: (6, 8), 2: (7, 9), 3: (8, 10), 4: (9, 12), 5: (10, 12)}
CHAIN_MAX = 4  # 長い仮置きで矛盾が見えるまでの段数の上限（これを超えると提供範囲外）


def in_size(lv, f):
    lo, hi = SIZE_RANGE[lv]
    return lo <= f["w"] <= hi


def plan_A(f):
    """案A: 手筋の段だけ（基本 / 急所 / 形 / 短い仮置き / 長い仮置き）。"""
    t = base_tier(f)
    if t == 5 and trial_chain(f) > CHAIN_MAX:
        return "out:long-trial"
    lv = t
    return lv


def plan_B(f):
    """案B: 手筋の段 × 上の段の回数。

    L1 基本だけ / L2 急所か形が1回 / L3 急所・形が2回以上か短い仮置き1回 /
    L4 短い仮置き2回以上か長い仮置き1回 / L5 長い仮置き2回以上か、長い仮置き＋形
    """
    t = base_tier(f)
    tr = f["tier_rounds"]
    n34 = tr.get("3", 0) + tr.get("4", 0)
    n5 = tr.get("5", 0)
    n6 = tr.get("6", 0)
    if n6 and trial_chain(f) > CHAIN_MAX:
        return "out:long-trial"
    if t == 1:
        return 1
    if n6 >= 2 or (n6 >= 1 and (n34 + n5) >= 3):
        return 5
    if n6 == 1 or n5 >= 2:
        return 4
    if n5 == 1 or n34 >= 2:
        return 3
    return 2


def plan_C(f):
    """案C: 手筋の段 × 大きい数字（1つの島の形の重さ）。

    手筋の段を上限とし、大きい数字（5以上）の数で同じ段を2つに分ける。
    L1 基本 / L2 急所か形、大きい数字0〜1 / L3 急所か形、大きい数字2以上 /
    L4 仮置き（短い・長い）、大きい数字0〜1 / L5 仮置き、大きい数字2以上
    """
    t = base_tier(f)
    if t == 5 and trial_chain(f) > CHAIN_MAX:
        return "out:long-trial"
    big = f["big_clues"]
    if t == 1:
        return 1
    if t in (2, 3):
        return 2 if big <= 1 else 3
    return 4 if big <= 1 else 5


def plan_D(f):
    """案D: 手筋の段 × 入口の狭さ（最初の段で決まるマスの割合）。"""
    t = base_tier(f)
    if t == 5 and trial_chain(f) > CHAIN_MAX:
        return "out:long-trial"
    narrow = f["entry_ratio"] < 0.15
    if t == 1:
        return 1
    if t in (2, 3):
        return 3 if narrow else 2
    return 5 if narrow else 4


def plan_F(f):
    """案F（仮置きを使わない）: 急所と形を数える回数で分ける。仮置きが要る問題は提供範囲外。

    L1 基本だけ / L2 急所が1回 / L3 急所が2回以上か形が1回 / L4 形が2回 / L5 形が3回以上
    """
    t = base_tier(f)
    tr = f["tier_rounds"]
    if t >= 4:
        return "out:trial"
    if t == 1:
        return 1
    n3 = tr.get("3", 0)
    n4 = tr.get("4", 0)
    if n4 >= 3:
        return 5
    if n4 == 2:
        return 4
    if n4 == 1 or n3 >= 2:
        return 3
    return 2


def plan_E(f):
    """案E（生成条件だけ。比べる用）: 盤の大きさだけでレベルを決める。"""
    return {5: 1, 6: 1, 7: 2, 8: 3, 9: 4, 10: 5, 12: 5}.get(f["w"], "out:size")


PLANS = {"A": plan_A, "B": plan_B, "C": plan_C, "D": plan_D, "E": plan_E, "F": plan_F}


TOO_LIGHT_ROUNDS = 3  # 同時に決める段が3段以下で解き終わる問題は軽すぎる（提供範囲外）


def classify(plan, f, use_size=True):
    if f["rounds"] <= TOO_LIGHT_ROUNDS:
        return "out:too-light"
    lv = PLANS[plan](f)
    if isinstance(lv, int) and use_size and plan != "E" and not in_size(lv, f):
        return "out:size"
    return lv


# ---------------------------------------------------------------- 表


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gen", nargs="+", required=True)
    ap.add_argument("--all", nargs="*", help="作れなかった候補を含む生成の記録（収率の分母）")
    ap.add_argument("--d1", nargs="*")
    ap.add_argument("--a3", nargs="*")
    ap.add_argument("--plans", default="ABCDEF")
    ap.add_argument("--no-size", action="store_true")
    args = ap.parse_args()
    recs = read(args.gen)
    ok = [r for r in recs if r.get("state") == "analyzed"]
    if args.all:
        allrecs = read(args.all)
        # gen-fail を含む全候補（収率の分母）。特徴は gen のものを使う
        gen_sec = {r["seed"]: r.get("gen_sec", 0) for r in allrecs}
        for r in ok:
            r["gen_sec"] = gen_sec.get(r["seed"], r.get("gen_sec", 0))
        recs = allrecs
    print(f"候補 {len(recs)}・解き切れた {len(ok)}・作れなかった {len(recs)-len(ok)}")
    d1 = {r["seed"]: r for r in read(args.d1)}
    a3 = {r["seed"]: r for r in read(args.a3)}

    feats_keys = ["w", "max_clue", "mean_clue", "big_clues", "clue_count", "rounds", "entry_ratio", "thin",
                  "hard_rounds"]
    for plan in args.plans:
        print(f"\n## 案{plan}")
        lv_of = {r["seed"]: classify(plan, r, not args.no_size) for r in ok}
        cnt = Counter(lv_of.values())
        print("件数:", {k: cnt[k] for k in sorted(cnt, key=str)})
        by = defaultdict(list)
        for r in ok:
            lv = lv_of[r["seed"]]
            if isinstance(lv, int):
                by[lv].append(r)
        print("| L | 件数 | " + " | ".join(feats_keys) + " |")
        for lv in range(1, 6):
            v = by.get(lv, [])
            print(f"| {lv} | {len(v)} | " + " | ".join(p3([r[k] for r in v]) for k in feats_keys) + " |")
        # 盤の大きさごとのレベルの内訳（B2）
        sizes = sorted({r["w"] for r in ok})
        print("盤の大きさ × レベル:")
        for w in sizes:
            c = Counter(lv_of[r["seed"]] for r in ok if r["w"] == w)
            print(f"  {w}×{w}: " + ", ".join(f"{k}:{c[k]}" for k in sorted(c, key=str)))
        cls = [r for r in ok if isinstance(lv_of[r["seed"]], int)]
        print("規模とレベルの順位相関:", spearman([r["w"] for r in cls], [lv_of[r["seed"]] for r in cls]))
        print("手数（決めるマスの数）とレベルの順位相関:",
              spearman([r["unknown0"] for r in cls], [lv_of[r["seed"]] for r in cls]))
        # B5 推論の種類の出現（その段を1回以上使う問題の割合）
        print("B5 段ごとの出現（%）: 段1 段2 段3 段4 段5 段6")
        for lv in range(1, 6):
            v = by.get(lv, [])
            if not v:
                continue
            row = []
            for t in range(1, 7):
                row.append(round(100 * sum(1 for r in v if r["tier_rounds"].get(str(t), 0) > 0) / len(v)))
            print(f"  L{lv}: {row}")
        # E2 生成条件の内訳
        print("E2 生成条件（島の上限 cap / 伸ばす確率）の内訳と、直した回数:")
        for lv in range(1, 6):
            v = by.get(lv, [])
            if not v:
                continue
            c = Counter((r["cond"][2], r["cond"][3]) for r in v)
            print(f"  L{lv}: " + ", ".join(f"{k}:{c[k]}" for k in sorted(c)) + f" 直した回数 {p3([r['repairs'] for r in v])}")
        # C1 帯の中で最も弱い問題（段の回数の合計が少なく、入口が広い）
        print("C1 各レベルで入口が最も広い問題（seed, w, 入口の割合, 段の数）:")
        for lv in range(1, 6):
            v = sorted(by.get(lv, []), key=lambda r: -r["entry_ratio"])[:3]
            print(f"  L{lv}: " + ", ".join(f"{r['seed']}({r['w']},{r['entry_ratio']},{r['rounds']})" for r in v))
        # 長い仮置きの長さ
        print("長い仮置きの長さ（L5）:", p3([r["t6_chain_max"] for r in by.get(5, [])]),
              Counter(r["t6_chain_max"] for r in by.get(5, [])))
        # E1 収率（そのレベルの盤の大きさの候補のうち、そのレベルに入った割合）と時間
        print("E1 収率と時間（そのレベルの盤の大きさの範囲の候補で数える。作れなかった候補を含む）:")
        for lv in range(1, 6):
            lo, hi = SIZE_RANGE[lv]
            elig = [r for r in recs if lo <= r["cond"][0] <= hi]
            got = len(by.get(lv, []))
            sec = sum(r.get("gen_sec", 0) for r in elig)
            print(f"  L{lv}: 盤 {lo}〜{min(hi, 12)} の候補 {len(elig)}・入った {got}・収率 {round(100*got/len(elig),1) if elig else '-'}%・"
                  f"1問あたり CPU 秒 {round(sec/got,1) if got else '-'}")
        # D1
        if d1:
            print("D1（定石＋試し置きと戻し。上限 3×マス数の塗り）: 解けた割合 / 戻した回数 / 塗った回数÷マス数")
            for lv in range(1, 6):
                v = [d1[r["seed"]] for r in by.get(lv, []) if r["seed"] in d1]
                if not v:
                    continue
                rates = [sum(t["ok"] for t in x["trial"]) / len(x["trial"]) for x in v]
                undos = [sum(t["undos"] for t in x["trial"]) / len(x["trial"]) for x in v]
                ratio = []
                for x, r in zip(v, [rr for rr in by[lv] if rr["seed"] in d1]):
                    oks = [t["paints"] for t in x["trial"] if t["ok"]]
                    if oks:
                        ratio.append(sum(oks) / len(oks) / r["unknown0"])
                rnd = [x["random_solved"] / x["k"] for x in v]
                print(f"  L{lv} n={len(v)} 解けた {p3(rates)} 戻した {p3(undos)} 比 {p3(ratio)} 無作為で解けた {p3(rnd)}")
        # A3
        if a3:
            print("A3（レベルが変わる割合 / 2段以上）:")
            names = None
            ch = Counter()
            ch2 = Counter()
            tot = 0
            for r in cls:
                x = a3.get(r["seed"])
                if not x:
                    continue
                tot += 1
                base = lv_of[r["seed"]]
                for name, f in x.items():
                    if name == "seed":
                        continue
                    g = dict(r)
                    g.update(f)
                    lv2 = classify(plan, g, not args.no_size)
                    if lv2 != base:
                        ch[name] += 1
                        if not isinstance(lv2, int) or abs(lv2 - base) >= 2:
                            ch2[name] += 1
            print(f"  対象 {tot}")
            for name in sorted(set(ch) | set(ch2) | {k for x in a3.values() for k in x if k != 'seed'}):
                print(f"  {name}: {ch[name]} / {ch2[name]}")


if __name__ == "__main__":
    main()


# ---------------------------------------------------------------- 移植の期待値


def write_expected(feat_paths, out_path, max_seed=84, generator="版1 + polishkeep（nurikabe_supply.py gen --variant polishkeep）"):
    """採った案A の、seed < max_seed の問題の特徴とレベルを書き出す（F2 で移植と突き合わせる）。

    生成は Python の乱数に依るので移植では同じ問題を作れない。期待値は数字の組（問題そのもの）を入力として、
    読むモデルの特徴・打ち切りに関わる量・分類を突き合わせるためのもの。
    特徴は書き出す前に読むモデルで求め直し、生成の記録と一致することを確かめる（A2）。
    """
    import nurikabe_difficulty as nd

    recs = sorted((r for r in read(feat_paths) if r["seed"] < max_seed), key=lambda r: r["seed"])
    keys = ["max_tier", "rounds", "tier_rounds", "tier_cells", "entry", "entry_ratio", "thin", "hard_rounds",
            "t5_rounds", "t6_rounds", "t6_chain_max", "shape_aborts", "shape_nodes", "unknown0"]
    items = []
    mismatch = 0
    for r in recs:
        w = r["cond"][0]
        clues = {int(k): v for k, v in r["clues"].items()}
        f, st = nd.Reader(w, w, clues).solve()
        for k in keys:
            if f[k] != r[k]:
                mismatch += 1
        lv = classify("A", f)
        items.append({
            "seed": r["seed"],
            "width": w,
            "height": w,
            "clues": {str(k): v for k, v in sorted(clues.items())},
            "solution": "".join("#" if x == nd.SEA else "." for x in st),
            "features": {k: f[k] for k in keys},
            "classification": lv if isinstance(lv, int) else lv,
        })
    doc = {
        "about": "ぬりかべ 難易度の調査コード（案A）の移植の期待値。solution は行優先で # が海、. が島。",
        "generator": generator,
        "reader": {
            "shape_limit": nd.SHAPE_LIMIT,
            "shape_node_limit": nd.SHAPE_NODE_LIMIT,
            "trial_round_limit": nd.TRIAL_ROUND_LIMIT,
            "short_trial_rounds": nd.SHORT_TRIAL_ROUNDS,
            "trial_tiers": [1, 2],
        },
        "classification": {
            "size_range": {str(k): list(v) for k, v in SIZE_RANGE.items()},
            "chain_max": CHAIN_MAX,
            "too_light_rounds": TOO_LIGHT_ROUNDS,
        },
        "items": items,
    }
    with open(out_path, "w") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
    return len(items), mismatch
