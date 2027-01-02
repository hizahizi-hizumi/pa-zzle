"""和同開珎のスマホ操作の調査。読みを打つ手間、読みごとの候補の数、画面への収まりを測る。

使い方（browser のほかは標準ライブラリだけ。乱数は使わないので、同じデータなら同じ値になる）:
    python3 wado_kaichin_mobile.py candidates [--kanjidic kanji.json]  # 読みごとの漢字の数、途中で目に入る数
    python3 wado_kaichin_mobile.py input       # キーの案ごとの押す回数と、候補の中の位置
    python3 wado_kaichin_mobile.py cover       # ひらめかずに、多い読みを順に打つだけで答えが並ぶ割合
    python3 wado_kaichin_mobile.py layout      # 2つの端末での硬貨・候補・キーの大きさ
    python3 wado_kaichin_mobile.py taps        # 押す所の命中率
    python3 wado_kaichin_mobile.py romaji      # 全部の読みをローマ字で打てるか
    python3 wado_kaichin_mobile.py browser [--shots 出力先]  # node と、全体に入れた Playwright で見本を描く

前提:
- wado_kaichin_readings.tsv には、1字での読みを持たない常用漢字が 238 字ある（帰・習・健など）。そのままでは候補の数が
  少なく出るので、2字の言葉の読みから相手の字の読みを除いた残りを数え、2語以上で出て、その字の言葉の15%以上を占める
  ものを読みに足す。足した読みは候補の数を見積もるためのもので、製品の読みの一覧ではない。
- --kanjidic は https://github.com/davidluzgouveia/kanji-data の kanji.json。常用外の読みも含むので、数の上限として見る。
- 遊ぶ人が打つ読みは2通りで見る。word: ふだん使う言葉の中でいちばん多く使う読み。short: 候補がいちばん少ない読み。
"""
import argparse
import csv
import gzip
import json
import math
import os
import statistics
import subprocess
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
COMMON = 3.5

ROWS = ["あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの", "はひふへほ", "まみむめも", "やゆよ", "らりるれろ", "わをんー"]
# 「゛゜小」を押すたびに変わる順。ことば当てと同じ。
FORMS = ["あぁ", "いぃ", "うぅゔ", "えぇ", "おぉ", "つっづ", "やゃ", "ゆゅ", "よょ", "わゎ"]
FORMS += [a + b for a, b in zip("かきくけこさしすせそたちてと", "がぎぐげござじずぜぞだぢでど")]
FORMS += [a + b + c for a, b, c in zip("はひふへほ", "ばびぶべぼ", "ぱぴぷぺぽ")]
BASE = {c: (f[0], i) for f in FORMS for i, c in enumerate(f)}


def base(c):
    return BASE.get(c, (c, 0))


def plain(text):
    return "".join(base(c)[0] for c in text)


def load():
    chars, okuri, grade = {}, {}, {}
    with open(HERE / "wado_kaichin_readings.tsv", encoding="utf-8", newline="") as file:
        for r in csv.DictReader(file, delimiter="\t"):
            k = r["kanji"]
            grade[k] = int(r["grade"])
            chars[k] = {x for x in r["single"].split("・") if x}
            okuri[k] = {x for x in r["okurigana"].split("・") if x}
    words = []
    with gzip.open(HERE / "wado_kaichin_words.tsv.gz", "rt", encoding="utf-8", newline="") as file:
        for r in csv.DictReader(file, delimiter="\t"):
            words.append((r["word"], float(r["zipf"]), r["readings"].split("・")))
    return chars, okuri, grade, words


def fill(chars, words):
    """言葉の読みから、一覧に無い読みを足す。"""
    filled = {k: set(v) for k, v in chars.items()}
    for _ in range(3):
        votes, total = defaultdict(Counter), Counter()
        for w, _, rs in words:
            for r in rs:
                for me, other, head in ((w[0], w[1], True), (w[1], w[0], False)):
                    total[me] += 1
                    for o in filled[other]:
                        rest = r[: -len(o)] if head and r.endswith(o) else r[len(o):] if not head and r.startswith(o) else ""
                        if 0 < len(rest) <= 4 and rest[0] not in "ゃゅょっんー":
                            votes[me][rest] += 1
        for k, c in votes.items():
            for r, n in c.items():
                if n >= 2 and n >= 0.15 * total[k] and not r.endswith("っ"):
                    filled[k].add(r)
    return filled


