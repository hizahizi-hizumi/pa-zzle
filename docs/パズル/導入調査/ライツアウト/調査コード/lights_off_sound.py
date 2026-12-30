"""ライツアウト 導入調査（音）の計測。

1. 同梱している効果音（frontend/src/**/*.flac）の本数・大きさ・長さ・形式を、ゲームごとと役割ごとにまとめる。
   アプリはタイトルでこれらすべてを読み込んでから入る（frontend/src/lib/app-launch.ts、上限 4000ms）。
   読み方と役割の分け方は、美術館の light_up_sound.py を写した。
2. 4秒で全部を読み込むのに要る下りの帯域の試算（大きさ×8÷4秒。往復・同時接続・デコードは入れない）。
3. 押したときに「消えた数」「点いた数」で音を変えると、押すべきマスかどうかがどれだけ伝わるか。
   乱数で選んだ k マスを押した明かりを問題にし、いちばん少ない組を乱数の順に押し進める。途中の盤面ごとに、
   全マスを「押すと最少の残りが1減るマス（正しい）」とそれ以外に分け、消えた数−点いた数の差などを比べる。
   いちばん多く明かりが減るマスを押し続ける解き方（音に釣られる人の模型）で消し切れる割合も数える。
4. 1問で押す回数（鳴る回数）。いちばん少ない押し方と、光を下へ追う手順（上の段の直しを含む）を数える。
   手順は、1回目に追った後、上の段の正しい直し方を知っていて、それを押してもう一度追うとした。
5. --levels: ffmpeg で PCM に戻し、50ms 窓の最大 RMS と、スペクトルの重心（音の明るさの目安）を測る。
   続けて押したときに大きくなる量は、同じ音を 80・120・200ms の間隔で5回重ねて測る（音量の揺らぎと
   出力の圧縮は入れない）。ffmpeg が無ければ飛ばす。

盤の大きさと k は計測の条件で、仕様ではない。乱数は random.Random(seed) だけ。5. のほかは標準ライブラリだけで動く。

    python3 docs/パズル/導入調査/ライツアウト/調査コード/lights_off_sound.py [--levels] [--boards 200]
"""

from __future__ import annotations

import argparse
import array
import cmath
import math
import random
import shutil
import statistics
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[5]
SOURCE = REPOSITORY / "frontend/src"
SOUND_LOADING_LIMIT_MS = 4000
RATE = 48000

REJECTED = ("invalid", "rejected", "blocked", "refused", "given-pressed", "not-entered")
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


# ---- 1・2 ----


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
            rate = bits >> 44
            info = {
                "rate": rate,
                "channels": ((bits >> 41) & 7) + 1,
                "bits": ((bits >> 36) & 31) + 1,
                "seconds": (bits & 0xFFFFFFFFF) / rate,
            }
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


def spread(values: list[float], digits: int = 1) -> str:
    return (f"最小 {min(values):.{digits}f}・中央 {statistics.median(values):.{digits}f}・"
            f"最大 {max(values):.{digits}f}")


