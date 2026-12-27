"""ことば当てのスマホ操作の調査。標準ライブラリだけで動く。

使い方: python3 kotoba_ate_mobile.py [layout|views|input|taps|rows|colors|romaji|all]

- layout: 文字数 4〜7 × 回数 6〜12 で、マスとキーの大きさを出す
- views : 回数が多いときの見せ方の案ごとのマスの大きさ
- input : キーの並びと、濁点・小さい文字の入れ方ごとの、押す回数と指の移動
- taps  : 押す所の大きさごとの命中率
- rows  : 前の行が見えないと、残る言葉がどれだけ増えるか。同じキーの文字の色が分かれる頻度
- colors: 色の見分け（輝度比と、色覚の型ごとの色の差）
- romaji: ローマ字で全部の言葉を入れられるか、打つ回数

seed は固定。言葉の一覧は頻度の値で切った仮のもので、本番の答えの一覧ではない。
"""
import gzip
import math
import random
import sys
from collections import Counter
from pathlib import Path
from statistics import mean, median

SEED = 20261222
DATA = Path(__file__).with_name("kotoba_ate_vocabulary.tsv.gz")

# 画面レビュー手順の3端末（Playwright の値）と、参考の2つ（覆面算の調査で使ったツールバーを出した画面の目安）
DEVICES = [("iPhone 16", 393, 659), ("iPhone 6", 375, 667), ("PC", 1280, 800),
           ("参考 375x548", 375, 548), ("参考 320x460", 320, 460)]
FRAME = 28 + 72 + 12  # ブランドの帯・見出し・下端の面
SIDE = 12             # 左右の余白
EDGE = 4 + 12 + 4     # 盤面の上・盤面とキーの間・キーの下
CELL_GAP, KEY_GAP = 4, 4
CELL_MAX = 48


def load():
    with gzip.open(DATA, "rt", encoding="utf-8") as f:
        next(f)
        return [(r[0], int(r[1]), float(r[3])) for r in (line.rstrip("\n").split("\t") for line in f)]


# ---------------------------------------------------------------- 寸法
def key_width(w, cols=10, limit=448):
    return (min(w - 2 * SIDE, limit) - (cols - 1) * KEY_GAP) / cols


def key_block(key_h, act_h, rows=5):
    """act_h が 0 なら、゛゜小・消す・決定をかなの段の空きに入れた形"""
    return rows * key_h + (rows - 1) * KEY_GAP + (act_h + 8 if act_h else 0)


def cell_size(w, h, n, m, block, gap=CELL_GAP):
    high = (h - FRAME - EDGE - block - (m - 1) * gap) / m
    wide = (w - 2 * SIDE - (n - 1) * gap) / n
    return min(CELL_MAX, wide), high


KEY_FORMS = [("標準 キー40 操作44", 40, 44), ("詰め キー36 操作40", 36, 40), ("大 キー44 操作48", 44, 48)]


def layout():
    for name, w, h in DEVICES:
        for form, kh, ah in KEY_FORMS:
            block = key_block(kh, ah)
            print(f"\n[{name} {w}x{h}] {form}: キー {key_width(w):.1f}x{kh}、キー全体の高さ {block}、盤面に残る高さ {h - FRAME - EDGE - block}")
            print("回数   " + " ".join(f"{m:>5}" for m in range(6, 13)))
            for n in range(4, 8):
                out = []
                for m in range(6, 13):
                    wide, high = cell_size(w, h, n, m, block)
                    out.append(f"{min(wide, high):5.1f}" + ("*" if wide < high else ""))
                print(f"{n}文字  " + " ".join(out))
    print("\n正方形のマスの一辺。* は幅か上限48で決まった値。ほかは高さで決まる")
    print("\n幅だけで決まるマスの幅（4〜7文字）")
    for name, w, _ in DEVICES:
        print(name, [round(min(CELL_MAX, (w - 2 * SIDE - (n - 1) * CELL_GAP) / n), 1) for n in range(4, 8)])
    print("\n収まる回数の上限（マスの高さが下限以上）")
    for name, w, h in DEVICES:
        for form, kh, ah in KEY_FORMS:
            res = []
            for low in (32, 28, 24):
                room = h - FRAME - EDGE - key_block(kh, ah)
                res.append(f"{low}px以上: {int((room + CELL_GAP) // (low + CELL_GAP))}回")
            print(f"{name:14} {form}: " + "、".join(res))


