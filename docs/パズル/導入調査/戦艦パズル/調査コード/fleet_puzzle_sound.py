"""戦艦パズル導入調査（音）の計測。

1. 同梱している効果音（frontend/src/**/*.flac）の本数・大きさ・長さ・音量を、ゲームと役割ごとにまとめる。
   FLAC の STREAMINFO とメタデータのブロックを標準ライブラリで読む。音量は ffmpeg で 48kHz・モノラル・16bit に
   戻し、50ms 窓の最大 RMS で測る（docs/開発/素材再生成.md「効果音の強さを比較する」と同じ測り方）。
2. SOUND_LOADING_LIMIT_MS の間に全部を読み込むのに要る下りの帯域を試算する（往復・同時接続・デコードは含まない）。
3. 1問で音を付けうる操作の回数を、簡単な推理だけの解き手の模型で数える。
   模型 mark は分かった海を1マスずつ付け、模型 press は海を数字を押したときだけ付ける。
   推理が止まったら答えの船のマスを1つ教える。答えが1つかは確かめていない。
   盤面の大きさと船の数は比較のための条件で、仕様ではない。
4. なぞりで続けて塗るときと、数字を押して海がまとめて入るときの重なりを、既存の短い音を代わりに使って計算する。

    python3 docs/パズル/導入調査/戦艦パズル/調査コード/fleet_puzzle_sound.py [--puzzles 100]

乱数は seed 固定。1. の音量と 4. には ffmpeg が要る。
"""

from __future__ import annotations

import argparse
import array
import math
import random
import statistics
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[5]
SOURCE = REPOSITORY / "frontend/src"
SOUND_LOADING_LIMIT_MS = 4000  # frontend/src/lib/app-launch.ts
SAMPLE_RATE = 48_000
WINDOW = 2400  # 50ms
SEED = 1144

REJECTED = {"blocked", "invalid", "rejected", "placement-rejected"}
MISTAKES = {"mistake-entered", "mine-stepped", "refuted"}


# --- 1. 同梱している効果音 -------------------------------------------------


def role_of(owner: str, stem: str) -> str:
    if owner == "(アプリ)":
        return "アプリ"
    if stem.startswith("clear"):
        return "クリア"
    if stem in REJECTED:
        return "不成立"
    if stem in MISTAKES:
        return "ミス"
    return "操作"


def read_header(path: Path) -> tuple[float, int, tuple[int, int, int]]:
    data = path.read_bytes()
    assert data[:4] == b"fLaC", path
    position, padding, seconds, form = 4, 0, 0.0, (0, 0, 0)
    while True:
        kind, length = data[position], int.from_bytes(data[position + 1 : position + 4], "big")
        body = data[position + 4 : position + 4 + length]
        if kind & 0x7F == 0:
            bits = int.from_bytes(body[10:18], "big")
            form = (bits >> 44, ((bits >> 41) & 7) + 1, ((bits >> 36) & 31) + 1)
            seconds = (bits & 0xFFFFFFFFF) / form[0]
        if kind & 0x7F == 1:
            padding += 4 + length
        position += 4 + length
        if kind & 0x80:
            return seconds, padding, form


def decode(path: Path) -> list[float]:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(SAMPLE_RATE), "-"],
        check=True,
        capture_output=True,
    ).stdout
    samples = array.array("h")
    samples.frombytes(raw)
    if sys.byteorder == "big":
        samples.byteswap()
    return [value / 32768 for value in samples]


def max_rms(samples: list[float]) -> float:
    running = sum(value * value for value in samples[:WINDOW])
    best = running
    for index in range(WINDOW, len(samples)):
        running += samples[index] ** 2 - samples[index - WINDOW] ** 2
        best = max(best, running)
    return math.sqrt(best / min(WINDOW, len(samples)))


def db(value: float) -> float:
    return 20 * math.log10(value)


