"""ナンバースネーク（Hidato）の音の観点の計測。乱数は seed を固定する。標準ライブラリだけで動く。

1. 既存の効果音: frontend/src/**/*.flac の本数・大きさ・長さ・音の大きさ（ゲームごと、役割ごと）
2. 鳴る回数: 斜めを含めて隣り合う道で全マスを埋めた盤で、数字を置く回数と、置いた瞬間に引かれる線の本数（0・1・2）
3. 素材の候補: 簡単な合成（減衰する正弦波と雑音）を作り、既存の「中心の操作の音」と、高さ・音らしさ・大きさを比べる
4. 続けて鳴らす: なぞりとクリアを模して同じ音を一定の間隔で重ね、1回だけ鳴らしたときからの大きさの増え方を測る

FLAC の復号と大きさの計り方は、魔方陣の調査コード magic_square_sound.py の関数を読み込んで使う。
素材の候補の FLAC の大きさだけ ffmpeg を使う（無ければ飛ばす）。

    python3 <ルート>/docs/パズル/導入調査/Hidato/調査コード/number_snake_sound.py
"""

from __future__ import annotations

import cmath
import importlib.util
import math
import random
import shutil
import statistics
import subprocess
import sys
import tempfile
import wave
from array import array
from concurrent.futures import ProcessPoolExecutor
from fnmatch import fnmatch
from pathlib import Path

ROOT = Path(__file__).resolve().parents[5]
SOURCE = ROOT / "frontend/src"
SAMPLE_RATE = 48_000
SEED = 20261223
WORKERS = 2

# 魔方陣の調査コードの隣に __pycache__ を作らない。
sys.dont_write_bytecode = True
_spec = importlib.util.spec_from_file_location(
    "magic_square_sound", ROOT / "docs/パズル/導入調査/魔方陣/調査コード/magic_square_sound.py"
)
ms = importlib.util.module_from_spec(_spec)
sys.modules["magic_square_sound"] = ms
_spec.loader.exec_module(ms)

# 役割は各ゲームの use-<game>-sound-effects.ts の使い方から分けた。上から順に最初に合ったものを使う。
ROLES = [
    ("(app)", "*", "アプリ"),
    ("nanpure", "mistake-entered", "ミス"),
    ("minesweeper", "mine-stepped", "ミス"),
    ("tsume-shogi", "refuted", "ミス"),
    ("parking-jam", "blocked", "ミス"),
    ("*", "blocked", "不成立"),
    ("*", "invalid", "不成立"),
    ("*", "*rejected", "不成立"),
    ("*", "cleared-chord", "クリアの仕上げ"),
    ("*", "cleared-end", "クリアの仕上げ"),
    ("*", "cleared-finish", "クリアの仕上げ"),
    ("*", "cleared-thud", "クリアの仕上げ"),
    ("*", "cleared-resonance", "クリアの仕上げ"),
    ("*", "clear-chord", "クリアの仕上げ"),
    ("*", "clear-finish", "クリアの仕上げ"),
    ("*", "rack-chime", "クリアの仕上げ"),
    ("*", "cleared", "クリアの仕上げ"),
    ("*", "clear*", "クリアの段など"),
    ("*", "*", "操作の成立"),
]
# ゲームごとの、いちばん中心になる操作の音。素材の候補と比べる相手。
CENTRAL = [
    ("nanpure", "digit-entered"), ("takuzu", "tile-a-placed"), ("fukumenzan", "placed"), ("magic-square", "placed"),
    ("light-up", "bulb-lit"), ("minesweeper", "flag-placed"), ("reflection", "piece-placed"), ("bridges", "bridge-placed"),
    ("hitofude-puzzle", "path-extended"), ("slide-puzzle", "slid"), ("hakoiri-musume", "piece-slid"),
    ("solitaire", "card-placed"), ("tsume-shogi", "piece-moved"), ("water-sort", "pour-drop-1"), ("ice-floor-maze", "slid"),
]


# ---------- 1. 既存の効果音 ----------


def measure_file(path: Path) -> dict:
    data = path.read_bytes()
    audio = ms.decode_flac(data)
    signal = ms.to_float(audio)
    game, name = ms.game_of(path, SOURCE), path.stem
    role = next(role for g, n, role in ROLES if fnmatch(game, g) and fnmatch(name, n))
    row = {
        "game": game, "name": name, "role": role, "bytes": len(data), "net": len(data) - audio.padding_bytes,
        "seconds": audio.total_samples / audio.sample_rate, "rate": audio.sample_rate,
        "rms50": ms.rms50_db(signal, audio.sample_rate), "lufs": ms.momentary_lufs(signal, audio.sample_rate),
    }
    if (game, name) in CENTRAL:
        row["signal"] = signal
        row.update(spectrum(signal, audio.sample_rate))
    return row


