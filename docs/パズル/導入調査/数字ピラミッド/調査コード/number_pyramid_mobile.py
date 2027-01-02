#!/usr/bin/env python3
"""数字ピラミッド（number-pyramid）スマホ操作の調査。標準ライブラリだけで動き、seed は固定。

    python3 <このファイル> layout   # 下の段のマス数 × キーの並べ方ごとの、マスとキーの大きさ
    python3 <このファイル> digits   # 段ごとの入りうる数の範囲と、最初の桁だけで桁数が決まるか
    python3 <このファイル> taps     # 手ぶれで狙いどおりに押せる割合
    python3 <このファイル> keys     # 1問で押す回数と、2桁以上の空きの割合
    python3 <このファイル> red      # 桁を押している途中に出る赤と、出ないまま残る間違い
    python3 <このファイル> memo     # 1マスに書けるメモの数ごとの、解ける割合
    python3 <このファイル> memofont # 1マスに入るメモの字の大きさ
    python3 <このファイル> all      # ここまで全部（約30秒）
    python3 <このファイル> browser --url <開発サーバー> --out <一時ディレクトリ>
        # 既存ゲームの実寸、プレイ画面の枠に置いた仮の盤、タッチの確かめ（node と Playwright が要る）

前提（browser で測った値。rem は 16px）
- 端末は docs/開発/画面レビュー手順.md のスマートフォン2つ。ビューポートは iPhone 16 相当 393×659、iPhone 6 相当 375×667。
- 幅 640px 未満では、盤と操作に使えるのは y=80 から、下端から 39px 上まで（ナンプレと同じ枠）。
- 左右の余白は 8px（ナンプレと同じ）。待った・消す・メモの段は 48px、キーの段との間は 12px。盤と操作の間は最低 12px。
- 問題は、下の段の数をランダムに選び、答えが1つの間だけ数を1つずつ抜いたもの。製品の問題ではない。
"""

from __future__ import annotations

import argparse
import functools
import math
import random
import subprocess
from itertools import permutations
from pathlib import Path

SEED = 1
DEVICES = [("iPhone 16 相当", 393, 659), ("iPhone 6 相当", 375, 667)]
TOP, BOTTOM, SIDE = 80, 39, 8
TOOLS, GAP, BOARD_GAP = 48, 12, 12
# 並べ方: (列, 段, キーの高さ)
PADS = {"1段（0〜9）": (10, 1, 62), "2段（5個ずつ）": (5, 2, 50), "電話の並び（3列4段）": (3, 4, 44)}
DIGIT_WIDTH = 0.64  # 数字1字の幅 ÷ 字の大きさ（browser で測った最大）


def table(header, rows):
    print("| " + " | ".join(map(str, header)) + " |")
    print("|" + "---|" * len(header))
    for row in rows:
        print("| " + " | ".join(map(str, row)) + " |")
    print()


# ---------------------------------------------------------------- 大きさ


def cell_size(w, h, n, pad):
    _, rows, key_height = PADS[pad]
    footer = rows * key_height + GAP + TOOLS
    by_width = (w - 2 * SIDE) / n
    by_height = (h - TOP - BOTTOM - footer - BOARD_GAP) / n
    return (by_width, "") if by_width <= by_height else (by_height, "*")


def key_size(w, pad):
    columns, _, height = PADS[pad]
    return (w - 2 * SIDE) / columns, height


def cmd_layout():
    print("## マスの一辺（px）。* は高さで決まる。マスは正方形、拡大もスクロールもしない")
    rows = []
    for name, w, h in DEVICES:
        for pad in PADS:
            kw, kh = key_size(w, pad)
            sizes = [cell_size(w, h, n, pad) for n in range(4, 11)]
            rows.append([name, pad, f"{kw:.1f}×{kh}"] + [f"{c:.1f}{mark}" for c, mark in sizes])
    table(["端末", "キーの並べ方", "キー"] + [f"下の段 {n}" for n in range(4, 11)], rows)


# ---------------------------------------------------------------- 桁数


