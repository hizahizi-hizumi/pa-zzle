"""ビルディングパズルの音の観点の計測。

1. 同梱の効果音（frontend/src/**/*.flac）の本数・大きさ・役割ごとの長さと強さ
2. 盤面を操作する音の帯域の形を比べ、仮に合成した「建てる」音が既存のどの音に近いか
3. 高さで再生の速さを変えたときの、音程の差・長さ・小さなスピーカーに残る帯域
4. 建てる回数と、建てた手で行か列がそろう割合（置く順の模型）
5. 本数と大きさの案の見積もり（計測ではない）と、4秒で読み込むのに要る帯域

FLAC の復号と強さの測り方は、魔方陣の調査コード（magic_square_sound.py）を読み込んで使う。
標準ライブラリだけで動き、乱数の種は固定する。

    python3 docs/パズル/導入調査/ビルディングパズル/調査コード/skyscrapers_sound.py
"""

from __future__ import annotations

import cmath
import importlib.util
import math
import random
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[5]
SOURCE = ROOT / "frontend" / "src"
MAGIC = ROOT / "docs/パズル/導入調査/魔方陣/調査コード/magic_square_sound.py"
spec = importlib.util.spec_from_file_location("magic_square_sound", MAGIC)
magic = importlib.util.module_from_spec(spec)
sys.modules["magic_square_sound"] = magic
sys.dont_write_bytecode = True  # 魔方陣の調査コードの隣に __pycache__ を残さない
spec.loader.exec_module(magic)

RATE = 48_000
LOADING_LIMIT_S = 4.0  # frontend/src/lib/app-launch.ts の SOUND_LOADING_LIMIT_MS

# 役割の分け方はこの調査のもの。各ゲームの use-<game>-sound-effects.ts での使い方から読んだ。
PLACE = {
    "nanpure/digit-entered", "takuzu/tile-a-placed", "takuzu/tile-b-placed", "reflection/piece-placed",
    "bridges/bridge-placed", "minesweeper/flag-placed", "magic-square/placed", "fukumenzan/placed",
    "light-up/bulb-lit", "solitaire/card-placed",
}
REMOVE = {
    "takuzu/emptied", "bridges/bridge-removed", "minesweeper/flag-removed", "magic-square/removed",
    "fukumenzan/returned", "light-up/emptied",
}
MEMO = {
    "nanpure/note-added", "nanpure/note-removed", "magic-square/memo-written", "magic-square/memo-erased",
    "fukumenzan/written", "fukumenzan/erased", "light-up/mark-placed",
}
MISTAKE = {"nanpure/mistake-entered", "minesweeper/mine-stepped", "tsume-shogi/refuted", "parking-jam/blocked"}
CLEAR_FINAL = {
    "bridges/cleared-chord", "fukumenzan/cleared-chord", "hakoiri-musume/cleared-thud", "hitofude-puzzle/cleared-end",
    "ice-floor-maze/cleared", "light-up/clear-chord", "magic-square/cleared-finish", "minesweeper/cleared",
    "nanpure/cleared-chord", "parking-jam/cleared", "reflection/cleared-chord", "solitaire/clear-finish",
    "takuzu/cleared-chord", "tsume-shogi/cleared-resonance",
}


def role_of(key: str) -> str:
    game, name = key.split("/")
    if game == "(app)":
        return "アプリ"
    if key in PLACE:
        return "置く"
    if key in REMOVE:
        return "外す"
    if key in MEMO:
        return "メモ・印"
    if key in MISTAKE:
        return "ミス"
    if key in CLEAR_FINAL:
        return "クリアの仕上げ"
    if name.startswith("clear") or key == "water-sort/rack-chime":
        return "クリアの段"
    if name in ("blocked", "invalid", "rejected", "placement-rejected", "tube-rattle"):
        return "不成立"
    return "ほかの操作"


