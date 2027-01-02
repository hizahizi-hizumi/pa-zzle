"""マッチ棒パズル 導入調査（音）の計測。

1. 同梱している効果音（frontend/src/**/*.flac）の本数・大きさ・長さを、ゲームごとと役割ごとにまとめる。
   アプリはタイトルでこれらすべてを読み込んでから入る（frontend/src/lib/app-launch.ts、上限 4000ms）。
   読み方と役割の分け方は、ライツアウトの lights_off_sound.py を写した。
2. 4秒で全部を読み込むのに要る下りの帯域の試算（大きさ×8÷4秒。往復・同時接続・デコードは入れない）。
3. 「数字や記号として読める形になった」ことを音で知らせると、正しい手がどれだけ絞れてしまうか。
   式の形ごとに、間違った式から1本を取って別の所へ置く動かし方を全部調べ、式全体が読める形になるもの・
   正しい手の数を比べる。2本動かす問題では、正しい手順の途中（1本目を置いた後）が読める形かも数える。
4. 既存の木・紙の音の音量（50ms 窓の最大 RMS）と明るさ（スペクトルの重心）。
   マッチ棒の軸が自由に鳴るときの高さの計算。
5. 試しの音（正弦波と種を固定した雑音）を描き、FLAC の大きさ・A 特性での音量・高い音の割合を比べる。
   製品の音ではない。周波数と減衰は置いた値で、録音から取っていない。--write で WAV を残せる。
6. 棒の頭に火を点けたとき、炎が棒と空いた所にどれだけ重なるか。認識合わせの見本の幾何
   （数字 40×78、記号の幅 32、棒の太さ 5、頭の半径 4。仮の値）で数える。

式の形・動かす本数は計測の条件で、仕様ではない。乱数は random.Random(seed) だけ。
4. と 5. の大きさは ffmpeg を使い、ほかは標準ライブラリだけで動く。

    python3 docs/パズル/導入調査/マッチ棒パズル/調査コード/matchstick_sound.py [--write <ディレクトリ>]
"""

from __future__ import annotations

import argparse
import array
import cmath
import itertools
import math
import random
import re
import shutil
import statistics
import subprocess
import sys
import tempfile
import wave
from collections import Counter, defaultdict
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[5]
SOURCE = REPOSITORY / "frontend/src"
SOUND_LOADING_LIMIT_MS = 4000
RATE = 48000

REJECTED = ("invalid", "rejected", "blocked", "refused", "given-pressed", "not-entered", "repelled")
CLEARS = {("slide-puzzle", "ring-traced"), ("slide-puzzle", "ring-closed"), ("water-sort", "rack-chime"),
          ("ice-floor-maze", "goal-passed"), ("shikaku", "lit"), ("shikaku", "housed")}
MISTAKES = ("mistake-entered", "mine-stepped", "refuted")


def role_of(owner: str, stem: str) -> str:
    if owner == "(アプリ)":
        return "アプリ"
    if stem.startswith("clear") or (owner, stem) in CLEARS:
        return "クリア"
    if any(word in stem for word in REJECTED):
        return "不成立"
    if stem in MISTAKES:
        return "ミス"
    return "操作"


def read_flac_header(path: Path) -> dict:
    data = path.read_bytes()
    if data[:4] != b"fLaC":
        raise ValueError(f"FLAC ではない: {path}")
    position, padding, info = 4, 0, {}
    while True:
        header = data[position]
        length = int.from_bytes(data[position + 1 : position + 4], "big")
        if header & 0x7F == 0:
            bits = int.from_bytes(data[position + 14 : position + 22], "big")
            info = {"seconds": (bits & 0xFFFFFFFFF) / (bits >> 44)}
        elif header & 0x7F == 1:
            padding += 4 + length
        position += 4 + length
        if header & 0x80:
            break
    return {**info, "bytes": len(data), "padding": padding}