def answers(words):
    """ふだん使う言葉だけで、前に来る字と後に続く字を2つずつ持つ漢字。問題の答えになれる字。"""
    before, after = defaultdict(set), defaultdict(set)
    for w, z, _ in words:
        if z >= COMMON:
            after[w[0]].add(w[1])
            before[w[1]].add(w[0])
    return sorted(k for k in after if len(after[k]) >= 2 and len(before[k]) >= 2)


def index(chars):
    table = defaultdict(set)
    for k, rs in chars.items():
        for r in rs:
            table[r].add(k)
    return table


def word_reading(words, chars):
    """その字が、ふだん使う言葉の中でいちばん多く使われる読み。つまる音は、もとの読みがあれば戻す。"""
    score = defaultdict(Counter)
    for w, z, rs in words:
        if z < COMMON:
            continue
        for r in rs[:1]:
            for a in chars[w[0]]:
                if r.startswith(a) and r[len(a):] in chars[w[1]]:
                    score[w[0]][a] += 10 ** z
                    score[w[1]][r[len(a):]] += 10 ** z
    result = {}
    for k, c in score.items():
        r = max(sorted(c), key=c.get)
        if r.endswith("っ"):
            r = max((x for x in chars[k] if x[:-1] == r[:-1] and x[-1] != "っ"), key=lambda x: (c[x], x), default=r)
        result[k] = r
    return result


def q(values, p):
    v = sorted(values)
    return v[min(len(v) - 1, int(p * len(v)))]


def summary(values):
    return f"平均 {statistics.mean(values):.1f} 中央 {q(values, .5)} 90%点 {q(values, .9)} 最大 {max(values)}"


class Data:
    def __init__(self):
        self.raw, self.okuri, self.grade, self.words = load()
        self.chars = fill(self.raw, self.words)
        self.table = index(self.chars)
        self.answers = answers(self.words)
        self.word = word_reading(self.words, self.chars)
        self.freq = Counter()
        for w, z, _ in self.words:
            if z:
                self.freq[w[0]] += 10 ** z
                self.freq[w[1]] += 10 ** z

    def typed(self, kind):
        if kind == "word":
            return {k: self.word[k] for k in self.answers if k in self.word}
        return {k: min(self.chars[k], key=lambda r: (len(self.table[r]), len(r), r)) for k in self.answers if self.chars[k]}


def cmd_candidates(d, kanjidic):
    print("答えになれる字", len(d.answers), "言葉から読みを決められた字", len(d.typed("word")))
    print("1字での読みが無い字: 元", sum(not v for v in d.raw.values()), "/ 足した後", sum(not v for v in d.chars.values()))
    raw = index(d.raw)
    upper = {}
    if kanjidic:
        source = json.load(open(kanjidic, encoding="utf-8"))
        upper = index({k: {x.split(".")[0].strip("-") for x in source[k]["readings_on"] + source[k]["readings_kun"]} for k in d.raw})
        print("答えになれる字の画数:", summary([source[k]["strokes"] for k in d.answers]))
        typed = d.typed("word")
        ranks = [sorted(d.table[r], key=lambda x: (source[x]["strokes"], x)).index(k) + 1 for k, r in typed.items()]
        print("候補の中の位置（word・一致・画数順）:", summary(ranks), f"/ 7番まで {sum(x <= 7 for x in ranks) / len(ranks):.0%} 14番まで {sum(x <= 14 for x in ranks) / len(ranks):.0%} 21番まで {sum(x <= 21 for x in ranks) / len(ranks):.0%}")
    sizes = sorted(d.table.items(), key=lambda x: (-len(x[1]), x[0]))
    print("読みの数", len(sizes), "うち 8字以上", sum(len(v) > 7 for _, v in sizes), "15字以上", sum(len(v) > 14 for _, v in sizes),
          "22字以上", sum(len(v) > 21 for _, v in sizes))
    print("多い読み（元の一覧 / 足した後 / KANJIDIC の上限 / 濁点と小さい字を省いて打つ場合）")
    loose = defaultdict(set)
    for r, ks in d.table.items():
        loose[plain(r)] |= ks
    for r, ks in sizes[:12]:
        print(f"  {r}: {len(raw[r])} / {len(ks)} / {len(upper.get(r, ()))} / {len(loose[plain(r)])}")

    def prefix(text):
        return {k for r, ks in d.table.items() if r.startswith(text) for k in ks}

    for n in (1, 2, 3):
        heads = {r[:n] for k, r in d.typed("word").items() if len(r) >= n}
        print(f"途中まで{n}字で始まる字をすべて出すときの数:", summary([len(prefix(h)) for h in heads]))
    for kind in ("word", "short"):
        typed = d.typed(kind)
        exact = [len(d.table[r]) for r in typed.values()]
        print(f"[{kind}] 打ち切った読みの候補:", summary(exact), f"/ 1字だけ {sum(x == 1 for x in exact) / len(exact):.0%} 7以下 {sum(x <= 7 for x in exact) / len(exact):.0%} 14以下 {sum(x <= 14 for x in exact) / len(exact):.0%} 21以下 {sum(x <= 21 for x in exact) / len(exact):.0%} 28以下 {sum(x <= 28 for x in exact) / len(exact):.0%}")
        print("   濁点と小さい字を省いて打つときの候補:", summary([len(loose[plain(r)]) for r in typed.values()]))
        way_exact, way_prefix, early_exact, early_prefix = [], [], 0, 0
        for k, r in typed.items():
            e, p = set(), set()
            for i in range(1, len(r)):
                e |= d.table.get(r[:i], set())
                p |= prefix(r[:i])
            way_exact.append(len(e - d.table[r]))
            way_prefix.append(len(p - d.table[r]))
            early_exact += k in e
            early_prefix += k in p
        print("   打ち終わる前に目に入る、関係ない字: 一致した読みだけ", summary(way_exact), "/ 始まりが合えば出す", summary(way_prefix))
        print(f"   打ち終わる前に答えが出る割合: 一致だけ {early_exact / len(typed):.0%} / 始まりが合えば {early_prefix / len(typed):.0%}")
    lengths = Counter(len(r) for r in d.typed("word").values())
    print("言葉での読みの長さ:", dict(sorted(lengths.items())))


