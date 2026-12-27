"""経路接続 導入調査（音）の計測。

1. 同梱している効果音（frontend/src/**/*.flac）の本数・大きさ・長さをゲームごとにまとめる。
   FLAC の STREAMINFO とメタデータのブロックを読む。--levels で 50ms 窓の最大 RMS も測る（ffmpeg が要る）。
2. タイトルの上限4秒（frontend/src/lib/app-launch.ts）で全部を読むのに要る下りの帯域を試算する。
   往復の時間・同時接続・デコードは入れない算術で、回線の計測ではない。
3. 1問で「1マス進む」と「1組つながる」が何回起きるかを数える。迷わず1度で引く場合の回数で、引き直しは入らない。
   回数は全マス被覆から決まる（進む = マス数 - 組数）。線の長さの散らばりだけ、全マスを通る1本の道を
   backbite で崩して切った盤で測る。一意解は確かめていないので、配る問題の分布ではない。
4. なぞる速さごとに、1マス進む間隔と、1フレーム（60Hz）で進むマス数を試算する。速さは仮の値で、人の計測ではない。
5. --candidates で、題材「刺繍」の音の仮の合成を FLAC にして大きさを測る。大きさの見積もり用で、音の良し悪しは見ない。
   製品の音は scripts/assets/line_connect_sounds.ts で作る。書き出しは一時ディレクトリだけ（ffmpeg が要る）。

    python3 docs/パズル/導入調査/経路接続/調査コード/line_connect_sound.py [--levels] [--candidates]

乱数は固定した種の random.Random だけを使う。
"""

import argparse
import array
import math
import random
import statistics
import subprocess
import sys
import tempfile
from collections import defaultdict
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[5]
SOURCE = REPOSITORY / "frontend/src"
LOADING_LIMIT_SEC = 4.0
RATE = 48000


def read_flac(data: bytes) -> dict:
    assert data[:4] == b"fLaC"
    position, padding, info = 4, 0, None
    while True:
        head = data[position]
        length = int.from_bytes(data[position + 1 : position + 4], "big")
        body = data[position + 4 : position + 4 + length]
        if head & 0x7F == 0:
            bits = int.from_bytes(body[10:18], "big")
            info = (bits >> 44, ((bits >> 41) & 7) + 1, ((bits >> 36) & 31) + 1, bits & 0xFFFFFFFFF)
        if head & 0x7F == 1:
            padding += 4 + length
        position += 4 + length
        if head & 0x80:
            break
    rate, channels, depth, samples = info
    return {"format": (rate, channels, depth), "seconds": samples / rate, "padding": padding, "bytes": len(data)}


def to_db(value: float) -> float:
    return 20 * math.log10(value) if value > 0 else -math.inf


def max_rms_db(samples) -> float:
    window = min(2400, len(samples))
    running = sum(v * v for v in samples[:window])
    best = running
    for index in range(window, len(samples)):
        running += samples[index] ** 2 - samples[index - window] ** 2
        best = max(best, running)
    return to_db(math.sqrt(max(best, 0) / window))


def decode(path: Path) -> list[float]:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(RATE), "-"],
        check=True, capture_output=True,
    ).stdout
    pcm = array.array("h")
    pcm.frombytes(raw)
    if sys.byteorder == "big":
        pcm.byteswap()
    return [v / 32768 for v in pcm]


