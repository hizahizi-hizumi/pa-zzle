"""数字ピラミッドの音の観点の計測。

1. 同梱の効果音（frontend/src/**/*.flac）の本数・大きさ（PADDING を除いた値も）と、役割ごとの長さ・強さ
2. 仮に合成した「数を入れる」音の素材の候補が、既存のどの操作の音に近いか
3. 1問で数字キーを押す回数と、2桁・3桁の数の割合（答えが1つの間だけ数を抜いた問題）
4. 本数と大きさの案の見積もり（計測ではない）と、4秒で読み込むのに要る帯域

FLAC の復号と強さの測り方は魔方陣の、帯域の形の比べ方と仮の合成はビルディングパズルの調査コードを読み込んで使う。
標準ライブラリだけで動き、乱数の種は固定する。

    python3 docs/パズル/導入調査/数字ピラミッド/調査コード/number_pyramid_sound.py
"""

from __future__ import annotations

import importlib.util
import itertools
import random
import statistics
import sys
from collections import defaultdict
from pathlib import Path

sys.dont_write_bytecode = True  # ほかのパズルの調査コードの隣に __pycache__ を残さない
ROOT = Path(__file__).resolve().parents[5]
SOURCE = ROOT / "frontend" / "src"
SKYSCRAPERS = ROOT / "docs/パズル/導入調査/ビルディングパズル/調査コード/skyscrapers_sound.py"
spec = importlib.util.spec_from_file_location("skyscrapers_sound", SKYSCRAPERS)
sky = importlib.util.module_from_spec(spec)
sys.modules["skyscrapers_sound"] = sky
spec.loader.exec_module(sky)
magic = sky.magic

LOADING_LIMIT_S = 4.0  # frontend/src/lib/app-launch.ts の SOUND_LOADING_LIMIT_MS

# 役割の分け方はこの調査のもの。ビルディングパズルの調査の分け方に、その後に増えたゲームの音を足した。
PLACE = sky.PLACE | {
    "fleet-puzzle/ship-placed", "number-snake/placed", "packing-puzzle/piece-placed", "skyscrapers/built",
    "kotoba-ate/kana-typed-1", "kotoba-ate/kana-typed-2",
}
REMOVE = sky.REMOVE | {
    "fleet-puzzle/emptied", "number-snake/removed", "packing-puzzle/piece-removed", "skyscrapers/demolished",
    "nurikabe/emptied", "loop-puzzle/emptied", "pearl-loop/emptied", "tents/emptied",
}
MEMO = sky.MEMO | {"skyscrapers/memo-written", "skyscrapers/memo-erased"}
REJECTED = {
    "bridges/blocked", "hitofude-puzzle/blocked", "ice-floor-maze/blocked", "line-connect/blocked", "shuttle-parking/blocked",
    "slide-puzzle/invalid", "takuzu/invalid", "tsume-shogi/rejected", "magic-square/rejected", "kotoba-ate/rejected",
    "nurikabe/clue-rejected", "packing-puzzle/placement-rejected", "solitaire/placement-rejected", "fleet-puzzle/clue-refused",
    "water-sort/tube-rattle", "make-24/repelled",
}
CLEAR_FINAL = sky.CLEAR_FINAL | {
    "fleet-puzzle/clear-chord", "lights-off/clear-chord", "line-connect/clear-finish", "loop-puzzle/clear-chord",
    "make-24/cleared-chord", "pearl-loop/clear-chord", "skyscrapers/cleared-finish", "tents/clear-chord",
    "nurikabe/cleared-finish", "packing-puzzle/cleared-chime", "number-snake/cleared-chord", "shikaku/housed",
    "slide-puzzle/ring-closed", "shuttle-parking/cleared", "kotoba-ate/cleared-chord",
}
CLEAR_STEP_OTHER = {"shikaku/lit", "slide-puzzle/ring-traced", "water-sort/rack-chime"}