def report_sounds(rows: list[dict]) -> None:
    print("## 1. 同梱している効果音")
    print("形式（Hz, ch, bit）:", dict(Counter((r["rate"], r["channels"], r["bits"]) for r in rows)))
    groups = defaultdict(list)
    for row in rows:
        groups[row["owner"]].append(row)
    print("| 持ち主 | 本数 | 操作 | 不成立 | ミス | クリア | KB | PADDING を除いた KB | 秒 |")
    print("|---|---:|---:|---:|---:|---:|---:|---:|---:|")
    counts, sizes = [], []
    for owner, group in sorted(groups.items()):
        size = sum(r["bytes"] for r in group) / 1000
        net = sum(r["bytes"] - r["padding"] for r in group) / 1000
        roles = Counter(r["role"] for r in group)
        print(f"| {owner} | {len(group)} | {roles['操作']} | {roles['不成立']} | {roles['ミス']} | {roles['クリア']} | "
              f"{size:.1f} | {net:.1f} | {sum(r['seconds'] for r in group):.2f} |")
        if owner != "(アプリ)":
            counts.append(len(group))
            sizes.append(net)
    total = sum(r["bytes"] for r in rows)
    padding = sum(r["padding"] for r in rows)
    print(f"合計 {len(rows)} 本・{total / 1000:.1f}KB・PADDING {padding / 1000:.1f}KB・"
          f"{sum(r['seconds'] for r in rows):.2f} 秒")
    print(f"ゲーム {len(counts)} 個。本数: {spread(counts)}。PADDING を除いた KB: {spread(sizes)}")
    quartiles = statistics.quantiles(sizes, n=4)
    print(f"PADDING を除いた KB の四分位: {quartiles[0]:.1f} / {quartiles[1]:.1f} / {quartiles[2]:.1f}")
    for role in ("操作", "不成立", "ミス", "クリア"):
        group = [r for r in rows if r["role"] == role]
        print(f"- {role} {len(group)} 本: 秒 {spread([r['seconds'] for r in group], 3)}、"
              f"1本 KB {spread([(r['bytes'] - r['padding']) / 1000 for r in group])}、"
              f"1秒あたり KB 中央 {statistics.median((r['bytes'] - r['padding']) / 1000 / r['seconds'] for r in group):.1f}")
    print("\n## 2. 4秒で全部を読み込むのに要る下りの帯域（試算）")
    for label, added in (("今", 0), ("+15KB", 15000), ("+25KB", 25000), ("+30KB", 30000),
                         ("+ゲームの最大", max(sizes) * 1000)):
        needed = (total + added) * 8 / SOUND_LOADING_LIMIT_MS
        print(f"- {label}: {needed:.0f}kbps（+{100 * added / total:.1f}%）")


# ---- 3・4 ----


class Board:
    def __init__(self, size: int):
        self.size = size
        self.cells = size * size
        self.masks = []
        for index in range(self.cells):
            row, column = divmod(index, size)
            mask = 1 << index
            for r, c in ((row - 1, column), (row + 1, column), (row, column - 1), (row, column + 1)):
                if 0 <= r < size and 0 <= c < size:
                    mask |= 1 << (r * size + c)
            self.masks.append(mask)
        self.quiet = self.find_quiet_patterns()

    def press(self, lights: int, presses: int) -> int:
        for index in range(self.cells):
            if presses >> index & 1:
                lights ^= self.masks[index]
        return lights

    def chase(self, lights: int) -> tuple[int, int]:
        """点いている明かりのすぐ下を上の段から押す。残った明かりと押した組を返す。"""
        presses = 0
        for index in range(self.cells - self.size):
            if lights >> index & 1:
                presses |= 1 << (index + self.size)
                lights ^= self.masks[index + self.size]
        return lights, presses

    def find_quiet_patterns(self) -> list[int]:
        """押しても明かりが変わらない組（何も押さない組を含む）。上の段で残りが決まるので上の段を全部試す。"""
        found = []
        for top in range(1 << self.size):
            rest, presses = self.chase(self.press(0, top))
            if rest == 0:
                found.append(top ^ presses)
        return found

    def fewest(self, solution: int) -> tuple[int, list[int]]:
        options = [solution ^ quiet for quiet in self.quiet]
        best = min(bin(option).count("1") for option in options)
        return best, [option for option in options if bin(option).count("1") == best]

    def change(self, lights: int, index: int) -> tuple[int, int]:
        mask = self.masks[index]
        off = bin(lights & mask).count("1")
        return off, bin(mask).count("1") - off

    def chase_press_count(self, lights: int) -> int:
        rest, presses = self.chase(lights)
        total = bin(presses).count("1")
        if rest == 0:
            return total
        for top in sorted(range(1 << self.size), key=lambda value: bin(value).count("1")):
            left, more = self.chase(self.press(rest, top))
            if left == 0:
                return total + bin(top).count("1") + bin(more).count("1")
        raise ValueError("消せない盤面")


