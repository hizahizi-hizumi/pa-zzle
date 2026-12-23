"""テントと木（Tents）導入調査（音）の計測。標準ライブラリだけで動く（音量と重なりの計測は ffmpeg が要る）。

    python3 docs/パズル/導入調査/テントと木/調査コード/tents_sound.py inventory
    python3 docs/パズル/導入調査/テントと木/調査コード/tents_sound.py overlap
    python3 docs/パズル/導入調査/テントと木/調査コード/tents_sound.py play [--puzzles 300] [--sizes 5,6,8,10]

inventory: 同梱している効果音（frontend/src/**/*.flac）の本数・大きさ・長さ・音量と、4秒（app-launch.ts の
    SOUND_LOADING_LIMIT_MS）で全部を運ぶのに要る帯域。帯域は bytes×8÷4秒 の割り算で、往復・同時接続・復号を含まない。
overlap: 草を続けて生やすとき、マスごとに鳴らした音が重なってどれだけ大きくなるか。草の音の代わりに、減衰する雑音
    （長さ 40・60・80・120ms）と、既存の印・道の音を、一定の間隔で8回重ねる。REPEATED_SOUND_VARIATION と同じ
    ±30セント・±12% の揺らぎを入れる。指の速さは測っていないので、間隔は条件として振る。
play: 1問で音を付けうる操作が何回起きるか。盤は認識合わせの見本の作り方（ランダムにテントと木を置いて数字を付ける）
    で作り、推理だけで解き切れたもの（＝答えが1つ）だけを使う。盤の大きさとテントの数は見本の値に合わせた計測の条件で、
    仕様ではない。解き手は、簡単な推理から順に当てる模型で、置き直し・押し間違い・試し置きは入っていない。
      草の付け方: 全部 = 張れないと分かったマス全部 / 控えめ = 木に接しないマスとテントのまわりには付けない / 付けない
      なぞり: 1回の推理で一度に決まった草を、縦か横のまっすぐな1なぞりへ、長い順にまとめる。空き地でないマスは
      通り抜けられる（見本の動き）。1マスだけの草はタップ2回（テント→草）で付ける。
乱数は random.Random(seed) だけなので、同じ版の Python なら同じ結果になる。
"""

from __future__ import annotations

import argparse
import array
import math
import random
import shutil
import statistics
import subprocess
import sys
import time
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[5]
SOURCE = REPOSITORY / "frontend/src"
SAMPLE_RATE = 48_000
SOUND_LOADING_LIMIT_SECONDS = 4.0  # frontend/src/lib/app-launch.ts の SOUND_LOADING_LIMIT_MS
TARGET_BYTES = 25_000  # この調査で出す目安

# ---------------------------------------------------------------------------
# 音のファイル
# ---------------------------------------------------------------------------

REJECTED_NAMES = {"blocked", "invalid", "rejected", "placement-rejected"}
MISTAKE_NAMES = {"mistake-entered", "mine-stepped", "refuted"}


def role_of(owner: str, stem: str) -> str:
    if owner == "(アプリ)":
        return "アプリ"
    # ウォーターソートの rack-chime はクリアの音（use-water-sort-sound-effects.ts）
    if stem.startswith("clear") or stem == "rack-chime":
        return "クリア"
    if stem in REJECTED_NAMES:
        return "不成立"
    if stem in MISTAKE_NAMES:
        return "ミス"
    return "操作"


def read_header(path: Path) -> dict:
    data = path.read_bytes()
    if data[:4] != b"fLaC":
        raise ValueError(f"FLAC ではない: {path}")
    position, padding, info = 4, 0, {}
    while True:
        kind, length = data[position], int.from_bytes(data[position + 1 : position + 4], "big")
        if kind & 0x7F == 0:
            bits = int.from_bytes(data[position + 14 : position + 22], "big")
            rate = bits >> 44
            info = {"rate": rate, "channels": ((bits >> 41) & 7) + 1, "bits": ((bits >> 36) & 31) + 1,
                    "seconds": (bits & 0xFFFFFFFFF) / rate}
        elif kind & 0x7F == 1:
            padding += 4 + length
        position += 4 + length
        if kind & 0x80:
            return {**info, "bytes": len(data), "padding": padding}


