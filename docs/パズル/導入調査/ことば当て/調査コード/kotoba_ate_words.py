"""ことば当ての「語彙」の観点の計測。標準ライブラリだけで動く。

使い方: python3 kotoba_ate_words.py <count|sample|estimate|notation>
        python3 kotoba_ate_words.py <coresample|coverage|cost|size|homophone> <辞書のディレクトリ>

前の4つは kotoba_ate_vocabulary.tsv.gz だけを読む。後の5つは SudachiDict（版 20260428）の small_lex.csv と
core_lex.csv を置いたディレクトリが要る（https://sudachi.s3.ap-northeast-1.amazonaws.com/sudachidict-raw/20260428/
の small_lex.zip と core_lex.zip）。

標本は調査役の AI が1人で1語ずつ読んで判定した。人間の判定ではない。判定の記号（書いていない番号は「だれでも知っている」）:
  b 大人なら分かるが、だれでも知っているとは言えない   r ふつうはその読みで読まない・言わない
  t 専門語   o 古語   g 下品・差別的・不謹慎・重い題材   p 固有名詞・商標   u 単独の言葉として不自然（断片・擬音の切れ端）
  f 外国語のまま   k 可能動詞など、元の語の形を変えたもの
"""
import csv
import gzip
import json
import math
import random
import re
import sys
from collections import Counter, defaultdict
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).parent
SEED = 20261222
LENGTHS = (3, 4, 5, 6, 7)
FIXED = ("名詞", "形状詞", "副詞", "感動詞")  # 活用しない品詞
CONJUGATED = ("動詞", "形容詞")
KANA = re.compile(r"[ぁ-ゔー]+")
# 標本の層（頻度の値の下限・上限）と、1つの文字数から取る数
BANDS = ((3.5, 9.0, 60), (3.0, 3.5, 60), (2.5, 3.0, 50))
LONG_BANDS = BANDS + ((2.0, 2.5, 50),)