def row_of(c):
    return next((i for i, r in enumerate(ROWS) if c in r), None)


def presses(reading, way):
    """1つの読みを打つのに押す回数。2段は、始めにあ行が選ばれていて、同じ行が続けば行を押さない。"""
    count, row = 0, 0
    for c in reading:
        b, form = base(c)
        if way.startswith("2段"):
            r = row_of(b)
            count += (r != row) + 1
            row = r
        elif way == "ケータイ打ち":
            count += ROWS[row_of(b)].index(b) + 1
        else:
            count += 1
        if "濁点も並べる" not in way and "省く" not in way:
            count += form
    return count


WAYS = ["2段", "2段・濁点も並べる", "2段・濁点を省く", "五十音の全表示", "五十音の全表示・濁点を省く", "フリック", "ケータイ打ち"]


def cmd_input(d):
    loose = defaultdict(set)
    for r, ks in d.table.items():
        loose[plain(r)] |= ks
    for kind in ("word", "short"):
        typed = d.typed(kind)
        weight = [d.freq[k] for k in typed]
        print(f"[{kind}] 読みの字数", summary([len(r) for r in typed.values()]))
        for way in WAYS:
            n = [presses(r, way) for r in typed.values()]
            weighted = sum(a * b for a, b in zip(n, weight)) / sum(weight)
            print(f"  {way}: {summary(n)}（よく使う字ほど重く数えた平均 {weighted:.1f}）")
        for name, table, key in (("一致", d.table, str), ("濁点を省く", loose, plain)):
            for order, rank_key in (("学年", lambda k: (d.grade[k], k)), ("使う多さ", lambda k: (-d.freq[k], k))):
                ranks = [sorted(table[key(r)], key=rank_key).index(k) + 1 for k, r in typed.items()]
                print(f"  候補の中の位置（{name}・{order}順）: {summary(ranks)} / 7番まで {sum(x <= 7 for x in ranks) / len(ranks):.0%} 14番まで {sum(x <= 14 for x in ranks) / len(ranks):.0%} 21番まで {sum(x <= 21 for x in ranks) / len(ranks):.0%}")
    for r in ("こう", "しょう", "か", "しん", "じょう", "ちから", "がく"):
        print(" ", r, {w: presses(r, w) for w in WAYS})


