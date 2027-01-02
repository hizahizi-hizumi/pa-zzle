"""語彙と読みの計測と、読みの一覧の案を作る。標準ライブラリだけで動く。

使い方: python3 wado_kaichin_vocabulary.py <サブコマンド>
- strata     頻度の値の層ごとに、ふだん使う熟語でない語の割合を出す
- precedent  ことば当ての2人の判定（同じ語）と比べる
- low        頻度の値3.0未満の標本の判定を集計する
- supply     問題に使える語から作れる問題の数、答えが1字に決まる割合、思い浮かぶ字の数
- accept     正解と認める語の範囲を変えたときの、別解と、思いがけず熟語になる割合
- repeat     同じ字の繰り返し・同じ字が2か所に出る問題・読みが2つある語の数
- readings   読みの一覧の案の数え上げ（読みの無い字、1つの読みで出る字の数）
- build-readings <SudachiDict の small_lex.csv> <core_lex.csv>
             wado_kaichin_kanji_readings.tsv を作り直す（CSV の入手先は wado_kaichin_build_words.py の冒頭）

読むファイル（同じディレクトリ）:
- wado_kaichin_words.tsv.gz、wado_kaichin_readings.tsv
- wado_kaichin_common_words.tsv: 頻度の値3.0以上の語を1語ずつ読んで判定した結果。判定の意味は JUDGE
"""
import collections
import csv
import gzip
import random
import re
import sys
from pathlib import Path

SEED = 1350
HERE = Path(__file__).resolve().parent
JUDGE = {
    "o": "問題に使う。家庭・学校・街・ニュースでふつうに見聞きし、説明なしで通じる",
    "d": "大人なら分かるが、書き言葉か、仕事や分野の言葉",
    "u": "ほかの語と組んで使う語の一部（活性、著作、応急）",
    "k": "漢字2字で書くのがふつうでない（何故、沢山、乗換、申込）",
    "n": "人名・地名・国名など",
    "g": "性・犯罪の被害・差別・死や病気の重い題材、下品な語",
    "x": "意味を知らない大人が多い",
}
STRATA = ((4.5, 9), (4, 4.5), (3.5, 4), (3.25, 3.5), (3, 3.25))
LOW = ((2.5, 3), (2, 2.5), (0.01, 2), (-1, 0.01))
# low: 標本100語のうち、大人が見ても熟語に見えない語（調査役1人の判定）
NOT_WORD = {
    (2.5, 3): "",
    (2, 2.5): "間人 望海",
    (0.01, 2): "着尺 受遺 軍命 北詰 直登 浅地 堂舎 画会 淫蜜 輝線",
    (-1, 0.01): "中帽 駅広 剣名 下輩 金袋 別除 欧西 商取 女花 目抜 益益 神柄 髄様 脂取 声句 踏位 新豆 手性 造主 対丈 "
    "古弊 玉箱 占手 春告 感色 金黒 分置 月隠 音注 茶組 塩浴 大甚 風舌 義舎 御偉 口茶 死積 文殻 正学 伝刀 枕許 羽口 "
    "韓紅 加判 万松 抱持 陰陰 各代 輪王 雨月 板扉 掛幅 奇話 音引 荷袋",
}
# low: 頻度の値0の標本のうち、遊ぶ人が熟語だと思って入れそうな語
WANTED = "酢飯 無妨 防炎 生仏 枝番 白物 何月 子芋"


def load_words():
    lines = gzip.open(HERE / "wado_kaichin_words.tsv.gz", "rt", encoding="utf-8").read().splitlines()[1:]
    return [(w, float(z), r.split("・")) for w, z, r, _ in (line.split("\t") for line in lines)]


def load_judged():
    rows = (HERE / "wado_kaichin_common_words.tsv").read_text(encoding="utf-8").splitlines()[1:]
    return [(w, float(z), j, s) for w, z, j, s in (r.split("\t") for r in rows)]


def links(words):
    after, before = collections.defaultdict(set), collections.defaultdict(set)
    for w in words:
        after[w[0]].add(w[1])
        before[w[1]].add(w[0])
    return after, before


def strata():
    rows = [r for r in load_judged() if r[3] == "辞書"]
    for lo, hi in STRATA:
        part = [j for _, z, j, _ in rows if lo <= z < hi]
        c = collections.Counter(part)
        print(f"{lo}〜 {len(part)}語", " ".join(f"{j}={c[j]}({c[j] / len(part):.1%})" for j in JUDGE))
    print("追加した語", collections.Counter(j for _, _, j, s in load_judged() if s == "追加"))
    print("全体", collections.Counter(j for _, _, j, _ in load_judged()))