@functools.lru_cache(maxsize=None)
def row_range(height, repeats=False):
    """下から height 段目のマスに入る最小と最大の数。repeats は、下の段で同じ数を使ってよい決まり。"""
    weights = sorted((math.comb(height - 1, i) for i in range(height)), reverse=True)
    if repeats:
        return sum(weights), 9 * sum(weights)
    return sum(w * d for w, d in zip(weights, range(1, 10))), sum(w * d for w, d in zip(weights, range(9, 0, -1)))


def is_partial(height, value):
    """value に桁を足すと、その段に入りうる数になるか（まだ書きかけか）。"""
    low, high = row_range(height)
    return any(value * 10**k <= high and (value + 1) * 10**k > low for k in range(1, 4))


def cmd_digits():
    print("## 下から数えた段ごとの、入りうる数の範囲と、桁を足すとほかの入りうる数になる数（あれば、押し終わりが決まらない）")
    rows = []
    for height in range(1, 10):
        row = [height]
        for repeats in (False, True):
            low, high = row_range(height, repeats)
            unclear = [v for v in range(low, high + 1)
                       if any(max(low, v * 10**k) <= min(high, (v + 1) * 10**k - 1) for k in range(1, 4))]
            row += [f"{low}〜{high}", len(unclear)]
        rows.append(row)
    table(["下から", "同じ数を使わない", "決まらない数", "同じ数を使ってよい", "決まらない数"], rows)
    rng = random.Random(SEED)
    rows = []
    for n in range(4, 10):
        tops = [pyramid(rng.sample(range(1, 10), n))[-1] for _ in range(20000)]
        rows.append([n] + [f"{100 * sum(len(str(t)) == d for t in tops) / len(tops):.1f}%" for d in (2, 3, 4)])
    print("## いちばん上のマスの桁数（ランダムな2万通り）")
    table(["下の段", "2桁", "3桁", "4桁"], rows)


# ---------------------------------------------------------------- 押し間違い


def hit(width, height, sigma=8):
    return math.erf(width / 2 / (sigma * math.sqrt(2))) * math.erf(height / 2 / (sigma * math.sqrt(2)))


def cmd_taps():
    print("## 真ん中を狙い、縦横に独立なぶれ（正規分布、標準偏差 8px）があるとき、狙いどおりに押せる割合")
    rows = []
    for label, width, height in [
        ("ナンプレの数字 iPhone 6 相当", 39.9, 62),
        ("ナンプレのマス iPhone 6 相当", 39.9, 39.9),
        ("魔方陣 6×6 のマス iPhone 16 相当", 37.4, 37.4),
        ("ことば当ての行のキー iPhone 6 相当", 32.7, 40),
    ] + [(f"キー {pad} iPhone 6 相当", *key_size(375, pad)) for pad in PADS]:
        rows.append([label, f"{width:.1f}×{height:.1f}", f"{100 * hit(width, height):.1f}%"])
    for n in range(5, 10):
        c = min(cell_size(w, h, n, "2段（5個ずつ）")[0] for _, w, h in DEVICES)
        rows.append([f"マス 下の段 {n}（2端末の小さいほう）", f"{c:.1f}×{c:.1f}", f"{100 * hit(c, c):.1f}%"])
    table(["押す所", "px", "狙いどおり"], rows)


# ---------------------------------------------------------------- 問題


def pyramid(bottom):
    cells, row = list(bottom), list(bottom)
    while len(row) > 1:
        row = [a + b for a, b in zip(row, row[1:])]
        cells += row
    return cells


def structure(n):
    """マスの番号は下の段の左から。返すのは (段ごとの番号, (左, 右, 上) の組)。"""
    levels, start = [], 0
    for length in range(n, 0, -1):
        levels.append(list(range(start, start + length)))
        start += length
    triples = [(lo[i], lo[i + 1], up[i]) for lo, up in zip(levels, levels[1:]) for i in range(len(up))]
    return levels, triples