def views():
    """A 全部同じ大きさ / B 終わった行を縮め、入力中の行だけ40 / C マス36で盤面だけスクロール / D 操作の段をなくす / E マスの間を2に詰める / F キー32・すき間2まで詰める"""
    for name, w, h in DEVICES:
        if name == "PC":
            continue
        block = key_block(40, 44)
        room = h - FRAME - EDGE - block
        print(f"\n[{name}] 盤面に残る高さ {room}")
        for m in range(6, 13):
            a = (room - (m - 1) * 4) / m
            b = (room - 40 - (m - 1) * 4) / (m - 1)
            c = min(m, int((room + 4) // 40))
            d = (h - FRAME - EDGE - key_block(40, 0) - (m - 1) * 4) / m
            e = (room - (m - 1) * 2) / m
            # F 背の低い画面用: キー32・すき間2・操作の段36・マスの間2
            f_ = (h - FRAME - EDGE - (5 * 32 + 4 * 2 + 8 + 36) - (m - 1) * 2) / m
            print(f"{m:2}回  A {a:5.1f}  B ほかの行 {b:5.1f}  C 見える行 {c}/{m}  D {d:5.1f}  E {e:5.1f}  F {f_:5.1f}")


# ---------------------------------------------------------------- かな
COLS = ["あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの", "はひふへほ", "まみむめも", "や ゆ よ", "らりるれろ", "わをんー "]
CHAIN = {}  # 文字 -> (元の文字, 変える回数)。変える順は使う言葉の多い順
for seq in ["あぁ", "いぃ", "うぅゔ", "えぇ", "おぉ", "つっづ", "やゃ", "ゆゅ", "よょ", "わゎ",
            "はばぱ", "ひびぴ", "ふぶぷ", "へべぺ", "ほぼぽ"] + [a + b for a, b in zip("かきくけこさしすせそたちてと", "がぎぐげござじずぜぞだぢでど")]:
    for i, ch in enumerate(seq):
        CHAIN[ch] = (seq[0], i)


def base(ch):
    return CHAIN.get(ch, (ch, 0))


def positions(kind):
    """文字のキーと操作のキーの中心（px、iPhone 16 の幅。キー 40、操作の段 44）"""
    kw = key_width(393)
    pw, ph = kw + KEY_GAP, 44
    pos = {}
    for c, col in enumerate(COLS):
        for r, ch in enumerate(col):
            if ch == " ":
                continue
            x, y = c, r
            if kind == "右から":
                x = 9 - c
            elif kind == "横にあいうえお":  # 左の半分に あ〜な行、右の半分に は〜わ行。1行が「あいうえお｜はひふへほ」
                x, y = (r, c) if c < 5 else (5 + r, c - 5)
            pos[ch] = (kw / 2 + x * pw, 20 + y * ph)
    y = 5 * 44 - 4 + 8 + 22
    full = 10 * kw + 9 * KEY_GAP
    if kind.endswith("空き"):  # や の段の空きに ゛゜小、わ の段の空きに 消す
        pos["mod"] = (kw / 2 + 7 * pw, 20 + 1 * ph)
        pos["mod2"] = (kw / 2 + 7 * pw, 20 + 3 * ph)
        pos["del"] = (kw / 2 + 9 * pw, 20 + 4 * ph)
    else:
        unit = (full - 16) / 3.5
        pos["mod"] = (unit / 2, y)
    return pos


def strokes(word, way):
    n = 0
    prev = None
    row = COLS[0]
    for ch in word:
        b, k = base(ch)
        if way == "後から変える1つのキー":
            n += 1 + k
        elif way == "゛゜小を別々のキー":
            n += 1 + (k > 0)
        elif way == "長押しで選ぶ":
            n += 1
        elif way == "同じキーを続けて押す":
            n += 1 + k
        elif way == "ケータイ打ち（12キー）":
            for col in COLS:
                if b in col:
                    n += col.replace(" ", "").index(b) + 1 + k
        elif way == "フリック（12キー）":
            n += 1 + k
        elif way == "行と文字の2段":
            now = next(col for col in COLS if b in col)
            n += 1 + k + (now != row)
            row = now
        prev = b
    return n


def dist(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def travel(word, pos):
    path = []
    for ch in word:
        b, k = base(ch)
        path.append(pos[b])
        for _ in range(k):
            near = min([pos["mod"]] + ([pos["mod2"]] if "mod2" in pos else []), key=lambda p: dist(p, path[-1]))
            path.append(near)
    return sum(dist(a, b) for a, b in zip(path, path[1:]))


def input_cost():
    rows = load()
    words = set(r[0] for r in rows)
    ways = ["後から変える1つのキー", "゛゜小を別々のキー", "長押しで選ぶ", "同じキーを続けて押す", "フリック（12キー）", "ケータイ打ち（12キー）", "行と文字の2段"]
    for low in (3.5, 0.0):
        print(f"\n[頻度の値 {low} 以上] 1語を入れるのに押す回数の平均（決定は含めない。長押しも1回と数える）")
        for n in range(4, 8):
            ws = [w for w, k, z in rows if k == n and z >= low]
            print(f"{n}文字 {len(ws)}語  " + "  ".join(f"{way} {mean(strokes(w, way) for w in ws):.2f}" for way in ways))
        ws = [w for w, k, z in rows if 4 <= k <= 6 and z >= low]
        ch = [c for w in ws for c in w]
        print("4〜6文字: 変える文字の割合", f"{mean(base(c)[1] > 0 for c in ch):.3f}", "2回変える文字の割合", f"{mean(base(c)[1] > 1 for c in ch):.3f}")
        print("変える文字を含む言葉", f"{mean(any(base(c)[1] for c in w) for w in ws):.3f}",
              " 長押しの回数の平均", f"{mean(sum(base(c)[1] > 0 for c in w) for w in ws):.2f}")
        print("同じキーの文字が続く言葉（続けて押す案で、待つか送る操作が要る）", f"{mean(any(base(a)[0] == base(b)[0] for a, b in zip(w, w[1:])) for w in ws):.3f}",
              " 同じ文字が続く言葉", f"{mean(any(a == b for a, b in zip(w, w[1:])) for w in ws):.3f}")
        def before(w):  # 最後の文字を変える途中で、別の言葉になっている
            b, k = base(w[-1])
            seq = [c for c, (bb, i) in CHAIN.items() if bb == b and i < k]
            return k > 0 and any(w[:-1] + c in words for c in seq)
        print("最後の文字を変える前も辞書にある言葉", f"{mean(before(w) for w in ws):.3f}")
        for a, b in (("っ", "づ"), ("ば", "ぱ"), ("ぅ", "ゔ")):
            c = Counter(ch)
            print(f"  {a} {c[a]}  {b} {c[b]}", end="")
        print()
        for kind in ("左から", "右から", "横にあいうえお", "左から・段の空き"):
            pos = positions(kind)
            print(f"  並び {kind}: 指の移動 {mean(travel(w, pos) for w in ws):.0f}px/語、変えるキーを除く {mean(travel(''.join(base(c)[0] for c in w), pos) for w in ws):.0f}px/語")


# ---------------------------------------------------------------- 命中率
def hit(w, h, s):
    f = lambda d: math.erf(d / 2 / s / math.sqrt(2))
    return f(w) * f(h)


def taps():
    items = [("かな iPhone 16・高さ40", key_width(393), 40), ("かな iPhone 16・高さ36", key_width(393), 36), ("かな iPhone 16・高さ44", key_width(393), 44),
             ("かな iPhone 6・40", key_width(375), 40), ("かな 320幅・36", key_width(320), 36),
             ("かな iPhone 16・40、すき間も受ける", key_width(393) + 4, 44),
             ("゛゜小・消す（操作の段）", (369 - 16) / 3.5, 44), ("5つに分けた操作の段（゛・゜・小・消す・決定）", (369 - 32) / 5, 44),
             ("12キー（5列×4段）", (369 - 16) / 5, 52),
             ("ナンプレの数字 iPhone 16", (393 - 24 - 32) / 9, 56), ("ナンプレの数字 iPhone 6", (375 - 24 - 32) / 9, 56), ("ナンプレのマス iPhone 6", 39.1, 39.1),
             ("覆面算の札 iPhone 6", (375 - 24 - 24) / 5, 52), ("リフレクション10x10 375幅", 30, 30)]
    ws = [w for w, k, z in load() if 4 <= k <= 6 and z >= 3.5]
    avg = mean(strokes(w, "後から変える1つのキー") for w in ws)
    print(f"1語 {avg:.2f} 回押すとして")
    for name, w, h in items:
        a, b = hit(w, h, 4), hit(w, h, 8)
        print(f"{name}: {w:.1f}x{h}  σ4 {a:.3f}  σ8 {b:.3f}  1語の外れの期待 σ8 {avg * (1 - b):.2f}回")
    # いちばん下のかなの中心を狙って、8px 空けた下の操作の段へ外れる確率（下へ 20+8px 以上）
    print("かなの下の段を狙って操作の段へ外れる確率", *(f"σ{s} {0.5 * math.erfc(28 / s / math.sqrt(2)):.5f}" for s in (4, 8)))


# ---------------------------------------------------------------- 前の行の見え方
def score(guess, answer):
    res = [0] * len(guess)
    rest = {}
    for i, (g, a) in enumerate(zip(guess, answer)):
        if g == a:
            res[i] = 2
        else:
            rest[a] = rest.get(a, 0) + 1
    for i, g in enumerate(guess):
        if res[i] == 0 and rest.get(g, 0):
            res[i] = 1
            rest[g] -= 1
    return tuple(res)


def rows_needed(games=150):
    for probe in (0.0, 0.5):
        rows_for(probe, games)


def rows_for(probe, games):
    """probe: 色に合わない言葉（調べるための言葉）も含めて、全部の言葉から選ぶ割合"""
    data = load()
    for n, low in ((4, 3.5), (5, 3.5), (6, 3.0)):
        words = [w for w, k, z in data if k == n and z >= low]
        rng = random.Random(SEED + n)
        table = {}
        split, tried2, trap, turns = 0, 0, 0, 0
        by_game = 0
        for _ in range(games):
            answer = rng.choice(words)
            past, full, seen, saw_split = [], words, {}, False
            for turn in range(1, 13):
                guess = rng.choice(words if turn > 1 and len(full) > 2 and rng.random() < probe else full)
                res = score(guess, answer)
                past.append((guess, res))
                for c, r in zip(guess, res):
                    seen[c] = max(seen.get(c, 0), r)
                if guess == answer:
                    break
                full = [w for w in full if w != guess and score(guess, w) == res]
                known = [c for c, r in seen.items() if r]
                gone = [c for c, r in seen.items() if not r]
                keys = [w for w in words if all(c in w for c in known) and not any(c in w for c in gone)]
                def after(k, source):
                    return sum(all(score(g, w) == r for g, r in past[-k:]) for w in source)
                if turn >= 2:
                    table.setdefault(turn, []).append((len(full), len(keys), after(1, keys), after(3, keys), after(3, words)))
                groups = {}
                for c, r in seen.items():
                    groups.setdefault(base(c)[0], []).append(r)
                turns += 1
                tried2 += any(len(v) > 1 for v in groups.values())
                mixed = any(len(v) > 1 and len(set(map(bool, v))) > 1 for v in groups.values())
                split += mixed
                saw_split |= mixed
                trap += any(c not in seen and groups.get(base(c)[0]) and not any(groups[base(c)[0]]) for c in answer)
            by_game += saw_split
        print(f"\n{n}文字（{len(words)}語、頻度の値 {low} 以上、{games}問、色に合う言葉から無作為に選び、{probe:.0%} の番は全部の言葉から選ぶ遊び方）残る言葉の平均")
        print("決定した回数  問数  全部の行  キーの色だけ  キー+直前1行  キー+直前3行  直前3行だけ（キーの色なし）")
        for t in range(2, 11):
            v = table.get(t, [])
            if len(v) >= 20:
                print(f"{t:4} {len(v):6}  " + "  ".join(f"{mean(x[i] for x in v):8.1f}" for i in range(5)))
        print(f"同じキーの文字を2つ以上調べた番 {tried2 / turns:.3f}、そのうち「入っている」と「入っていない」に分かれた番 {split / turns:.3f}（1問に1度でもある {by_game / games:.3f}）")
        print(f"キーの調べた文字は全部灰なのに、そのキーのまだ調べていない文字が答えに入っている番 {trap / turns:.3f}")


# ---------------------------------------------------------------- 色
CVD = {"1型": [(0.152286, 1.052583, -0.204868), (0.114503, 0.786281, 0.099216), (-0.003882, -0.048116, 1.051998)],
       "2型": [(0.367322, 0.860646, -0.227968), (0.280085, 0.672501, 0.047413), (-0.011820, 0.042940, 0.968881)]}  # Machado ほか 2009、強さ1.0


def linear(hexa):
    v = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v]


def lum(rgb):
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]


def lab(rgb):
    r, g, b = [min(1, max(0, x)) for x in rgb]
    xyz = ((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089)
    f = [t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116 for t in xyz]
    return 116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])


