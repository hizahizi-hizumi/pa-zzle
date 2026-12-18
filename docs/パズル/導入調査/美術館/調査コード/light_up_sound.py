"""美術館（Light Up）導入調査（音）の計測。

1. 同梱している効果音（frontend/src/**/*.flac）の本数・大きさ・長さ・形式を、ゲームごとにまとめる。
   アプリはタイトルでこれらすべてを読み込んでから入る（frontend/src/frontend.tsx の import.meta.glob、
   ADR-0011、frontend/src/lib/app-launch.ts の上限 4000ms）。FLAC の STREAMINFO とメタデータのブロックを
   標準ライブラリだけで読む。--levels を付けると ffmpeg で PCM に戻し、ピークと 50ms 窓の最大 RMS も測る
   （ffmpeg が要る。無ければ飛ばす）。1. と 2. はソリティアの solitaire_sound.py を写し、役割の分け方に
   ソリティアの placement-rejected を足した。
2. 4秒で全部を読み込むのに要る下りの帯域を、今の合計と、美術館の候補を足した合計で試算する。
   通信の往復・同時接続・デコードの時間は入れていない算術の試算で、回線での計測ではない。
3. 美術館の1問で、音を付けうる操作が何回起きるかを数える。盤は認識合わせの見本の作り方（ランダムに黒マスを置き、
   極大の電球の置き方から数字を付け、一意のまま数字を外す）を写して作る。解き方は「推理する人」の模型で、
   簡単な推理（照らされたマスには置かない・数字を満たしたら周りは置かない・数字の残りが候補と同数なら置く・
   照らされていないマスを照らせる候補が1つなら置く）だけを順に当て、止まったら答えの電球を1つ置く。
   推理で「置かない」と分かったマスのうち、その時まだ照らされていないものに印を付けるとして数える
   （印を付けない人もいるので、印の数は多めの見積もり）。置き直し・試し置き・誤りは模型に入っていない。
   タップで 電球→印→空白 と回すときに、印へ回す途中の電球で隣の数字（0 を含む）が一瞬「多すぎる」になる印も数える。
   盤の条件（大きさ・黒マスの割合・数字を残す割合）は、この計測のための条件で、仕様ではない。

    python3 docs/パズル/導入調査/美術館/調査コード/light_up_sound.py [--levels] [--puzzles 30]

seed は 0 から順に固定する。乱数は random.Random(seed) だけで、同じ版の Python なら同じ結果になる。
"""

from __future__ import annotations

import argparse
import array
import math
import os
import random
import shutil
import statistics
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[5]
SOURCE = REPOSITORY / "frontend/src"
SOUND_LOADING_LIMIT_MS = 4000  # frontend/src/lib/app-launch.ts

# ---------------------------------------------------------------------------
# 1. 同梱している効果音
# ---------------------------------------------------------------------------

# ファイル名から役割を分ける（DESIGN.md「効果音の強さ」の段階）。分け方はこの調査のためのもの。
REJECTED_NAMES = {"blocked", "invalid", "rejected", "placement-rejected"}
MISTAKE_NAMES = {"mistake-entered", "mine-stepped", "refuted"}


def role_of(owner: str, stem: str) -> str:
    if owner == "(アプリ)":
        return "アプリ"
    if stem.startswith("clear"):
        return "クリア"
    if stem in REJECTED_NAMES:
        return "不成立"
    if stem in MISTAKE_NAMES:
        return "ミス"
    return "操作"


def read_flac_header(path: Path) -> dict:
    with path.open("rb") as file:
        if file.read(4) != b"fLaC":
            raise ValueError(f"FLAC ではない: {path}")
        blocks = []
        info = None
        while True:
            header = file.read(4)
            last = header[0] & 0x80
            block_type = header[0] & 0x7F
            length = int.from_bytes(header[1:4], "big")
            body = file.read(length)
            blocks.append((block_type, length))
            if block_type == 0:
                bits = int.from_bytes(body[10:18], "big")
                sample_rate = bits >> 44
                channels = ((bits >> 41) & 0x7) + 1
                bits_per_sample = ((bits >> 36) & 0x1F) + 1
                total_samples = bits & 0xFFFFFFFFF
                info = {
                    "sample_rate": sample_rate,
                    "channels": channels,
                    "bits": bits_per_sample,
                    "seconds": total_samples / sample_rate if sample_rate else 0.0,
                }
            if last:
                break
    assert info is not None
    info["has_padding"] = any(block_type == 1 for block_type, _ in blocks)
    info["padding_bytes"] = sum(4 + length for block_type, length in blocks if block_type == 1)
    return info