def collect_sounds() -> list[dict]:
    rows = []
    for path in sorted(SOURCE.glob("**/*.flac")):
        parts = path.relative_to(SOURCE).parts
        owner = parts[1] if parts[0] == "games" else "(アプリ)"
        rows.append({"path": path, "owner": owner, "name": path.stem, "role": role_of(owner, path.stem),
                     **read_flac_header(path)})
    return rows


def spread(values, digits: int = 1) -> str:
    return (f"最小 {min(values):.{digits}f}・中央 {statistics.median(values):.{digits}f}・"
            f"最大 {max(values):.{digits}f}")


# ---- 1・2 ----


def report_sounds(rows: list[dict]) -> None:
    print("## 1. 同梱している効果音")
    groups = defaultdict(list)
    for row in rows:
        groups[row["owner"]].append(row)
    print("| 持ち主 | 本数 | 操作 | 不成立 | ミス | クリア | PADDING を除いた KB | 秒 |")
    print("|---|---:|---:|---:|---:|---:|---:|---:|")
    counts, sizes = [], []
    for owner, group in sorted(groups.items()):
        net = sum(r["bytes"] - r["padding"] for r in group) / 1000
        roles = Counter(r["role"] for r in group)
        print(f"| {owner} | {len(group)} | {roles['操作']} | {roles['不成立']} | {roles['ミス']} | {roles['クリア']} | "
              f"{net:.1f} | {sum(r['seconds'] for r in group):.2f} |")
        if owner != "(アプリ)":
            counts.append(len(group))
            sizes.append(net)
    total = sum(r["bytes"] for r in rows)
    print(f"合計 {len(rows)} 本・{total / 1000:.1f}KB（うち PADDING {sum(r['padding'] for r in rows) / 1000:.1f}KB）・"
          f"{sum(r['seconds'] for r in rows):.2f} 秒")
    quartiles = statistics.quantiles(sizes, n=4)
    print(f"ゲーム {len(counts)} 個。本数: {spread(counts)}。PADDING を除いた KB: {spread(sizes)}、"
          f"四分位 {quartiles[0]:.1f} / {quartiles[1]:.1f} / {quartiles[2]:.1f}")
    for role in ("操作", "不成立", "クリア"):
        group = [r for r in rows if r["role"] == role]
        print(f"- {role} {len(group)} 本: 秒 {spread([r['seconds'] for r in group], 3)}、"
              f"1本 KB {spread([(r['bytes'] - r['padding']) / 1000 for r in group])}")
    print("\n## 2. 4秒で全部を読み込むのに要る下りの帯域（試算）")
    for label, added in (("今", 0), ("+15KB", 15000), ("+25KB", 25000), ("+50KB", 50000)):
        print(f"- {label}: {(total + added) * 8 / SOUND_LOADING_LIMIT_MS:.0f}kbps（+{100 * added / total:.1f}%）")


# ---- 3 ----
# 数字のます: 0上 1左上 2右上 3中 4左下 5右下 6下。記号のますは (横の本数, 縦の本数) で、合わせて2本まで置ける。
# 見本（認識合わせのページ）と同じ扱い。

DIGIT = [119, 36, 93, 109, 46, 107, 123, 37, 127, 111]
STRICT = {mask: str(digit) for digit, mask in enumerate(DIGIT)}
LOOSE = {**STRICT, 122: "6", 47: "9", 39: "7", 18: "1"}
OPERATOR = {(1, 0): "-", (1, 1): "+", (2, 0): "="}
SIGN = {text: state for state, text in OPERATOR.items()}


def parse(text: str) -> tuple:
    return tuple(DIGIT[int(c)] if c.isdigit() else SIGN[c] for c in text)


def read_cell(cell, table=LOOSE):
    return OPERATOR.get(cell) if isinstance(cell, tuple) else table.get(cell)


def read(cells, table=LOOSE):
    signs = [read_cell(cell, table) for cell in cells]
    return None if None in signs else "".join(signs)