def report_sounds() -> None:
    rows = []
    forms: Counter = Counter()
    for path in sorted(SOURCE.glob("**/*.flac")):
        parts = path.relative_to(SOURCE).parts
        owner = parts[1] if parts[0] == "games" else "(アプリ)"
        seconds, padding, form = read_header(path)
        forms[form] += 1
        rows.append(
            {
                "owner": owner,
                "name": path.stem,
                "role": role_of(owner, path.stem),
                "size": path.stat().st_size,
                "net": path.stat().st_size - padding,
                "seconds": seconds,
                "db": db(max_rms(decode(path))),
            }
        )
    print("## 1. 同梱している効果音")
    print(f"形式 (Hz, ch, bit): {dict(forms)}")
    print("| 持ち主 | 本数 | KB | PADDING を除く KB | 秒 |")
    print("|---|---:|---:|---:|---:|")
    owners: dict[str, list[dict]] = defaultdict(list)
    for row in rows:
        owners[row["owner"]].append(row)
    for owner, group in owners.items():
        print(
            f"| {owner} | {len(group)} | {sum(r['size'] for r in group) / 1000:.1f} | "
            f"{sum(r['net'] for r in group) / 1000:.1f} | {sum(r['seconds'] for r in group):.2f} |"
        )
    games = [group for owner, group in owners.items() if owner != "(アプリ)"]
    for label, values in (
        ("本数", [len(g) for g in games]),
        ("KB", [sum(r["size"] for r in g) / 1000 for g in games]),
        ("PADDING を除く KB", [sum(r["net"] for r in g) / 1000 for g in games]),
    ):
        print(f"- {len(games)}ゲームの{label}: 最小 {min(values):.1f} 中央 {statistics.median(values):.1f} 最大 {max(values):.1f}")
    total = sum(r["size"] for r in rows)
    net = sum(r["net"] for r in rows)
    print(f"- 全部: {len(rows)}本 {total / 1000:.1f}KB（PADDING を除く {net / 1000:.1f}KB）")
    print("| 役割 | 本数 | 秒 中央 | KB 中央（PADDING を除く） | 50ms 最大 RMS dBFS 最小/中央/最大 |")
    print("|---|---:|---:|---:|---|")
    for role in ("操作", "不成立", "ミス", "クリア"):
        group = [r for r in rows if r["role"] == role]
        levels = [r["db"] for r in group]
        print(
            f"| {role} | {len(group)} | {statistics.median(r['seconds'] for r in group):.3f} | "
            f"{statistics.median(r['net'] for r in group) / 1000:.1f} | "
            f"{min(levels):.1f} / {statistics.median(levels):.1f} / {max(levels):.1f} |"
        )
    near = {"light-up", "minesweeper", "takuzu", "nanpure", "hitofude-puzzle", "bridges", "water-sort"}
    print("近い前例（操作の音と、クリアの仕上げ）:")
    for r in rows:
        if r["owner"] in near and (r["role"] == "操作" or r["name"].endswith(("chord", "end", "chime")) or r["name"] == "cleared"):
            print(f"- {r['owner']}/{r['name']}: {r['seconds']:.3f}秒 {r['net'] / 1000:.1f}KB {r['db']:.1f}dBFS")
    print("## 2. 要る帯域（試算）")
    for added in (0, 20_000, 25_000, 30_000, 40_000):
        print(f"- +{added // 1000}KB: {(total + added) * 8 / SOUND_LOADING_LIMIT_MS:.0f}kbps（+{added / total * 100:.1f}%）")


# --- 3. 1問で起きる操作 ----------------------------------------------------

SEA, SHIP = 0, 1
CONDITIONS = {
    "6x6": (6, (3, 2, 2, 1, 1, 1)),
    "8x8": (8, (4, 3, 3, 2, 2, 2, 1, 1, 1)),
    "10x10": (10, (4, 3, 3, 2, 2, 2, 1, 1, 1, 1)),
}


class Board:
    def __init__(self, size: int, fleet: tuple[int, ...], rng: random.Random) -> None:
        self.size, self.fleet = size, fleet
        while True:
            ships: list[list[int]] = []
            taken: set[int] = set()
            for length in fleet:
                options = [
                    cells
                    for start in range(size * size)
                    for step in ((1,) if length == 1 else (1, size))
                    if (cells := self.line_from(start, step, length)) and not any(n in taken for c in cells for n in (c, *self.around(c)))
                ]
                if not options:
                    break
                cells = rng.choice(options)
                ships.append(cells)
                taken.update(cells)
            else:
                break
        self.ships, self.answer = ships, taken
        self.lines = [[r * size + c for c in range(size)] for r in range(size)]
        self.lines += [[r * size + c for r in range(size)] for c in range(size)]
        self.numbers = [sum(c in taken for c in line) for line in self.lines]

    def line_from(self, start: int, step: int, length: int) -> list[int] | None:
        row, column = divmod(start, self.size)
        last = (column if step == 1 else row) + length - 1
        return [start + step * i for i in range(length)] if last < self.size else None

    def around(self, cell: int, kinds: str = "all") -> list[int]:
        row, column = divmod(cell, self.size)
        return [
            (row + dr) * self.size + column + dc
            for dr in (-1, 0, 1)
            for dc in (-1, 0, 1)
            if (dr or dc)
            and (kinds == "all" or (kinds == "diagonal") == bool(dr and dc))
            and 0 <= row + dr < self.size
            and 0 <= column + dc < self.size
        ]