def role_of(key: str) -> str:
    for role, keys in (
        ("置く", PLACE), ("外す", REMOVE), ("メモ・印", MEMO), ("不成立", REJECTED), ("ミス", sky.MISTAKE),
        ("クリアの仕上げ", CLEAR_FINAL), ("クリアの段", CLEAR_STEP_OTHER),
    ):
        if key in keys:
            return role
    if key.startswith("(app)/"):
        return "アプリ"
    if key.split("/")[1].startswith("clear"):
        return "クリアの段"
    return "ほかの操作"


# 比べるために仮に置いた素材。製品の音の定義ではない。
def candidates() -> dict[str, list[float]]:
    tone, noise, mix = sky.tone, sky.noise, sky.mix
    return {
        "石の大きな塊を積む（260Hz の低い塊＋石の面がこすれる雑音）": mix(
            noise("low", 700, 0.7, 9, 1.0, 21), noise("band", 2600, 0.8, 14, 0.35, 22), tone(260, 14, 0.7), tone(620, 7, 0.3)),
        "石の札をくぼみに入れる（魔方陣の音の定義に似せた 1.48kHz の鳴り）": mix(
            noise("band", 3200, 0.9, 1.6, 1.0, 11), noise("low", 520, 0.7, 6, 0.5, 12), tone(240, 12, 0.35),
            tone(1480, 16, 0.32), tone(1480 * 2.31, 8, 0.14)),
        "れんがを積む（870Hz の素焼きの鳴り＋砂のこすれ）": brick(870),
        "木のブロックを積む（430Hz の塊）": mix(noise("band", 1400, 0.8, 3, 0.6, 31), tone(430, 16, 1.0), tone(1120, 7, 0.4)),
        "紙コップを重ねる（330Hz の空洞＋紙のこすれ）": mix(
            noise("band", 1700, 0.9, 10, 0.9, 41), tone(330, 12, 0.5), tone(760, 7, 0.25)),
        "黒板にチョークで書く（3.4kHz の当たりとこすれ）": mix(
            noise("band", 3400, 1.4, 3, 1.0, 51), noise("band", 2300, 0.9, 22, 0.35, 52), tone(1250, 6, 0.25)),
    }


def brick(hz: float) -> list[float]:
    """素焼きの塊の短い鳴り（部分音の比は仮のもの）に、目地の砂のこすれを重ねる。"""
    return sky.mix(
        sky.noise("band", 2400, 0.8, 12, 0.3, 61), sky.noise("low", 900, 0.7, 4, 0.4, 62),
        sky.tone(hz, 12, 1.0), sky.tone(hz * 1.83, 7, 0.45), sky.tone(hz * 0.52, 8, 0.35))