def decode(path: Path) -> list[float]:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(SAMPLE_RATE), "-"],
        check=True, capture_output=True).stdout
    samples = array.array("h")
    samples.frombytes(raw)
    if sys.byteorder == "big":
        samples.byteswap()
    return [value / 32768 for value in samples]


def max_rms_db(samples: list[float], window_seconds: float) -> float:
    """窓の最大 RMS（dBFS）。音が窓より短いときは、音の長さで割る（docs/開発/素材再生成.md の測り方）。"""
    window = min(round(window_seconds * SAMPLE_RATE), len(samples))
    running = sum(value * value for value in samples[:window])
    best = running
    for index in range(window, len(samples)):
        running += samples[index] ** 2 - samples[index - window] ** 2
        best = max(best, running)
    return 10 * math.log10(max(best, 1e-15) / window)


def inventory() -> None:
    levels = shutil.which("ffmpeg") is not None
    rows = []
    for path in sorted(SOURCE.glob("**/*.flac")):
        parts = path.relative_to(SOURCE).parts
        owner = parts[1] if parts[0] == "games" else "(アプリ)"
        row = {"owner": owner, "name": path.stem, "role": role_of(owner, path.stem), **read_header(path)}
        row["net"] = row["bytes"] - row["padding"]
        row["rms"] = max_rms_db(decode(path), 0.05) if levels else math.nan
        rows.append(row)
    print(f"{len(rows)} 本。形式: {dict(Counter((r['rate'], r['channels'], r['bits']) for r in rows))}")
    print("| 持ち主 | 本数 | KB | PADDING を除いた KB | 操作 | 不成立 | ミス | クリア |\n|---|---:|---:|---:|---:|---:|---:|---:|")
    groups = defaultdict(list)
    for row in rows:
        groups[row["owner"]].append(row)
    for owner, group in groups.items():
        roles = Counter(row["role"] for row in group)
        print(f"| {owner} | {len(group)} | {sum(r['bytes'] for r in group) / 1000:.1f} | "
              f"{sum(r['net'] for r in group) / 1000:.1f} | {roles['操作']} | {roles['不成立']} | {roles['ミス']} | {roles['クリア']} |")
    games = [group for owner, group in groups.items() if owner != "(アプリ)"]
    for label, values in (("本数", [len(g) for g in games]),
                          ("KB", [sum(r["bytes"] for r in g) / 1000 for g in games]),
                          ("PADDING を除いた KB", [sum(r["net"] for r in g) / 1000 for g in games])):
        print(f"- ゲーム {len(games)} 個の{label}: 最小 {min(values):.1f}・中央 {statistics.median(values):.1f}・最大 {max(values):.1f}")
    total, net = sum(r["bytes"] for r in rows), sum(r["net"] for r in rows)
    print(f"- 全体 {total / 1000:.1f} KB、PADDING {(total - net) / 1000:.1f} KB（{(total - net) / total:.1%}）")
    print("\n| 役割 | 本数 | 秒 中央 | 秒 最大 | KB 中央 | KB/秒 中央 | 50ms RMS 最小・中央・最大 |\n|---|---:|---:|---:|---:|---:|---|")
    for role in ("操作", "不成立", "ミス", "クリア"):
        group = [row for row in rows if row["role"] == role]
        rms = sorted(row["rms"] for row in group)
        print(f"| {role} | {len(group)} | {statistics.median(r['seconds'] for r in group):.3f} | {max(r['seconds'] for r in group):.3f} | "
              f"{statistics.median(r['net'] for r in group) / 1000:.1f} | {statistics.median(r['net'] / 1000 / r['seconds'] for r in group):.1f} | "
              f"{rms[0]:.1f}・{statistics.median(rms):.1f}・{rms[-1]:.1f} |")
    print("\n近い前例\n| 音 | 秒 | KB | 50ms RMS |\n|---|---:|---:|---:|")
    near = {"light-up": None, "minesweeper": {"flag-placed", "flag-removed"}, "nanpure": {"digit-entered", "note-added", "note-removed"},
            "takuzu": {"tile-a-placed", "emptied"}, "hitofude-puzzle": {"path-extended", "path-shortened", "cleared-end"},
            "reflection": {"piece-placed", "cleared-chord"}, "fukumenzan": {"written", "erased", "cleared-chord"},
            "magic-square": {"placed", "memo-written", "cleared-finish"}}
    for row in rows:
        if row["owner"] in near and (near[row["owner"]] is None or row["name"] in near[row["owner"]]):
            print(f"| {row['owner']}/{row['name']} | {row['seconds']:.3f} | {row['net'] / 1000:.1f} | {row['rms']:.1f} |")
    print("\n4秒で全部を運ぶのに要る帯域（割り算）")
    for label, extra in (("今", 0), (f"+{TARGET_BYTES / 1000:.0f}KB（目安）", TARGET_BYTES),
                         ("+ゲームの中央", statistics.median(sum(r["bytes"] for r in g) for g in games)),
                         ("+ゲームの最大", max(sum(r["bytes"] for r in g) for g in games))):
        print(f"- {label}: {(total + extra) * 8 / SOUND_LOADING_LIMIT_SECONDS / 1000:.0f} kbps（{extra / total:+.1%}）")