def runs(board: Board, cells: set[int]) -> list[int]:
    """同じ行か列で隣り合うマスを、長いひと続きから順に1なぞりとしてまとめる。"""
    rest, lengths = set(cells), []
    while rest:
        best: list[int] = []
        for line in board.lines:
            current: list[int] = []
            for cell in line:
                current = [*current, cell] if cell in rest else []
                if len(current) > len(best):
                    best = current
        rest -= set(best)
        lengths.append(len(best))
    return lengths


def play(board: Board, rng: random.Random, marks: bool) -> dict:
    known: dict[int, int] = {}
    shown: set[int] = set()
    for cell in rng.sample(range(board.size**2), max(2, board.size // 2)):
        known[cell] = SHIP if cell in board.answer else SEA
        shown.add(cell)
        if cell in board.answer:  # 見えている形が端・1マスなら、周りの海も分かる
            ship = next(s for s in board.ships if cell in s)
            if len(ship) == 1 or cell in (ship[0], ship[-1]):
                for near in board.around(cell, "side"):
                    known.setdefault(near, SHIP if near in board.answer else SEA)
    stats = {"ship_strokes": [], "sea_strokes": [], "presses": [], "told": 0, "passed": 0, "violated": 0}
    ships_shown = {c for c in shown if known[c] == SHIP}
    longest = max(board.fleet)

    def violates(cell: int) -> bool:
        placed = ships_shown | {cell}
        if any(n in ships_shown for n in board.around(cell, "diagonal")):
            return True
        for line, number in zip(board.lines, board.numbers):
            if cell in line:
                if sum(c in placed for c in line) > number:
                    return True
                length = 0
                for c in line:
                    length = length + 1 if c in placed else 0
                    if length > longest:
                        return True
        return False

    while True:
        new_ships = {c for c, v in known.items() if v == SHIP and c not in ships_shown}
        if new_ships:
            stats["ship_strokes"] += runs(board, new_ships)
            ships_shown |= new_ships
            shown |= new_ships
        if board.answer <= ships_shown:
            return stats
        # 合った数字を押して、残りの空白をまとめて海にする
        for line, number in zip(board.lines, board.numbers):
            blanks = [c for c in line if c not in shown]
            if blanks and sum(c in ships_shown for c in line) == number:
                stats["presses"].append(len(blanks))
                for c in blanks:
                    known[c] = SEA
                    shown.add(c)
        before = len(known)
        for cell in ships_shown:
            for near in board.around(cell, "diagonal"):
                known.setdefault(near, SEA)
        for line in board.lines:  # いちばん長い船ができたら両端は海
            current: list[int] = []
            for index, cell in enumerate([*line, -1]):
                if cell in ships_shown:
                    current.append(cell)
                    continue
                if len(current) == longest:
                    for end in (index - longest - 1, index):
                        if 0 <= end < len(line):
                            known.setdefault(line[end], SEA)
                current = []
        new_sea = {c for c, v in known.items() if v == SEA and c not in shown}
        if marks and new_sea:
            stats["sea_strokes"] += runs(board, new_sea)
            stats["passed"] += len(new_sea)
            stats["violated"] += sum(violates(c) for c in new_sea)
            shown |= new_sea
        for line, number in zip(board.lines, board.numbers):
            unknown = [c for c in line if c not in known]
            if unknown and sum(known.get(c) == SHIP for c in line) + len(unknown) == number:
                known.update(dict.fromkeys(unknown, SHIP))
        if len(known) == before and not any(v == SHIP and c not in ships_shown for c, v in known.items()):
            known[rng.choice(sorted(board.answer - ships_shown))] = SHIP
            stats["told"] += 1


def spread(values: list[int]) -> str:
    values = sorted(values)
    return f"{values[0]}/{statistics.median(values):g}/{values[int(len(values) * 0.9)]}/{values[-1]}"


def report_play(count: int) -> None:
    print(f"## 3. 1問で起きる操作（各{count}問、最小/中央/上位1割/最大）")
    for name, (size, fleet) in CONDITIONS.items():
        rng = random.Random(f"{SEED}:{name}")
        boards = [Board(size, fleet, rng) for _ in range(count)]
        for model in ("mark", "press"):
            plays = [play(board, random.Random(f"{SEED}:{name}:{i}"), model == "mark") for i, board in enumerate(boards)]
            presses = [n for p in plays for n in p["presses"]]
            strokes = [n for p in plays for n in p["sea_strokes"]]
            ship_strokes = [n for p in plays for n in p["ship_strokes"]]
            print(f"### {name} 船{fleet} 模型 {model}")
            print(f"- 置く船のマス {spread([sum(p['ship_strokes']) for p in plays])}、教えたマス {spread([p['told'] for p in plays])}")
            print(f"- 数字を押す回数 {spread([len(p['presses']) for p in plays])}、1回で入る海 {spread(presses)}"
                  f"（3マス以上 {sum(n >= 3 for n in presses) / len(presses) * 100:.0f}%）")
            print(f"- 船のひと続きの長さ: {dict(sorted(Counter(ship_strokes).items()))}")
            if strokes:
                passed, violated = sum(p["passed"] for p in plays), sum(p["violated"] for p in plays)
                print(f"- 1マスずつ付ける海 {spread([sum(p['sea_strokes']) for p in plays])}、ひと続きの長さ {dict(sorted(Counter(strokes).items()))}")
                print(f"- 海へ回す途中の船が決まりに反する: {violated}/{passed}（{violated / passed * 100:.0f}%）")
                taps = [2 * sum(p["sea_strokes"]) + sum(p["ship_strokes"]) + len(p["presses"]) for p in plays]
                print(f"- 1マスずつタップしたときに鳴る回数 {spread(taps)}")


# --- 4. 重なり -------------------------------------------------------------


def varied(samples: list[float], rng: random.Random) -> list[float]:
    """REPEATED_SOUND_VARIATION（±30セント・±12%）と同じ揺らぎ。"""
    rate = 2 ** (30 * rng.uniform(-1, 1) / 1200)
    gain = 1 + 0.12 * rng.uniform(-1, 1)
    out = []
    for index in range(int((len(samples) - 1) / rate)):
        at = index * rate
        low = int(at)
        out.append(gain * (samples[low] + (samples[low + 1] - samples[low]) * (at - low)))
    return out


def mix(samples: list[float], starts_ms: list[float], rng: random.Random, gains: list[float] | None = None) -> list[float]:
    starts = [round(ms * SAMPLE_RATE / 1000) for ms in starts_ms]
    out = [0.0] * (max(starts) + int(len(samples) * 1.03) + 2)
    for order, start in enumerate(starts):
        gain = gains[order] if gains else 1.0
        for index, value in enumerate(varied(samples, rng)):
            out[start + index] += gain * value
    return out


def throttle(starts: list[float], gap: float) -> list[float]:
    kept: list[float] = []
    for start in starts:
        if not kept or start - kept[-1] >= gap - 1e-6:
            kept.append(start)
    return kept


def report_overlap() -> None:
    names = ("light-up/mark-placed", "hitofude-puzzle/path-extended", "light-up/bulb-lit")
    sounds = {n: decode(SOURCE / "games" / n.split("/")[0] / "assets/sounds" / f"{n.split('/')[1]}.flac") for n in names}
    print("## 4. 重なり（1回だけ鳴らしたときとの差 dB。10回の平均）")

    def rise(samples: list[float], starts: list[float], gains: list[float] | None = None) -> float:
        base = max_rms(samples)
        rng = random.Random(SEED)
        return statistics.mean(db(max_rms(mix(samples, starts, rng, gains)) / base) for _ in range(10))

    print("### なぞり: 8マスを一定の間隔で塗る。間引きは最低の間隔（ms）")
    print("| 音（秒） | マスの間隔 ms | 全部鳴らす dB（回） | 60ms 間引き | 80ms 間引き | 100ms 間引き |")
    print("|---|---:|---:|---:|---:|---:|")
    for name, samples in sounds.items():
        for interval in (17, 33, 50, 80, 120):
            starts = [interval * i for i in range(8)]
            cells = [f"{rise(samples, kept):+.1f}（{len(kept)}）" for kept in [starts, *(throttle(starts, gap) for gap in (60, 80, 100))]]
            print(f"| {name}（{len(samples) / SAMPLE_RATE:.3f}） | {interval} | {' | '.join(cells)} |")
    print("### 数字を押す: 海が N マスまとめて入る")
    print("| 音 | N マス分を同時 N=2/4/8 | 28ms ずらして2粒 | 28ms ずらして3粒 | 3粒を 1・0.7・0.5 倍 |")
    print("|---|---|---:|---:|---:|")
    for name, samples in sounds.items():
        together = " / ".join(f"{rise(samples, [0.0] * n):+.1f}" for n in (2, 4, 8))
        print(f"| {name} | {together} | {rise(samples, [0, 28]):+.1f} | {rise(samples, [0, 28, 56]):+.1f} | "
              f"{rise(samples, [0, 28, 56], [1, 0.7, 0.5]):+.1f} |")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--puzzles", type=int, default=100)
    arguments = parser.parse_args()
    report_sounds()
    report_play(arguments.puzzles)
    report_overlap()


if __name__ == "__main__":
    main()