def measure_changes(size: int, press_counts: tuple[int, ...], boards: int) -> None:
    board = Board(size)
    wins = ties = pairs = 0
    correct_total = correct_worse = correct_flat = 0
    own = {True: [0, 0], False: [0, 0]}
    top_is_correct = states = 0
    greedy_solved = greedy_first = trials = 0
    fewest_counts, chase_counts = [], []
    combos: Counter = Counter()
    for count in press_counts:
        for seed in range(boards):
            rng = random.Random(f"{size}-{count}-{seed}")
            made = sum(1 << cell for cell in rng.sample(range(board.cells), count))
            lights = board.press(0, made)
            if lights == 0:
                continue
            best, options = board.fewest(made)
            fewest_counts.append(best)
            chase_counts.append(board.chase_press_count(lights))
            trials += 1

            greedy, steps = lights, 0
            while greedy:
                nets = [off - on for off, on in (board.change(greedy, i) for i in range(board.cells))]
                top = max(nets)
                if top <= 0:
                    break
                greedy ^= board.masks[nets.index(top)]
                steps += 1
            greedy_solved += greedy == 0
            greedy_first += greedy == 0 and steps == best

            solution = rng.choice(options)
            order = [i for i in range(board.cells) if solution >> i & 1]
            rng.shuffle(order)
            remaining, current = solution, lights
            for pressed in order:
                _, now = board.fewest(remaining)
                right = {i for option in now for i in range(board.cells) if option >> i & 1}
                changes = [board.change(current, i) for i in range(board.cells)]
                nets = [off - on for off, on in changes]
                good = [nets[i] for i in right]
                bad = [nets[i] for i in range(board.cells) if i not in right]
                for value in good:
                    correct_total += 1
                    correct_worse += value < 0
                    correct_flat += value == 0
                    for other in bad:
                        pairs += 1
                        wins += value > other
                        ties += value == other
                for i in range(board.cells):
                    own[i in right][0] += current >> i & 1
                    own[i in right][1] += 1
                states += 1
                tops = [i for i in range(board.cells) if nets[i] == max(nets)]
                top_is_correct += sum(i in right for i in tops) / len(tops)
                combos[changes[pressed]] += 1
                current ^= board.masks[pressed]
                remaining ^= 1 << pressed
            assert current == 0
    print(f"\n### {size}×{size}（作るときに押す数 {press_counts}、{trials}問、途中の盤面 {states}）")
    print(f"- 消えた数−点いた数が、正しいマスのほうが大きい割合（同じ値は半分）: {(wins + ties / 2) / pairs:.3f}")
    print(f"- 正しいマスのうち、押すと明かりが増える {correct_worse / correct_total:.1%}、同じ {correct_flat / correct_total:.1%}")
    print(f"- いちばん明かりが減るマスが正しい割合 {top_is_correct / states:.1%}（全マスのうち正しいマスの割合 "
          f"{own[True][1] / (own[True][1] + own[False][1]):.1%}）")
    print(f"- 押すマス自身が点いている割合: 正しいマス {own[True][0] / own[True][1]:.1%}、ほかのマス {own[False][0] / own[False][1]:.1%}")
    print(f"- 明かりが減るマスだけを押し続けて消し切れる {greedy_solved / trials:.1%}（最少で {greedy_first / trials:.1%}）")
    print(f"- 押す回数: 最少 {spread(fewest_counts, 0)}、光を下へ追う手順 {spread(chase_counts, 0)}")
    total = sum(combos.values())
    mixed = sum(value for (off, on), value in combos.items() if off and on)
    print(f"- 最少の組を押すとき、消える明かりと点く明かりが両方ある {mixed / total:.1%}。"
          f"（消えた数, 点いた数）の多い順: "
          + "、".join(f"{key} {value / total:.0%}" for key, value in combos.most_common(6))
          + f"、種類 {len(combos)}")


# ---- 5 ----


def decode(path: Path) -> list[float]:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(RATE), "-"],
                         check=True, capture_output=True).stdout
    samples = array.array("h")
    samples.frombytes(raw)
    if sys.byteorder == "big":
        samples.byteswap()
    return [value / 32768 for value in samples]


def to_db(value: float) -> float:
    return 20 * math.log10(value) if value > 0 else -math.inf


def rms50(signal: list[float]) -> float:
    window = RATE // 20
    padded = signal + [0.0] * max(0, window - len(signal))
    running = best = sum(v * v for v in padded[:window])
    for index in range(window, len(padded)):
        running += padded[index] ** 2 - padded[index - window] ** 2
        best = max(best, running)
    return to_db(math.sqrt(best / window))