def cmd_cover(d):
    """答えになれる字を、少ない読みでいちばん多く並べられる順に打つ。"""
    for name, table in (("一致した読みだけ", d.table), ("始まりが合えば出す", None)):
        if table is None:
            table = defaultdict(set)
            for r, ks in d.table.items():
                table[r[0]] |= ks
        left, done, shown = set(d.answers), 0, 0
        line = []
        for i in range(1, 51):
            r = max(sorted(table), key=lambda x: len(table[x] & left))
            left -= table[r]
            shown += len(table[r])
            done = len(d.answers) - len(left)
            if i in (1, 5, 10, 20, 50):
                line.append(f"{i}個で {done / len(d.answers):.0%}（並ぶ字 のべ{shown}）")
        print(name, " / ".join(line))


DEVICES = {"iPhone 16 相当": (393, 659), "iPhone 6 相当": (375, 667), "参考・背の低い画面": (375, 548)}
FRAME, BOTTOM, GROUPS = 112, 27, 12  # 帯28+見出し72+下端12、spacing-play-controls、spacing-play-groups
ACTION = 48  # 読みの欄・゛゜小・消す
KEYS = {"2段": 40 + 3 + 60, "2段・濁点も並べる": 40 + 3 + 44 * 2, "五十音の全表示 40": 40 * 5, "五十音の全表示 44": 44 * 5, "フリック 44": 44 * 4, "フリック 52": 52 * 4}


def cmd_layout(_):
    """硬貨の字は、真ん中の穴を直径の 0.30、字を 0.22 と置いた値。穴と字の比は仮のもの。"""
    for name, (w, h) in DEVICES.items():
        room = h - FRAME - BOTTOM
        print(name, f"見出しと下端を除いた高さ {room}、キーの幅 {w - 48}、硬貨に使える幅 {w - 24}")
        print(f"  10列のキー {(w - 48) / 10:.1f} / 5列 {(w - 48) / 5:.1f} / 候補7列 {(w - 48 - 18) / 7:.1f} / 6列 {(w - 48 - 15) / 6:.1f} / 8列 {(w - 48 - 21) / 8:.1f}")
        for key, kh in KEYS.items():
            for rows in (1, 2, 3, 4):
                area = rows * 44 + (rows - 1) * 3
                coin = min(w - 24, room - kh - ACTION - area - GROUPS * 3)
                print(f"  {key} 候補{rows}段（{rows * 7}字）: 硬貨 {coin} 穴 {coin * .30:.0f} 字 {coin * .22:.0f}")
        sheet = ACTION + GROUPS + KEYS["2段"]
        print(f"  2段のキーと候補を入れ替える: 候補 {int((sheet + 3) // 47)}段、硬貨 {min(w - 24, room - sheet - GROUPS)}")


def hit(width, height, sigma=8.0):
    return math.erf(width / 2 / sigma / math.sqrt(2)) * math.erf(height / 2 / sigma / math.sqrt(2))


def cmd_taps(_):
    print("中心を狙い、縦横それぞれ正規分布（標準偏差8px）でずれるとしたとき、狙った所に当たる割合")
    for name, w, h in (("候補 7列 44", 44.1, 44), ("候補 7列 iPhone 16", 46.7, 44), ("候補 8列 iPhone 6", 38.3, 44), ("候補 36", 36, 36),
                       ("行のキー iPhone 16", 34.5, 44), ("行のキー iPhone 6", 32.7, 44), ("字のキー iPhone 6", 65.4, 60),
                       ("字のキー・濁点も並べる iPhone 6", 65.4, 44), ("五十音 iPhone 6 40", 32.7, 40), ("五十音 iPhone 6 44", 32.7, 44),
                       ("フリック iPhone 6", 65.4, 44), ("ナンプレの数字 iPhone 6", 39.9, 62), ("魔方陣の札 46", 46, 46), ("消す 48", 48, 48)):
        print(f"  {name} {w}x{h}: {hit(w, h):.3f}")


def spellings():
    """ことば当ての puzzle/romaji.ts と同じ綴りの表（読みに出る分）。"""
    table = {}
    vowels = "aiueo"
    for head, kana in (("", "あいうえお"), ("k", "かきくけこ"), ("s", "さしすせそ"), ("t", "たちつてと"), ("n", "なにぬねの"), ("h", "はひふへほ"),
                       ("m", "まみむめも"), ("r", "らりるれろ"), ("g", "がぎぐげご"), ("z", "ざじずぜぞ"), ("d", "だぢづでど"), ("b", "ばびぶべぼ"), ("p", "ぱぴぷぺぽ"),
                       ("x", "ぁぃぅぇぉ")):
        table.update({head + v: k for v, k in zip(vowels, kana)})
    for heads, kana in (("ky", "き"), ("sy sh", "し"), ("ty ch cy", "ち"), ("ny", "に"), ("hy", "ひ"), ("my", "み"), ("ry", "り"), ("gy", "ぎ"),
                        ("zy j jy", "じ"), ("dy", "ぢ"), ("by", "び"), ("py", "ぴ")):
        for head in heads.split():
            table.update({head + v: kana + s for v, s in zip(vowels, "ゃぃゅぇょ")})
    table.update({"ya": "や", "yu": "ゆ", "yo": "よ", "wa": "わ", "wo": "を", "nn": "ん", "-": "ー", "shi": "し", "chi": "ち", "tsu": "つ", "fu": "ふ",
                  "ji": "じ", "xya": "ゃ", "xyu": "ゅ", "xyo": "ょ", "xtu": "っ", "xtsu": "っ"})
    return table