# ---------------------------------------------------------------------------
# なぞりで続けて鳴る音の重なり
# ---------------------------------------------------------------------------


def rustle(duration_ms: int, seed: int) -> list[float]:
    """草の音の代わり。高域を落とした雑音を、長さの3分の1で 1/e になるよう減らす。"""
    rng = random.Random(seed)
    length = duration_ms * SAMPLE_RATE // 1000
    decay, low, out = length / 3, 0.0, []
    for index in range(length):
        low += 0.45 * (rng.uniform(-1, 1) - low)
        out.append(low * math.exp(-index / decay))
    return out


def repeat(sound: list[float], interval_ms: float, count: int, rng: random.Random) -> list[float]:
    mixed = [0.0] * (round(interval_ms * count * SAMPLE_RATE / 1000) + 2 * len(sound))
    for index in range(count):
        rate = 2 ** (30 * rng.uniform(-1, 1) / 1200)
        volume = 1 + 0.12 * rng.uniform(-1, 1)
        start = round(index * interval_ms * SAMPLE_RATE / 1000)
        for offset in range(int((len(sound) - 1) / rate)):
            position = offset * rate
            whole = int(position)
            mixed[start + offset] += volume * (sound[whole] + (position - whole) * (sound[whole + 1] - sound[whole]))
    return mixed


def overlap() -> None:
    sounds = {f"雑音 {ms}ms": rustle(ms, 7) for ms in (40, 60, 80, 120)}
    if shutil.which("ffmpeg"):
        for name in ("light-up/mark-placed", "minesweeper/flag-placed", "hitofude-puzzle/path-extended"):
            game, stem = name.split("/")
            sounds[f"既存 {name}"] = decode(SOURCE / "games" / game / "assets/sounds" / f"{stem}.flac")
    intervals = (16.7, 33, 50, 75, 100, 150)
    print("8マス続けて鳴らしたときの、1回だけ鳴らしたときとの差（dB。50ms 窓の最大 RMS / 400ms 窓の最大 RMS。乱数5通りの平均）")
    print("| 音 | " + " | ".join(f"{value}ms 間隔" for value in intervals) + " |\n|---|" + "---:|" * len(intervals))
    for label, sound in sounds.items():
        silence = [0.0] * SAMPLE_RATE
        base = [max_rms_db(sound + silence, window) for window in (0.05, 0.4)]
        cells = []
        for interval in intervals:
            values = [[], []]
            for seed in range(5):
                mixed = repeat(sound, interval, 8, random.Random(seed)) + silence
                for slot, window in enumerate((0.05, 0.4)):
                    values[slot].append(max_rms_db(mixed, window) - base[slot])
            cells.append(f"{statistics.mean(values[0]):+.1f} / {statistics.mean(values[1]):+.1f}")
        print(f"| {label} | " + " | ".join(cells) + " |")


