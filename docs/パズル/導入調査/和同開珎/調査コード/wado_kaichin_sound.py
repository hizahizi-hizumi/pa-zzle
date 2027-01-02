"""和同開珎の導入調査「音」の計測。

1. 在庫: frontend/src 以下の FLAC（タイトルで全部読み込む対象）の本数・バイト数・長さ。PADDING を除いた大きさも出す。
2. 強さと高さ: 50ms 窓の最大 RMS（50ms 以下の音は全体の RMS）と、力の半分が下にある周波数 f50（先頭約 0.17 秒）。
3. 矢印の本数: 答えではない字を入れたとき、4本のうち何本が熟語になるか。
   思い浮かべる字の選び方は模型で、無作為に選んだ m 個の漢字とふだんの熟語になる字から、同じ確からしさで選ぶ。
4. 試し音: 銅の硬貨を模した音を合成し、FLAC の大きさと、重ねたときの強さを出す。音声ファイルは一時の場所に作って消す。

標準ライブラリだけで動く（2 と 4 は ffmpeg を使い、無ければ飛ばす）。

    python3 docs/パズル/導入調査/和同開珎/調査コード/wado_kaichin_sound.py <リポジトリのルート>

限界:
- 音は聞いていない。
- 3 の模型は人の実際の入れ方ではない。頻度の値 3.5 は計測の条件で、仕様ではない。
- 4 の部分音の比は、穴の無い自由な円板の振動の教科書の値の概数。本物の和同開珎を測ったものではない。
"""

from __future__ import annotations

import array
import cmath
import gzip
import math
import random
import shutil
import statistics
import subprocess
import sys
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

SEED = 20270102
PROBLEMS = 2000
MIN_ZIPF = 3.5
SAMPLE_RATE = 48_000
SOUND_LOADING_LIMIT_MS = 4000  # frontend/src/lib/app-launch.ts の値（読んだ値）
REJECTED = {"blocked", "rejected", "repelled", "clue-refused", "clue-rejected", "given-pressed", "invalid", "placement-rejected"}
MISTAKE = {"mistake-entered", "mine-stepped", "refuted"}


def role_of(owner: str, name: str) -> str:
    if owner == "(アプリ)":
        return "アプリ"
    if name.startswith("clear"):
        return "クリア"
    if name in REJECTED:
        return "不成立"
    return "ミス" if name in MISTAKE else "操作"


def read_seconds(data: bytes) -> float:
    if data[:4] != b"fLaC" or data[4] & 0x7F != 0:
        raise ValueError("FLAC の STREAMINFO が無い")
    packed = int.from_bytes(data[18:26], "big")
    return (packed & ((1 << 36) - 1)) / (packed >> 44)


def padding_bytes(data: bytes) -> int:
    offset, total, last = 4, 0, False
    while not last:
        last = bool(data[offset] & 0x80)
        length = int.from_bytes(data[offset + 1 : offset + 4], "big")
        total += 4 + length if data[offset] & 0x7F == 1 else 0
        offset += 4 + length
    return total


def rms50(values: list[float]) -> float:
    squares = [v * v for v in values]
    window = min(2400, len(squares))
    running = best = sum(squares[:window])
    for index in range(window, len(squares)):
        running += squares[index] - squares[index - window]
        best = max(best, running)
    return 10 * math.log10(best / window + 1e-15)