def report_shipped(levels: bool) -> int:
    print("## 1. 同梱している効果音")
    owners = defaultdict(list)
    for path in sorted(SOURCE.glob("**/*.flac")):
        parts = path.relative_to(SOURCE).parts
        row = {**read_flac(path.read_bytes()), "name": path.stem, "path": path}
        owners[parts[1] if parts[0] == "games" else "(アプリ)"].append(row)
    rows = [row for group in owners.values() for row in group]
    total = sum(row["bytes"] for row in rows)
    print(f"全部: {len(rows)}本 {total / 1000:.1f}KB {sum(r['seconds'] for r in rows):.1f}秒 "
          f"PADDING {sum(r['padding'] for r in rows) / 1000:.1f}KB 形式 {sorted({r['format'] for r in rows})}")
    print("| 持ち主 | 本数 | 合計KB | PADDINGを除くKB | 秒 |\n|---|---:|---:|---:|---:|")
    for owner, group in owners.items():
        size = sum(r["bytes"] for r in group)
        print(f"| {owner} | {len(group)} | {size / 1000:.1f} | {(size - sum(r['padding'] for r in group)) / 1000:.1f} "
              f"| {sum(r['seconds'] for r in group):.2f} |")
    games = [group for owner, group in owners.items() if owner != "(アプリ)"]
    for label, values in {
        "本数": [len(g) for g in games],
        "合計KB": [sum(r["bytes"] for r in g) / 1000 for g in games],
        "PADDINGを除くKB": [sum(r["bytes"] - r["padding"] for r in g) / 1000 for g in games],
    }.items():
        print(f"ゲーム{len(games)}個の{label}: 最小 {min(values):.1f} 中央 {statistics.median(values):.1f} 最大 {max(values):.1f}")
    print("\n線を引く・つなぐゲームの1本ごと")
    for owner in ("hitofude-puzzle", "bridges"):
        for row in owners[owner]:
            level = f" 50msRMS {max_rms_db(decode(row['path'])):.1f}dBFS" if levels else ""
            print(f"- {owner} {row['name']}: {row['seconds'] * 1000:.0f}ms {(row['bytes'] - row['padding']) / 1000:.1f}KB{level}")
    return total


def report_bandwidth(total: int) -> None:
    print("\n## 2. 4秒で全部を読むのに要る下りの帯域（試算）")
    for add in (0, 20, 30, 40, 60):
        size = total + add * 1000
        print(f"+{add}KB: {size * 8 / LOADING_LIMIT_SEC / 1000:.0f}kbps（+{(size / total - 1) * 100:.1f}%）")


def random_path(width: int, height: int, rng: random.Random) -> list[int]:
    path = [y * width + (x if y % 2 == 0 else width - 1 - x) for y in range(height) for x in range(width)]
    for _ in range(width * height * 30):
        if rng.random() < 0.5:
            path.reverse()
        x, y = path[-1] % width, path[-1] // width
        near = [(y + dy) * width + x + dx for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                if 0 <= x + dx < width and 0 <= y + dy < height]
        joint = path.index(rng.choice([cell for cell in near if cell != path[-2]]))
        path[joint + 1 :] = reversed(path[joint + 1 :])
    return path


def report_counts(boards: int) -> None:
    print(f"\n## 3. 1問で鳴る回数（迷わず引く場合。線の長さは各{boards}盤、種 0〜）")
    print("| 盤 | 組 | 進む(N-P) | つながる(P) | 進む音だけ(N-2P) | つながる1回あたりの進む音 | 線のマス数 p10/中央/p90 |")
    print("|---|---:|---:|---:|---:|---:|---|")
    for width, height in ((5, 5), (6, 6), (7, 7), (8, 8), (9, 9)):
        cells = width * height
        for mean in (5, 8):
            pairs = round(cells / mean)
            lengths = []
            for seed in range(boards):
                rng = random.Random(seed * 1000 + cells * 10 + mean)
                random_path(width, height, rng)
                # 1本3マス以上になるように切る（隣どうしの端点だけの線を除く）。
                spare = cells - 3 * pairs
                cuts = sorted(rng.randint(0, spare) for _ in range(pairs - 1))
                lengths += [b - a + 3 for a, b in zip([0, *cuts], [*cuts, spare])]
            lengths.sort()
            pick = lambda q: lengths[round(q * (len(lengths) - 1))]
            print(f"| {width}×{height} | {pairs} | {cells - pairs} | {pairs} | {cells - 2 * pairs} "
                  f"| {(cells - 2 * pairs) / pairs:.1f} | {pick(0.1)}/{pick(0.5)}/{pick(0.9)} |")


def report_timing() -> None:
    print("\n## 4. なぞる速さと1マスの間隔（試算。盤の幅 = 画面幅 375px - 余白 32px）")
    print("| 横のマス数 | マス幅px | 200px/s | 500px/s | 1000px/s | 2000px/s |\n|---:|---:|---|---|---|---|")
    for width in (5, 6, 7, 8, 9):
        cell = 343 / width
        columns = [f"{cell / speed * 1000:.0f}ms・{speed / 60 / cell:.2f}マス/フレーム" for speed in (200, 500, 1000, 2000)]
        print(f"| {width} | {cell:.1f} | " + " | ".join(columns) + " |")