def cmd_romaji(d):
    table = spellings()
    heads = {s[:i] for s in table for i in range(1, len(s))}
    by_kana = {}
    for s, k in table.items():
        if s != "nn" and (k not in by_kana or len(s) < len(by_kana[k])):
            by_kana[k] = s

    def write(reading):
        out, i = "", 0
        while i < len(reading):
            if reading[i] == "っ" and i + 1 < len(reading):
                following = write(reading[i + 1:])
                return out + (following[0] if following[0] not in "aiueon" else "xtu") + following
            if reading[i] == "ん":
                out += "n" if i + 1 == len(reading) else "nn" if write(reading[i + 1:])[0] in "aiueony" else "n"
                i += 1
                continue
            size = 2 if reading[i:i + 2] in by_kana else 1
            out += by_kana[reading[i:i + size]]
            i += size
        return out

    def read(text):
        kana, rest = "", ""
        for letter in text:
            rest += letter
            while rest:
                if rest in table:
                    kana, rest = kana + table[rest], ""
                elif rest in heads:
                    break
                else:
                    kana += "ん" if rest[0] == "n" else "っ" if len(rest) > 1 and rest[0] == rest[1] else ""
                    rest = rest[1:]
        return kana, rest

    bad, last_n, total = [], 0, 0
    readings = {r for rs in list(d.chars.values()) + list(d.okuri.values()) for r in rs}
    for r in sorted(readings):
        try:
            kana, rest = read(write(r))
        except KeyError:
            bad.append(r)
            continue
        total += 1
        last_n += rest == "n"
        if kana + ("ん" if rest == "n" else rest) != r:
            bad.append(r)
    typed = d.typed("word")
    print("読み", len(readings), "元に戻らない読み", bad)
    print("最後の n が打ちかけで残る読み", last_n, f"/ 答えの言葉での読みのうち {sum(r.endswith('ん') for r in typed.values()) / len(typed):.0%}")
    print("答えの読みを打つ数:", summary([len(write(r)) for r in typed.values()]))


HTML = """<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><style>
*{box-sizing:border-box;margin:0}body{font-family:IPAGothic,sans-serif}button{border:0;padding:0;background:#fffefb;font:inherit;touch-action:manipulation;user-select:none}
.f{position:fixed;inset:0;overflow:hidden;display:flex;flex-direction:column;background:#d9cfae;color:#2b2a20}
.h{height:100px;flex:none}.m{flex:1;min-height:0;container-type:size;display:grid;place-items:center}
.c{width:min(100cqh,100cqw - 24px);aspect-ratio:1;border-radius:50%;border:3px solid #5b5130;position:relative;font-size:calc(min(100cqh,100cqw - 24px)*.22);line-height:1}
.c span{position:absolute;translate:-50% -50%}.c i{position:absolute;inset:35%;border:3px solid #5b5130;background:#c0b48c}
.b{flex:none;padding:12px 24px 27px;display:grid;gap:12px}
.k{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;grid-auto-rows:44px;height:__AREA__px;overflow-y:auto;overscroll-behavior:contain;font-size:26px}
.r{display:grid;grid-template-columns:repeat(10,1fr);height:40px}.g{display:grid;grid-template-columns:repeat(5,1fr);height:60px;margin-top:3px;font-size:24px}
.a{display:grid;grid-template-columns:48px 1fr 48px;gap:12px;height:48px;font-size:22px;align-items:center;text-align:center}.a button{height:48px;border-radius:50%;font-size:13px}.e{height:12px;flex:none}</style>
<div class=f><div class=h></div><div class=m><div class=c><span style="left:50%;top:18%">自</span><span style="left:18%;top:50%">発</span><span style="left:82%;top:50%">念</span><span style="left:50%;top:82%">者</span><i></i></div></div>
<div class=b><div class=k></div><div class=a><button>゛゜小</button><b>しん</b><button>消す</button></div><div><div class=r></div><div class=g></div></div></div><div class=e></div></div>
<script>log=[];const k=document.querySelector('.k');for(const c of __CHARS__){const b=document.createElement('button');b.textContent=c;for(const t of ['pointerdown','pointerup','pointercancel','click'])b.addEventListener(t,()=>log.push(t));k.append(b)}
for(const c of 'あかさたなはまやらわ'){const b=document.createElement('button');b.textContent=c;document.querySelector('.r').append(b)}
for(const c of 'さしすせそ'){const b=document.createElement('button');b.textContent=c;document.querySelector('.g').append(b)}</script>"""