def is_true(text) -> bool:
    parts = text.split("=") if text else []
    if len(parts) != 2 or not all(re.fullmatch(r"\d+([+-]\d+)*", part) for part in parts):
        return False
    left, right = (sum(int(t) for t in re.findall(r"[+-]?\d+", part)) for part in parts)
    return left == right


def removed(before, after) -> int:
    """before から after にするために、ますから取る棒の数の合計。"""
    total = 0
    for a, b in zip(before, after):
        if isinstance(a, tuple):
            total += max(0, a[0] - b[0]) + max(0, a[1] - b[1])
        else:
            total += bin(a & ~b).count("1")
    return total


def sticks(cells) -> int:
    return sum(sum(c) if isinstance(c, tuple) else bin(c).count("1") for c in cells)


def lifts(cells):
    for i, c in enumerate(cells):
        if isinstance(c, tuple):
            for axis in (0, 1):
                if c[axis]:
                    yield i, axis, cells[:i] + ((c[0] - (axis == 0), c[1] - (axis == 1)),) + cells[i + 1:]
        else:
            for bit in range(7):
                if c >> bit & 1:
                    yield i, bit, cells[:i] + (c & ~(1 << bit),) + cells[i + 1:]


def drops(cells, skip):
    for i, c in enumerate(cells):
        if isinstance(c, tuple):
            if sum(c) >= 2:
                continue
            for axis in (0, 1):
                if (i, axis) != skip:
                    yield i, axis, cells[:i] + ((c[0] + (axis == 0), c[1] + (axis == 1)),) + cells[i + 1:]
        else:
            for bit in range(7):
                if not c >> bit & 1 and (i, bit) != skip:
                    yield i, bit, cells[:i] + (c | 1 << bit,) + cells[i + 1:]


def true_boards(shape: str) -> list:
    """式の形（d は数字、o は記号）で、正しい式として読める盤面を、書き方が違う数字も含めて全部出す。"""
    signs = [i for i, c in enumerate(shape) if c == "o"]
    digits = [i for i, c in enumerate(shape) if c == "d"]
    by_digit = defaultdict(list)
    for mask, digit in LOOSE.items():
        by_digit[digit].append(mask)
    found = []
    for equal in signs:
        others = [i for i in signs if i != equal]
        for marks in itertools.product("+-", repeat=len(others)):
            template = [""] * len(shape)
            template[equal] = "="
            for i, mark in zip(others, marks):
                template[i] = mark
            for values in itertools.product("0123456789", repeat=len(digits)):
                for i, value in zip(digits, values):
                    template[i] = value
                text = "".join(template)
                if is_true(text):
                    options = [[SIGN[c]] if c in SIGN else by_digit[c] for c in text]
                    found.extend((cells, text) for cells in itertools.product(*options))
    return found


def wrong_texts(shape: str, sample: int | None) -> list[str]:
    """「＝」が最後の記号にある、間違った式。sample を渡すと種を固定して抜き出す。"""
    signs = shape.count("o")
    texts = []
    rng = random.Random(f"sound-{shape}")
    if sample is None:
        pool = itertools.product(itertools.product("+-", repeat=signs - 1),
                                 itertools.product("0123456789", repeat=shape.count("d")))
    else:
        pool = ((tuple(rng.choice("+-") for _ in range(signs - 1)),
                 tuple(rng.choice("0123456789") for _ in range(shape.count("d")))) for _ in itertools.count())
    seen = set()
    for marks, values in pool:
        mark, value = iter((*marks, "=")), iter(values)
        text = "".join(next(mark) if c == "o" else next(value) for c in shape)
        if text in seen or is_true(text) or any(len(n) > 1 and n[0] == "0" for n in re.findall(r"\d+", text)):
            continue
        seen.add(text)
        texts.append(text)
        if sample is not None and len(texts) >= sample:
            break
    return texts