def colors():
    sets = {"見本": {"緑": "#2e7d46", "黄": "#f2c230", "灰": "#6b6b6b", "未使用": "#ededed"},
            "案（灰を淡くする）": {"緑": "#2e7d46", "黄": "#f2c230", "灰": "#c4c4c4", "未使用": "#ffffff"}}
    for title, pal in sets.items():
        print(f"\n[{title}]")
        names = list(pal)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                la, lb = linear(pal[a]), linear(pal[b])
                x, y = sorted((lum(la), lum(lb)))
                out = [f"輝度比 {(y + 0.05) / (x + 0.05):.2f}", f"色の差(ΔE76) {math.dist(lab(la), lab(lb)):.0f}"]
                for kind, m in CVD.items():
                    sim = [[sum(p * q for p, q in zip(row, v)) for row in m] for v in (la, lb)]
                    out.append(f"{kind} {math.dist(lab(sim[0]), lab(sim[1])):.0f}")
                print(f"{a}と{b}: " + "、".join(out))


# ---------------------------------------------------------------- ローマ字
def romaji_table():
    t = {}
    def put(kana, *keys):
        for k in keys:
            t[k] = kana
    for heads, col in ((("",), "あいうえお"), (("k",), "かきくけこ"), (("s",), "さしすせそ"), (("t",), "たちつてと"), (("n",), "なにぬねの"), (("h",), "はひふへほ"),
                       (("m",), "まみむめも"), (("r",), "らりるれろ"), (("g",), "がぎぐげご"), (("z",), "ざじずぜぞ"), (("d",), "だぢづでど"), (("b",), "ばびぶべぼ"),
                       (("p",), "ぱぴぷぺぽ"), (("x", "l"), "ぁぃぅぇぉ")):
        for h in heads:
            for v, k in zip("aiueo", col):
                put(k, h + v)
    put("や", "ya"); put("ゆ", "yu"); put("よ", "yo"); put("わ", "wa"); put("を", "wo"); put("ん", "nn", "n'", "xn"); put("ー", "-")
    put("し", "shi"); put("ち", "chi"); put("つ", "tsu"); put("ふ", "fu"); put("じ", "ji"); put("ゔ", "vu")
    for h in "xl":
        put("ゃ", h + "ya"); put("ゅ", h + "yu"); put("ょ", h + "yo"); put("っ", h + "tu", h + "tsu"); put("ゎ", h + "wa")
    for heads, k in ((("ky",), "き"), (("sy", "sh"), "し"), (("ty", "ch", "cy"), "ち"), (("ny",), "に"), (("hy",), "ひ"), (("my",), "み"), (("ry",), "り"), (("gy",), "ぎ"),
                     (("zy", "j", "jy"), "じ"), (("dy",), "ぢ"), (("by",), "び"), (("py",), "ぴ")):
        for h in heads:
            for v, s in zip("aiueo", "ゃぃゅぇょ"):
                if h + v not in t:
                    put(k + s, h + v)
    for v, s in zip("aieo", "ぁぃぇぉ"):
        put("ふ" + s, "f" + v); put("ゔ" + s, "v" + v); put("つ" + s, "ts" + v)
    put("うぃ", "wi"); put("うぇ", "we"); put("てぃ", "thi"); put("でぃ", "dhi"); put("とぅ", "twu"); put("どぅ", "dwu"); put("てゅ", "thu"); put("でゅ", "dhu"); put("ふゅ", "fyu"); put("いぇ", "ye")
    return t