@functools.lru_cache(maxsize=1)
def solution_index(n):
    boards = [pyramid(p) for p in permutations(range(1, 10), n)]
    size = len(boards) // 8 + 1
    index = []
    for cell in range(n * (n + 1) // 2):
        marks = {}
        for number, board in enumerate(boards):
            marks.setdefault(board[cell], bytearray(size))[number >> 3] |= 1 << (number & 7)
        index.append({value: int.from_bytes(mark, "little") for value, mark in marks.items()})
    return index


@functools.lru_cache(maxsize=None)
def make_problems(n, count):
    """(答え, 最初から入っているマス) の組。抜くと答えが2つ以上になる数だけを残す。"""
    index, rng, problems = solution_index(n), random.Random(SEED), []
    for _ in range(count):
        answer = pyramid(rng.sample(range(1, 10), n))
        givens = set(range(len(answer)))
        for cell in rng.sample(range(len(answer)), len(answer)):
            rest = givens - {cell}
            if not rest:
                continue
            left = functools.reduce(lambda a, b: a & b, (index[c][answer[c]] for c in rest))
            if left & (left - 1) == 0:
                givens = rest
        problems.append((answer, frozenset(givens)))
    return problems


def cmd_keys():
    print("## 1問の入力（300問の平均）。マスを選ぶ1回と、桁の数だけキーを押す")
    rows = []
    for n in range(4, 8):
        blanks = cells2 = keys = cells3 = same = 0
        problems = make_problems(n, 300)
        for answer, givens in problems:
            for cell, value in enumerate(answer):
                if cell in givens:
                    continue
                text = str(value)
                blanks += 1
                keys += len(text)
                cells2 += len(text) >= 2
                cells3 += len(text) == 3
                same += any(a == b for a, b in zip(text, text[1:]))
        count = len(problems)
        rows.append([n, f"{blanks / count:.1f}", f"{100 * cells2 / blanks:.0f}%", f"{100 * cells3 / blanks:.0f}%",
                     f"{(blanks + keys) / count:.1f}", f"{same / count:.2f}"])
    table(["下の段", "空きのマス", "2桁以上の空き", "3桁の空き", "押す回数", "同じ数字を続けて押すマス（11・22 など）"], rows)


# ---------------------------------------------------------------- 途中の赤


def press(height, current, digit):
    """キーを1つ押した後の数。書きかけなら桁を足し、できあがった数があれば新しい数を始める。"""
    return current * 10 + digit if current is not None and is_partial(height, current) else digit


def is_red(board, cell, triples, height, rule):
    """いま書いているマスが入る組のうち、赤くなる組があるか。board の None は空き。"""
    if rule == "移るまで隠す" or (rule == "桁がそろうまで待つ" and is_partial(height, board[cell])):
        return False
    return any(cell in t and None not in (values := [board[c] for c in t]) and values[0] + values[1] != values[2]
               for t in triples)


def cmd_red():
    rules = ["すぐ", "移るまで隠す", "桁がそろうまで待つ"]
    print("## 正しい数を桁ごとに押す間に、いったん赤くなるマス（1問あたり。空きを乱数の順に埋める。300問）")
    rows, wrong_rows = [], []
    for n in range(4, 8):
        rng = random.Random(SEED)
        flashes, wrong, shown = dict.fromkeys(rules, 0), 0, dict.fromkeys(rules, 0)
        problems, (levels, triples) = make_problems(n, 300), structure(n)
        heights = {c: k for k, level in enumerate(levels, 1) for c in level}
        for answer, givens in problems:
            board = [v if c in givens else None for c, v in enumerate(answer)]
            for cell in rng.sample([c for c in range(len(answer)) if c not in givens], len(answer) - len(givens)):
                height, text, steps = heights[cell], str(answer[cell]), []
                for digit in text:
                    steps.append(press(height, steps[-1] if steps else None, int(digit)))
                assert steps[-1] == answer[cell]
                for rule in rules:
                    flashes[rule] += any(is_red(board[:cell] + [v] + board[cell + 1:], cell, triples, height, rule)
                                         for v in steps[:-1])
                # 1つの桁を違うキーで押したとき、最後のキーの後に残る数
                position, mistaken = rng.randrange(len(text)), None
                digit = rng.choice([d for d in "123456789" if d != text[position]])
                for d in text[:position] + digit + text[position + 1:]:
                    mistaken = press(height, mistaken, int(d))
                after = board[:cell] + [mistaken] + board[cell + 1:]
                if is_red(after, cell, triples, height, "すぐ"):
                    wrong += 1
                    for rule in rules:
                        shown[rule] += is_red(after, cell, triples, height, rule)
                board[cell] = answer[cell]
        rows.append([n] + [f"{flashes[r] / len(problems):.2f}" for r in rules])
        wrong_rows.append([n, wrong] + [f"{100 * shown[r] / wrong:.1f}%" for r in rules])
    table(["下の段"] + rules, rows)
    print("## 1つの桁を押し間違えて足し算が合わないとき、ほかのマスを選ぶ前に赤くなる割合")
    table(["下の段", "合わない回数"] + rules, wrong_rows)


# ---------------------------------------------------------------- メモ


def bits(mask):
    while mask:
        low = mask & -mask
        yield low.bit_length() - 1
        mask ^= low


def solves(answer, givens, n, bottom_cap, upper_cap, window):
    """候補を読んで絞ることを繰り返し、全部決まるか。候補の集まりは、値をビットの位置にした整数で持つ。

    1回に読むのは、3マスの組か、上のマスとその真下の下の段 window マスまで。1つに決まった数は盤面に入る。
    絞った候補は、上限の数以下になったときだけメモに残る。残らなければ、次に読むときは下の段の候補から作り直す。
    下の段で決まった数は、ほかの下の段の候補から除く（見れば分かるため）。
    """
    levels, triples = structure(n)
    bottom = set(levels[0])
    parents = {t: (l, r) for l, r, t in triples}
    memo = {c: 1 << answer[c] for c in givens}

    def domain(cell):
        if cell in bottom:
            used = 0
            for other in bottom:
                if other != cell and other in memo and memo[other].bit_count() == 1:
                    used |= memo[other]
            return memo.get(cell, 0b1111111110) & ~used
        if cell in memo:
            return memo[cell]
        left, right = parents[cell]
        return combine(domain(left), domain(right), left in bottom)

    def combine(a, b, distinct):
        total = 0
        for x in bits(a):
            total |= (b & ~(1 << x) if distinct else b) << x
        return total

    def write(cell, found):
        cap = bottom_cap if cell in bottom else upper_cap
        size = found.bit_count()
        if size == 0:
            raise AssertionError("答えが候補から消えた")
        if (size == 1 or size <= cap) and memo.get(cell) != found:
            memo[cell] = found
            return True
        return False

    windows = []
    for k in range(3, window + 1):
        for i, top in enumerate(levels[k - 1]):
            windows.append((levels[0][i:i + k], [math.comb(k - 1, j) for j in range(k)], top))

    changed = True
    while changed:
        changed = False
        for left, right, top in triples:
            a, b, p = domain(left), domain(right), domain(top)
            distinct = left in bottom
            na = nb = 0
            for x in bits(a):
                ys = (p >> x) & (b & ~(1 << x) if distinct else b)
                if ys:
                    na |= 1 << x
                    nb |= ys
            np = combine(na, nb, distinct) & p
            for cell, found in ((left, na), (right, nb), (top, np)):
                changed |= write(cell, found)
        for cells, weights, top in windows:
            doms, p = [domain(c) for c in cells], domain(top)
            found, found_top = [0] * len(cells), 0

            def walk(i, used, total):
                nonlocal found_top
                if i == len(cells):
                    if p >> total & 1:
                        found_top |= 1 << total
                        return True
                    return False
                ok = False
                for v in bits(doms[i] & ~used):
                    if walk(i + 1, used | 1 << v, total + weights[i] * v):
                        found[i] |= 1 << v
                        ok = True
                return ok

            walk(0, 0, 0)
            for cell, result in zip([*cells, top], [*found, found_top]):
                changed |= write(cell, result)
    return all(c in memo and memo[c].bit_count() == 1 for c in range(len(answer)))


def cmd_memo():
    unlimited = 10**9
    counts = {4: 300, 5: 300, 6: 200, 7: 100}
    for window, label in ((2, "3マスの組だけを読む"), (4, "下の段4マスまでを1つの上のマスと合わせて読む")):
        print(f"## {label}。メモの数に限りが無ければ解ける問題のうち、限りがあっても解ける割合")
        caps = [(0, 0), (2, 0), (3, 0), (4, 0), (5, 0), (6, 0), (9, 0), (9, 2), (9, 3), (9, 4), (9, 6), (4, 4), (4, 2)]
        rows = []
        for n, count in counts.items():
            base = [p for p in make_problems(n, count) if solves(*p, n, unlimited, unlimited, window)]
            row = [n, f"{len(base)}/{count}"]
            for cap in caps:
                row.append(f"{100 * sum(solves(*p, n, *cap, window) for p in base) / len(base):.0f}" if base else "-")
            rows.append(row)
        table(["下の段", "限り無しで解ける"] + [f"下{b}・上{u}" for b, u in caps], rows)


def cmd_memofont():
    print("## 1マスに入るメモの字の大きさ（px。2端末の小さいほう、キーは2段）。左右に 4%、字の間に 0.35 字分を空ける")
    grids = [("1桁を 3×3（9個）", 3, 3, 1), ("2桁を 2×2（4個）", 2, 2, 2), ("2桁を 2列3段（6個）", 2, 3, 2),
             ("3桁を 2×2（4個）", 2, 2, 3), ("3桁を 1列3段（3個）", 1, 3, 3)]
    rows = []
    for label, columns, lines, digits in grids:
        row = [label]
        for n in range(4, 10):
            c = min(cell_size(w, h, n, "2段（5個ずつ）")[0] for _, w, h in DEVICES)
            row.append(f"{min(0.92 * c / (columns * (digits * DIGIT_WIDTH + 0.35)), 0.92 * c / lines):.1f}")
        rows.append(row)
    table(["並べ方"] + [f"下の段 {n}" for n in range(4, 10)], rows)


# ---------------------------------------------------------------- ブラウザ

DRIVER = r"""
const [root, url, out] = process.argv.slice(2);
const { loadPlaywright } = require(root + "/scripts/playwright-load.cjs");
const { screenCheckContextOptions } = require(root + "/scripts/screen-check-devices.cjs");
const { chromium, devices } = loadPlaywright();

async function open(context, game, level) {
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  await page.goto(`${url}/puzzles/${game}?level=${level}`);
  await page.getByRole("button", { name: "ランダムに遊ぶ" }).click();
  await page.waitForURL(`**/puzzles/${game}/play/*`);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  return page;
}

function listButtons() {
  const groups = {};
  const section = [...document.querySelectorAll("section")].find((e) => getComputedStyle(e).position === "fixed");
  for (const button of section.querySelectorAll("button")) {
    const r = button.getBoundingClientRect();
    if (r.width < 4) continue;
    const key = `${r.width.toFixed(1)}×${r.height.toFixed(1)}`;
    (groups[key] ??= []).push((button.getAttribute("aria-label") || button.textContent).slice(0, 10));
  }
  return Object.entries(groups).map(([k, v]) => `${k}（${v.length}個、${v[0]} など）`).join("、");
}

function drawMock({ n, pad, memo }) {
  const frame = [...document.querySelectorAll("section div")].find((e) => getComputedStyle(e).containerType === "size");
  const style = getComputedStyle(frame);
  const width = frame.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const height = frame.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  const [columns, lines, keyHeight] = pad;
  const cell = Math.min(width / n, (height - lines * keyHeight - 12 - 48 - 12) / n);
  const numbers = [[7, 9, 8, 6, 5, 4, 3, 2, 1].slice(0, n)];
  while (numbers.at(-1).length > 1) numbers.push(numbers.at(-1).slice(1).map((v, i) => v + numbers.at(-1)[i]));
  const size = (v) => ({ 1: 0.5, 2: 0.5, 3: 0.4, 4: 0.31 })[String(v).length] * cell;
  let board = "";
  numbers.forEach((row, level) => row.forEach((value, i) => {
    const noted = memo && (level === 0 ? i % 3 !== 2 : i % 2 === 0 && level < 5);
    const digits = String(value).length;
    const notes = level === 0 ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [0, 1, 2, 3].map((k) => value + k);
    const grid = level === 0 ? 3 : 2;
    const noteSize = level === 0 ? 0.3 * cell : Math.min(0.92 * cell / (2 * (digits * 0.64 + 0.35)), 0.305 * cell);
    board += `<div data-cell style="position:absolute;box-sizing:border-box;left:${(i + level / 2) * cell}px;top:${(n - 1 - level) * cell}px;width:${cell}px;height:${cell}px;outline:0.67px solid var(--play-rule);display:grid;place-items:center;line-height:1;color:var(--play-given);font-weight:600;${level === 1 && i === 1 ? "background:var(--play-selected);" : ""}">` +
      (noted
        ? `<div style="display:grid;grid-template-columns:repeat(${grid},1fr);width:92%;height:92%;place-items:center;font-weight:500;font-size:${noteSize}px;color:var(--play-memo)">${notes.map((v) => `<span data-note>${v}</span>`).join("")}</div>`
        : `<span data-number style="font-size:${size(value)}px">${value}</span>`) + "</div>";
  }));
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => `<div data-key style="height:${keyHeight}px;display:grid;place-items:center;background:var(--play-touch);color:var(--play-own-color);font-size:28px;font-weight:500;border:solid var(--play-rule-strong);border-width:0.67px 0 0 0.67px">${d}</div>`).join("");
  const round = (t) => `<div data-tool style="width:48px;height:48px;border-radius:50%;background:var(--play-touch);display:grid;place-items:center;font-size:11px">${t}</div>`;
  frame.innerHTML = `<div style="height:100%;display:flex;flex-direction:column"><div style="margin:auto;position:relative;width:${n * cell}px;height:${n * cell}px">${board}</div><div style="display:grid;grid-template-columns:repeat(${columns},1fr)">${keys}</div><div style="margin-top:12px;display:flex;justify-content:space-between">${round("待った")}${round("消す")}${round("メモ")}</div></div>`;
  const textRect = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  let overflow = 0, tightest = Infinity, digitWidth = 0;
  for (const c of document.querySelectorAll("[data-cell]")) {
    const box = c.getBoundingClientRect();
    for (const t of c.querySelectorAll("[data-number],[data-note]")) {
      const r = textRect(t);
      const fontSize = parseFloat(getComputedStyle(t).fontSize);
      digitWidth = Math.max(digitWidth, r.width / t.textContent.length / fontSize);
      const margin = Math.min(r.left - box.left, box.right - r.right);
      tightest = Math.min(tightest, margin);
      if (margin < 0) overflow++;
    }
    const notes = [...c.querySelectorAll("[data-note]")].map(textRect);
    notes.forEach((a, i) => notes.slice(i + 1).forEach((b) => { if (a.left < b.right && b.left < a.right && Math.abs(a.top - b.top) < 1) overflow++; }));
  }
  const all = [...document.querySelectorAll("[data-cell],[data-key],[data-tool]")].map((e) => e.getBoundingClientRect());
  return { 下の段: n, マス: +cell.toFixed(1), はみ出しか重なり: overflow, 字から縁まで最小: +tightest.toFixed(1), 字の幅の比: +digitWidth.toFixed(3),
    最小の字: Math.min(...[...document.querySelectorAll("[data-number]")].map((e) => parseFloat(getComputedStyle(e).fontSize))).toFixed(1),
    最小のメモ: memo ? Math.min(...[...document.querySelectorAll("[data-note]")].map((e) => parseFloat(getComputedStyle(e).fontSize))).toFixed(1) : "-",
    画面内: all.every((r) => r.left >= 0 && r.right <= innerWidth && r.top >= 80 && r.bottom <= innerHeight) };
}

async function touchChecks(context) {
  const page = await open(context, "nanpure", 1);
  const cdp = await context.newCDPSession(page);
  const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
  const center = async (locator) => { const b = await locator.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const cell = page.locator('section button[aria-label*="空き"]').first();
  const name = (await cell.getAttribute("aria-label")).split("、")[0];
  await cell.tap();
  await page.getByRole("button", { name: "メモ" }).tap();
  const keys = page.locator("fieldset button:not([disabled])");
  const a = await center(keys.nth(0)), b = await center(keys.nth(1));
  await touch("touchStart", [[...a, 0]]);
  await touch("touchStart", [[...a, 0], [...b, 1]]);
  await touch("touchEnd", [[...b, 1]]);
  await touch("touchEnd", []);
  await page.waitForTimeout(900);
  const label = await page.locator(`section button[aria-label^="${name}、"]`).getAttribute("aria-label");
  console.log(`指を離す前に次の指で押す（ナンプレ、PlayKey）: 押したキー ${await keys.nth(0).textContent()} と ${await keys.nth(1).textContent()} → ${label}`);
  const before = await page.evaluate(() => [scrollY, visualViewport.scale, visualViewport.offsetTop]);
  for (let i = 0; i < 2; i++) { await touch("touchStart", [[...a, 0]]); await touch("touchEnd", []); await page.waitForTimeout(60); }
  const [cx, cy] = await center(cell);
  await touch("touchStart", [[cx, cy, 0]]);
  for (let i = 1; i <= 12; i++) await touch("touchMove", [[cx, cy + i * 12, 0]]);
  await touch("touchEnd", []);
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => [scrollY, visualViewport.scale, visualViewport.offsetTop]);
  console.log(`同じキーを 60ms 空けて2回押し、盤の上で縦に 144px 動かした前後の [スクロール, 拡大率, 表示のずれ]: ${JSON.stringify(before)} → ${JSON.stringify(after)}`);
  await page.close();

  const formula = await open(context, "make-24", 1);
  const session = await context.newCDPSession(formula);
  const send = (type, points) => session.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
  const first = await center(formula.locator('[data-formula-key="number-0"]')), second = await center(formula.getByRole("button", { name: "足す" }));
  await send("touchStart", [[...first, 0]]);
  await send("touchStart", [[...first, 0], [...second, 1]]);
  await send("touchEnd", [[...second, 1]]);
  await send("touchEnd", []);
  await formula.waitForTimeout(900);
  await formula.screenshot({ path: `${out}/make-24-overlap.png` });
  const spent = await formula.locator('[data-formula-key="number-0"]').getAttribute("aria-disabled");
  const deletable = await formula.locator('[data-formula-key="delete"]').getAttribute("aria-disabled");
  console.log(`同じ押し方（24ゲーム、useOverlappingTouchTap）: 1つ目の数が使い終わり=${spent}、消せる字がある=${deletable === "false"}、画像 make-24-overlap.png`);
  await formula.close();
}

(async () => {
  const browser = await chromium.launch();
  for (const device of ["iphone-16", "iphone-6"]) {
    const context = await browser.newContext(screenCheckContextOptions(device, devices));
    console.log(`## ${device} 既存ゲームの押す所（レベル5）`);
    for (const game of ["nanpure", "magic-square", "fukumenzan", "number-snake", "make-24", "skyscrapers", "kotoba-ate"]) {
      const page = await open(context, game, 5);
      console.log(`- ${game}: ${await page.evaluate(listButtons)}`);
      await page.close();
    }
    console.log(`## ${device} 仮の盤`);
    for (const [name, pad] of Object.entries({ "1row": [10, 1, 62], "2rows": [5, 2, 50] })) {
      for (const n of [4, 5, 6, 7, 8, 9]) {
        const page = await open(context, "nanpure", 1);
        console.log(name, JSON.stringify(await page.evaluate(drawMock, { n, pad, memo: true })));
        await page.screenshot({ path: `${out}/mock-${device}-${name}-${n}.png` });
        await page.close();
      }
    }
    await touchChecks(context);
    await context.close();
  }
  await browser.close();
})().catch((error) => { console.error(error); process.exit(1); });
"""


def cmd_browser(url, out):
    out.mkdir(parents=True, exist_ok=True)
    driver = out / "driver.cjs"
    driver.write_text(DRIVER, encoding="utf-8")
    root = Path(__file__).resolve().parents[5]
    subprocess.run(["node", str(driver), str(root), url.rstrip("/"), str(out)], check=True, timeout=580)


COMMANDS = {"layout": cmd_layout, "digits": cmd_digits, "taps": cmd_taps, "keys": cmd_keys,
            "red": cmd_red, "memo": cmd_memo, "memofont": cmd_memofont}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=[*COMMANDS, "all", "browser"])
    parser.add_argument("--url")
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    if args.command == "browser":
        if not args.url or not args.out:
            parser.error("browser には --url と --out が要る")
        cmd_browser(args.url, args.out.resolve())
        return
    for name, run in COMMANDS.items():
        if args.command in (name, "all"):
            run()


if __name__ == "__main__":
    main()