# ---------------------------------------------------------------------------
# 1問で起きる操作
# ---------------------------------------------------------------------------

EMPTY, TENT, GRASS, TREE = 0, 1, 2, 3
TENT_COUNTS = {5: 5, 6: 7, 8: 12, 10: 20}  # 認識合わせの見本（align/gen.py）の値


class Contradiction(Exception):
    pass


class Grid:
    def __init__(self, size: int):
        self.size = size
        self.cells = range(size * size)
        self.side = [self._around(cell, False) for cell in self.cells]
        self.king = [self._around(cell, True) for cell in self.cells]
        self.lines = [[r * size + c for c in range(size)] for r in range(size)]
        self.lines += [[r * size + c for r in range(size)] for c in range(size)]

    def _around(self, cell: int, diagonal: bool) -> list[int]:
        row, column = divmod(cell, self.size)
        return [(row + a) * self.size + column + b for a in (-1, 0, 1) for b in (-1, 0, 1)
                if (a or b) and (diagonal or not (a and b)) and 0 <= row + a < self.size and 0 <= column + b < self.size]


def make(grid: Grid, rng: random.Random):
    count = TENT_COUNTS[grid.size]
    tents: set[int] = set()
    for cell in rng.sample(list(grid.cells), len(grid.cells)):
        if len(tents) < count and not any(near in tents for near in grid.king[cell]):
            tents.add(cell)
    if len(tents) < count:
        return None
    trees: set[int] = set()
    for tent in rng.sample(sorted(tents), count):
        free = [cell for cell in grid.side[tent] if cell not in tents and cell not in trees]
        if not free:
            return None
        trees.add(rng.choice(free))
    return trees, tents, [sum(cell in tents for cell in line) for line in grid.lines]


def matched(adjacency: dict[int, list[int]]) -> bool:
    owner: dict[int, int] = {}

    def find(left: int, seen: set[int]) -> bool:
        for right in adjacency[left]:
            if right not in seen:
                seen.add(right)
                if right not in owner or find(owner[right], seen):
                    owner[right] = left
                    return True
        return False

    return all(find(left, set()) for left in adjacency)


def pairs_ok(grid: Grid, state: list[int], trees: set[int]) -> bool:
    return (matched({tree: [c for c in grid.side[tree] if state[c] in (EMPTY, TENT)] for tree in trees})
            and matched({c: [t for t in grid.side[c] if t in trees] for c in grid.cells if state[c] == TENT}))


def simple_step(grid: Grid, state: list[int], trees: set[int], numbers: list[int]):
    """簡単な推理を1つ。返すのは (理由, 値, 決まったマス)。"""
    for cell in grid.cells:
        if state[cell] == TENT:
            if any(state[near] == TENT for near in grid.king[cell]):
                raise Contradiction
            opened = [near for near in grid.king[cell] if state[near] == EMPTY]
            if opened:
                return "テントのまわり", GRASS, opened
    for line, number in zip(grid.lines, numbers):
        placed = sum(state[cell] == TENT for cell in line)
        opened = [cell for cell in line if state[cell] == EMPTY]
        if placed > number or placed + len(opened) < number:
            raise Contradiction
        if opened and placed == number:
            return "数字", GRASS, opened
        if opened and placed + len(opened) == number:
            return "数字", TENT, opened
    for tree in trees:
        if not any(state[near] == TENT for near in grid.side[tree]):
            opened = [near for near in grid.side[tree] if state[near] == EMPTY]
            if not opened:
                raise Contradiction
            if len(opened) == 1:
                return "木", TENT, opened
    return None