def measure_levels(path: Path) -> tuple[float, float] | None:
    """ピーク（dBFS）と 50ms 窓の最大 RMS（dBFS）。ffmpeg で 48kHz・モノラル・16bit に戻して測る。"""
    if shutil.which("ffmpeg") is None:
        return None
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", "48000", "-"],
        check=True,
        capture_output=True,
    ).stdout
    samples = array.array("h")
    samples.frombytes(raw)
    if sys.byteorder == "big":
        samples.byteswap()
    if not samples:
        return None
    peak = max(abs(value) for value in samples) / 32768
    window = 2400  # 50ms
    squares = [(value / 32768) ** 2 for value in samples]
    running = sum(squares[:window])
    best = running
    for index in range(window, len(squares)):
        running += squares[index] - squares[index - window]
        best = max(best, running)
    rms = math.sqrt(max(best, 0.0) / min(window, len(squares)))

    def to_db(value: float) -> float:
        return 20 * math.log10(value) if value > 0 else -math.inf

    return to_db(peak), to_db(rms)


def collect_sounds(with_levels: bool) -> list[dict]:
    rows = []
    for path in sorted(SOURCE.glob("**/*.flac")):
        parts = path.relative_to(SOURCE).parts
        owner = parts[1] if parts[0] == "games" else "(アプリ)"
        row = {
            "owner": owner,
            "name": path.stem,
            "role": role_of(owner, path.stem),
            "bytes": os.path.getsize(path),
            **read_flac_header(path),
        }
        if with_levels:
            levels = measure_levels(path)
            row["peak_db"], row["rms50_db"] = levels if levels else (None, None)
        rows.append(row)
    return rows