def tone(ms: int, partials, attack_ms: float = 2.0) -> list[float]:
    """partials: (周波数, 強さ, 1/e まで減る ms)"""
    out = []
    for index in range(RATE * ms // 1000):
        t = index / RATE
        rise = min(1.0, t * 1000 / attack_ms)
        fall = min(1.0, (ms - t * 1000) / 5)
        out.append(rise * fall * sum(g * math.sin(2 * math.pi * f * t) * math.exp(-t * 1000 / d) for f, g, d in partials))
    return out


def cloth(ms: int, seed: int, low: float, high: float, decay_ms: float) -> list[float]:
    rng = random.Random(seed)
    a, b = math.exp(-2 * math.pi * high / RATE), math.exp(-2 * math.pi * low / RATE)
    first = second = 0.0
    out = []
    for index in range(RATE * ms // 1000):
        first = (1 - a) * rng.uniform(-1, 1) + a * first
        second = (1 - b) * first + b * second
        t = index / RATE * 1000
        out.append((first - second) * min(1.0, t / 3) * min(1.0, (ms - t) / 5) * math.exp(-t / decay_ms))
    return out


def mix(*layers) -> list[float]:
    return [sum(layer[i] if i < len(layer) else 0.0 for layer in layers) for i in range(max(map(len, layers)))]


def scaled(samples, gain: float) -> list[float]:
    return [v * gain for v in samples]


def report_candidates() -> None:
    print("\n## 5. 「刺繍」の仮の合成の大きさ（音の良し悪しは確かめていない）")
    recipes = {
        "thread-extended": (cloth(50, 1, 900, 4200, 16), -43),
        "thread-loosened": (cloth(50, 2, 500, 2400, 20), -45),
        "thread-cut": (mix(cloth(90, 3, 400, 3000, 24), scaled(tone(90, [(330, 1, 18)]), 0.15)), -40),
        "blocked": (mix(cloth(110, 4, 120, 900, 30), scaled(tone(110, [(196, 1, 32)]), 0.2)), -38),
        "thread-tied": (mix(cloth(40, 5, 700, 3500, 10),
                            scaled(tone(260, [(587.3, 1, 70), (1174.7, 0.35, 40), (1762, 0.12, 25)]), 0.4)), -35),
        "cleared-stitch": (tone(280, [(784, 1, 80), (1568, 0.3, 45)]), -35),
        "cleared-finish": (tone(800, [(392, 1, 260), (587.3, 0.8, 240), (784, 0.7, 220), (1174.7, 0.3, 140)], 6), -28),
    }
    total = 0
    with tempfile.TemporaryDirectory() as directory:
        for name, (samples, target_db) in recipes.items():
            gain = 10 ** ((target_db - max_rms_db(samples)) / 20)
            pcm = array.array("h", (round(v * gain * 32767) for v in samples))
            if sys.byteorder == "big":
                pcm.byteswap()
            path = Path(directory) / f"{name}.flac"
            subprocess.run(
                ["ffmpeg", "-v", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                 "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
                 "-compression_level", "12", str(path)],
                input=pcm.tobytes(), check=True,
            )
            info = read_flac(path.read_bytes())
            size = info["bytes"] - info["padding"]
            total += size
            print(f"- {name}: {info['seconds'] * 1000:.0f}ms {size / 1000:.1f}KB（{target_db}dBFS にそろえた）")
    print(f"計 {len(recipes)}本 {total / 1000:.1f}KB（PADDING を除く）")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--levels", action="store_true")
    parser.add_argument("--candidates", action="store_true")
    parser.add_argument("--boards", type=int, default=300)
    args = parser.parse_args()
    total = report_shipped(args.levels)
    report_bandwidth(total)
    report_counts(args.boards)
    report_timing()
    if args.candidates:
        report_candidates()


if __name__ == "__main__":
    main()