def line_step(grid: Grid, state: list[int], numbers: list[int]):
    """残りの本数をくっつけずに置く、どの置き方でも同じになるマス。"""
    for line, number in zip(grid.lines, numbers):
        opened = [cell for cell in line if state[cell] == EMPTY]
        rest = number - sum(state[cell] == TENT for cell in line)
        if not opened or rest <= 0:
            continue
        always_tent = never = None
        for chosen in combinations(opened, rest):
            if any(b in grid.king[a] for a, b in combinations(chosen, 2)):
                continue
            tents = set(chosen)
            blocked = {near for cell in chosen for near in grid.king[cell] if state[near] == EMPTY}
            grass = blocked | (set(opened) - tents)
            always_tent = tents if always_tent is None else always_tent & tents
            never = grass if never is None else never & grass
        if always_tent is None:
            raise Contradiction
        if always_tent:
            return "列の並べ方", TENT, sorted(always_tent)
        if never:
            return "列の並べ方", GRASS, sorted(never)
    return None


def pair_step(grid: Grid, state: list[int], trees: set[int]):
    if not pairs_ok(grid, state, trees):
        raise Contradiction
    for cell in grid.cells:
        if state[cell] != EMPTY:
            continue
        for value in (TENT, GRASS):
            state[cell] = value
            fine = pairs_ok(grid, state, trees)
            state[cell] = EMPTY
            if not fine:
                return "組", TENT + GRASS - value, [cell]
    return None


def solve(grid: Grid, state: list[int], trees: set[int], numbers: list[int], look: bool, steps: list | None) -> bool:
    while True:
        step = simple_step(grid, state, trees, numbers) or line_step(grid, state, numbers) or pair_step(grid, state, trees)
        if step is None and look:
            for cell in grid.cells:
                if state[cell] != EMPTY:
                    continue
                for value in (TENT, GRASS):
                    trial = state[:]
                    trial[cell] = value
                    try:
                        solve(grid, trial, trees, numbers, False, None)
                    except Contradiction:
                        step = "先読み", TENT + GRASS - value, [cell]
                        break
                if step:
                    break
        if step is None:
            return EMPTY not in state
        for cell in step[2]:
            state[cell] = step[1]
        if steps is not None:
            steps.append(step)


def strokes(grid: Grid, board: list[int], cells: list[int]) -> list[int]:
    """一度に決まった草を、まっすぐななぞりにまとめたときの、1なぞりで生えるマスの数。"""
    rest, lengths = set(cells), []
    while rest:
        best: list[int] = []
        for line in grid.lines:
            run: list[int] = []
            for cell in line:
                if cell in rest:
                    run.append(cell)
                    if len(run) > len(best):
                        best = run[:]
                elif board[cell] == EMPTY:  # まだ決まっていない空き地を通ると草が生えてしまう
                    run = []
        lengths.append(len(best))
        for cell in best:
            rest.discard(cell)
            board[cell] = GRASS
    return lengths