def report_files() -> list[dict]:
    sounds = []
    for path in sorted(SOURCE.glob("**/*.flac")):
        audio = magic.decode_flac(path.read_bytes())
        signal = magic.to_float(audio)
        key = f"{magic.game_of(path, SOURCE)}/{path.stem}"
        size = path.stat().st_size
        sounds.append({
            "key": key, "game": key.split("/")[0], "role": role_of(key), "size": size, "net": size - audio.padding_bytes,
            "rate": audio.sample_rate, "seconds": len(signal) / audio.sample_rate,
            "rms": magic.rms50_db(signal, audio.sample_rate), "peak": magic.peak_db(signal), "signal": signal,
        })
    missing = (PLACE | REMOVE | MEMO | REJECTED | CLEAR_FINAL | CLEAR_STEP_OTHER | sky.MISTAKE) - {s["key"] for s in sounds}
    print(f"役割の表にあって、ファイルが無い音: {sorted(missing) or 'なし'}")

    print("\n## 1. 本数と大きさ（KiB）")
    table = {}
    for game in sorted({s["game"] for s in sounds}):
        own = [s for s in sounds if s["game"] == game]
        table[game] = (len(own), sum(s["size"] for s in own) / 1024, sum(s["net"] for s in own) / 1024)
    for game, (count, size, net) in sorted(table.items(), key=lambda item: item[1][2]):
        print(f"{game}: {count}本 {size:.1f} / PADDING を除く {net:.1f}")
    only = [v for g, v in table.items() if g != "(app)"]
    quartiles = statistics.quantiles([v[2] for v in only], n=4)
    print(f"ゲーム {len(only)}: 本数 {sky.median_range([v[0] for v in only], 1)}、合計 {sky.median_range([v[1] for v in only], 1)}、"
          f"PADDING を除く {sky.median_range([v[2] for v in only], 1)}（四分位 {quartiles[0]:.1f}・{quartiles[2]:.1f}）")
    games = ("nanpure", "magic-square", "fukumenzan", "skyscrapers")
    print("数を入れる4つ: " + "、".join(f"{g} {table[g][0]}本 {table[g][2]:.1f}" for g in games))
    print(f"全体 {len(sounds)}本 {sum(s['size'] for s in sounds) / 1024:.1f}、PADDING を除く {sum(s['net'] for s in sounds) / 1024:.1f}")

    print("\n## 1b. 役割ごと（中央（最小〜最大））")
    for role in ("置く", "外す", "メモ・印", "不成立", "ミス", "クリアの段", "クリアの仕上げ", "ほかの操作", "アプリ"):
        own = [s for s in sounds if s["role"] == role]
        print(f"{role} {len(own)}本: 秒 {sky.median_range([s['seconds'] for s in own], 3)} / RMS50 {sky.median_range([s['rms'] for s in own], 1)}"
              f" / ピーク {sky.median_range([s['peak'] for s in own], 1)} / バイト {sky.median_range([s['net'] for s in own], 0)}")
    return sounds


def report_materials(sounds: list[dict]) -> None:
    print("\n## 2. 数を入れる音の素材の候補と、既存の操作の音（帯域の形の差。小さいほど近い）")
    operations = [s for s in sounds if s["role"] not in ("クリアの段", "クリアの仕上げ", "アプリ")]
    for s in operations:
        s["shape"] = sky.shape(s["signal"], s["rate"])
    places = [s for s in operations if s["role"] == "置く"]
    nearest = [min(sky.distance(s["shape"], o["shape"]) for o in operations if o["game"] != s["game"]) for s in places]
    print(f"比べた既存の音 {len(operations)}本。既存の置く音{len(places)}本から、別のゲームの操作の音までの最短: {sky.median_range(nearest, 1)} dB")
    by_key = {s["key"]: s for s in operations}
    neighbours = ("magic-square/placed", "skyscrapers/built", "fukumenzan/placed", "slide-puzzle/slid", "ice-floor-maze/rock-crumbled")
    for key in neighbours:
        f = by_key[key]["shape"]
        print(f"{key}: 重心 {f['centroid']:.0f}Hz 最大 {f['peak_hz']:.0f}Hz -20dBまで {f['len20'] * 1000:.0f}ms")
    for name, signal in candidates().items():
        f = sky.shape(signal)
        near = sorted((sky.distance(f, o["shape"]), o["key"]) for o in operations)[:3]
        print(f"{name}: 重心 {f['centroid']:.0f}Hz 最大 {f['peak_hz']:.0f}Hz 500Hz以上 {f['over500']:.0%} / 近い順 "
              + "、".join(f"{k} {d:.1f}" for d, k in near)
              + " / " + "、".join(f"{k} {sky.distance(f, by_key[k]['shape']):.1f}" for k in neighbours[:3]))
    print("れんがの鳴りの高さを動かしたとき:")
    for hz in (500, 600, 700, 870, 1000, 1200, 1500):
        f = sky.shape(brick(hz))
        near = sorted((sky.distance(f, o["shape"]), o["key"]) for o in operations)[:2]
        print(f"  {hz}Hz: 近い順 " + "、".join(f"{k} {d:.1f}" for d, k in near)
              + f" / 魔方陣の置く音 {sky.distance(f, by_key['magic-square/placed']['shape']):.1f}、ビルの建てる音 {sky.distance(f, by_key['skyscrapers/built']['shape']):.1f}")