def parse(keys, table, prefixes):
    out, buf = "", ""
    for ch in keys:
        buf += ch
        while buf:
            if buf in table:
                out += table[buf]; buf = ""
            elif buf in prefixes:
                break
            elif buf[0] == "n":
                out += "ん"; buf = buf[1:]
            elif len(buf) > 1 and buf[0] == buf[1]:
                out += "っ"; buf = buf[1:]
            else:
                buf = buf[1:]
    return out + ("ん" if buf == "n" else "")


def encode(word, table):
    by = {}
    for k, v in table.items():
        if v not in by or len(k) < len(by[v]):
            by[v] = k
    best = {len(word): ""}
    for i in range(len(word) - 1, -1, -1):
        opts = []
        for size in (1, 2):
            if word[i:i + size] in by and i + size <= len(word):
                rest = best[i + size]
                key = by[word[i:i + size]]
                if word[i] == "ん" and size == 1:
                    key = "n" if not rest or rest[0] not in "aiueoyn" else "nn"
                opts.append(key + rest)
        rest = best[i + 1]
        if word[i] == "っ" and rest and rest[0] not in "aiueon-":
            opts.append(rest[0] + rest)
        best[i] = min(opts, key=len)
    return best[0]


def romaji():
    table = romaji_table()
    prefixes = {k[:i] for k in table for i in range(1, len(k))}
    rows = load()
    bad = [(w, encode(w, table)) for w, _, _ in rows if parse(encode(w, table), table, prefixes) != w]
    print(f"全 {len(rows)} 語のうち、打って元に戻らない言葉 {len(bad)}", bad[:5])
    for n in range(4, 8):
        ws = [w for w, k, z in rows if k == n and z >= 3.5]
        print(f"{n}文字: ローマ字で打つ回数の平均 {mean(len(encode(w, table)) for w in ws):.2f}")
    ws = [w for w, k, z in rows if 4 <= k <= 6 and z >= 3.5]
    print("最後が ん の言葉", f"{mean(w[-1] == 'ん' for w in ws):.3f}", " 1打で2文字入る所がある言葉", f"{mean(any(c in 'ゃゅょぁぃぅぇぉ' for c in w[1:]) for w in ws):.3f}")
    for s in ("konnna", "konna", "honya", "honnya", "gakkou", "cha-han", "shippai", "vaiorin"):
        print(s, "→", parse(s, table, prefixes))


COMMANDS = {"layout": layout, "views": views, "input": input_cost, "taps": taps, "rows": rows_needed, "colors": colors, "romaji": romaji}

if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv) > 1 else "all"
    for key in COMMANDS if name == "all" else [name]:
        print(f"\n===== {key}")
        COMMANDS[key]()