def fft(values: list[complex]) -> list[complex]:
    size = len(values)
    if size == 1:
        return values
    even, odd = fft(values[::2]), fft(values[1::2])
    turned = [cmath.exp(-2j * math.pi * k / size) * odd[k] for k in range(size // 2)]
    return [even[k] + turned[k] for k in range(size // 2)] + [even[k] - turned[k] for k in range(size // 2)]


def centroid(signal: list[float]) -> float:
    size = 8192
    spectrum = fft([complex(v) for v in (signal[:size] + [0.0] * max(0, size - len(signal)))])
    power = [abs(value) ** 2 for value in spectrum[: size // 2]]
    return sum(k * RATE / size * p for k, p in enumerate(power)) / sum(power)


def overlap(signal: list[float], interval_ms: int, times: int = 5) -> list[float]:
    step = RATE * interval_ms // 1000
    mixed = [0.0] * (len(signal) + step * (times - 1))
    for index in range(times):
        for offset, value in enumerate(signal):
            mixed[index * step + offset] += value
    return mixed


NEAR = {("light-up", "bulb-lit"), ("light-up", "emptied"), ("light-up", "mark-placed"), ("light-up", "clear-step"),
        ("light-up", "clear-chord"), ("takuzu", "tile-a-placed"), ("takuzu", "tile-b-placed"), ("takuzu", "emptied"),
        ("minesweeper", "flag-placed"), ("minesweeper", "flag-removed"), ("reflection", "piece-placed"),
        ("shikaku", "lit"), ("slide-puzzle", "slid"), ("skyscrapers", "built")}


def report_levels(rows: list[dict]) -> None:
    if shutil.which("ffmpeg") is None:
        print("\n## 5. ffmpeg が無いので飛ばした")
        return
    print("\n## 5. 音量と明るさ（50ms 窓の最大 RMS dBFS、スペクトルの重心 Hz）")
    for row in rows:
        row["signal"] = decode(row["path"])
        row["rms"] = rms50(row["signal"])
    for role in ("操作", "不成立", "ミス", "クリア"):
        print(f"- {role}: {spread([r['rms'] for r in rows if r['role'] == role])}")
    finishes = [r for r in rows if r["role"] == "クリア" and any(w in r["name"] for w in ("chord", "finish", "end"))]
    print(f"- クリアの仕上げ（名前に chord・finish・end、{len(finishes)}本）: {spread([r['rms'] for r in finishes])}、"
          f"秒 {spread([r['seconds'] for r in finishes], 2)}")
    operations = [r for r in rows if r["role"] == "操作"]
    centroids = [centroid(r["signal"]) for r in operations]
    print(f"- 操作の音の重心: {spread(centroids, 0)}")
    print("| 近い前例 | 秒 | RMS | 重心 |\n|---|---:|---:|---:|")
    for row in rows:
        if (row["owner"], row["name"]) in NEAR:
            print(f"| {row['owner']}/{row['name']} | {row['seconds']:.3f} | {row['rms']:.1f} | {centroid(row['signal']):.0f} |")
    print("続けて5回鳴らしたときの増え方（操作の音、1回だけとの差 dB。長さで分けた中央・最大）")
    bands = (("0.08秒以下", 0, 0.08), ("0.08〜0.12秒", 0.08, 0.12), ("0.12〜0.2秒", 0.12, 0.2), ("0.2秒より長い", 0.2, 99))
    for label, low, high in bands:
        group = [r for r in operations if low < r["seconds"] <= high]
        if not group:
            continue
        cells = []
        for interval in (80, 120, 200):
            rises = [rms50(overlap(r["signal"], interval)) - r["rms"] for r in group]
            cells.append(f"{interval}ms 中央 {statistics.median(rises):+.1f}・最大 {max(rises):+.1f}")
        print(f"- {label}（{len(group)}本）: " + "、".join(cells))
    for r in rows:
        r.pop("signal", None)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--levels", action="store_true")
    parser.add_argument("--boards", type=int, default=200)
    arguments = parser.parse_args()
    rows = collect_sounds()
    report_sounds(rows)
    print("\n## 3・4. 押したときの明かりの変わり方と、押す回数")
    measure_changes(4, (3, 5, 7), arguments.boards)
    measure_changes(5, (4, 7, 10), arguments.boards)
    measure_changes(6, (5, 9, 13), arguments.boards)
    measure_changes(7, (6, 11, 16), arguments.boards)
    if arguments.levels:
        report_levels(rows)


if __name__ == "__main__":
    main()
