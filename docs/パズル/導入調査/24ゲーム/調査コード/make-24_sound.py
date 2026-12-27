"""24ゲーム 導入調査（音）の計測。標準ライブラリだけで書き、復号と FLAC の書き出しに ffmpeg を呼ぶ。

    python3 <ルート>/docs/パズル/導入調査/24ゲーム/調査コード/make-24_sound.py [--output <試しの音の書き出し先>]

1. 同梱している効果音（frontend/src/**/*.flac）の本数と大きさ。PADDING（音の入っていない空き）を分けて数える。
2. タイトルの上限 4000ms（frontend/src/lib/app-launch.ts）で全部を運ぶのに要る帯域の算術。往復・同時接続・復号は入れない。
3. 役割ごとの長さ・大きさ・強さ（50ms 窓の最大 RMS）。役割は各ゲームの `ui/use-<game>-sound-effects.ts` の使い方から読んだ。
4. 1問で音が付く出来事の回数。4つの数の組ごとに、1つになるまででたらめに「数・記号・数」を選び、24 でなければ最初から
   やり直す遊び方を厳密に数える（乱数は使わない）。人の遊び方の模型ではなく、何も考えないときの目安。
5. 題材の案ごとの試しの音を合成し、大きさ・高さ・小さいスピーカーに残る割合・既存の操作の音との近さを測る。
   定義は比べるために仮に置いた値で、製品の音の案ではない。聞いていない。雑音の種は SEED で固定する。
"""

from __future__ import annotations

import argparse
import math
import random
import statistics
import subprocess
import tempfile
from array import array
from collections import defaultdict
from fractions import Fraction
from functools import lru_cache
from itertools import combinations_with_replacement
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[5] / "frontend/src"
LIMIT_SECONDS = 4.0
RATE = 48_000
SEED = 20261223
TARGET = Fraction(24)

BLOCKED = {"blocked", "invalid", "rejected", "placement-rejected", "tube-rattle"}
# ミスに数える操作の音。parking-jam の blocked は出られない手をミスに数えるので、不成立から分ける。
MISTAKES = {("nanpure", "mistake-entered"), ("minesweeper", "mine-stepped"), ("tsume-shogi", "refuted"), ("parking-jam", "blocked")}
# クリアの音のうち、段ごとに続けて鳴らさず、1回で締める音（段を持たないゲームのクリア音を含む）。
FINISHES = {
    "cleared-chord", "cleared-end", "cleared", "clear-chord", "cleared-finish", "clear-finish",
    "cleared-strike", "rack-chime", "cleared-thud",
}


# --- 1. 2. 3. 既存の音 ---------------------------------------------------------

def strip_padding(data: bytes) -> bytes:
    """PADDING のブロックを外す。最後のメタデータの印は、残った最後のブロックへ付け直す。"""
    assert data[:4] == b"fLaC"
    position, blocks = 4, []
    while True:
        head, length = data[position], int.from_bytes(data[position + 1:position + 4], "big")
        if head & 0x7F != 1:
            blocks.append((head & 0x7F, data[position + 1:position + 4 + length]))
        position += 4 + length
        if head & 0x80:
            break
    result = b"fLaC"
    for index, (kind, body) in enumerate(blocks):
        result += bytes([kind | (0x80 if index == len(blocks) - 1 else 0)]) + body
    return result + data[position:]


def decode(path: Path) -> list[float]:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"],
        check=True, capture_output=True,
    ).stdout
    return [value / 32768 for value in array("h", raw)]


def rms50_db(signal: list[float]) -> float:
    """50ms 窓の最大 RMS。窓より短い音は全体の RMS（docs/開発/素材再生成.md と同じ定義）。"""
    window = int(0.05 * RATE)
    squares = [value * value for value in signal]
    if len(squares) <= window:
        return 10 * math.log10(sum(squares) / len(squares))
    running = best = sum(squares[:window])
    for index in range(window, len(squares)):
        running += squares[index] - squares[index - window]
        best = max(best, running)
    return 10 * math.log10(best / window)


def role_of(game: str, name: str) -> str:
    if game == "(app)":
        return "アプリ"
    if (game, name) in MISTAKES:
        return "ミス"
    if name in BLOCKED:
        return "不成立"
    # water-sort の tube-lift は、完成演出で空の試験管を片付けるときだけ鳴る。
    if name.startswith("clear") or name in ("rack-chime", "tube-lift"):
        return "クリアの仕上げ" if name in FINISHES else "クリアの段"
    return "操作の成立"