def precedent():
    mine = {w: j for w, _, j, _ in load_judged()}
    folder = HERE.parents[1] / "ことば当て" / "調査コード"
    table, seen = collections.Counter(), set()
    for name in ("kotoba_ate_answers_4.tsv", "kotoba_ate_answers.tsv"):
        for r in csv.DictReader(open(folder / name, encoding="utf-8"), delimiter="\t"):
            w = r["表記"]
            if w in mine and w not in seen:
                seen.add(w)
                table["o" if mine[w] == "o" else "o以外", (r["判定1"] == "o") + (r["判定2"] == "o")] += 1
    print("同じ語", len(seen), "（この調査の判定, ことば当ての2人のうち残した人数）", dict(table))


def low():
    words, rng = load_words(), random.Random(SEED)
    for lo, hi in STRATA + LOW:
        part = [w for w, z, _ in words if lo <= z < hi]
        sample = rng.sample(part, 100)
        if (lo, hi) in LOW:
            bad = [w for w in NOT_WORD[lo, hi].split() if w in sample]
            assert len(bad) == len(NOT_WORD[lo, hi].split())
            want = [w for w in WANTED.split() if w in sample]
            print(f"{lo}〜{hi} {len(part)}語 標本100語のうち熟語に見えない {len(bad)}", "入れそうな語" if want else "", want)


def problems(words, n, distinct=True):
    after, before = links(words)
    centers = [c for c in sorted(set(after) | set(before)) if len(after[c]) >= 2 and len(before[c]) >= 2]
    rng, made = random.Random(SEED), []
    while len(made) < n:
        c = rng.choice(centers)
        left, right = rng.sample(sorted(before[c]), 2), rng.sample(sorted(after[c]), 2)
        if not distinct or len(set(left + right)) == 4:
            made.append((c, left, right))
    return centers, made


def answers(p, after, before):
    _, (a, b), (x, y) = p
    return after[a] & after[b] & before[x] & before[y]


def supply():
    judged = load_judged()
    thought = links({w for w, _, j, _ in judged if j != "x"})
    strict = links({w for w, _, j, _ in judged if j in "od"})
    for name, words in (
        ("問題に使える語", {w for w, _, j, _ in judged if j == "o"}),
        ("うち頻度の値3.5以上", {w for w, z, j, _ in judged if j == "o" and z >= 3.5}),
        ("d まで広げる", {w for w, _, j, _ in judged if j in "od"}),
    ):
        centers, made = problems(words, 20000)
        after, before = links(words)
        total = sum(
            len(before[c]) * (len(before[c]) - 1) * len(after[c]) * (len(after[c]) - 1) // 4 for c in centers
        )
        print(f"{name} {len(words)}語 真ん中になれる字 {len(centers)} 組み合わせ {total}")
        for label, (ta, tb) in (("思い浮かべる語", thought), ("o と d だけ", strict)):
            one = [p for p in made if len(answers(p, ta, tb)) == 1]
            least = sorted(min(len(ta[p[1][0]]), len(ta[p[1][1]]), len(tb[p[2][0]]), len(tb[p[2][1]])) for p in one)
            q = [least[int(len(least) * r)] for r in (0.1, 0.5, 0.9, 0.99)]
            print(f"  {label}: 答えが1字 {len(one) / len(made):.1%}、思い浮かぶ字の数の4つの最小 10・50・90・99%点 {q}")


def accept():
    judged, words = load_judged(), load_words()
    thought = {w for w, _, j, _ in judged if j != "x"}
    added = {w for w, _, _, s in judged if s == "追加"}
    ta, tb = links(thought)
    _, made = problems({w for w, _, j, _ in judged if j == "o"}, 20000)
    made = [p for p in made if len(answers(p, ta, tb)) == 1]
    pairs = {w for w, _, _ in words if w[0] != w[1]}
    for name, ok in (
        ("判定した語だけ", thought),
        ("1語ずつ読んで選んだ語", set((Path(__file__).parent / "wado_kaichin_accepted_words.txt").read_text(encoding="utf-8").split())),
        ("頻度の値が0より大きい語", {w for w, z, _ in words if z > 0 and w in pairs} | added),
        ("辞書の全部", pairs | added),
    ):
        after, before = links(ok)
        other = sum(len(answers(p, after, before)) > 1 for p in made)
        # 4つのうち1〜3つに思い浮かべる語ができる外れの字を入れたとき、残りの向きが珍しい語で太くなる割合
        tries = odd = 0
        for c, left, right in made[:4000]:
            guess = (ta[left[0]] | ta[left[1]] | tb[right[0]] | tb[right[1]]) - {c}
            for g in guess:
                made_words = [a + g for a in left] + [g + b for b in right]
                tries += 1
                odd += any(w in ok and w not in thought for w in made_words)
        print(f"{name} {len(ok)}語 別の字も正解になる問題 {other / len(made):.2%} 外れの字で思い浮かべない語の矢印も太くなる {odd / tries:.1%}")