def median_range(values: list[float], digits: int) -> str:
    return f"{min(values):.{digits}f}〜{max(values):.{digits}f}（中央 {statistics.median(values):.{digits}f}）"


def print_existing(rows: list[dict]) -> None:
    print("## 1. 既存の効果音\n\n| ゲーム | 本数 | 合計(バイト) | PADDING を外した合計(バイト) | うちクリア |\n|---|---:|---:|---:|---:|")
    totals = []
    for game in sorted({row["game"] for row in rows}):
        items = [row for row in rows if row["game"] == game]
        net = sum(row["net"] for row in items)
        clear = sum(row["net"] for row in items if row["role"].startswith("クリア"))
        print(f"| {game} | {len(items)} | {sum(r['bytes'] for r in items)} | {net} | {clear} |")
        if game != "(app)":
            totals.append((len(items), sum(r["bytes"] for r in items), net))
    print(f"\n- ゲーム {len(totals)} 本分。本数 {median_range([t[0] for t in totals], 1)}")
    print(f"- 合計 {median_range([t[1] for t in totals], 0)}、PADDING を外して {median_range([t[2] for t in totals], 0)}")
    raw, net = sum(r["bytes"] for r in rows), sum(r["net"] for r in rows)
    print(f"- 全体 {len(rows)} 本 {raw} バイト、PADDING を外すと {net} バイト（PADDING {(raw - net) / raw:.1%}）")
    for label, size in (("今", raw), ("今+25KiB", raw + 25 * 1024), ("PADDING なし", net), ("PADDING なし+25KiB", net + 25 * 1024)):
        print(f"- 4秒で読み終えるのに要る帯域（割り算だけ） {label}: {size * 8 / 4 / 1000:.0f} kbps")
    print("\n| 役割 | 本数 | バイト(PADDING なし) | 長さ(s) | RMS50(dBFS) | LUFS |\n|---|---:|---|---|---|---|")
    for role in ("操作の成立", "不成立", "ミス", "クリアの段など", "クリアの仕上げ"):
        items = [r for r in rows if r["role"] == role]
        print(f"| {role} | {len(items)} | {median_range([r['net'] for r in items], 0)} | {median_range([r['seconds'] for r in items], 3)} | "
              f"{median_range([r['rms50'] for r in items], 1)} | {median_range([r['lufs'] for r in items], 1)} |")


# ---------- 2. 鳴る回数 ----------


def neighbors(cell: int, rows: int, cols: int) -> list[int]:
    r, c = divmod(cell, cols)
    return [
        nr * cols + nc
        for nr in range(max(0, r - 1), min(rows, r + 2))
        for nc in range(max(0, c - 1), min(cols, c + 2))
        if (nr, nc) != (r, c)
    ]


def random_path(rows: int, cols: int, rng: random.Random) -> list[int]:
    """蛇行の道から始め、端のつなぎ替え（backbite）を繰り返して崩した、全マスを通る道。"""
    path = [r * cols + (c if r % 2 == 0 else cols - 1 - c) for r in range(rows) for c in range(cols)]
    for _ in range(20 * len(path)):
        if rng.random() < 0.5:
            path.reverse()
        index = path.index(rng.choice(neighbors(path[0], rows, cols)))
        if index > 1:
            path[:index] = path[:index][::-1]
    return path


def count_lines(count: int, given: set[int], order: str, rng: random.Random) -> list[int]:
    """数字を1つ置くたびに、その瞬間に引かれる線の本数（前後の数字のうち、もう盤にあるものの数）を返す。

    正しい位置に置くので、前後の数字が盤にあれば必ず隣り合い、線が引かれる。
    - 端から: 見えている数字の隣から、道の端を1つずつ伸ばす。どの端を伸ばすかは毎回くじ
    - ばらばら: 残りの数字をくじの順に置く。離れた所へ先に置く場合の上の限り
    """
    placed, waiting = set(given), set(range(1, count + 1)) - given
    lines = []
    while waiting:
        ready = [n for n in sorted(waiting) if order == "ばらばら" or n - 1 in placed or n + 1 in placed]
        number = rng.choice(ready)
        lines.append((number - 1 in placed) + (number + 1 in placed))
        placed.add(number)
        waiting.remove(number)
    return lines