def fft(values: list[complex]) -> list[complex]:
    size = len(values)
    if size == 1:
        return values
    even, odd = fft(values[0::2]), fft(values[1::2])
    result = [0j] * size
    for index in range(size // 2):
        angle = -2 * math.pi * index / size
        turned = complex(math.cos(angle), math.sin(angle)) * odd[index]
        result[index] = even[index] + turned
        result[index + size // 2] = even[index] - turned
    return result


BANDS = [100 * 2 ** (index / 3) for index in range(24)]  # 1/3 オクターブ。100Hz〜約 20kHz


def spectrum(signal: list[float]) -> tuple[float, float, list[float]]:
    """いちばん強い高さ、500Hz 以上のエネルギーの割合、1/3 オクターブごとのエネルギーの割合。頭の 8192 標本（171ms）を見る。"""
    size = 8192
    padded = (signal[:size] + [0.0] * size)[:size]
    power = [abs(value) ** 2 for value in fft([complex(value) for value in padded])[1:size // 2]]
    total = sum(power)
    peak = (max(range(len(power)), key=power.__getitem__) + 1) * RATE / size
    high = sum(value for index, value in enumerate(power, 1) if index * RATE / size >= 500) / total
    bands = [0.0] * len(BANDS)
    for index, value in enumerate(power, 1):
        frequency = index * RATE / size
        band = max(0, min(len(BANDS) - 1, round(3 * math.log2(frequency / 100))))
        bands[band] += value / total
    return peak, high, bands


def overlap(left: list[float], right: list[float]) -> float:
    """1/3 オクターブごとのエネルギーの割合の重なり。1 なら同じ配り方、0 なら重ならない。時間の形は見ない。"""
    return sum(min(a, b) for a, b in zip(left, right, strict=True))


def median_range(values: list[float], digits: int) -> str:
    return f"{statistics.median(values):.{digits}f}（{min(values):.{digits}f}〜{max(values):.{digits}f}）"


def report_existing() -> tuple[int, dict[str, list[float]]]:
    games: dict[str, list[tuple[int, int]]] = defaultdict(list)
    roles: dict[str, list[tuple[float, int, float]]] = defaultdict(list)
    operation_bands: dict[str, list[float]] = {}
    operation_rows = []
    for path in sorted(SOURCE.glob("**/*.flac")):
        parts = path.relative_to(SOURCE).parts
        game = parts[1] if parts[0] == "games" else "(app)"
        data = path.read_bytes()
        net = len(strip_padding(data))
        signal = decode(path)
        role = role_of(game, path.stem)
        games[game].append((len(data), net))
        roles[role].append((len(signal) / RATE, net, rms50_db(signal)))
        if role == "操作の成立":
            peak, high, bands = spectrum(signal)
            operation_bands[f"{game}/{path.stem}"] = bands
            operation_rows.append((game, path.stem, len(signal) / RATE, rms50_db(signal), peak, high))
    print("## 1. 既存の効果音の本数と大きさ\n")
    print("| ゲーム | 本数 | 合計（バイト） | PADDING を外した合計 |\n|---|---:|---:|---:|")
    for game, items in sorted(games.items(), key=lambda entry: -sum(net for _, net in entry[1])):
        print(f"| {game} | {len(items)} | {sum(raw for raw, _ in items)} | {sum(net for _, net in items)} |")
    only_games = [items for game, items in games.items() if game != "(app)"]
    counts = [len(items) for items in only_games]
    nets = [sum(net for _, net in items) for items in only_games]
    raw_total = sum(raw for items in games.values() for raw, _ in items)
    net_total = sum(net for items in games.values() for _, net in items)
    print(f"\n- ゲーム {len(only_games)} 個。本数の中央 {statistics.median(counts)}（{min(counts)}〜{max(counts)}）")
    print(f"- PADDING を外した合計の中央 {statistics.median(nets):.0f} バイト（{min(nets)}〜{max(nets)}）")
    print(f"- 全体 {sum(len(items) for items in games.values())} 本、{raw_total} バイト。PADDING を外すと {net_total} バイト\n")
    print("## 2. 上限 4 秒で全部を運ぶのに要る帯域（算術）\n")
    for added in (0, 12_000, 16_000, 20_000, 25_000):
        print(f"- 今 + {added} バイト: {(raw_total + added) * 8 / LIMIT_SECONDS / 1000:.0f} kbps")
    print("\n## 3. 役割ごと（中央と範囲。大きさは PADDING を外した値）\n")
    print("| 役割 | 本数 | 長さ（秒） | バイト | RMS50（dBFS） |\n|---|---:|---|---|---|")
    for role, items in roles.items():
        print(f"| {role} | {len(items)} | {median_range([a for a, _, _ in items], 3)} | {median_range([b for _, b, _ in items], 0)} | {median_range([c for _, _, c in items], 1)} |")
    print("\n操作の成立の音ごと\n\n| 音 | 秒 | RMS50 | いちばん強い高さ（Hz） | 500Hz 以上 |\n|---|---:|---:|---:|---:|")
    for game, name, seconds, level, peak, high in operation_rows:
        print(f"| {game}/{name} | {seconds:.3f} | {level:.1f} | {peak:.0f} | {high * 100:.0f}% |")
    return raw_total, operation_bands


# --- 4. 出来事の回数 -----------------------------------------------------------

def merges(numbers: tuple[Fraction, ...]) -> list[tuple[Fraction, ...] | None]:
    """2つの数と記号の選び方すべて（押した順を区別する）。÷0 は None。"""
    results: list[tuple[Fraction, ...] | None] = []
    for first in range(len(numbers)):
        for second in range(len(numbers)):
            if first == second:
                continue
            left, right = numbers[first], numbers[second]
            rest = [value for index, value in enumerate(numbers) if index not in (first, second)]
            for value in (left + right, left - right, left * right, left / right if right else None):
                results.append(None if value is None else tuple(sorted([*rest, value])))
    return results


@lru_cache(maxsize=None)
def random_play(numbers: tuple[Fraction, ...]) -> tuple[Fraction, Fraction]:
    """でたらめに1つまで合わせたとき、(24 になる確率, 途中で÷0を選ぶ回数の期待値)。÷0 は成立せず、選び直す。"""
    if len(numbers) == 1:
        return Fraction(int(numbers[0] == TARGET)), Fraction(0)
    results = merges(numbers)
    valid = [value for value in results if value is not None]
    refused = Fraction(len(results) - len(valid), len(valid))
    hit = sum((random_play(value)[0] for value in valid), Fraction(0)) / len(valid)
    later = sum((random_play(value)[1] for value in valid), Fraction(0)) / len(valid)
    return hit, refused + later


def quantile(values: list[float], ratio: float) -> float:
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(len(ordered) * ratio))]


def report_play() -> None:
    print("\n## 4. 1問で音が付く出来事の回数（でたらめに合わせる遊び方。厳密な数え上げ）\n")
    print("| 数の範囲 | 24 を作れる組 / 全部 | 1回の試しで 24 になる確率（中央・下位1割・上位1割） | 24 になるまでに合わせる回数の期待値 = 3 ÷ 確率（中央） | 1回の試しで÷0を選ぶ回数（中央・最大） |\n|---|---|---|---:|---|")
    for largest in (9, 10, 13):
        groups = list(combinations_with_replacement(range(1, largest + 1), 4))
        played = [random_play(tuple(map(Fraction, group))) for group in groups]
        solvable = [(float(hit), float(refused)) for hit, refused in played if hit]
        hits = [hit for hit, _ in solvable]
        refusals = [refused for _, refused in solvable]
        print(
            f"| 1〜{largest} | {len(solvable)} / {len(groups)} | {statistics.median(hits) * 100:.2f}%・{quantile(hits, 0.1) * 100:.2f}%・{quantile(hits, 0.9) * 100:.2f}% | "
            f"{3 / statistics.median(hits):.0f} | {statistics.median(refusals):.3f}・{max(refusals):.3f} |"
        )
    print("\n- 下限は 3 回（4つを1つにするのに必ず 3 回合わせる）。")


# --- 5. 題材の案の試しの音 -----------------------------------------------------

BAR = (1, 2.756, 5.404)  # 両端が自由な棒の部分音の比（金属の棒・延べ棒）
BELL = (1, 2.0, 2.4, 3.0, 4.5)  # 釣り鐘の部分音の比（ハムを除いたおおよその値）


def tone(frequency: float, start_ms: float, decay_ms: float, gain: float, ratios: tuple[float, ...] = (1,)) -> dict:
    return {"kind": "tone", "frequency": frequency, "start": start_ms, "decay": decay_ms, "gain": gain, "ratios": ratios}


def noise(frequency: float, q: float, start_ms: float, attack_ms: float, decay_ms: float, gain: float) -> dict:
    return {"kind": "noise", "frequency": frequency, "q": q, "start": start_ms, "attack": attack_ms, "decay": decay_ms, "gain": gain}


def render(layers: list[dict], milliseconds: float, seed: int) -> list[float]:
    count = int(milliseconds * RATE / 1000)
    output = [0.0] * count
    source = random.Random(seed)
    for layer in layers:
        start = int(layer["start"] * RATE / 1000)
        decay = layer["decay"] * RATE / 1000
        if layer["kind"] == "tone":
            for order, ratio in enumerate(layer["ratios"]):
                step = 2 * math.pi * layer["frequency"] * ratio / RATE
                gain = layer["gain"] * 0.45 ** order
                partial_decay = decay / (1 + 0.8 * order)
                for index in range(count - start):
                    rise = min(1.0, index / 48)
                    output[start + index] += gain * rise * math.exp(-index / partial_decay) * math.sin(step * index)
        else:
            omega = 2 * math.pi * layer["frequency"] / RATE
            alpha = math.sin(omega) / (2 * layer["q"])
            a0, a1, a2 = 1 + alpha, -2 * math.cos(omega), 1 - alpha
            x1 = x2 = y1 = y2 = 0.0
            attack = max(1.0, layer["attack"] * RATE / 1000)
            for index in range(count - start):
                x = source.uniform(-1, 1)
                y = (alpha * x - alpha * x2 - a1 * y1 - a2 * y2) / a0
                x2, x1, y2, y1 = x1, x, y1, y
                envelope = index / attack if index < attack else math.exp(-(index - attack) / decay)
                output[start + index] += layer["gain"] * envelope * y
    fade = int(0.008 * RATE)
    for index in range(fade):
        output[count - 1 - index] *= index / fade
    return output


# 役割ごとの強さ（既存の役割ごとの中央に寄せた仮の値）。4案で同じにする。
LEVELS = {"合わせる": -37.0, "÷0（不成立）": -39.0, "クリアの段": -35.0, "クリアの仕上げ": -29.0}

MOTIFS: dict[str, dict[str, tuple[list[dict], float]]] = {
    "24金の工房": {
        # 溶けた地金が合わさる「じゅ」の頭に、小槌の「ちん」を添える
        "合わせる": ([noise(5200, 1.2, 0, 6, 22, 0.35), tone(1960, 18, 26, 0.5, BAR)], 120),
        "÷0（不成立）": ([tone(420, 0, 18, 0.6, BAR), noise(900, 1.0, 0, 1, 8, 0.4)], 100),
        "クリアの段": ([tone(1568, 0, 55, 0.5, BAR)], 200),
        "クリアの仕上げ": ([tone(1046.5, 0, 170, 0.4, BAR), tone(1318.5, 12, 160, 0.3, BAR), tone(1568, 24, 150, 0.3, BAR)], 640),
    },
    "からくり時計": {
        # 歯車がかみ合う「かちっ」。24時に鐘が鳴る
        "合わせる": ([noise(3400, 3.0, 0, 0.5, 4, 0.9), noise(2300, 3.0, 34, 0.5, 7, 0.9), tone(1250, 34, 9, 0.3)], 90),
        "÷0（不成立）": ([noise(700, 2.0, 0, 1, 10, 0.9), tone(260, 0, 14, 0.3)], 90),
        "クリアの段": ([tone(1046.5, 0, 60, 0.4, BELL)], 200),
        "クリアの仕上げ": ([tone(523.25, 0, 230, 0.45, BELL), tone(784, 10, 200, 0.25, BELL)], 700),
    },
    "磁石の玉": {
        # 引き合った2つが吸い付く「ぱちっ」
        "合わせる": ([tone(2750, 0, 7, 0.5), tone(4100, 0, 5, 0.3), noise(3800, 1.5, 0, 0.5, 5, 0.5), tone(2750, 26, 9, 0.35)], 70),
        "÷0（不成立）": ([tone(300, 0, 22, 0.6), noise(500, 1.0, 0, 6, 14, 0.4)], 100),
        "クリアの段": ([tone(1760, 0, 40, 0.5), tone(3520, 0, 20, 0.2)], 160),
        "クリアの仕上げ": ([tone(1046.5, 0, 140, 0.35), tone(1318.5, 0, 140, 0.3), tone(1568, 0, 140, 0.3)], 560),
    },
    "花火玉": {
        # 火薬の星を玉に込める「ことっ」。クリアで打ち上がって開く
        "合わせる": ([tone(210, 0, 20, 0.6), noise(1100, 1.0, 0, 1, 12, 0.6)], 90),
        "÷0（不成立）": ([noise(420, 1.0, 0, 3, 18, 0.9)], 100),
        "クリアの段": ([noise(2600, 6.0, 0, 90, 60, 0.9)], 260),
        "クリアの仕上げ": ([tone(75, 0, 130, 0.8), noise(400, 0.6, 0, 2, 120, 0.8), noise(6000, 0.8, 130, 40, 170, 0.5)], 900),
    },
}


# 2,637 Hz（ミ）は、既存の操作の音のいちばん強い高さ（〜2,279 Hz と 3,100 Hz〜）の間。
GOLD_PITCHES = (1568, 1960, 2637, 3136)


def write_flac(signal: list[float], level: float, path: Path) -> list[float]:
    gain = 10 ** ((level - rms50_db(signal)) / 20)
    scaled = [value * gain for value in signal]
    assert max(map(abs, scaled)) < 0.95
    raw = array("h", (round(value * 32767) for value in scaled)).tobytes()
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-",
         "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", "-compression_level", "12", str(path)],
        input=raw, check=True,
    )
    path.write_bytes(strip_padding(path.read_bytes()))
    return scaled