def play_once(grid: Grid, trees: set[int], numbers: list[int], steps: list, policy: str) -> dict:
    board = [TREE if cell in trees else EMPTY for cell in grid.cells]
    tents, lengths = 0, []
    red = thin = 0
    lines_of = [[index for index, line in enumerate(grid.lines) if cell in line] for cell in grid.cells]
    marked_by_reason: Counter = Counter()
    for reason, value, cells in steps:
        if value == TENT:
            for cell in cells:
                board[cell] = TENT
                tents += 1
            continue
        if policy == "付けない" or (policy == "控えめ" and reason in ("木に接しない", "テントのまわり")):
            continue
        marked_by_reason[reason] += len(cells)
        for cell in cells:  # タップで付けると、途中のテントで何が起きるか
            counts = [(sum(board[other] == TENT for other in grid.lines[index]) + 1, numbers[index]) for index in lines_of[cell]]
            if (any(now > number for now, number in counts) or any(board[near] == TENT for near in grid.king[cell])
                    or not any(near in trees for near in grid.side[cell])):
                red += 1
            if any(now == number for now, number in counts):
                thin += 1
        lengths += strokes(grid, board, cells)
    grass = sum(lengths)
    taps = sum(length == 1 for length in lengths)
    swipes = [length for length in lengths if length > 1]
    return {"tents": tents, "grass": grass, "taps": taps, "swipes": swipes, "red": red, "thin": thin,
            "per_cell": tents + 2 * taps + sum(swipes), "per_stroke": tents + 2 * taps + len(swipes), "tap_only": tents + 2 * grass}


def spread(values: list[int]) -> str:
    return f"{statistics.median(values):g}（{min(values)}〜{max(values)}）" if values else "-"


def play(sizes: list[int], puzzles: int) -> None:
    for size in sizes:
        grid, rng, solved, tried, started = Grid(size), random.Random(size), [], 0, time.time()
        while len(solved) < puzzles:
            made = make(grid, rng)
            if made is None:
                continue
            tried += 1
            trees, tents, numbers = made
            state = [TREE if cell in trees else EMPTY for cell in grid.cells]
            far = [cell for cell in grid.cells if state[cell] == EMPTY and not any(near in trees for near in grid.side[cell])]
            for cell in far:
                state[cell] = GRASS
            steps = [("木に接しない", GRASS, far)] if far else []
            if solve(grid, state, trees, numbers, True, steps):
                assert {cell for cell in grid.cells if state[cell] == TENT} == tents, "模型の推理が答えと食い違った"
                solved.append((trees, numbers, steps))
        print(f"\n### {size}×{size}・テント {TENT_COUNTS[size]}: random.Random({size}) で {tried} 盤作り、推理で解けた {puzzles} 問"
              f"（{time.time() - started:.0f} 秒）")
        print("| 草の付け方 | 草のマス | 1マスだけの草 | なぞり | 1なぞりのマス | 5マス以上のなぞり | 音: マスごと | 音: 1なぞり1回 | 音: 全部タップ | 途中のテントで赤 | 途中で数字が薄くなる |")
        print("|---|---|---|---|---|---|---|---|---|---|---|")
        for policy in ("全部", "控えめ", "付けない"):
            results = [play_once(grid, *puzzle, policy) for puzzle in solved]
            grass = sum(result["grass"] for result in results)
            share = (lambda key: f"{sum(r[key] for r in results) / grass:.0%}") if grass else (lambda key: "-")
            runs = [n for r in results for n in r["swipes"]]
            long_share = f"{sum(n >= 5 for n in runs) / len(runs):.0%}" if runs else "-"
            print(f"| {policy} | {spread([r['grass'] for r in results])} | {spread([r['taps'] for r in results])} | "
                  f"{spread([len(r['swipes']) for r in results])} | {spread(runs)} | {long_share} | "
                  f"{spread([r['per_cell'] for r in results])} | {spread([r['per_stroke'] for r in results])} | "
                  f"{spread([r['tap_only'] for r in results])} | {share('red')} | {share('thin')} |")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("part", choices=("inventory", "overlap", "play"))
    parser.add_argument("--puzzles", type=int, default=300)
    parser.add_argument("--sizes", default="5,6,8,10")
    arguments = parser.parse_args()
    if arguments.part == "inventory":
        inventory()
    elif arguments.part == "overlap":
        overlap()
    else:
        play([int(size) for size in arguments.sizes.split(",")], arguments.puzzles)


if __name__ == "__main__":
    main()
