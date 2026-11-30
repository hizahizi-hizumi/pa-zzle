"""覆面算 採点の比較: 問題集の問題で、解き方の模型ごとの盤面の事実と時間を作り、採点案ごとの点を比べる。

標準ライブラリだけ。seed 固定。盤面の事実の模型は同じディレクトリの fukumenzan_score.py（[採点の前提]）を使う。
- 問題: 問題集（problem-pool.json）の各レベルから、seed を固定して引く。
- 解き方: 頭で解く（札を入れるだけ）、× を全部書く（文字ごとに文字を選ぶ1回・× 9回・入れる2回）、
  うまく場合分け（P2e）、片っ端から試す（P2）、読んだ後で当てる（P3c）、当てずっぽう（P3b）。
- 時間: 考える時間（基準の読み手を k 倍）＋操作の時間（押す1回 0.75秒、運ぶ・戻す1回 1.5秒）。
  当てずっぽうは考えずに式を見る 20秒だけ。
- 採点案: 前の基準時間の速さだけ（式を見る20秒・文字1つあたり15秒・式の文字1つあたり1秒）、新しい基準時間の速さだけ、
  D-14 の正確さ（許す数を場合分けで変える／変えない）。

使い方: python3 -I fukumenzan_score_compare.py <problem-pool.json> <レベルごとの問題数>
結果は標準出力の Markdown。
"""
import importlib.util
import json
import pathlib
import random
import statistics as st
import sys

spec = importlib.util.spec_from_file_location("fs", pathlib.Path(__file__).with_name("fukumenzan_score.py"))
fs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fs)


def parse(eq):
    left, result = eq.split("=")
    return left.split("+"), result


def solve(addends, result):
    cols = fs.columns(addends, result)
    lead = fs.leading(addends, result)
    order = []
    for add, res in cols:
        for L in add + [res]:
            if L not in order:
                order.append(L)
    assign, used, sols = {}, set(), []

    def check():
        carry = 0
        for add, res in cols:
            if any(L not in assign for L in add + [res]):
                return True
            s = sum(assign[L] for L in add) + carry
            if s % 10 != assign[res]:
                return False
            carry = s // 10
        return carry == 0

    def dfs(k):
        if len(sols) > 1:
            return
        if k == len(order):
            sols.append(dict(assign))
            return
        L = order[k]
        for v in range(10):
            if v in used or (v == 0 and L in lead):
                continue
            assign[L] = v
            used.add(v)
            if check():
                dfs(k + 1)
            used.discard(v)
            del assign[L]

    dfs(0)
    assert len(sols) == 1
    return sols[0]


def measure(pool_path, per_level):
    pool = json.load(open(pool_path))
    out = []
    for level, entries in pool["levels"].items():
        rng = random.Random(20261130 + int(level))
        for idx, eq in enumerate(rng.sample(entries, per_level)):
            addends, result = parse(eq)
            sol = solve(addends, result)
            d = fs.analyze(addends, result, sol, random.Random(1000 + idx))
            g = fs.partial_guess(addends, result, sol, random.Random(4000 + idx), d["stall_dom"])
            gb = fs.guess_and_check(addends, result, sol, random.Random(3000 + idx), True)
            out.append({
                "level": int(level),
                "equation": eq,
                "letters": len(sol),
                "cells": len("".join(addends) + result),
                "class": d["class"],
                "crosses": d["info_x_before_stall"],
                "p2e": d["p2e"],
                "p2": d["p2"],
                "p3c": g,
                "p3b": gb,
            })
    return out


facts = measure(sys.argv[1], int(sys.argv[2]))

PRESS, DRAG = 0.75, 1.5
PLACE = 2 * PRESS  # 札と文字を押す
SPLITS = {1: 0, 2: 0, 3: 0, 4: 1, 5: 2}

def base_old(f):
    return 20 + 15 * f["letters"] + 1 * f["cells"]

def think(f):
    return 20 + 10 * f["letters"] + 1 * f["cells"] + 30 * SPLITS[f["level"]]

def base_new(f):
    return think(f) + 9 * f["letters"]

def speed(maximum, t, base, ratio=3):
    if t <= base: return maximum
    return max(0, round(maximum * (1 - (t - base) / (base * (ratio - 1)))))