def count_condition(condition: tuple[int, int, float]) -> str:
    rows, cols, ratio = condition
    rng = random.Random(f"{SEED}-{condition}")
    count = rows * cols
    result: dict[str, list[list[int]]] = {"端から": [], "ばらばら": []}
    gaps, longest = [], []
    for _ in range(200):
        path = random_path(rows, cols, rng)
        assert sorted(path) == list(range(count))
        assert all(b in neighbors(a, rows, cols) for a, b in zip(path, path[1:]))
        # 見えている数字の位置は道の形によらない（道は隣り合いの確かめのためだけに作る）。
        given = {1, count} | set(rng.sample(range(2, count), max(0, round(count * ratio) - 2)))
        runs = [b - a - 1 for a, b in zip(sorted(given), sorted(given)[1:]) if b - a > 1]
        gaps.append(len(runs))
        longest.append(max(runs))
        for order in result:
            result[order].append(count_lines(count, given, order, rng))
    cells = [f"{rows}×{cols}", f"{ratio:.0%}", f"{count - round(count * ratio)}", f"{statistics.median(gaps):.0f}", f"{statistics.median(longest):.0f}"]
    for lines in result.values():
        flat = [value for one in lines for value in one]
        cells.append(" / ".join(f"{flat.count(k) / len(flat):.0%}" for k in (0, 1, 2)))
    return "| " + " | ".join(cells) + " |"


# ---------- 3. 素材の候補 ----------