def measure_hints(shape: str, label: str, count: int, sample: int | None) -> None:
    boards = defaultdict(list)
    for cells, text in true_boards(shape):
        boards[sticks(cells)].append((cells, text))
    texts = wrong_texts(shape, sample)
    kept = strict_kept = 0
    moves, readable, correct = [], [], []
    op_all = [0, 0]
    op_correct = [0, 0]
    lift_right, lift_other = [0, 0], [0, 0]
    halfway = [0, 0]
    for text in texts:
        start = parse(text)
        near = [(cells, answer) for cells, answer in boards[sticks(start)] if 0 < removed(start, cells) <= count]
        if any(removed(start, cells) < count for cells, _ in near):
            continue
        if len({answer for _, answer in near}) != 1:
            continue
        kept += 1
        strict_kept += any(read(cells, STRICT) for cells, _ in near)
        goals = {cells for cells, _ in near}
        total = ok = right = 0
        right_lifts, all_lifts = set(), {}
        for i, key, held in lifts(start):
            all_lifts[i, key] = read_cell(held[i]) is not None
            for j, _, after in drops(held, (i, key)):
                total += 1
                is_readable = read(after) is not None
                ok += is_readable
                on_path = after in goals if count == 1 else any(removed(after, goal) == count - 1 for goal in goals)
                in_sign = isinstance(start[j], tuple)
                op_all[0] += in_sign
                op_all[1] += 1
                if on_path:
                    right += 1
                    right_lifts.add((i, key))
                    op_correct[0] += in_sign
                    op_correct[1] += 1
                    halfway[0] += is_readable
                    halfway[1] += 1
        moves.append(total)
        readable.append(ok)
        correct.append(right)
        for lift, is_sign in all_lifts.items():
            bucket = lift_right if lift in right_lifts else lift_other
            bucket[0] += is_sign
            bucket[1] += 1
    print(f"\n### {label}、{count}本動かす（間違った式 {len(texts)}、答えが1つの"
          f"{'もの' if count == 1 else 'もので、少ない本数では直せないもの'} {kept}、うちふつうの形の数字で書ける答え {strict_kept}）")
    print(f"- 1本目の動かし方（取る棒×置く所）: {spread(moves, 0)}")
    print(f"- そのうち、式全体が読める形になるもの: {spread(readable, 0)}（合計で {sum(readable) / sum(moves):.1%}）")
    print(f"- そのうち、正しい手: {spread(correct, 0)}（手当たり次第で当たる割合 {sum(correct) / sum(moves):.1%}）")
    print(f"- 正しい手を置いた後に式全体が読める形になっている割合: {halfway[0] / halfway[1]:.1%}")
    if count == 1:
        print(f"- 読める形の知らせだけを頼りに選ぶと、正しい手に当たる割合: {sum(correct) / sum(readable):.1%}")
    print(f"- 取った後に残ったますが読める形である割合: 正しい棒 {lift_right[0] / lift_right[1]:.1%}、"
          f"ほかの棒 {lift_other[0] / lift_other[1]:.1%}")
    print(f"- 置く所が記号のますである割合: 正しい手 {op_correct[0] / op_correct[1]:.1%}、全部の動かし方 {op_all[0] / op_all[1]:.1%}")


# ---- 4・5 ----


def decode(path: Path) -> list[float]:
    raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar",
                          str(RATE), "-"], check=True, capture_output=True).stdout
    samples = array.array("h")
    samples.frombytes(raw)
    if sys.byteorder == "big":
        samples.byteswap()
    return [value / 32768 for value in samples]


def to_db(value: float) -> float:
    return 20 * math.log10(value) if value > 0 else -math.inf