def strategies(f, k):
    n = f["letters"]; R = think(f) * k
    out = {}
    out["頭で解く"] = (R + n * PLACE, 0)
    out["× を全部書く"] = (R + n * (PLACE + 9 * PRESS + PRESS) + 2 * PRESS, 0)
    if f["p2e"]:
        e = f["p2e"]
        out["うまく場合分け"] = (R + n * PLACE + e["retracted"] * (PLACE + DRAG), e["wrong"])
    p = f["p2"]
    out["片っ端から試す"] = (R + p["placed"] * PLACE + p["retracted"] * DRAG, p["wrong"])
    g = f["p3c"]
    out["読んだ後で当てる"] = (R + (n + g["placed"]) * PLACE + g["wrong"] * DRAG, g["wrong"])
    b = f["p3b"]
    out["当てずっぽう"] = (20 + b["placed"] * PLACE + b["wrong"] * DRAG, b["wrong"])
    return out

def plan_a(f, t, wrong):  # 速さだけ（基準時間は新しい式）
    return speed(100, t, base_new(f))

def plan_a_old(f, t, wrong):  # 前の基準時間
    return speed(100, t, base_old(f))

def make_plan_b(acc_max, allow_base, allow_per_split, per_wrong):
    def plan(f, t, wrong):
        allow = allow_base + allow_per_split * SPLITS[f["level"]]
        acc = max(0, acc_max - per_wrong * max(0, wrong - allow))
        return acc + speed(100 - acc_max, t, base_new(f))
    return plan

plans = {
    "A0 速さだけ（前の基準時間）": plan_a_old,
    "A 速さだけ（新しい基準時間）": plan_a,
    "B D-14（正確さ10: 許す数 2＋2×場合分け、超えた1つごとに1点）": make_plan_b(10, 2, 2, 1),
    "B' 許す数をレベルで変えない（正確さ10: 許す数 2、超えた1つごとに2点）": make_plan_b(10, 2, 0, 2),
}
names = ["頭で解く", "× を全部書く", "うまく場合分け", "片っ端から試す", "読んだ後で当てる", "当てずっぽう"]
def grade(s): return "perfect" if s == 100 else "great" if s >= 90 else "good" if s >= 80 else "clear"
for k in (1.0, 1.3):
    print(f"\n## 考える速さ k={k}（基準の読み手の思考時間の {k} 倍）")
    for pname, plan in plans.items():
        print(f"\n### {pname}")
        print("| 解き方 | L1 | L2 | L3 | L4 | L5 |")
        print("|---|---|---|---|---|---|")
        for s in names:
            row = []
            for L in range(1, 6):
                xs = []
                for f in facts:
                    if f["level"] != L: continue
                    o = strategies(f, k)
                    if s in o: xs.append(plan(f, *o[s]))
                row.append(f"{st.median(xs):g} [{sorted(xs)[len(xs)//10]:g}]" if xs else "-")
            print(f"| {s} | " + " | ".join(row) + " |")
print("\n## 解と違う数字（中央値）")
print("| 解き方 | L1 | L2 | L3 | L4 | L5 |")
print("|---|---|---|---|---|---|")
for s_name, key in (("うまく場合分け", "p2e"), ("片っ端から試す", "p2"), ("読んだ後で当てる", "p3c"), ("当てずっぽう", "p3b")):
    row = []
    for L in range(1, 6):
        xs = [f[key]["wrong"] for f in facts if f["level"] == L and f[key]]
        row.append(f"{st.median(xs):g}" if xs else "-")
    print(f"| {s_name} | " + " | ".join(row) + " |")
print("\n## 基準時間（秒、中央値）")
for L in range(1, 6):
    r = [f for f in facts if f["level"] == L]
    print(L, "前", st.median(base_old(f) for f in r), "新", st.median(base_new(f) for f in r))

# 1回の場合分けを盤面でしたときの評価段階
p2 = [f["p2"] for f in facts if f["level"] >= 4 and f["p2"]["trials"] > 0]
chain = st.median(p["retracted"] / p["trials"] for p in p2)
wrong_per_trial = st.median(p["wrong"] / p["trials"] for p in p2)
print(f"\n## 1回の場合分け（片っ端から試すの1回の仮置きの中央値: 消す札 {chain:.2f}、解と違う札 {wrong_per_trial:.2f}）")
print("| 案 | L1 | L2 | L3 | L4 | L5 |")
print("|---|---|---|---|---|---|")
for pname, plan in plans.items():
    row = []
    for L in range(1, 6):
        xs = []
        for f in facts:
            if f["level"] != L: continue
            n = f["letters"]; R = think(f)
            for wrong in (1, 3):
                t = R + n * PLACE + max(1, round(chain)) * (PLACE + DRAG)
                xs.append((wrong, plan(f, t, wrong)))
        w1 = st.median(s for w, s in xs if w == 1); w3 = st.median(s for w, s in xs if w == 3)
        row.append(f"{w1:g}（{grade(w1)}）/ {w3:g}（{grade(w3)}）")
    print(f"| {pname} | " + " | ".join(row) + " |")