def report_motifs(output: Path, existing: dict[str, list[float]], raw_total: int) -> None:
    print("\n## 5. 題材の案ごとの試しの音（仮の定義。聞いていない）\n")
    print("| 題材 | 音 | 秒 | バイト | いちばん強い高さ（Hz） | 500Hz 以上 |\n|---|---|---:|---:|---:|---:|")
    totals, closest = {}, []
    for number, (motif, sounds) in enumerate(MOTIFS.items()):
        total = 0
        for order, (name, (layers, milliseconds)) in enumerate(sounds.items()):
            path = output / f"{number + 1}-{order + 1}.flac"
            signal = write_flac(render(layers, milliseconds, SEED + 10 * number + order), LEVELS[name], path)
            peak, high, bands = spectrum(signal)
            size = path.stat().st_size
            total += size
            print(f"| {motif} | {name} | {milliseconds / 1000:.3f} | {size} | {peak:.0f} | {high * 100:.0f}% |")
            if name == "合わせる":
                near = sorted(((overlap(bands, other), label) for label, other in existing.items()), reverse=True)[:3]
                closest.append((motif, near))
        totals[motif] = total
    print("\n### 24金の工房の合わせる音の高さを変えたとき（ほかの定義は同じ）\n")
    print("| 小槌の高さ（Hz） | バイト | 高さの配り方が近い既存の操作の音（重なり） |\n|---:|---:|---|")
    for frequency in GOLD_PITCHES:
        layers = [{**layer, "frequency": frequency} if layer["kind"] == "tone" else layer for layer in MOTIFS["24金の工房"]["合わせる"][0]]
        path = output / f"gold-{frequency}.flac"
        bands = spectrum(write_flac(render(layers, 120, SEED), LEVELS["合わせる"], path))[2]
        near = sorted(((overlap(bands, other), label) for label, other in existing.items()), reverse=True)[:2]
        names = "、".join(f"{label} {value:.2f}" for value, label in near)
        print(f"| {frequency} | {path.stat().st_size} | {names} |")
    print("\n| 題材 | 4本の合計（バイト） | 4秒に要る帯域の増え方 | 合わせる音に高さの配り方が近い既存の操作の音（重なり） |\n|---|---:|---:|---|")
    for motif, near in closest:
        names = "、".join(f"{label} {value:.2f}" for value, label in near)
        print(f"| {motif} | {totals[motif]} | +{totals[motif] / raw_total * 100:.1f}% | {names} |")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, help="試しの音を残すディレクトリ。無ければ捨てる")
    arguments = parser.parse_args()
    raw_total, existing = report_existing()
    report_play()
    with tempfile.TemporaryDirectory() as temporary:
        output = arguments.output or Path(temporary)
        output.mkdir(parents=True, exist_ok=True)
        report_motifs(output, existing, raw_total)


if __name__ == "__main__":
    main()