def rms50(signal: list[float]) -> float:
    window = min(RATE // 20, len(signal))
    running = best = sum(v * v for v in signal[:window])
    for index in range(window, len(signal)):
        running += signal[index] ** 2 - signal[index - window] ** 2
        best = max(best, running)
    return to_db(math.sqrt(best / window))


def fft(values):
    size = len(values)
    if size == 1:
        return values
    even, odd = fft(values[::2]), fft(values[1::2])
    turned = [cmath.exp(-2j * math.pi * k / size) * odd[k] for k in range(size // 2)]
    return [even[k] + turned[k] for k in range(size // 2)] + [even[k] - turned[k] for k in range(size // 2)]


def power_spectrum(signal: list[float], size: int = 8192) -> list[float]:
    """8192標本ずつの力のスペクトルの和。"""
    power = [0.0] * (size // 2)
    for start in range(0, len(signal), size):
        block = signal[start : start + size]
        for k, value in enumerate(fft([complex(v) for v in block + [0.0] * (size - len(block))])[: size // 2]):
            power[k] += abs(value) ** 2
    return power


def a_weight(hz: float) -> float:
    """A 特性の力の倍率（IEC 61672 の式）。耳に届きやすい高さほど大きい。"""
    if hz <= 0:
        return 0.0
    f2 = hz * hz
    gain = 12194**2 * f2 * f2 / ((f2 + 20.6**2) * math.sqrt((f2 + 107.7**2) * (f2 + 737.9**2)) * (f2 + 12194**2))
    return (gain * 10 ** (2.0 / 20)) ** 2


def tone_of(signal: list[float]) -> dict:
    power = power_spectrum(signal)
    hz = [k * RATE / 8192 for k in range(len(power))]
    total = sum(power)
    return {"centroid": sum(f * p for f, p in zip(hz, power)) / total,
            "above2k": sum(p for f, p in zip(hz, power) if f >= 2000) / total,
            "above500": sum(p for f, p in zip(hz, power) if f >= 500) / total,
            "a_shift": 10 * math.log10(sum(a_weight(f) * p for f, p in zip(hz, power)) / total)}


NEAR = {("loop-puzzle", "line-drawn"), ("loop-puzzle", "clear-step"), ("loop-puzzle", "clear-chord"),
        ("hakoiri-musume", "piece-slid"), ("bridges", "bridge-placed"), ("skyscrapers", "built"),
        ("shikaku", "furnished"), ("tsume-shogi", "piece-moved"), ("fukumenzan", "placed"),
        ("fukumenzan", "cleared-step-1"), ("fukumenzan", "cleared-chord"), ("light-up", "bulb-lit"),
        ("light-up", "clear-step"), ("tents", "tree-rustled"), ("make-24", "cleared-chord"), ("lights-off", "press")}


def report_levels(rows: list[dict]) -> None:
    print("\n## 4. 既存の音の音量と明るさ")
    for role in ("操作", "不成立", "クリア"):
        print(f"- {role} の 50ms 窓の最大 RMS: {spread([rms50(decode(r['path'])) for r in rows if r['role'] == role])}")
    shares = [(tone_of(decode(r["path"]))["above2k"], f"{r['owner']}/{r['name']}") for r in rows if r["role"] == "クリア"]
    print(f"- クリアの音の、2kHz 以上の力の割合: {spread([100 * share for share, _ in shares], 0)}（%）。多い順に "
          + "、".join(f"{name} {share:.0%}" for share, name in sorted(shares, reverse=True)[:4]))
    print("| 近い前例 | 秒 | KB | RMS50 dBFS | 重心 Hz | 500Hz 以上 |\n|---|---:|---:|---:|---:|---:|")
    for row in rows:
        if (row["owner"], row["name"]) in NEAR:
            signal = decode(row["path"])
            tone = tone_of(signal)
            print(f"| {row['owner']}/{row['name']} | {row['seconds']:.3f} | {(row['bytes'] - row['padding']) / 1000:.1f} | "
                  f"{rms50(signal):.1f} | {tone['centroid']:.0f} | {tone['above500']:.0%} |")
    print("マッチ棒の軸が自由に鳴る高さ（両端が自由な棒の曲げの1番目。ヤング率 10GPa・密度 450kg/m³ と置いた）:")
    for length, thick in ((0.048, 0.0023), (0.040, 0.0020), (0.095, 0.0035)):
        hz = 22.373 / (2 * math.pi) * math.sqrt(10e9 / 450) * thick / math.sqrt(12) / length**2
        print(f"- 長さ {length * 1000:.0f}mm・太さ {thick * 1000:.1f}mm: {hz:.0f}Hz")


def silence(seconds: float) -> list[float]:
    return [0.0] * round(RATE * seconds)


def add_tone(signal, hz, at, decay, gain, attack=0.001) -> None:
    for index in range(round(at * RATE), len(signal)):
        t = index / RATE - at
        rise = min(1.0, t / attack)
        signal[index] += gain * rise * math.exp(-t / decay) * math.sin(2 * math.pi * hz * t)


def add_noise(signal, seed, at, decay, gain, low, high, attack=0.001) -> None:
    """low〜high Hz に狭めた雑音。2次の高域通過と低域通過（RBJ の式、Q 0.707）を続けて掛ける。"""
    rng = random.Random(seed)
    values = [rng.uniform(-1, 1) for _ in range(len(signal) - round(at * RATE))]
    for hz, kind in ((low, "high"), (high, "low")):
        w = 2 * math.pi * hz / RATE
        alpha, c = math.sin(w) / 1.4142, math.cos(w)
        b0 = (1 + c) / 2 if kind == "high" else (1 - c) / 2
        b1 = -(1 + c) if kind == "high" else 1 - c
        a0, a1, a2 = 1 + alpha, -2 * c, 1 - alpha
        x1 = x2 = y1 = y2 = 0.0
        out = []
        for x in values:
            y = (b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2) / a0
            x2, x1, y2, y1 = x1, x, y1, y
            out.append(y)
        values = out
    start = round(at * RATE)
    for index, value in enumerate(values):
        t = index / RATE
        signal[start + index] += gain * min(1.0, t / attack) * math.exp(-t / decay) * value


def finish(signal: list[float], target: float) -> list[float]:
    fade = min(len(signal) // 4, RATE // 50)
    for index in range(fade):
        signal[len(signal) - fade + index] *= math.cos(index / fade * math.pi / 2) ** 2
    scale = 10 ** ((target - rms50(signal)) / 20)
    return [value * scale for value in signal]


def trial_sounds() -> dict[str, list[float]]:
    sounds = {}
    place = silence(0.07)  # 細い軸が机に置かれる。高い軸の鳴りと、机が受ける低めの鳴り。
    add_noise(place, 1, 0, 0.002, 0.5, 1500, 7000)
    for hz, decay, gain in ((1850, 0.008, 0.5), (4900, 0.003, 0.2), (620, 0.011, 0.45)):
        add_tone(place, hz, 0, decay, gain)
    sounds["置く（軸が机に当たる）"] = finish(place, -38)
    lift = silence(0.045)
    add_noise(lift, 2, 0, 0.009, 0.5, 1800, 6000, attack=0.006)
    sounds["持つ（軸が擦れる。鳴らす案だけ）"] = finish(lift, -44)
    refuse = silence(0.09)
    add_noise(refuse, 3, 0, 0.004, 0.3, 300, 1500)
    for at in (0, 0.045):
        add_tone(refuse, 430, at, 0.010, 0.5 if at == 0 else 0.35)
    sounds["持ち上がらない（机の上で小さく揺れる）"] = finish(refuse, -41)

    step = silence(0.18)
    for hz, decay, gain in ((880, 0.045, 0.6), (880 * 2.76, 0.018, 0.25), (880 * 5.4, 0.007, 0.08)):
        add_tone(step, hz, 0, decay, gain)
    sounds["クリア木: 段の1音"] = finish(step, -35)
    chord = silence(0.8)
    for index, hz in enumerate((440, 554.37, 659.26, 880)):
        add_tone(chord, hz, index * 0.012, 0.20, 0.3, attack=0.004)
        add_tone(chord, hz * 2.76, index * 0.012, 0.05, 0.06, attack=0.002)
    sounds["クリア木: 仕上げの和音"] = finish(chord, -29)

    puff = silence(0.16)  # 擦らずに、小さな火がともる「ぽっ」。
    add_noise(puff, 4, 0, 0.030, 0.35, 150, 900, attack=0.008)
    add_tone(puff, 520, 0, 0.035, 0.5, attack=0.006)
    sounds["火がともる「ぽっ」だけ"] = finish(puff, -35)

    fire = silence(0.9)  # 箱で擦って（シュッ）、燃え上がり（ボッ）、少し燃え続ける。
    add_noise(fire, 5, 0, 0.11, 0.6, 2500, 11000, attack=0.02)
    add_noise(fire, 6, 0.14, 0.16, 0.9, 200, 4500, attack=0.03)
    add_noise(fire, 7, 0.14, 0.45, 0.12, 300, 7000, attack=0.05)
    sounds["擦って燃え上がる（仕上げの強さ）"] = finish(list(fire), -29)
    sounds["擦って燃え上がる（段の強さ）"] = finish(list(fire), -35)
    dark = silence(0.9)
    add_noise(dark, 5, 0, 0.11, 0.6, 1500, 3500, attack=0.02)
    add_noise(dark, 6, 0.14, 0.16, 0.9, 200, 1500, attack=0.03)
    sounds["擦って燃え上がる（高い音を削る・段の強さ）"] = finish(dark, -35)
    return sounds


def flac_size(signal: list[float], directory: Path) -> float:
    """scripts/assets/sound_synthesis/ と同じ、圧縮 12・3つのブロックの長さのうちいちばん小さいもの。PADDING は除く。"""
    source, target = directory / "trial.wav", directory / "trial.flac"
    write_wav(source, signal)
    sizes = []
    for frame in (1152, 2304, 4608):
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(source), "-c:a", "flac",
                        "-compression_level", "12", "-frame_size", str(frame), str(target)], check=True)
        header = read_flac_header(target)
        sizes.append(header["bytes"] - header["padding"])
    return min(sizes) / 1000


def write_wav(path: Path, signal: list[float]) -> None:
    samples = array.array("h", (round(max(-1, min(1, v)) * 32767) for v in signal))
    if sys.byteorder == "big":
        samples.byteswap()
    with wave.open(str(path), "wb") as file:
        file.setparams((1, 2, RATE, 0, "NONE", ""))
        file.writeframes(samples.tobytes())


def report_trials(write: Path | None) -> None:
    print("\n## 5. 試しの音（製品の音ではない）")
    print("| 音 | 秒 | KB | KB/秒 | RMS50 dBFS | A 特性で耳に届く大きさ dB | 重心 Hz | 2kHz 以上 | 500Hz 以上 |")
    print("|---|---:|---:|---:|---:|---:|---:|---:|---:|")
    with tempfile.TemporaryDirectory() as name:
        for index, (label, signal) in enumerate(trial_sounds().items()):
            size, tone, level = flac_size(signal, Path(name)), tone_of(signal), rms50(signal)
            seconds = len(signal) / RATE
            print(f"| {label} | {seconds:.3f} | {size:.1f} | {size / seconds:.0f} | {level:.1f} | "
                  f"{level + tone['a_shift']:.1f} | {tone['centroid']:.0f} | {tone['above2k']:.0%} | {tone['above500']:.0%} |")
            if write:
                write.mkdir(parents=True, exist_ok=True)
                write_wav(write / f"{index + 1}.wav", signal)


# ---- 6 ----


def segments(text: str) -> list[dict]:
    """見本のページの segments と同じ座標。各棒は (x1, y1) が尻、(x2, y2) が頭。"""
    W, H, GAP, OW, PAD, IN = 40, 78, 15, 32, 14, 4
    T, M, B = PAD, PAD + H / 2, PAD + H
    x, out = PAD, []
    for c in text:
        if c.isdigit():
            R = x + W
            lines = [(x + IN, T, R - IN, T), (x, M - IN, x, T + IN), (R, M - IN, R, T + IN), (x + IN, M, R - IN, M),
                     (x, B - IN, x, M + IN), (R, B - IN, R, M + IN), (x + IN, B, R - IN, B)]
            out += [{"on": DIGIT[int(c)] >> key & 1, "line": line, "vertical": key in (1, 2, 4, 5)}
                    for key, line in enumerate(lines)]
            x += W + GAP
        else:
            rows = [M - 8, M + 8] if c == "=" else [M]
            out += [{"on": 1, "line": (x, y, x + OW, y), "vertical": False} for y in rows]
            if c == "+":
                out.append({"on": 1, "line": (x + OW / 2, M + OW / 2, x + OW / 2, M - OW / 2), "vertical": True})
            x += OW + GAP
    return out


def points(line, width: float = 5) -> set:
    x1, y1, x2, y2 = line
    half = width / 2
    return {(x, y) for x in range(math.floor(min(x1, x2) - half), math.ceil(max(x1, x2) + half) + 1)
            for y in range(math.floor(min(y1, y2) - half), math.ceil(max(y1, y2) + half) + 1)
            if (min(x1, x2) <= x <= max(x1, x2) and abs(y - y1) <= half if y1 == y2
                else min(y1, y2) <= y <= max(y1, y2) and abs(x - x1) <= half)}


def flame(line, height: float) -> set:
    """頭から真上へ伸びる炎。幅は高さの 0.45 倍で、下から 3 割の所がいちばん太いしずく形。"""
    _, _, hx, hy = line
    found = set()
    for step in range(round(height) + 1):
        part = step / height
        half = 0.225 * height * (math.sqrt(part / 0.3) if part < 0.3 else math.sqrt(max(0, 1 - part) / 0.7))
        for x in range(math.ceil(hx - half), math.floor(hx + half) + 1):
            found.add((x, round(hy) - step))
    return found


def report_flames() -> None:
    print("\n## 6. 炎が式に重なる量（見本の幾何。1けたどうしの正しい足し算・引き算 全部）")
    texts = [f"{a}{o}{b}={c}" for a in range(10) for o in "+-" for b in range(10) for c in range(10)
             if is_true(f"{a}{o}{b}={c}")]
    print(f"式 {len(texts)}。縦の1本分の長さは 31")
    print("| 炎の高さ | 棒の面積のうち炎が重なる割合 | 棒の無い縦の所のうち、炎が長さの半分以上に立つ割合 | そういう所が1つ以上ある式 |")
    print("|---:|---:|---:|---:|")
    for height in (8, 12, 16, 20, 24, 31):
        stick_area = covered = empty = filled = affected = 0
        for text in texts:
            lines = segments(text)
            burning = set().union(*(flame(s["line"], height) for s in lines if s["on"]))
            hit = 0
            for segment in lines:
                area = points(segment["line"])
                if segment["on"]:
                    stick_area += len(area)
                    covered += len(area & burning)
                elif segment["vertical"]:
                    x, y1, _, y2 = segment["line"]
                    tall = sum((round(x), y) in burning for y in range(math.ceil(y2), math.floor(y1) + 1))
                    empty += 1
                    hit += tall >= (y1 - y2) / 2
            filled += hit
            affected += hit > 0
        print(f"| {height} | {covered / stick_area:.1%} | {filled / empty:.1%} | {affected / len(texts):.1%} |")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", type=Path)
    arguments = parser.parse_args()
    rows = collect_sounds()
    report_sounds(rows)
    print("\n## 3. 「読める形になった」ことを音で知らせたときに伝わること")
    measure_hints("dodod", "1けた□1けた＝1けた", 1, None)
    measure_hints("dodod", "1けた□1けた＝1けた", 2, None)
    measure_hints("dododod", "1けたが4つ（足し引き2回）", 1, 400)
    measure_hints("ddododd", "2けた□1けた＝2けた", 1, 400)
    if shutil.which("ffmpeg"):
        report_levels(rows)
        report_trials(arguments.write)
    else:
        print("\n## 4・5. ffmpeg が無いので飛ばした")
    report_flames()


if __name__ == "__main__":
    main()