def fft(values: list[complex]) -> list[complex]:
    size = len(values)
    if size == 1:
        return values
    even, odd = fft(values[0::2]), fft(values[1::2])
    twisted = [cmath.exp(-2j * math.pi * k / size) * odd[k] for k in range(size // 2)]
    return [even[k] + twisted[k] for k in range(size // 2)] + [even[k] - twisted[k] for k in range(size // 2)]


def f50(values: list[float]) -> float:
    size = 8192
    head = (values + [0.0] * size)[:size]
    power = [abs(v) ** 2 for v in fft([complex(v) for v in head])[: size // 2]]
    half, total = sum(power) / 2, 0.0
    for index, value in enumerate(power):
        total += value
        if total >= half:
            return index * SAMPLE_RATE / size
    raise AssertionError


def decode(path: Path) -> list[float]:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(SAMPLE_RATE), "-"],
        check=True,
        capture_output=True,
    ).stdout
    samples = array.array("h")
    samples.frombytes(raw)
    return [v / 32768 for v in samples]


def report_inventory(root: Path) -> None:
    source = root / "frontend/src"
    rows = []
    for path in sorted(source.rglob("*.flac")):
        parts = path.relative_to(source).parts
        owner = parts[1] if parts[0] == "games" else "(アプリ)"
        data = path.read_bytes()
        rows.append((owner, path.stem, role_of(owner, path.stem), len(data), padding_bytes(data), read_seconds(data), path))
    print("## 1. 在庫")
    by_owner = defaultdict(list)
    for row in rows:
        by_owner[row[0]].append(row)
    for owner, group in sorted(by_owner.items(), key=lambda item: sum(r[3] - r[4] for r in item[1])):
        print(f"{owner}: {len(group)}本 {sum(r[3] for r in group)}B（PADDING を除くと {sum(r[3] - r[4] for r in group)}B）")
    games = [g for o, g in by_owner.items() if o != "(アプリ)"]
    for label, values in (
        ("本数", [len(g) for g in games]),
        ("バイト", [sum(r[3] for r in g) for g in games]),
        ("PADDING を除いたバイト", [sum(r[3] - r[4] for r in g) for g in games]),
    ):
        q = statistics.quantiles(values, n=4)
        print(f"{label}: ゲーム {len(games)}、{min(values)}〜{max(values)}、四分位 {q[0]:.0f}・{q[1]:.0f}・{q[2]:.0f}")
    total = sum(r[3] for r in rows)
    print(f"合計 {len(rows)}本 {total}B")
    for extra in (0, 15_000, 20_000, 25_000, 30_000):
        print(f"  +{extra}B: 4秒で要る帯域 {(total + extra) * 8 / SOUND_LOADING_LIMIT_MS:.0f} kbps（{extra / total:+.1%}）")

    print("\n## 2. 強さ（dBFS）と高さ（Hz）")
    if not shutil.which("ffmpeg"):
        print("ffmpeg が無いので飛ばす")
        return
    levels = defaultdict(list)
    for owner, name, role, size, padding, seconds, path in rows:
        values = decode(path)
        level = rms50(values)
        levels[role].append((level, seconds, size - padding))
        if role != "アプリ" and (role != "クリア" or owner in ("kotoba-ate", "make-24")):
            print(f"{role} {owner}/{name}: {size - padding}B {seconds:.3f}秒 {level:.1f}dB f50 {f50(values):.0f}Hz")
    for role, values in levels.items():
        print(
            f"{role}: {len(values)}本 強さ中央 {statistics.median(v[0] for v in values):.1f}dB "
            f"秒中央 {statistics.median(v[1] for v in values):.3f} バイト中央 {statistics.median(v[2] for v in values):.0f}"
        )


def report_matches(root: Path) -> None:
    path = root / "docs/パズル/導入調査/和同開珎/調査コード/wado_kaichin_words.tsv.gz"
    every, common = set(), set()
    with gzip.open(path, "rt", encoding="utf-8") as source:
        next(source)
        for line in source:
            word, zipf, *_ = line.rstrip("\n").split("\t")
            every.add(word)
            if float(zipf) >= MIN_ZIPF:
                common.add(word)
    before, after = defaultdict(set), defaultdict(set)
    for first, second in common:
        before[second].add(first)
        after[first].add(second)
    answers = sorted(c for c in before if len(before[c] - {c}) >= 2 and len(after[c] - {c}) >= 2)
    rng = random.Random(SEED)
    counts = {m: Counter() for m in (1, 2, 3)}
    narrow = {m: Counter() for m in (1, 2, 3)}
    skipped = Counter()
    made = 0
    while made < PROBLEMS:
        answer = rng.choice(answers)
        firsts = rng.sample(sorted(before[answer] - {answer}), 2)
        seconds = rng.sample(sorted(after[answer] - {answer}), 2)
        if len({*firsts, *seconds}) < 4:
            continue
        fits = [after[c] for c in firsts] + [before[c] for c in seconds]
        if set.intersection(*fits) != {answer}:
            continue
        made += 1
        for m in counts:
            chosen = rng.sample(fits, m)
            thought = sorted(set.intersection(*chosen) - {answer})
            if not thought:
                skipped[m] += 1
                continue
            char = rng.choice(thought)
            counts[m][sum(c + char in every for c in firsts) + sum(char + c in every for c in seconds)] += 1
            narrow[m][sum(char in fit for fit in fits)] += 1
    print(f"\n## 3. 答えでない字で太くなる矢印の本数（{PROBLEMS}問、答えの字 {len(answers)}、seed {SEED}）")
    for label, table in (("58,571語で判定", counts), (f"{MIN_ZIPF} 以上の語で判定", narrow)):
        for m, counter in table.items():
            total = sum(counter.values())
            shares = " ".join(f"{k}本 {counter[k] / total:.1%}" for k in range(5))
            print(f"{label}・{m}つに合う字を入れる（{total}問。合う別の字が無い {skipped[m]}問は除く）: {shares}")


# 自由な円板の曲げ振動の部分音の比（最も低いものを1とした概数）
DISC_RATIOS = (1.0, 1.73, 2.33, 3.91, 4.11)


def struck(frequency: float, seconds: float, ring_ms: float, gains: tuple[float, ...], ratios=DISC_RATIOS) -> list[float]:
    length = int(seconds * SAMPLE_RATE)
    fade = int(0.008 * SAMPLE_RATE)
    values = [0.0] * length
    for ratio, gain in zip(ratios, gains):
        step = 2 * math.pi * frequency * ratio / SAMPLE_RATE
        decay = ring_ms / ratio / 1000 * SAMPLE_RATE
        for index in range(length):
            values[index] += gain * math.exp(-index / decay) * math.sin(step * index)
    return [v * min(1, index / 48, (length - index) / fade) for index, v in enumerate(values)]


def knock(seconds: float, seed: int) -> list[float]:
    """木の台に硬貨が触れた、響かない当たり。"""
    rng = random.Random(seed)
    length, low, values = int(seconds * SAMPLE_RATE), 0.0, []
    for index in range(length):
        low += 0.08 * (rng.uniform(-1, 1) - low)
        values.append(low * math.exp(-index / (0.012 * SAMPLE_RATE)) * min(1, index / 48))
    return values


def scale(values: list[float], level: float) -> list[float]:
    gain = 10 ** ((level - rms50(values)) / 20)
    return [v * gain for v in values]


def mix(layers: list[tuple[list[float], float]]) -> list[float]:
    starts = [(values, int(offset / 1000 * SAMPLE_RATE)) for values, offset in layers]
    mixed = [0.0] * max(start + len(values) for values, start in starts)
    for values, start in starts:
        for index, value in enumerate(values):
            mixed[start + index] += value
    return mixed


def flac_bytes(values: list[float], directory: Path) -> int:
    path = directory / "sound.flac"
    data = array.array("f", values).tobytes()
    subprocess.run(
        ["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "f32le", "-ar", str(SAMPLE_RATE), "-ac", "1", "-i", "-",
         "-c:a", "flac", "-sample_fmt", "s16", str(path)],
        input=data,
        check=True,
    )
    written = path.read_bytes()
    return len(written) - padding_bytes(written)


def report_trial() -> None:
    print("\n## 4. 試し音")
    if not shutil.which("ffmpeg"):
        print("ffmpeg が無いので飛ばす")
        return
    radius, thickness, young, density, poisson = 0.012, 0.0015, 110e9, 8700, 0.33
    real = 5.25 / (2 * math.pi * radius**2) * thickness * math.sqrt(young / (12 * density * (1 - poisson**2)))
    print(f"直径24mm・厚さ1.5mm の穴の無い銅合金の円板の、最も低い高さの計算: {real:.0f}Hz")
    metal = (1, 0.35, 0.2, 0.08, 0.05)
    c6 = 1046.5
    sounds = {
        "字が収まる（木の当たり＋ごく短い銅）": mix([(knock(0.07, 1), 0), ([v * 0.05 for v in struck(c6, 0.07, 12, metal)], 0)]),
        "矢印1本の銅の響き 0.18秒": struck(c6, 0.18, 60, metal),
        "矢印1本の銅の響き 0.30秒": struck(c6, 0.30, 110, metal),
        "クリアの和音 0.9秒": mix([(struck(f, 0.9, 300, (1, 0.2, 0.06), (1, 2, 3)), i * 14) for i, f in enumerate((523.25, 783.99, 1046.5, 1318.5))]),
    }
    levels = (-39, -38, -38, -30)
    with tempfile.TemporaryDirectory() as directory:
        for (name, values), level in zip(sounds.items(), levels):
            print(f"{name}: {flac_bytes(scale(values, level), Path(directory))}B（{level}dBFS）")
    print("矢印の響き（0.18秒、1本 -38dBFS）を、ハ長調の ド・ミ・ソ の高さで重ねたとき")
    notes = [scale(struck(f, 0.18, 60, metal), -38) for f in (1046.5, 1318.5, 1568.0)]
    for gap in (0, 45, 120):
        print(f"  ずらし {gap}ms:", " ".join(f"{n}本 {rms50(mix([(v, i * gap) for i, v in enumerate(notes[:n])])):.1f}dB" for n in (1, 2, 3)))


if __name__ == "__main__":
    repository = Path(sys.argv[1]).resolve()
    report_inventory(repository)
    report_matches(repository)
    report_trial()