NODE = r"""
const { chromium, devices } = require("playwright");
const { screenCheckContextOptions } = require(process.argv[2]);
const [, , , directory, shots] = process.argv;
(async () => {
  const browser = await chromium.launch();
  for (const device of ["iphone-16", "iphone-6"]) for (const rows of [1, 2, 3]) {
    const context = await browser.newContext(screenCheckContextOptions(device, devices));
    const page = await context.newPage();
    await page.goto(`file://${directory}/${rows}.html`);
    const size = await page.evaluate(() => {
      const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { w: +b.width.toFixed(1), h: +b.height.toFixed(1), top: +b.top.toFixed(1), bottom: +b.bottom.toFixed(1) }; };
      return { screen: [innerWidth, innerHeight], coin: r(".c"), candidate: r(".k button"), rowKey: r(".r button"), kanaKey: r(".g button"), keys: r(".g"), overflowX: document.documentElement.scrollWidth - innerWidth };
    });
    if (shots) await page.screenshot({ path: `${shots}/${device}-${rows}.png` });
    const cdp = await context.newCDPSession(page);
    const box = await page.locator(".k button").nth(rows === 1 ? 3 : 10).boundingBox();
    const at = { x: box.x + 20, y: box.y + 30 };
    const touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === null ? [] : [{ x: at.x, y }] });
    await touch("touchStart", at.y);
    for (let i = 1; i <= 8; i++) await touch("touchMove", at.y - i * 10);
    await touch("touchEnd", null);
    await page.waitForTimeout(300);
    const drag = await page.evaluate(() => ({ events: log.splice(0), scrolled: document.querySelector(".k").scrollTop, page: scrollY }));
    await touch("touchStart", at.y); await touch("touchEnd", null);
    await page.waitForTimeout(100);
    console.log(JSON.stringify({ device, rows, ...size, drag, tap: await page.evaluate(() => log) }));
    await context.close();
  }
  await browser.close();
})();
"""


def cmd_browser(d, shots):
    chars = json.dumps(sorted(d.table["しん"] | d.table["しょう"], key=lambda k: (d.grade[k], k)), ensure_ascii=False)
    node_path = subprocess.run(["npm", "root", "-g"], capture_output=True, text=True, check=True).stdout.strip()
    with tempfile.TemporaryDirectory() as directory:
        for rows in (1, 2, 3):
            html = HTML.replace("__CHARS__", chars).replace("__AREA__", str(rows * 44 + (rows - 1) * 3))
            Path(directory, f"{rows}.html").write_text('<meta charset="utf-8">' + html, encoding="utf-8")
        script = Path(directory, "run.js")
        script.write_text(NODE, encoding="utf-8")
        if shots:
            Path(shots).mkdir(parents=True, exist_ok=True)
        args = ["node", str(script), str(ROOT / "scripts/screen-check-devices.cjs"), directory] + ([shots] if shots else [])
        result = subprocess.run(args, capture_output=True, text=True, env={**os.environ, "NODE_PATH": node_path}, timeout=120)
        print(result.stdout or result.stderr)


def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    for name in ("input", "cover", "layout", "taps", "romaji"):
        sub.add_parser(name)
    sub.add_parser("candidates").add_argument("--kanjidic")
    sub.add_parser("browser").add_argument("--shots")
    args = parser.parse_args()
    d = Data()
    if args.command == "candidates":
        cmd_candidates(d, args.kanjidic)
    elif args.command == "browser":
        cmd_browser(d, args.shots)
    else:
        globals()[f"cmd_{args.command}"](d)


if __name__ == "__main__":
    main()