JUDGED = {
    (3, 3.5): "0b3r13b17b24u26g27b29r32u33g38u40b41b42o46r47u49g50g51o",
    (3, 3.0): "0b1b3u4r5b6t12b13t16f18b20g22u23r27r33r34u36u37t40b41r43f44b45b48t50b58b59b",
    (3, 2.5): "0r3u4b6b7b8u9b11u12b13t16f18b19r21t22u23f24g25b27b32u34g35p36b40g42b43f44u45r46b48b",
    (4, 3.5): "1b7b11r16b19b22f25f37r40r41b50b58p",
    (4, 3.0): "0u3b4b6g8g11b15b16f19f27b28r31b32u37b39r40b43b49b56p",
    (4, 2.5): "1f2p4b5b6r8b9b10p11f12b15t19b21r26b28b29r31f32b33b37b39b43p44b45f46t47b48b49b",
    (5, 3.5): "0f3g4b31r33t36r40f41g43r47u49b56r58f",
    (5, 3.0): "3b4b6b7b11o12r15f18b19b20b24b25b26f27b30f32b33r35f37b38b40b41b43t44b45b46b52u53b55b57r58b59b",
    (5, 2.5): "2p5b9b10b11t12b15p19b22b23b24r25b26b27b28t29b32b34t35b36b38b39b40b42b45b46b47p48b49b",
    (6, 3.5): "9p15b23b24b25r31b39r41b42b43b45b46b48b49b55f57b58f59b",
    (6, 3.0): "0r1b4b7t8b9g10f11b12b13f14f15g16b17f18b19b21b23f24b25b26t27t30f31b34b35b36b39b42b44b45b46b47b49b51b53b55b59b",
    (6, 2.5): "7b8b9b10b11f12f13b14f15f17b18b19b20b21b24f25g28r29b30t32b34b35f36b37f39b40t41f42b43p45f46b48b49t",
    (6, 2.0): "0t1t3p5t6t7t8b9t10b12b14b15t16t18b19b20t21t22u23t24f25f26t27b28p29b30b31u32t34g35f36t37b38f39t40g41p42b43b46b47b48t49b",
    (7, 3.5): "0b3b5f8b9b10b11b12r13b17b19b21b29b30b32b36b39b40b41b",
    (7, 3.0): "1b2b6b7b8b9f10b11b12b13b14p17b18b19b20b21p22b23b24b27b28b31f33t36b37b38b39f40b41f42t46b47b50b54b55f57p58b",
    (7, 2.5): "1b2b3t5t7f8b9b10f13b15b18p19b20b21b23t25b26b27b28b29t30b31b32b33f34b36g37b38t40b42b43b44b45b47b49g",
    (7, 2.0): "0t1b2b3b4b5f6t7f8f10t11t13t14t15t16t17b18t19t20r21b22b23b24b26b27b28t29b30b31b32f33b34f35g36b37f39b41t42f43f44t45t47f48t49f",
    (4, "用言"): "4r7k12k14k15k16r20k22r31k39r",
    (5, "用言"): "3r11k14b17b21r33b34b36k38b",
}
# core_lex.csv にだけある言葉の標本のうち「だれでも知っている」と判定した番号
CORE_KNOWN = {
    4: (1, 13, 19, 32, 39, 47, 51),
    5: (1, 15, 21, 22, 29, 30, 39, 40, 41, 53, 54, 57),
    6: (0, 7, 8, 9, 12, 14, 16, 42, 45, 47),
    7: (5, 17, 26, 27, 44, 49),
}
# 調査役が辞書を見ずに思い付いた日常の言葉。受け付ける範囲の抜けを見るために使う
EVERYDAY = {
    "日常の名詞": "あさごはん たまごやき おにぎり めだまやき せんたくき れいぞうこ そうじき でんしゃ じてんしゃ ひこうき しんごう こうえん としょかん がっこう せんせい ともだち おかあさん おとうさん おばあさん くだもの すいか みかん いちご ぶどう にんじん たまねぎ じゃがいも きゅうり とまと ねくたい くつした てぶくろ ぼうし めがね とけい かばん えんぴつ けしごむ のーと きょうかしょ つくえ まくら ふとん もうふ かーてん てれび らじお ぱそこん けいたい でんわ てがみ はがき きって ゆうびん びょういん くすり さくら ひまわり たんぽぽ かぶとむし ちょうちょ にわとり ぺんぎん きりん らいおん ぱんだ ゆきだるま はなび おまつり たなばた しょうがつ おとしだま ひなまつり うんどうかい えんそく おべんとう はんばーぐ かれーらいす おむらいす ちゃーはん ぎょうざ からあげ てんぷら とんかつ みそしる うめぼし なっとう".split(),
    "新しい言葉・くだけた言葉": "すまほ あぷり こんびに ふぁみれす からおけ いんすた ゆーちゅーぶ らいん えあこん りもこん ばいと さぼる ぐぐる やばい うざい きもい えもい まじで がちゃ おたく あにめ げーむ ねっと さぶすく てれわーく こすぱ どたきゃん ぶらっく いけめん りあじゅう".split(),
    "固有名詞": "とうきょう おおさか ほっかいどう おきなわ きょうと なごや ふくおか よこはま あめりか ふらんす いぎりす どいつ ちゅうごく かんこく いたりあ ぶらじる ふじさん びわこ すずき たなか さとう たかはし どらえもん ぴかちゅう とよた のぶなが".split(),
    "活用しない形の動詞・形容詞": "たべる あるく はしる およぐ ねむる わらう あそぶ おぼえる わすれる かんがえる うつくしい たのしい うれしい かなしい おもしろい むずかしい あたらしい おおきい ちいさい あたたかい".split(),
    "活用した形": "たべた たべたい たべます いきます いきたい あるいた はしって わらった かった たのしかった うれしく おもった ください しました ありました わからない しらない できない ならない いこう".split(),
}


def load():
    with gzip.open(HERE / "kotoba_ate_vocabulary.tsv.gz", "rt", encoding="utf-8") as f:
        next(f)
        for line in f:
            kana, length, pos, zipf, surface, surfaces = line.rstrip("\n").split("\t")
            yield kana, int(length), pos, float(zipf), surface, int(surfaces)


def hiragana(text):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヴ" else c for c in text)


@lru_cache(maxsize=None)
def lex(name):
    """（読み, 表記, 分類, コスト, 正規化表記）。分類は 普通 / 固有:<人名など> / 活用（終止形以外）"""
    rows = []
    with open(Path(sys.argv[2]) / f"{name}_lex.csv", encoding="utf-8", newline="") as f:
        for r in csv.reader(f):
            if r[5] not in FIXED + CONJUGATED + ("代名詞",) or r[6] == "数詞":
                continue
            kana = hiragana(r[11])
            if not KANA.fullmatch(kana) or not 3 <= len(kana) <= 7:
                continue
            kind = "普通"
            if r[6] == "固有名詞":
                kind = f"固有:{r[7]}"
            elif r[5] in CONJUGATED and not r[10].startswith("終止形-一般"):
                kind = "活用"
            rows.append((kana, r[4], kind, int(r[3]), r[12], r[5]))
    return rows