def report_sounds(rows: list[dict], with_levels: bool) -> dict:
    print("## 1. 同梱している効果音（frontend/src/**/*.flac）")
    formats = Counter((row["sample_rate"], row["channels"], row["bits"]) for row in rows)
    padded = [row for row in rows if row["has_padding"]]
    print(f"ファイル数 {len(rows)}。形式（Hz, ch, bit）: {dict(formats)}。PADDING あり: {len(padded)} 本"
          f"（{', '.join(sorted({row['owner'] for row in padded}))}）、PADDING の合計 "
          f"{sum(row['padding_bytes'] for row in rows) / 1000:.1f} KB")
    print()
    print("| 持ち主 | 本数 | 合計 KB | PADDING を除いた KB | 合計秒 | 操作 | 不成立 | ミス | クリア | アプリ |")
    print("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    by_owner: dict[str, list[dict]] = defaultdict(list)
    for row in rows:
        by_owner[row["owner"]].append(row)
    summary = {}
    for owner in sorted(by_owner, key=lambda name: (name == "(アプリ)", name)):
        group = by_owner[owner]
        total = sum(row["bytes"] for row in group)
        unpadded = total - sum(row["padding_bytes"] for row in group)
        seconds = sum(row["seconds"] for row in group)
        roles = Counter(row["role"] for row in group)
        summary[owner] = {"count": len(group), "bytes": total, "unpadded": unpadded}
        print(f"| {owner} | {len(group)} | {total / 1000:.1f} | {unpadded / 1000:.1f} | {seconds:.2f} | "
              f"{roles['操作']} | {roles['不成立']} | {roles['ミス']} | {roles['クリア']} | {roles['アプリ']} |")
    all_bytes = sum(row["bytes"] for row in rows)
    all_unpadded = all_bytes - sum(row["padding_bytes"] for row in rows)
    print(f"| 合計 | {len(rows)} | {all_bytes / 1000:.1f} | {all_unpadded / 1000:.1f} | "
          f"{sum(row['seconds'] for row in rows):.2f} | | | | | |")
    games = {owner: value for owner, value in summary.items() if owner != "(アプリ)"}
    counts = sorted(value["count"] for value in games.values())
    sizes = sorted(value["bytes"] for value in games.values())
    unpadded_sizes = sorted(value["unpadded"] for value in games.values())
    print()
    print(f"ゲーム {len(games)} 個: 本数 最小 {counts[0]}・中央 {statistics.median(counts)}・最大 {counts[-1]}、"
          f"合計 KB 最小 {sizes[0] / 1000:.1f}・中央 {statistics.median(sizes) / 1000:.1f}・最大 {sizes[-1] / 1000:.1f}、"
          f"PADDING を除くと 最小 {unpadded_sizes[0] / 1000:.1f}・中央 {statistics.median(unpadded_sizes) / 1000:.1f}・"
          f"最大 {unpadded_sizes[-1] / 1000:.1f}")

    print()
    print("### 役割ごとの1本（ゲームの音だけ）")
    print("| 役割 | 本数 | KB 中央 | KB 最大 | 秒 中央 | 秒 最大 | PADDING を除いた KB/秒 中央 |")
    print("|---|---:|---:|---:|---:|---:|---:|")
    for role in ("操作", "不成立", "ミス", "クリア"):
        group = [row for row in rows if row["role"] == role]
        kb = sorted(row["bytes"] / 1000 for row in group)
        sec = sorted(row["seconds"] for row in group)
        rate = sorted((row["bytes"] - row["padding_bytes"]) / 1000 / row["seconds"] for row in group if row["seconds"] > 0)
        print(f"| {role} | {len(group)} | {statistics.median(kb):.1f} | {kb[-1]:.1f} | "
              f"{statistics.median(sec):.3f} | {sec[-1]:.3f} | {statistics.median(rate):.1f} |")

    if with_levels:
        print()
        print("### 役割ごとの大きさ（ゲームの音だけ、50ms 最大 RMS dBFS）")
        for role in ("操作", "不成立", "ミス", "クリア"):
            values = sorted(row["rms50_db"] for row in rows if row["role"] == role and row.get("rms50_db") is not None)
            if values:
                print(f"- {role}: 最小 {values[0]:.1f}・中央 {statistics.median(values):.1f}・最大 {values[-1]:.1f}（{len(values)} 本）")
        print()
        print("### 盤面のマスに置く・消す操作の音（近い前例）")
        print("| 持ち主 | 名前 | KB | 秒 | ピーク dBFS | 50ms 最大 RMS dBFS |")
        print("|---|---|---:|---:|---:|---:|")
        near = {
            ("takuzu", "tile-a-placed"), ("takuzu", "tile-b-placed"), ("takuzu", "emptied"), ("takuzu", "invalid"),
            ("minesweeper", "flag-placed"), ("minesweeper", "flag-removed"),
            ("nanpure", "digit-entered"), ("nanpure", "note-added"), ("nanpure", "note-removed"),
            ("nanpure", "mistake-entered"), ("reflection", "piece-placed"),
        }
        for row in rows:
            if (row["owner"], row["name"]) in near and row.get("rms50_db") is not None:
                print(f"| {row['owner']} | {row['name']} | {row['bytes'] / 1000:.1f} | {row['seconds']:.3f} | "
                      f"{row['peak_db']:.1f} | {row['rms50_db']:.1f} |")
        print()
        print("### クリアの仕上げの音（和音・終わりの音）")
        for row in rows:
            if row["role"] == "クリア" and any(word in row["name"] for word in ("chord", "end", "finish", "strike")) \
                    or (row["role"] == "クリア" and row["name"] == "cleared"):
                print(f"- {row['owner']}/{row['name']}: {row['bytes'] / 1000:.1f} KB・{row['seconds']:.3f} 秒・"
                      f"RMS {row['rms50_db']:.1f} dBFS")
    return {"all_bytes": all_bytes, "all_unpadded": all_unpadded, "games": games}


def report_budget(totals: dict) -> None:
    print()
    print("## 2. 4秒で全部を読み込むのに要る下りの帯域（算術の試算）")
    print("往復・同時接続・デコードを入れない。bytes×8 / 4秒。")
    base = totals["all_bytes"]
    sizes = sorted(value["bytes"] for value in totals["games"].values())
    candidates = {
        "今": 0,
        "+ゲームの中央": statistics.median(sizes),
        "+30KB（美術館の目安）": 30_000,
        "+40KB": 40_000,
        "+ゲームの最大": sizes[-1],
    }
    print("| 場合 | 合計 KB | 要る帯域 kbps | 今からの増え |")
    print("|---|---:|---:|---:|")
    for label, extra in candidates.items():
        total = base + extra
        kbps = total * 8 / (SOUND_LOADING_LIMIT_MS / 1000) / 1000
        print(f"| {label} | {total / 1000:.1f} | {kbps:.0f} | {extra / base:+.1%} |")


# ---------------------------------------------------------------------------
# 3. 美術館の1問で起きる操作
# 盤は文字列の行。'.' 白マス、'#' 数字の無い黒マス、'0'〜'4' 数字のある黒マス。
# ---------------------------------------------------------------------------

DIRECTIONS = ((1, 0), (-1, 0), (0, 1), (0, -1))


def sight_lines(grid: list[list[str]]) -> dict[tuple[int, int], set[tuple[int, int]]]:
    """白マスごとに、そこに電球を置いたら照らすマス（自分を含む）。"""
    height, width = len(grid), len(grid[0])
    seen = {}
    for r in range(height):
        for c in range(width):
            if grid[r][c] != ".":
                continue
            cells = {(r, c)}
            for dr, dc in DIRECTIONS:
                rr, cc = r + dr, c + dc
                while 0 <= rr < height and 0 <= cc < width and grid[rr][cc] == ".":
                    cells.add((rr, cc))
                    rr += dr
                    cc += dc
            seen[(r, c)] = cells
    return seen


def white_neighbors(grid: list[list[str]], r: int, c: int) -> list[tuple[int, int]]:
    height, width = len(grid), len(grid[0])
    return [(r + dr, c + dc) for dr, dc in DIRECTIONS
            if 0 <= r + dr < height and 0 <= c + dc < width and grid[r + dr][c + dc] == "."]


def count_solutions(grid: list[list[str]], limit: int = 2) -> list[set[tuple[int, int]]]:
    """解を limit 個まで数える。伝播と、照らされていないマスの候補で分ける探索（認識合わせの見本の akari.py と同じ。akari.py はリポジトリに置いていない）。"""
    seen = sight_lines(grid)
    whites = list(seen)
    numbers = [(r, c, int(grid[r][c]), white_neighbors(grid, r, c))
               for r in range(len(grid)) for c in range(len(grid[0])) if grid[r][c].isdigit()]
    solutions: list[set[tuple[int, int]]] = []

    def consistent(state: dict) -> bool:
        for _, _, n, around in numbers:
            bulbs = sum(1 for cell in around if state.get(cell) == 1)
            unknown = sum(1 for cell in around if cell not in state)
            if bulbs > n or bulbs + unknown < n:
                return False
        for white in whites:
            if state.get(white) == 1 or any(state.get(cell) == 1 for cell in seen[white]):
                continue
            if all(state.get(cell) == 0 for cell in seen[white]):
                return False
        return True

    def propagate(state: dict) -> bool:
        changed = True
        while changed:
            changed = False
            if not consistent(state):
                return False
            for white in whites:
                if state.get(white) == 1:
                    for cell in seen[white]:
                        if cell != white and cell not in state:
                            state[cell] = 0
                            changed = True
            for _, _, n, around in numbers:
                bulbs = sum(1 for cell in around if state.get(cell) == 1)
                unknown = [cell for cell in around if cell not in state]
                if unknown and bulbs == n:
                    for cell in unknown:
                        state[cell] = 0
                    changed = True
                elif unknown and bulbs + len(unknown) == n:
                    for cell in unknown:
                        state[cell] = 1
                    changed = True
            for white in whites:
                if any(state.get(cell) == 1 for cell in seen[white]):
                    continue
                candidates = [cell for cell in seen[white] if cell not in state]
                if len(candidates) == 1:
                    state[candidates[0]] = 1
                    changed = True
        return consistent(state)

    def search(state: dict) -> None:
        if len(solutions) >= limit or not propagate(state):
            return
        unknown = [white for white in whites if white not in state]
        if not unknown:
            solutions.append({white for white in whites if state[white] == 1})
            return
        best = None
        for white in whites:
            if any(state.get(cell) == 1 for cell in seen[white]):
                continue
            candidates = [cell for cell in seen[white] if cell not in state]
            if best is None or len(candidates) < len(best):
                best = candidates
        if best is None:
            for value in (1, 0):
                search({**state, unknown[0]: value})
            return
        for index, cell in enumerate(best):
            branch = {**state, cell: 1}
            for earlier in best[:index]:
                branch[earlier] = 0
            search(branch)

    search({})
    return solutions


def make_puzzle(height: int, width: int, density: float, number_fraction: float, seed: int):
    """認識合わせの見本の akari.py（リポジトリに置いていない）の make を写した。一意でなければ None。"""
    rng = random.Random(seed)
    grid = [["."] * width for _ in range(height)]
    for r in range(height):
        for c in range(width):
            if rng.random() < density:
                grid[r][c] = "#"
                grid[height - 1 - r][width - 1 - c] = "#"
    seen = sight_lines(grid)
    bulbs: set[tuple[int, int]] = set()
    lit: set[tuple[int, int]] = set()
    cells = list(seen)
    rng.shuffle(cells)
    for white in cells:
        if white not in lit:
            bulbs.add(white)
            lit |= seen[white]
    for r in range(height):
        for c in range(width):
            if grid[r][c] == "#":
                grid[r][c] = str(sum(1 for cell in white_neighbors(grid, r, c) if cell in bulbs))
    solutions = count_solutions(grid)
    if len(solutions) != 1:
        return None
    blacks = [(r, c) for r in range(height) for c in range(width) if grid[r][c].isdigit()]
    rng.shuffle(blacks)
    target = int(len(blacks) * number_fraction)
    removed = 0
    for r, c in blacks:
        if len(blacks) - removed <= target:
            break
        old = grid[r][c]
        grid[r][c] = "#"
        if len(count_solutions(grid)) == 1:
            removed += 1
        else:
            grid[r][c] = old
    return grid, solutions[0]


def play_by_reasoning(grid: list[list[str]], answer: set[tuple[int, int]]) -> dict:
    """推理する人の模型で解き、音を付けうる出来事を順に返す。"""
    seen = sight_lines(grid)
    whites = list(seen)
    numbers = [(int(grid[r][c]), white_neighbors(grid, r, c))
               for r in range(len(grid)) for c in range(len(grid[0])) if grid[r][c].isdigit()]
    bulbs: set[tuple[int, int]] = set()
    no_bulb: set[tuple[int, int]] = set()  # 置かないと分かったマス
    marks: set[tuple[int, int]] = set()  # 印を付けたマス
    lit: set[tuple[int, int]] = set()
    events: list[tuple[str, int]] = []  # ("bulb", 新しく照らしたマスの数) / ("mark", 0) / ("stuck", 0)
    satisfied_moments = 0  # 1以上の数字がちょうどになって薄くなる瞬間

    def satisfied_count() -> int:
        return sum(1 for n, around in numbers if n > 0 and sum(1 for cell in around if cell in bulbs) == n)

    def place(cell: tuple[int, int]) -> None:
        nonlocal satisfied_moments
        before = satisfied_count()
        newly = seen[cell] - lit
        bulbs.add(cell)
        lit.update(seen[cell])
        marks.discard(cell)
        events.append(("bulb", len(newly)))
        satisfied_moments += max(0, satisfied_count() - before)

    numbers_around: dict[tuple[int, int], list[tuple[int, list]]] = defaultdict(list)
    for number in numbers:
        for cell in number[1]:
            numbers_around[cell].append(number)
    over_flashes = 0  # 印へ回す途中の電球で、隣の数字が多すぎになる（一瞬赤くなる）印

    def rule_out(cell: tuple[int, int]) -> None:
        nonlocal over_flashes
        if cell in no_bulb or cell in bulbs:
            return
        no_bulb.add(cell)
        if cell not in lit:
            marks.add(cell)
            events.append(("mark", 0))
            if any(sum(1 for other in around if other in bulbs) >= n for n, around in numbers_around[cell]):
                over_flashes += 1

    while len(lit) < len(whites):
        progressed = False
        for white in whites:
            if white in lit and white not in bulbs:
                no_bulb.add(white)  # 照らされて見えているので印は付けない
        for n, around in numbers:
            placed = sum(1 for cell in around if cell in bulbs)
            open_cells = [cell for cell in around if cell not in bulbs and cell not in no_bulb]
            if open_cells and placed == n:
                for cell in open_cells:
                    rule_out(cell)
                progressed = True
            elif open_cells and placed + len(open_cells) == n:
                for cell in open_cells:
                    place(cell)
                progressed = True
            if progressed:
                break
        if progressed:
            continue
        for white in whites:
            if white in lit:
                continue
            candidates = [cell for cell in seen[white] if cell not in no_bulb and cell not in bulbs]
            if len(candidates) == 1:
                place(candidates[0])
                progressed = True
                break
        if progressed:
            continue
        # 簡単な推理で止まった。答えの電球を1つ置く（人なら深く読む所）。
        events.append(("stuck", 0))
        rest = sorted(answer - bulbs)
        place(rest[0])
    assert bulbs == answer, "模型の推理が答えと食い違った"
    return {
        "events": events,
        "whites": len(whites),
        "bulbs": len(bulbs),
        "marks_placed": sum(1 for kind, _ in events if kind == "mark"),
        "marks_left": len(marks - lit),
        "stuck": sum(1 for kind, _ in events if kind == "stuck"),
        "newly_lit": [count for kind, count in events if kind == "bulb"],
        "satisfied_moments": satisfied_moments,
        "over_flashes": over_flashes,
    }


def quantiles(values: list[float]) -> str:
    values = sorted(values)
    if not values:
        return "-"
    q = statistics.quantiles(values, n=10, method="inclusive") if len(values) >= 2 else [values[0]] * 9
    return f"最小 {values[0]}・中央 {statistics.median(values)}・90% {q[8]:.0f}・最大 {values[-1]}"


def report_play(puzzle_count: int) -> None:
    print()
    print("## 3. 美術館の1問で起きる操作（推理する人の模型）")
    configs = [
        ("7×7（L1 の見本の大きさ）", 7, 7, 0.2, 0.8),
        ("10×10（L5 の見本の大きさ）", 10, 10, 0.2, 0.3),
    ]
    for label, height, width, density, number_fraction in configs:
        results = []
        seed = 0
        tried = 0
        while len(results) < puzzle_count:
            made = make_puzzle(height, width, density, number_fraction, seed)
            tried += 1
            seed += 1
            if made is None:
                continue
            grid, answer = made
            results.append(play_by_reasoning(grid, answer))
        print()
        print(f"### {label}: 黒マスの割合 {density}・数字を残す割合 {number_fraction}、"
              f"seed 0〜{seed - 1} のうち一意だった {len(results)} 問")
        bulbs = [result["bulbs"] for result in results]
        marks = [result["marks_placed"] for result in results]
        whites = [result["whites"] for result in results]
        stuck = [result["stuck"] for result in results]
        newly = [count for result in results for count in result["newly_lit"]]
        cycle_sounds = [b + 2 * m for b, m in zip(bulbs, marks)]
        toggle_sounds = [b + m for b, m in zip(bulbs, marks)]
        satisfied = [result["satisfied_moments"] for result in results]
        print(f"- 白マス: {quantiles(whites)}")
        print(f"- 電球を置く（= 答えの電球の数）: {quantiles(bulbs)}")
        print(f"- 印を付ける（推理で置かないと分かり、まだ照らされていないマス）: {quantiles(marks)}")
        print(f"- 簡単な推理で止まって答えを1つ置いた回数: {quantiles(stuck)}")
        print(f"- 鳴る回数（タップで 電球→印→空白 と回す。印1つに 電球の音＋印の音 の2回）: {quantiles(cycle_sounds)}")
        print(f"- 鳴る回数（盤の下の切り替えで印を直接付ける）: {quantiles(toggle_sounds)}")
        print(f"- 1以上の数字がちょうどになって薄くなる瞬間: {quantiles(satisfied)}")
        flashes = [result["over_flashes"] for result in results]
        print(f"- タップで回すとき、印へ回す途中の電球で隣の数字が一瞬「多すぎる」になる印: {quantiles(flashes)}"
              f"（全問の印 {sum(marks)} 個のうち {sum(flashes)} 個、{sum(flashes) / max(1, sum(marks)):.0%}。"
              f"模型の印はどれも満たした数字（0 を含む）の周りから出るので、作りから 100% に近くなる）")
        print(f"- 電球1つで新しく照らすマス（電球のマスを含む、全問の全電球 {len(newly)} 個）: {quantiles(newly)}")
        buckets = Counter("1〜3" if n <= 3 else "4〜7" if n <= 7 else "8〜11" if n <= 11 else "12以上" for n in newly)
        print(f"  - 分布: " + "、".join(f"{key} {buckets[key]}（{buckets[key] / len(newly):.0%}）"
                                       for key in ("1〜3", "4〜7", "8〜11", "12以上")))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--levels", action="store_true", help="ffmpeg で音量も測る")
    parser.add_argument("--puzzles", type=int, default=30, help="大きさごとに数える問題の数")
    parser.add_argument("--skip-play", action="store_true")
    args = parser.parse_args()
    rows = collect_sounds(args.levels)
    totals = report_sounds(rows, args.levels)
    report_budget(totals)
    if not args.skip_play:
        report_play(args.puzzles)


if __name__ == "__main__":
    main()