def repeat():
    judged, words = load_judged(), load_words()
    same = [(z, w) for w, z, _ in words if w[0] == w[1]]
    print("同じ字を2つ並べた語", len(same), "うち頻度の値が0より大きい", sum(z > 0 for z, _ in same))
    usable = {w for w, _, j, _ in judged if j == "o"}
    print("問題に使える語のうち、ひっくり返しても使える語になる", sum(w[::-1] in usable for w in usable))
    _, made = problems(usable, 20000, distinct=False)
    print("同じ字が2か所に出る問題", f"{sum(len(set(a + b)) < 4 for _, a, b in made) / len(made):.2%}")
    reading = {w: r for w, _, r in words}
    print("問題に使える語のうち、辞書の読みが2つ以上ある語", sum(len(reading.get(w, ())) > 1 for w in usable))


def load_kanji_readings():
    rows = (HERE / "wado_kaichin_kanji_readings.tsv").read_text(encoding="utf-8").splitlines()[1:]
    return [(k, int(g), [x for x in a.split("・") if x], [x for x in b.split("・") if x]) for k, g, a, b in (r.split("\t") for r in rows)]


def readings():
    rows = load_kanji_readings()
    print("字", len(rows), "読みの無い字", sum(not a and not b for _, _, a, b in rows), "1字での読みの無い字", sum(not a for _, _, a, _ in rows))
    print("1字あたり 1字での読み", round(sum(len(a) for _, _, a, _ in rows) / len(rows), 2), "送りがな付き", round(sum(len(b) for _, _, _, b in rows) / len(rows), 2))
    table = collections.defaultdict(list)
    for k, _, a, b in rows:
        for r in a + b:
            table[r].append(k)
    sizes = sorted(len(v) for v in table.values())
    print("読みの種類", len(table), "読み1つの字の数 50・90・99%点", [sizes[int(len(sizes) * q)] for q in (0.5, 0.9, 0.99)])
    for lo, hi in ((1, 1), (2, 6), (7, 12), (13, 24), (25, 48), (49, 999)):
        print(f"  {lo}〜{hi}字", sum(lo <= s <= hi for s in sizes))
    print("多い読み", " ".join(f"{r}{len(v)}" for r, v in sorted(table.items(), key=lambda x: -len(x[1]))[:20]))
    usable = {w for w, _, j, _ in load_judged() if j == "o"}
    after, before = links(usable)
    centers = {c for c in set(after) | set(before) if len(after[c]) >= 2 and len(before[c]) >= 2}
    use = collections.Counter(c for w in usable for c in w)
    grade = {k: g for k, g, _, _ in rows}
    print("真ん中になれる字の学年", sorted(collections.Counter(grade[c] for c in centers).items()))
    for label, pick in (("いちばん少ない読み", min), ("いちばん多い読み", max)):
        s = sorted(pick(len(table[r]) for r in a + b) for k, _, a, b in rows if k in centers)
        print(f"真ん中になれる字を{label}で打ったときの字の数 50・90%点と最大", s[len(s) // 2], s[int(len(s) * 0.9)], s[-1])
    orders = {
        "学年順": lambda k: (grade[k], k),
        "問題に使える語に出る回数順": lambda k: (-use[k], grade[k], k),
    }
    for label, key in orders.items():
        place = sorted(sorted(table[r], key=key).index(k) + 1 for k, _, a, b in rows if k in centers for r in a + b if len(table[r]) > 12)
        print(f"13字以上出る読みで、真ん中になれる字が並ぶ順番（{label}）50・90%点", place[len(place) // 2], place[int(len(place) * 0.9)])


KANA = re.compile(r"[ぁ-ゔー]+")
PLAIN = dict(zip("がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ", "かきくけこさしすせそたちつてとはひふへほはひふへほ"))
I_ROW = "いきしちにひみりぎじぢび"
SINGLE_POS = ("名詞", "代名詞", "記号", "接頭辞", "接尾辞", "副詞", "形状詞")
# 決まりで付かなかった、ふつうの読み。調査役が読んで足した
ADD = {
    k: v.split("・")
    for k, v in (
        x.split("=")
        for x in "雰=ふん 壱=いち 灯=あかり 埼=さい 賂=ろ 褐=かつ 十=とお 小=お 青=しょう 弟=だい・で 新=にい 点=つく・つける 同=おなじ 博=ばく 暴=ばく 留=る 貧=びん "
        "存=ぞん 嫌=げん 怪=け 惨=ざん 憧=どう 抑=おさえる 浮=うわ 涯=はて 殿=どの 甲=か 頃=ごろ 鎮=しずめる・しずまる 全=まったく "
        "恐=こわい 紛=まぎれる 旦=だん 盾=じゅん 矛=む 凹=くぼむ・ぼこ 彼=かの 称=となえる 京=みやこ 去=こ 守=す 自=し 読=とう 部=へ "
        "早=さ 木=こ 火=ほ 虫=むし 武=たけ 登=のぼる 硬=かたい 曽=そう 各=おのおの 我=われ 誰=だれ 傷=いためる 接=つぐ 井=しょう".split()
    )
}
# 決まりで残った、ふつうでない読み
DROP = {
    k: v.split("・")
    for k, v in (
        x.split("=")
        for x in "嬢=にゃん 婚=たわけ 祝=の・のほうり 謝=しえ 握=つかの 弥=ねる 曽=ひ 十=じく・じち・じき 一=ひい 人=ひとがましい 岸=し 帳=や 許=いいな "
        "縦=しょう 郎=いらつ 肢=あし 可=あ 母=も".split()
    )
}


def hiragana(text):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヴ" else c for c in text)


def plain(k):
    return PLAIN[k[0]] + k[1:] if k[0] in PLAIN else None


def variants(part, first):
    """語の中で音が変わった読みの、元の読みの候補（がっ→がく、ごく→こく）。"""
    out = [part]
    if first and part[-1] == "っ":
        out = [part[:-1] + e for e in "つくちき"]
    if not first and part[0] in PLAIN:
        out.append(plain(part))
    if not first and part[0] == "じ":
        out.append("ち" + part[1:])
    return out


def build_readings(paths):
    grades = [line.split("\t")[:2] for line in (HERE / "wado_kaichin_readings.tsv").read_text(encoding="utf-8").splitlines()[1:]]
    kanji = {k for k, _ in grades}
    single, okuri, other = (collections.defaultdict(dict) for _ in range(3))
    for path in paths:
        with open(path, encoding="utf-8", newline="") as file:
            for r in csv.reader(file):
                s, c, pos, k, norm = r[4], r[4][:1], r[5], hiragana(r[11]), r[12]
                if c not in kanji or r[6] == "固有名詞" or not KANA.fullmatch(k):
                    continue
                if len(s) == 1:
                    usable = pos in SINGLE_POS and (r[1] != "-1" or pos == "記号") and k[-1] != "っ"
                    if usable and (pos == "記号" or norm == s):
                        single[c].setdefault(k, set()).add(pos)
                    continue
                tail, verb = s[1:], pos in ("動詞", "形容詞")
                if not KANA.fullmatch(tail) or len(s) > 5 or r[1] == "-1" or r[9].startswith("文語"):
                    continue
                if verb and not r[10].startswith("終止形-一般") or not verb and (pos not in ("名詞", "形状詞", "副詞") or len(tail) > 2):
                    continue
                if tail in ("する", "ずる") or not k.endswith(tail) or len(k) <= len(tail):
                    continue
                # 正規化表記が見出しと同じものだけにすると、可能動詞・俗な形・まぜ書き・複合語が落ちる
                if norm == s:
                    okuri[c].setdefault((tail, k), set()).add(pos)
                elif verb and norm[1:] == tail:
                    other[c][tail, k] = norm
    # 2字の語の読みを2つに分け、字ごとの読みの割合を繰り返し計算で求める
    data = []
    for w, _, rs in load_words():
        for r in rs:
            cuts = [(r[:i], r[i:]) for i in range(1, len(r)) if r[i] not in "ゃゅょっーんぁぃぅぇぉ"]
            splits = [(a, b) for x, y in cuts for a in variants(x, True) for b in variants(y, False)]
            if splits:
                data.append((w, cuts, splits))
    share = {c: {k: 1.0 for k in single[c]} for c in kanji}
    for turn in range(12):
        eps = 0.02 if turn < 4 else 0.002
        count, initial = (collections.defaultdict(lambda: collections.defaultdict(float)) for _ in range(2))
        for (a, b), _, splits in data:
            weight = [(share[a].get(x, 0) + eps) * (share[b].get(y, 0) + eps) for x, y in splits]
            total = sum(weight)
            for (x, y), v in zip(splits, weight):
                count[a][x] += v / total
                count[b][y] += v / total
                initial[a][x] += v / total
        share = {c: {k: v / sum(count[c].values()) for k, v in count[c].items()} for c in kanji}
    direct = collections.defaultdict(lambda: collections.defaultdict(int))
    for (a, b), cuts, _ in data:
        for x, y in cuts:
            if share[a].get(x, 0) > 0.01 and any(share[b].get(t, 0) > 0.01 for t in variants(y, False)):
                direct[a][x] += 1
            if share[b].get(y, 0) > 0.01 and any(share[a].get(t, 0) > 0.01 for t in variants(x, True)):
                direct[b][y] += 1
    lines, source = ["漢字\t学年\t1字での読み\t送りがな付きの読み"], collections.Counter()
    for c, grade in grades:
        ones = [
            k
            for k in single[c]
            if not (plain(k) in single[c] and initial[c][k] < 0.5 or "ー" in k or k[-1] == "の" and k[:-1] in single[c])
        ]
        verbs = {t for t, q in okuri[c].items() if q & {"動詞", "形容詞"}}
        # 同じ言葉が別の漢字でも書かれるもの（登る・硬い）。見出しにほかの送りがな付きの読みがあっても足す
        verbs |= set(other[c])
        verbs = {(t, k) for t, k in verbs if not (plain(k) and (t, plain(k)) in verbs)}
        adjectives = {(t, k) for t, k in verbs if "形容詞" in okuri[c].get((t, k), ())}
        verbs -= {
            (t, k)
            for t, k in adjectives
            if len(k) > 2 and k[-2] in I_ROW and any(t2 == t and k2 != k and k2[:-2] == k[:-2] and k2[-2] not in I_ROW for t2, k2 in adjectives)
        }
        tails, full = {t for t, _ in verbs}, {k for _, k in verbs}
        heads = {k[:-1] for k in full}
        for (t, k), q in okuri[c].items():
            if q & {"動詞", "形容詞"} or t in tails or k[: -len(t)] in single[c]:
                continue
            if plain(k) and (t, plain(k)) in okuri[c] or k in heads or k[:-1] in heads:
                continue
            full.add(k)
        stems = {k[: -len(t)] for t, k in verbs if t != "じる"}
        found = []
        for k, v in count[c].items():
            if k in ones or k in full or k[-1] == "っ" or plain(k) in ones or "ー" in k:
                continue
            if v >= 1.6 and share[c][k] >= 0.04 and direct[c][k] >= 2 and (k not in stems or v >= 5 and share[c][k] >= 0.1):
                found.append(k)
        if not ones and not found:
            left = [(round(v, 1), k[0] in PLAIN, k) for k, v in count[c].items() if k[-1] != "っ" and k not in stems and k not in full]
            found = [max(left)[2]] if left and max(left)[0] >= 0.3 else []
            source["2字の語1〜2語だけから"] += bool(found)
        source["辞書の1字の見出しがある字"] += bool(ones)
        source["1字の見出しが無く、2字の語から読みが付いた字"] += bool(found) and not ones
        source["どの決まりでも読みが付かない字"] += not (ones or found or full)
        source["手で足した字"] += c in ADD
        a = [k for k in ones + sorted(found) if k not in DROP.get(c, ())]
        b = sorted(k for k in full - set(a) if k not in DROP.get(c, ()))
        for k in ADD.get(c, ()):
            if k not in a + b:
                (b if k[-1] in "うくすつぬむるい" and len(k) > 2 and k not in ("とお", "にい") else a).append(k)
        lines.append("\t".join((c, grade, "・".join(a), "・".join(b))))
    (HERE / "wado_kaichin_kanji_readings.tsv").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(dict(source))


if __name__ == "__main__":
    command = sys.argv[1] if len(sys.argv) > 1 else ""
    table = {f.__name__: f for f in (strata, precedent, low, supply, accept, repeat, readings)}
    if command == "build-readings":
        build_readings(sys.argv[2:])
    elif command in table:
        table[command]()
    else:
        sys.exit(__doc__)