def strata():
    words = list(load())
    for length in LENGTHS:
        for low, high, size in LONG_BANDS if length >= 6 else BANDS:
            pool = [w for w in words if w[1] == length and w[2] in FIXED and low <= w[3] < high]
            rng = random.Random(f"{SEED}-{length}-{low}")
            yield length, low, pool, rng.sample(pool, min(size, len(pool)))
    for length in (4, 5):
        pool = [w for w in words if w[1] == length and w[2] in CONJUGATED and w[3] >= 2.5]
        yield length, "用言", pool, random.Random(f"{SEED}-{length}-verb").sample(pool, 40)


def codes(key):
    return {int(i): c for i, c in re.findall(r"(\d+)([a-z])", JUDGED[key])}


def count():
    """文字数・品詞・頻度の値の下限ごとの語数"""
    words = list(load())
    cuts = (0, 0.01, 2, 2.5, 3, 3.5, 4)
    print("文字数 種類", *cuts, sep="\t")
    for length in LENGTHS:
        for name, kinds in (("活用しない", FIXED), ("動詞・形容詞", CONJUGATED)):
            row = [sum(w[1] == length and w[2] in kinds and w[3] >= cut for w in words) for cut in cuts]
            print(length, name, *row, sep="\t")


def sample():
    for length, low, pool, picked in strata():
        print(f"# {length}文字 {low} 母数{len(pool)}")
        print(" ".join(f"{i}:{w[0]}/{w[4]}" for i, w in enumerate(picked)))


def estimate():
    """層ごとの割合から、だれでも知っている言葉の数を見積もる。幅は標本の取り方による誤差（95%）だけ"""
    total, var, adult = Counter(), Counter(), Counter()
    reasons, sizes = defaultdict(Counter), Counter()
    for length, low, pool, picked in strata():
        judged = codes((length, low))
        assert all(i < len(picked) for i in judged)
        n, size = len(picked), len(pool)
        rate = 1 - len(judged) / n
        soft = sum(c == "b" for c in judged.values()) / n
        print(f"{length}文字 {low}: 母数{size} 標本{n} 知っている{rate:.0%} 大人なら分かる{soft:.0%} → {rate * size:.0f}")
        key = (length, "用言" if low == "用言" else "活用しない")
        total[key] += rate * size
        adult[key] += soft * size
        # 0% と 100% の層でも幅が0にならないように、割合を少し内側へ寄せる
        q = (n * rate + 1) / (n + 2)
        var[key] += size**2 * q * (1 - q) / n * (1 - n / size)
        reasons[key].update(judged.values())
        sizes[key] += n
    for key in total:
        half = 1.96 * math.sqrt(var[key])
        print(key, f"標本{sizes[key]} 見積もり{total[key]:.0f} ±{half:.0f} / 大人なら分かる +{adult[key]:.0f}", dict(reasons[key]))


def notation():
    """書き方のゆれのもとになる文字と、同じ表記・同じ読みの重なり（活用しない語、頻度の値2.5以上）"""
    words = list(load())
    known = {w[0] for w in words}
    base = [w for w in words if w[2] in FIXED and w[3] >= 2.5]
    same = Counter(w[4] for w in base)
    for length in LENGTHS:
        group = [w for w in base if w[1] == length]
        has = lambda letters: sum(any(c in w[0] for c in letters) for w in group)
        print(length, len(group), "ー", has("ー"), "ぢづ", has("ぢづ"), "ずじ", has("ずじ"), "ぁぃぅぇぉゎ", has("ぁぃぅぇぉゎ"),
              "ゔゐゑ", has("ゔゐゑ"), "を", has("を"), "同じ表記に別の読み", sum(same[w[4]] > 1 for w in group))
    print("語彙すべてで、その文字を含む言葉", {c: sum(c in k for k in known) for c in "ゔゐゑゎをぢづ"})
    print("語末のーを取っても別の見出し", sum(k.endswith("ー") and k[:-1] in known for k in known))
    swap = str.maketrans("ぢづ", "じず")
    print("ぢづをじずに替えても別の見出し", sum(k != k.translate(swap) and k.translate(swap) in known for k in known))


def core_only():
    small = {r[0] for r in lex("small") if r[2] == "普通"}
    best = {}
    for kana, surface, kind, cost, _, pos in lex("core"):
        if kind == "普通" and pos in FIXED and kana not in small and (kana not in best or cost < best[kana][0]):
            best[kana] = (cost, surface)
    for length in (4, 5, 6, 7):
        pool = sorted(k for k in best if len(k) == length)
        yield length, pool, [(k, best[k][1]) for k in random.Random(f"{SEED}-core-{length}").sample(pool, 60)]