def pyramid(base: tuple[int, ...]) -> tuple[int, ...]:
    cells, row = list(base), list(base)
    while len(row) > 1:
        row = [a + b for a, b in zip(row, row[1:])]
        cells += row
    return tuple(cells)


def report_presses() -> None:
    print("\n## 3. 1問で数字キーを押す回数（下の段は 1〜9 で同じ数なし。答えが1つの間だけ、ランダムな順に数を1つずつ抜く。入れ直し・メモは含めない）")
    rng = random.Random(1)
    for n, problems in ((3, 300), (4, 300), (5, 300), (6, 100)):
        answers = [pyramid(base) for base in itertools.permutations(range(1, 10), n)]
        index = [defaultdict(set) for _ in answers[0]]
        for number, cells in enumerate(answers):
            for position, value in enumerate(cells):
                index[position][value].add(number)
        blanks, presses, multi = [], [], []
        for _ in range(problems):
            answer = rng.choice(answers)
            given = set(range(len(answer)))
            for position in rng.sample(range(len(answer)), len(answer)):
                rest = sorted((index[p][answer[p]] for p in given - {position}), key=len)
                if rest and len(set.intersection(*rest)) == 1:
                    given.discard(position)
            values = [answer[p] for p in range(len(answer)) if p not in given]
            blanks.append(len(values))
            presses.append(sum(len(str(v)) for v in values))
            multi.append(sum(v >= 10 for v in values))
        three = sum(any(v >= 100 for v in cells) for cells in answers) / len(answers)
        print(f"下の段 {n}マス（全{len(answers[0])}マス・{problems}問）: 空きマス {sky.median_range(blanks, 0)}、"
              f"うち2桁以上 {sky.median_range(multi, 0)}、キー {sky.median_range(presses, 0)}、"
              f"いちばん上の最大 {max(c[-1] for c in answers)}、3桁の数を含む盤 {three:.1%}")


def report_plans(sounds: list[dict]) -> None:
    print("\n## 4. 案の見積もり（各役割の PADDING を除いたバイト数の中央値の足し算。計測ではない）")
    size = {role: statistics.median(s["net"] for s in sounds if s["role"] == role)
            for role in ("置く", "外す", "メモ・印", "クリアの段", "クリアの仕上げ")}
    base = size["置く"] + 2 * size["メモ・印"] + size["クリアの仕上げ"] + size["クリアの段"]
    plans = {
        "5本: 入れる・メモ2・段1本（高さを変えて鳴らす）・仕上げ": (5, base),
        "6本: 入れる・メモ2・外す・段1本（高さを変えて鳴らす）・仕上げ": (6, base + size["外す"]),
        "7本: 6本＋入れる音をもう1本（交互に鳴らす）": (7, base + size["外す"] + size["置く"]),
        "10本: 6本の段を5本に書き分ける": (10, base + size["外す"] + 4 * size["クリアの段"]),
    }
    total = sum(s["size"] for s in sounds)
    print(f"今の全体を4秒で読むのに要る帯域 {total * 8 / LOADING_LIMIT_S / 1000:.0f} kbps")
    for name, (_, value) in plans.items():
        print(f"{name}: {value / 1024:.1f} KiB、全体 +{value / total:.1%}、要る帯域 {(total + value) * 8 / LOADING_LIMIT_S / 1000:.0f} kbps")
    limit = 25 * 1024
    print(f"25 KiB のとき: 全体 +{limit / total:.1%}、要る帯域 {(total + limit) * 8 / LOADING_LIMIT_S / 1000:.0f} kbps")


if __name__ == "__main__":
    measured = report_files()
    report_materials(measured)
    report_presses()
    report_plans(measured)