def fft(values: list[complex]) -> list[complex]:
    n = len(values)
    if n == 1:
        return values
    even, odd = fft(values[0::2]), fft(values[1::2])
    half = [cmath.exp(-2j * math.pi * k / n) * odd[k] for k in range(n // 2)]
    return [even[k] + half[k] for k in range(n // 2)] + [even[k] - half[k] for k in range(n // 2)]


def spectrum(signal: list[float], rate: int) -> dict:
    """いちばん強い所から前後 4096 標本の、重心と、強い高さ、音らしさ（強い3つの山に集まる力の割合）。"""
    size = 4096
    peak = max(range(len(signal)), key=lambda i: abs(signal[i]))
    start = max(0, min(peak - 240, len(signal) - size))
    frame = signal[start : start + size]
    frame += [0.0] * (size - len(frame))
    power = [abs(v) ** 2 for v in fft([complex(v) for v in frame])[: size // 2]]
    step = rate / size
    total = sum(power[2:])
    rest, share = power[:], 0.0
    for _ in range(3):
        top = max(range(2, len(rest)), key=lambda i: rest[i])
        for i in range(max(2, top - 4), min(len(rest), top + 5)):
            share += rest[i]
            rest[i] = 0.0
    top = max(range(2, len(power)), key=lambda i: power[i])
    return {"centroid": sum(i * step * p for i, p in enumerate(power) if i > 1) / total, "top": top * step, "tonal": share / total}


def bandpass(signal: list[float], hz: float, q: float) -> list[float]:
    omega = 2 * math.pi * hz / SAMPLE_RATE
    alpha = math.sin(omega) / (2 * q)
    return ms.biquad(signal, [alpha, 0.0, -alpha], [1 + alpha, -2 * math.cos(omega), 1 - alpha])


def synth(seconds: float, tones: list[tuple[float, float, float]], noises: list[tuple[float, float, float, float]], rms50: float) -> list[float]:
    """tones: (Hz, dB, 減衰ms)、noises: (中心Hz, Q, dB, 減衰ms)。立ち上がりは 1ms、終わりの 5ms で消す。大きさは rms50 にそろえる。"""
    rng = random.Random(SEED)
    count = int(seconds * SAMPLE_RATE)
    out = [0.0] * count
    for hz, db, decay in tones:
        gain = 10 ** (db / 20)
        for i in range(count):
            t = i / SAMPLE_RATE
            out[i] += gain * math.sin(2 * math.pi * hz * t) * math.exp(-t * 1000 / decay)
    for hz, q, db, decay in noises:
        shaped = bandpass([rng.gauss(0, 1) for _ in range(count)], hz, q)
        scale = 10 ** (db / 20) / math.sqrt(sum(v * v for v in shaped) / count)
        for i in range(count):
            out[i] += scale * shaped[i] * math.exp(-i / SAMPLE_RATE * 1000 / decay)
    for i in range(count):
        out[i] *= min(1.0, i / 48, (count - 1 - i) / 240)
    gain = 10 ** ((rms50 - ms.rms50_db(out, SAMPLE_RATE)) / 20)
    return [v * gain for v in out]


# 高さと減衰は、素材の姿から仮に置いた値で、実物の測定ではない。
CANDIDATES = {
    "竹の節（空洞の短い鳴り＋乾いた当たり）": lambda: synth(0.065, [(1150, 0, 11), (2900, -9, 6)], [(4200, 0.9, -12, 3)], -37),
    "陶の玉（高く詰まった鳴り）": lambda: synth(0.065, [(3100, 0, 8), (5250, -5, 5), (7900, -11, 3)], [(6500, 1.0, -14, 2)], -37),
    "金属の鎖（高く残る鳴り）": lambda: synth(0.065, [(4300, 0, 22), (6700, -3, 18), (9100, -7, 14)], [(8000, 1.0, -12, 4)], -37),
    "うろこの擦れ（音の高さの無い擦れ）": lambda: synth(0.065, [], [(6000, 0.8, 0, 20)], -37),
}


def flac_bytes(signal: list[float]) -> int | None:
    if not shutil.which("ffmpeg"):
        return None
    with tempfile.TemporaryDirectory() as work:
        source, target = Path(work) / "a.wav", Path(work) / "a.flac"
        with wave.open(str(source), "wb") as out:
            out.setnchannels(1)
            out.setsampwidth(2)
            out.setframerate(SAMPLE_RATE)
            out.writeframes(array("h", [round(v * 32767) for v in signal]).tobytes())
        subprocess.run(["ffmpeg", "-v", "error", "-i", source, "-compression_level", "12", "-bitexact", target], check=True)
        data = target.read_bytes()
        return len(data) - ms.decode_flac(data).padding_bytes


# ---------- 4. 続けて鳴らす ----------


def repeated(signal: list[float], interval_ms: float, times: int) -> list[float]:
    step = round(interval_ms / 1000 * SAMPLE_RATE)
    out = [0.0] * (step * (times - 1) + len(signal))
    for k in range(times):
        for i, v in enumerate(signal):
            out[k * step + i] += v
    return out


def main() -> None:
    paths = sorted(SOURCE.glob("**/*.flac"))
    ratios = (0.25, 0.4, 0.55)
    conditions = [(r, c, ratio) for r, c in ((5, 5), (6, 6), (7, 7), (8, 8), (9, 7), (10, 10)) for ratio in ratios]
    with ProcessPoolExecutor(WORKERS) as pool:
        rows = list(pool.map(measure_file, paths, chunksize=8))
        counts = list(pool.map(count_condition, conditions))
    print_existing(rows)

    print(f"\n## 2. 鳴る回数（各条件 200 盤、seed {SEED}。見えている数字はくじで選び、答えが1つかは見ていない）\n")
    print("| 盤 | 見えている数字 | 置く回数 | 途切れの数（両側がつながる回数） | いちばん長い途切れ | 線 0/1/2 本（端から） | 線 0/1/2 本（ばらばら） |")
    print("|---|---:|---:|---:|---:|---|---|")
    print("\n".join(counts))

    candidates = {name: make() for name, make in CANDIDATES.items()}
    central = {(r["game"], r["name"]): r for r in rows if "signal" in r}
    print("\n## 3. 中心の操作の音と、素材の候補\n\n| 音 | 重心(Hz) | いちばん強い高さ(Hz) | 音らしさ | 長さ(s) | LUFS | バイト |\n|---|---:|---:|---:|---:|---:|---:|")
    for key in CENTRAL:
        r = central[key]
        print(f"| {'/'.join(key)} | {r['centroid']:.0f} | {r['top']:.0f} | {r['tonal']:.0%} | {r['seconds']:.3f} | {r['lufs']:.1f} | {r['net']} |")
    for name, signal in candidates.items():
        s = spectrum(signal, SAMPLE_RATE)
        print(f"| 候補: {name} | {s['centroid']:.0f} | {s['top']:.0f} | {s['tonal']:.0%} | {len(signal) / SAMPLE_RATE:.3f} | "
              f"{ms.momentary_lufs(signal, SAMPLE_RATE):.1f} | {flac_bytes(signal)} |")

    intervals = (40, 60, 90, 120, 180, 250)
    print("\n## 4. 同じ音を16回続けたときの LUFS（400ms 窓）の、1回だけのときからの増え方(dB)\n")
    print("| 音 | " + " | ".join(f"{i}ms" for i in intervals) + " |\n|---|" + "---:|" * len(intervals))
    sources = {"/".join(k): central[k]["signal"] for k in (("nanpure", "digit-entered"), ("hitofude-puzzle", "path-extended"))}
    for name, signal in {**sources, **{f"候補: {k}": v for k, v in candidates.items()}}.items():
        base = ms.momentary_lufs(signal, SAMPLE_RATE)
        cells = [f"{ms.momentary_lufs(repeated(signal, i, 16), SAMPLE_RATE) - base:+.1f}" for i in intervals]
        print(f"| {name} | " + " | ".join(cells) + " |")


if __name__ == "__main__":
    main()