def coresample():
    for length, pool, picked in core_only():
        rate = len(CORE_KNOWN[length]) / 60
        half = 1.96 * math.sqrt(rate * (1 - rate) / 60) * len(pool)
        print(f"# {length}文字 母数{len(pool)} 知っている{rate:.0%} → {rate * len(pool):.0f} ±{half:.0f}")
        print(" ".join(f"{i}:{k}/{s}" for i, (k, s) in enumerate(picked)))


def ranges():
    small, core = lex("small"), lex("core")
    base = {r[0] for r in small if r[2] == "普通"}
    wide = base | {r[0] for r in core if r[2] == "普通"}
    place = wide | {r[0] for r in small if r[2] == "固有:地名"}
    names = wide | {r[0] for r in small + core if r[2].startswith("固有")}
    forms = wide | {r[0] for r in small + core if r[2] == "活用"}
    return {"small": base, "small+core": wide, "+small の地名": place, "+固有名詞すべて": names, "+活用した形": forms}


def coverage():
    for name, accepted in ranges().items():
        print(name, len(accepted), {k: f"{sum(w in accepted for w in v)}/{len(v)}" for k, v in EVERYDAY.items()})
        print("   無い:", " ".join(w for v in EVERYDAY.values() for w in v if w not in accepted))


def cost():
    """wordfreq の代わりに辞書のコストで並べたとき、判定と合うか。別の読みの機械的な除外がどれだけ当たるか"""
    by_surface = defaultdict(dict)
    for kana, surface, kind, value, _, _ in lex("small"):
        if kind == "普通":
            by_surface[surface][kana] = min(value, by_surface[surface].get(kana, 99999))
    rows = []
    for length, low, _, picked in strata():
        if low == "用言":
            continue
        judged = codes((length, low))
        for i, w in enumerate(picked):
            readings = by_surface[w[4]]
            other = any(v < readings.get(w[0], 99999) for k, v in readings.items() if k != w[0])
            rows.append((length, judged.get(i, "A"), w[3], readings.get(w[0], 99999), other))
    def auc(good, bad):
        return sum((g > b) + (g == b) / 2 for g in good for b in bad) / (len(good) * len(bad))
    for length in LENGTHS:
        a = [r for r in rows if r[0] == length and r[1] == "A"]
        x = [r for r in rows if r[0] == length and r[1] != "A"]
        print(length, f"知っている語を上に並べる力（0.5=でたらめ）頻度 {auc([r[2] for r in a], [r[2] for r in x]):.2f}",
              f"コスト {auc([-r[3] for r in a], [-r[3] for r in x]):.2f}")
    for code in "Abrtogpuf":
        group = [r for r in rows if r[1] == code]
        print(code, len(group), "同じ表記にもっとふつうの読みがある:", sum(r[4] for r in group))


def size():
    """受け付ける言葉のデータの大きさ。1字1バイトは、かなを ASCII に置き換えて区切りなしで並べた形"""
    for name, accepted in ranges().items():
        letters = {c: chr(33 + i) for i, c in enumerate(sorted({c for w in accepted for c in w}))}
        for lengths in ((4,), (5,), (6,), (4, 5, 6), LENGTHS):
            words = sorted(w for w in accepted if len(w) in lengths)
            plain = "\n".join(words).encode()
            packed = "".join(letters[c] for n in lengths for w in words if len(w) == n for c in w).encode()
            print(name, lengths, len(words), "改行区切り", len(plain), len(gzip.compress(plain, 9)),
                  "1字1バイト", len(packed), len(gzip.compress(packed, 9)))


def homophone():
    """漢字の表記を持つときの大きさと、別の言葉（正規化表記が違う）が同じ読みになる割合。頻度の値3以上の活用しない語"""
    words = [w for w in load() if w[2] in FIXED and w[3] >= 3]
    normal = defaultdict(set)
    for kana, _, kind, _, norm, pos in lex("small"):
        if kind == "普通" and pos in FIXED:
            normal[kana].add(norm)
    for length in LENGTHS:
        group = [w for w in words if w[1] == length][:1000]
        rows = json.dumps([[w[0], w[4]] for w in group], ensure_ascii=False, separators=(",", ":")).encode()
        many = json.dumps([[w[0], *sorted(normal[w[0]])] for w in group], ensure_ascii=False, separators=(",", ":")).encode()
        print(length, len(group), "表記1つ", len(rows), len(gzip.compress(rows, 9)), "同じ読みの言葉すべて", len(many), len(gzip.compress(many, 9)),
              "同音の別の言葉がある", f"{sum(len(normal[w[0]]) > 1 for w in group) / len(group):.0%}")


if __name__ == "__main__":
    globals()[sys.argv[1]]()