def fft(values: list[complex]) -> list[complex]:
    n = len(values)
    if n == 1:
        return values
    even, odd = fft(values[0::2]), fft(values[1::2])
    out = [0j] * n
    for k in range(n // 2):
        t = cmath.exp(-2j * math.pi * k / n) * odd[k]
        out[k], out[k + n // 2] = even[k] + t, even[k] - t
    return out


FFT_SIZE = 8192  # 0.17 秒。操作の音の打った所と短い響きが入る。
EDGES = [100 * 2 ** (i / 3) for i in range(23)]  # 100Hz から 16kHz まで 1/3 オクターブ


def power(signal: list[float], rate: int) -> list[tuple[float, float]]:
    part = (signal[:FFT_SIZE] + [0.0] * FFT_SIZE)[:FFT_SIZE]
    spectrum = fft([complex(v) for v in part])
    return [(k * rate / FFT_SIZE, abs(spectrum[k]) ** 2) for k in range(1, FFT_SIZE // 2)]


def shape(signal: list[float], rate: int = RATE) -> dict:
    spectrum = power(signal, rate)
    total = sum(p for _, p in spectrum)
    bands = [sum(p for f, p in spectrum if lo <= f < hi) for lo, hi in zip(EDGES, EDGES[1:])]
    top = max(bands)
    peak = max(abs(v) for v in signal)
    last = max(i for i, v in enumerate(signal) if abs(v) >= peak * 0.1)
    return {
        "centroid": math.exp(sum(math.log(f) * p for f, p in spectrum) / total),
        "peak_hz": max(spectrum, key=lambda x: x[1])[0],
        "over500": sum(p for f, p in spectrum if f >= 500) / total,
        "len20": last / rate,
        "bands": [max(-30.0, 10 * math.log10(b / top + 1e-12)) for b in bands],
    }


def distance(a: dict, b: dict) -> float:
    """帯域の形（最大を 0dB、下限 -30dB）の差の二乗平均平方根。聞こえ方の差そのものではない。"""
    return math.sqrt(statistics.mean((x - y) ** 2 for x, y in zip(a["bands"], b["bands"])))


def tone(freq: float, decay_ms: float, gain: float, seconds: float = 0.12) -> list[float]:
    return [gain * math.sin(2 * math.pi * freq * i / RATE) * math.exp(-i / RATE / (decay_ms / 1000)) for i in range(int(seconds * RATE))]


def noise(kind: str, freq: float, q: float, decay_ms: float, gain: float, seed: int, seconds: float = 0.12) -> list[float]:
    rng = random.Random(seed)
    omega = 2 * math.pi * freq / RATE
    alpha, cos = math.sin(omega) / (2 * q), math.cos(omega)
    b = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2] if kind == "low" else [alpha, 0.0, -alpha]
    source = [rng.uniform(-1, 1) for _ in range(int(seconds * RATE))]
    filtered = magic.biquad(source, b, [1 + alpha, -2 * cos, 1 - alpha])
    top = max(abs(v) for v in filtered)
    return [gain * v / top * math.exp(-i / RATE / (decay_ms / 1000)) for i, v in enumerate(filtered)]


def mix(*layers: list[float]) -> list[float]:
    return [sum(values) for values in zip(*layers)]


def model_building(hz: float) -> list[float]:
    """中空の小さな箱の胴の鳴り（部分音の比は仮のもの）に、鈍い当たりを重ねる。"""
    return mix(noise("low", 900, 0.7, 5, 0.8, 1), tone(hz, 18, 1.0), tone(hz * 1.58, 11, 0.5), tone(hz * 2.41, 6, 0.25))


# 比べるために仮に置いた素材。製品の音の定義ではない。
CANDIDATES = {
    "A 模型のビルを街の台に据える（中空の箱の胴 430Hz＋鈍い当たり）": model_building(430),
    "B コンクリートの重い地響き（110Hz＋低い雑音）": mix(noise("low", 260, 0.7, 14, 1.0, 2), tone(110, 30, 1.0)),
    "C 鉄骨を打つ（1.1kHz の金属の響き）": mix(
        noise("band", 4500, 1.0, 2, 0.6, 3), tone(1100, 40, 1.0), tone(1100 * 2.76, 25, 0.6), tone(1100 * 5.4, 12, 0.3)),
    "D 窓に明かりがともる（1.76kHz の澄んだ響き）": mix(noise("band", 5000, 1.2, 2, 0.2, 4), tone(1760, 35, 1.0), tone(3520, 18, 0.2)),
}


def median_range(values: list[float], digits: int) -> str:
    return f"{statistics.median(values):.{digits}f}（{min(values):.{digits}f}〜{max(values):.{digits}f}）"


def main() -> None:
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

    print("## 1. 本数と大きさ（KiB）")
    games = sorted({s["game"] for s in sounds})
    table = {}
    for game in games:
        own = [s for s in sounds if s["game"] == game]
        table[game] = (len(own), sum(s["size"] for s in own) / 1024, sum(s["net"] for s in own) / 1024)
        print(f"{game}: {table[game][0]}本 {table[game][1]:.1f} / PADDING を除く {table[game][2]:.1f}")
    only = [v for g, v in table.items() if g != "(app)"]
    print(f"ゲーム {len(only)}本分: 本数 {median_range([v[0] for v in only], 1)}、合計 {median_range([v[1] for v in only], 1)}、PADDING を除く {median_range([v[2] for v in only], 1)}")
    total, net = sum(s["size"] for s in sounds), sum(s["net"] for s in sounds)
    print(f"全体: {len(sounds)}本 {total / 1024:.1f} KiB、PADDING を除く {net / 1024:.1f} KiB")

    print("\n## 1b. 役割ごと（中央（最小〜最大））")
    for role in ("置く", "外す", "メモ・印", "不成立", "ミス", "クリアの段", "クリアの仕上げ", "ほかの操作", "アプリ"):
        own = [s for s in sounds if s["role"] == role]
        print(f"{role} {len(own)}本: 秒 {median_range([s['seconds'] for s in own], 3)} / RMS50 {median_range([s['rms'] for s in own], 1)} / ピーク {median_range([s['peak'] for s in own], 1)} / バイト {median_range([s['net'] for s in own], 0)}")

    print("\n## 2. 操作の音の帯域の形")
    operations = [s for s in sounds if s["role"] in ("置く", "外す", "メモ・印", "不成立", "ミス", "ほかの操作")]
    for s in operations:
        s["shape"] = shape(s["signal"], s["rate"])
    places = [s for s in operations if s["role"] == "置く"]
    for s in places:
        f = s["shape"]
        print(f"{s['key']}: 重心 {f['centroid']:.0f}Hz 最大 {f['peak_hz']:.0f}Hz 500Hz以上 {f['over500']:.0%} -20dBまで {f['len20'] * 1000:.0f}ms RMS50 {s['rms']:.1f}")
    nearest = [min(distance(s["shape"], o["shape"]) for o in operations if o["game"] != s["game"]) for s in places]
    print(f"既存の置く音から、別のゲームの操作の音までの最短の距離: {median_range(nearest, 1)} dB")
    for name, signal in CANDIDATES.items():
        f = shape(signal)
        near = sorted((distance(f, o["shape"]), o["key"]) for o in operations)[:3]
        print(f"{name}: 重心 {f['centroid']:.0f}Hz 500Hz以上 {f['over500']:.0%} 近い順 " + "、".join(f"{k} {d:.1f}" for d, k in near))

    print("\n## 2b. A の胴の高さを動かしたときの、既存の操作の音までの最短の距離")
    for hz in (330, 380, 430, 500, 570, 640, 720, 800, 900):
        signal = model_building(hz)
        f = shape(signal)
        near = sorted((distance(f, o["shape"]), o["key"]) for o in operations)[:2]
        print(f"胴 {hz}Hz: 500Hz以上 {f['over500']:.0%} 近い順 " + "、".join(f"{k} {d:.1f}" for d, k in near))

    print("\n## 3. 高さで再生の速さを変える（1段の幅は半音の数）")
    base = CANDIDATES["A 模型のビルを街の台に据える（中空の箱の胴 430Hz＋鈍い当たり）"]
    spectrum = power(base, RATE)
    energy = sum(p for _, p in spectrum)
    for n in (4, 5, 6, 7, 8, 9):
        for step in (0.5, 1, 2):
            rate = 2 ** (step * (n - 1) / 12)
            print(f"n={n} 1段{step}半音: 端から端 {step * (n - 1):g}半音、長さの比 {rate:.2f}、隣の段の差 {step * 100:g}セント（揺らぎ ±30 で最小 {step * 100 - 60:g}）")
    for semitones in (-8, -5, 0, 5, 8):
        rate = 2 ** (semitones / 12)
        share = sum(p for f, p in spectrum if f * rate >= 500) / energy
        print(f"A を {semitones:+d}半音: 胴 {430 * rate:.0f}Hz、500Hz以上 {share:.0%}")

    print("\n## 4. 建てる回数と、行か列がそろう手（置き直しなし・各2000回）")
    rng = random.Random(20261223)
    for n in (4, 5, 6, 7, 8):
        for label in ("ばらばらの順", "行ごと"):
            hits, late = [], []
            for _ in range(2000):
                cells = [(r, c) for r in range(n) for c in range(n)]
                if label == "ばらばらの順":
                    rng.shuffle(cells)
                rows, cols, marks = [0] * n, [0] * n, []
                for r, c in cells:
                    rows[r] += 1
                    cols[c] += 1
                    marks.append(rows[r] == n or cols[c] == n)
                hits.append(sum(marks))
                late.append(sum(marks[-(n * n // 4):]) / (n * n // 4))
            print(f"n={n} {label}: 建てる {n * n}回、そろう手 平均{statistics.mean(hits):.1f}回（{statistics.mean(hits) / n / n:.0%}）、終わりの1/4では {statistics.mean(late):.0%}")

    print("\n## 5. 案の見積もり（各役割の PADDING を除いたバイト数の中央値の足し算）")
    size = {role: statistics.median(s["net"] for s in sounds if s["role"] == role) for role in ("置く", "外す", "メモ・印", "不成立", "クリアの段", "クリアの仕上げ")}
    base_plan = size["置く"] + size["外す"] + 2 * size["メモ・印"] + size["クリアの仕上げ"]
    plans = {
        "推奨: 建てる・消す・メモ2・段1本（高さを変えて鳴らす）・仕上げ": (6, base_plan + size["クリアの段"]),
        "段を高さごとに書き出す（6段）": (11, base_plan + 6 * size["クリアの段"]),
        "建てる音を高さごとに書き出す（6本）": (11, base_plan + size["クリアの段"] + 5 * size["置く"]),
        "推奨にそろう音・違反の音を足す": (8, base_plan + size["クリアの段"] + size["置く"] + size["不成立"]),
    }
    print(f"今の全体を4秒で読むのに要る帯域 {total * 8 / LOADING_LIMIT_S / 1000:.0f} kbps")
    for name, (count, value) in plans.items():
        print(f"{name}: {count}本 {value / 1024:.1f} KiB、全体 +{value / total:.1%}、要る帯域 {(total + value) * 8 / LOADING_LIMIT_S / 1000:.0f} kbps")
    print(f"目安の上限 25 KiB: 全体 +{25 * 1024 / total:.1%}、要る帯域 {(total + 25 * 1024) * 8 / LOADING_LIMIT_S / 1000:.0f} kbps")


if __name__ == "__main__":
    main()
