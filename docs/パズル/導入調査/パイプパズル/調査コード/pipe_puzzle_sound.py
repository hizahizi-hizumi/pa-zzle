"""パイプパズル 導入調査（音）の計測。

1. 同梱している効果音（frontend/src/**/*.flac）の本数・大きさ・長さを、ゲームごとと役割ごとにまとめる。
   アプリはタイトルでこれらすべてを読み込んでから入る（frontend/src/lib/app-launch.ts、上限 4000ms）。
   読み方と役割の分け方は、ライツアウトの lights_off_sound.py を写した。4秒で読み込むのに要る帯域は、大きさ×8÷4秒の試算。
2. 1問で回す回数と、そのうち水の届く先が広がる・減る回数。答えを知っている人が、パイプを1本ずつ、答えの向きになるまで
   右に回す模型。回す順は、乱数・水の出る所から答えの道に沿って外へ・盤の端から内へ の3つ。迷いと回し直しは入らない。
3. 水の届く先が広がったときに音を変えると、答えの向きかどうかがどれだけ伝わるか。2. の途中の盤面で、まだ回していない
   パイプのうち水に触れうるものを1本ずつ全部の向きにし、届く本数を比べる。
   届く本数がいちばん増える向きへ回し続ける解き方（広がる音に釣られる人の模型）で全部に届く割合も数える。
4. --levels: ffmpeg で PCM に戻し、50ms 窓の最大 RMS と、続けて回したときに大きくなる量を測る。
   回す音と水の音の代わりに、ほかのゲームの音を使う。音量の揺らぎと出力の圧縮は入れない。

問題は、つながりが3本以下の全域木から作り、推理だけで答えが1つに決まるもの（下の Deduction）だけを使う。決まらない所が残る間は、
そこの枝を1本ずつ付け替える。十字は無い。盤の端はつながらない。水の出る所は乱数で選んだマス。初めの向きは、答えの向きも含めた
一様な乱数。盤の大きさ・水の出る所・初めの向きは計測の条件で、仕様ではない。乱数は random.Random(seed) だけ。

    python3 docs/パズル/導入調査/パイプパズル/調査コード/pipe_puzzle_sound.py [--levels] [--boards 60]
"""

from __future__ import annotations

import argparse
import array
import math
import multiprocessing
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


# ---- 1 ----


def read_flac_header(path: Path) -> dict:
    data = path.read_bytes()
    if data[:4] != b"fLaC":
        raise ValueError(f"FLAC ではない: {path}")
    position, padding, seconds = 4, 0, 0.0
    while True:
        header = data[position]
        length = int.from_bytes(data[position + 1 : position + 4], "big")
        if header & 0x7F == 0:
            bits = int.from_bytes(data[position + 14 : position + 22], "big")
            seconds = (bits & 0xFFFFFFFFF) / (bits >> 44)
        elif header & 0x7F == 1:
            padding += 4 + length
        position += 4 + length
        if header & 0x80:
            break
    return {"seconds": seconds, "bytes": len(data), "padding": padding, "net": (len(data) - padding) / 1000}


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
    groups = defaultdict(list)
    for row in rows:
        groups[row["owner"]].append(row)
    print("| 持ち主 | 本数 | 操作 | 不成立 | ミス | クリア | PADDING を除いた KB | 秒 |")
    print("|---|---:|---:|---:|---:|---:|---:|---:|")
    counts, sizes = [], []
    for owner, group in sorted(groups.items()):
        net = sum(r["net"] for r in group)
        roles = Counter(r["role"] for r in group)
        print(f"| {owner} | {len(group)} | {roles['操作']} | {roles['不成立']} | {roles['ミス']} | {roles['クリア']} | "
              f"{net:.1f} | {sum(r['seconds'] for r in group):.2f} |")
        if owner != "(アプリ)":
            counts.append(len(group))
            sizes.append(net)
    total = sum(r["bytes"] for r in rows)
    print(f"合計 {len(rows)} 本・{total / 1000:.1f}KB（うち PADDING {sum(r['padding'] for r in rows) / 1000:.1f}KB）")
    quartiles = statistics.quantiles(sizes, n=4)
    print(f"ゲーム {len(counts)} 個。本数: {spread(counts)}。PADDING を除いた KB: {spread(sizes)}、"
          f"四分位 {quartiles[0]:.1f} / {quartiles[1]:.1f} / {quartiles[2]:.1f}")
    for role in ("操作", "不成立", "ミス", "クリア"):
        group = [r for r in rows if r["role"] == role]
        print(f"- {role} {len(group)} 本: 秒 {spread([r['seconds'] for r in group], 3)}、"
              f"1本 KB {spread([r['net'] for r in group])}、"
              f"1秒あたり KB 中央 {statistics.median(r['net'] / r['seconds'] for r in group):.1f}")
    print("4秒で全部を読み込むのに要る下りの帯域（試算）")
    for added in (0, 25, 30, 35):
        print(f"- +{added}KB: {(total + added * 1000) * 8 / SOUND_LOADING_LIMIT_MS:.0f}kbps（+{100000 * added / total:.1f}%）")


# ---- 2・3 ----

# 北・東・南・西を 1・2・4・8 とする。
OPPOSITE = {1: 4, 2: 8, 4: 1, 8: 2}


def turn(shape: int) -> int:
    return (shape << 1 & 15) | shape >> 3


def turns_of(shape: int) -> list[int]:
    """いまの向きから右に回していって出会う、違う向き（いまの向きが先頭）。"""
    found = [shape]
    while turn(found[-1]) != shape:
        found.append(turn(found[-1]))
    return found


class Grid:
    def __init__(self, size: int):
        self.size = size
        self.cells = size * size
        self.beside: list[dict[int, int]] = []
        for index in range(self.cells):
            row, column = divmod(index, size)
            self.beside.append({side: r * size + c for side, r, c in
                                ((1, row - 1, column), (2, row, column + 1), (4, row + 1, column), (8, row, column - 1))
                                if 0 <= r < size and 0 <= c < size})

    def flood(self, shapes: list[int], source: int) -> set[int]:
        wet, stack = {source}, [source]
        while stack:
            index = stack.pop()
            for side, other in self.beside[index].items():
                if other not in wet and shapes[index] & side and shapes[other] & OPPOSITE[side]:
                    wet.add(other)
                    stack.append(other)
        return wet

    def random_tree(self, rng: random.Random) -> list[int]:
        while True:
            shapes = [0] * self.cells
            inside = {rng.randrange(self.cells)}
            edges = [(index, side) for index in inside for side in self.beside[index]]
            while edges:
                index, side = edges.pop(rng.randrange(len(edges)))
                other = self.beside[index][side]
                if other in inside or bin(shapes[index]).count("1") == 3:
                    continue
                shapes[index] |= side
                shapes[other] |= OPPOSITE[side]
                inside.add(other)
                edges += [(other, s) for s, o in self.beside[other].items() if o not in inside]
            if len(inside) == self.cells:
                return shapes


class Contradiction(Exception):
    pass


class Deduction:
    """端と隣・輪・閉じた所の3つと、「この向きにすると行き詰まる」を1つ先まで試すことで、向きの候補を減らす。"""

    def __init__(self, grid: Grid, shapes: list[int]):
        self.grid = grid
        self.options = [turns_of(shape) for shape in shapes]

    def run(self) -> list[int]:
        self.options = self.settle(self.options)
        changed = True
        while changed:
            changed = False
            for index in range(self.grid.cells):
                if len(self.options[index]) == 1:
                    continue
                for option in list(self.options[index]):
                    trial = list(self.options)
                    trial[index] = [option]
                    try:
                        self.settle(trial)
                    except Contradiction:
                        self.options[index] = [o for o in self.options[index] if o != option]
                        self.options = self.settle(self.options)
                        changed = True
                        break
        return [index for index, options in enumerate(self.options) if len(options) > 1]

    def settle(self, options: list[list[int]]) -> list[list[int]]:
        options = list(options)
        beside = self.grid.beside
        while True:
            must = [0] * self.grid.cells
            may = [0] * self.grid.cells
            for index, choices in enumerate(options):
                every, some = 15, 0
                for choice in choices:
                    every &= choice
                    some |= choice
                must[index], may[index] = every, some
            on = [0] * self.grid.cells
            open_ = [0] * self.grid.cells
            for index, sides in enumerate(beside):
                for side, other in sides.items():
                    back = OPPOSITE[side]
                    if must[index] & side or must[other] & back:
                        on[index] |= side
                    elif may[index] & side and may[other] & back:
                        open_[index] |= side
            group = [-1] * self.grid.cells
            only_exits = []
            for start in range(self.grid.cells):
                if group[start] >= 0:
                    continue
                group[start], stack, members, links = start, [start], [start], 0
                while stack:
                    index = stack.pop()
                    for side, other in beside[index].items():
                        if on[index] & side:
                            links += 1
                            if group[other] < 0:
                                group[other] = start
                                stack.append(other)
                                members.append(other)
                if links // 2 >= len(members):
                    raise Contradiction
                exits = []
                for index in members:
                    for side, other in beside[index].items():
                        if open_[index] & side:
                            if group[other] == start:
                                open_[index] &= ~side
                            else:
                                exits.append((index, side))
                if len(members) < self.grid.cells:
                    if not exits:
                        raise Contradiction
                    if len(exits) == 1:
                        only_exits.append(exits[0])
            # 組に分け終えてから足す。途中で足すと、後の組の輪の数え方が狂う。
            for index, side in only_exits:
                on[index] |= side
                on[beside[index][side]] |= OPPOSITE[side]
            changed = False
            for index, choices in enumerate(options):
                allowed = on[index] | open_[index]
                kept = [c for c in choices if c & on[index] == on[index] and not c & ~allowed]
                if not kept:
                    raise Contradiction
                if len(kept) < len(choices):
                    options[index] = kept
                    changed = True
            if not changed:
                return options


def make_problem(grid: Grid, rng: random.Random) -> list[int]:
    while True:
        shapes = grid.random_tree(rng)
        unknown = Deduction(grid, shapes).run()
        for _ in range(40 * grid.size):
            if not unknown:
                return shapes
            index = rng.choice(unknown)
            side = rng.choice([s for s in grid.beside[index] if shapes[index] & s])
            other = grid.beside[index][side]
            changed = list(shapes)
            changed[index] &= ~side
            changed[other] &= ~OPPOSITE[side]
            half = grid.flood(changed, index)
            joins = [(a, s, b) for a in half for s, b in grid.beside[a].items()
                     if b not in half and (a, b) != (index, other)
                     and bin(changed[a]).count("1") < 3 and bin(changed[b]).count("1") < 3]
            if not joins:
                continue
            a, s, b = rng.choice(joins)
            changed[a] |= s
            changed[b] |= OPPOSITE[s]
            if 0 in changed:
                continue
            left = Deduction(grid, changed).run()
            if len(left) <= len(unknown):
                shapes, unknown = changed, left


def order_pipes(grid: Grid, answer: list[int], source: int, kind: str, rng: random.Random) -> list[int]:
    order = list(range(grid.cells))
    rng.shuffle(order)
    if kind == "外へ":
        distance, stack = {source: 0}, [source]
        for index in stack:
            for side, other in grid.beside[index].items():
                if answer[index] & side and other not in distance:
                    distance[other] = distance[index] + 1
                    stack.append(other)
        order.sort(key=distance.__getitem__)
    elif kind == "端から":
        last = grid.size - 1
        order.sort(key=lambda i: min(i // grid.size, i % grid.size, last - i // grid.size, last - i % grid.size))
    return order


KINDS = ("乱数", "外へ", "端から")


def measure_board(job: tuple[int, int]) -> dict:
    size, seed = job
    rng = random.Random(f"{size}-{seed}")
    grid = Grid(size)
    answer = make_problem(grid, rng)
    source = rng.randrange(grid.cells)
    start = [rng.choice(turns_of(shape)) for shape in answer]
    result: dict = {"size": size, "plays": {}, "signal": Counter(),
                    "ends": Counter(bin(s).count("1") if s not in (5, 10) else "直" for s in answer)}

    for kind in KINDS:
        play, signal = Counter(), result["signal"]
        sizes, last_growth = [], 0
        shapes = list(start)
        wet = grid.flood(shapes, source)
        order = order_pipes(grid, answer, source, kind, rng)
        for step, index in enumerate(order):
            if step % 4 == 0:
                compare_turns(grid, answer, source, shapes, wet, order[step:], signal)
            while shapes[index] != answer[index]:
                shapes[index] = turn(shapes[index])
                now = grid.flood(shapes, source)
                arrived = shapes[index] == answer[index]
                gained, lost = len(now - wet), len(wet - now)
                play["回す"] += 1
                play["着いた"] += arrived
                if gained:
                    play["広がる"] += 1
                    play["広がる・通り過ぎ"] += not arrived
                    sizes.append(gained)
                    last_growth = gained
                if lost:
                    play["減る"] += 1
                    play["減る・着いた"] += arrived
                if gained and arrived:
                    play["広がる・着いた"] += 1
                wet = now
        assert len(wet) == grid.cells
        result["plays"][kind] = (play, sizes, last_growth)

    shapes = list(start)
    wet = grid.flood(shapes, source)
    while True:
        best = (len(wet), -1, 0)
        for index in range(grid.cells):
            if index not in wet and not any(other in wet for other in grid.beside[index].values()):
                continue
            kept = shapes[index]
            for option in turns_of(kept)[1:]:
                shapes[index] = option
                count = len(grid.flood(shapes, source))
                if count > best[0]:
                    best = (count, index, option)
            shapes[index] = kept
        if best[1] < 0:
            break
        shapes[best[1]] = best[2]
        wet = grid.flood(shapes, source)
    result["greedy"] = len(wet) / grid.cells
    return result


def compare_turns(grid: Grid, answer: list[int], source: int, shapes: list[int], wet: set[int],
                  waiting: list[int], signal: Counter) -> None:
    for index in waiting:
        if index not in wet and not any(other in wet for other in grid.beside[index].values()):
            continue
        kept = shapes[index]
        reach = {}
        for option in turns_of(kept):
            shapes[index] = option
            reach[option] = grid.flood(shapes, source)
        shapes[index] = kept
        right = len(reach[answer[index]])
        for option, now in reach.items():
            if option != answer[index]:
                signal["比べた"] += 1
                signal["勝ち"] += right > len(now)
                signal["同じ"] += right == len(now)
            # option へ回したときに、その直前の向きから広がったか
            before = next(o for o in reach if turn(o) == option)
            correct = option == answer[index]
            signal["向き"] += 1
            signal["答え"] += correct
            if now - reach[before]:
                signal["広がる"] += 1
                signal["広がる・答え"] += correct
            elif reach[before] - now:
                signal["減るだけ"] += 1
                signal["減るだけ・答え"] += correct


def report_play(boards: dict[int, int]) -> None:
    print("\n## 2・3. 1問で回す回数と、水の届く先の変わり方")
    jobs = [(size, seed) for size, count in boards.items() for seed in range(count)]
    jobs.sort(reverse=True)
    with multiprocessing.Pool(4) as pool:
        results = pool.map(measure_board, jobs, chunksize=1)
    for size in boards:
        group = [r for r in results if r["size"] == size]
        ends = sum((r["ends"] for r in group), Counter())
        total = sum(ends.values())
        print(f"\n### {size}×{size}（{len(group)}問）")
        print(f"- パイプの割合: 行き止まり {ends[1] / total:.0%}・まっすぐ {ends['直'] / total:.0%}・"
              f"曲がり {ends[2] / total:.0%}・三つまた {ends[3] / total:.0%}")
        for kind in KINDS:
            plays = [r["plays"][kind] for r in group]
            sums = sum((p[0] for p in plays), Counter())
            taps = [p[0]["回す"] for p in plays]
            grown = [size_ for p in plays for size_ in p[1]]
            print(f"- {kind}: 回す {spread(taps, 0)}。広がる 中央 {statistics.median(p[0]['広がる'] for p in plays):.0f}回"
                  f"（回すうち {sums['広がる'] / sums['回す']:.0%}、そのうち途中の向きで通り過ぎる "
                  f"{sums['広がる・通り過ぎ'] / sums['広がる']:.0%}）。減る 中央 "
                  f"{statistics.median(p[0]['減る'] for p in plays):.0f}回"
                  f"（回すうち {sums['減る'] / sums['回す']:.0%}、答えの向きに着いた回なのに減る "
                  f"{sums['減る・着いた'] / sums['着いた']:.0%}）。答えの向きに着いた回で広がる "
                  f"{sums['広がる・着いた'] / sums['着いた']:.0%}")
            print(f"  - 1回で広がる本数: 中央 {statistics.median(grown):.0f}・上位1割の境 "
                  f"{statistics.quantiles(grown, n=10)[-1]:.0f}・最大 {max(grown)}。最後に広がる本数 "
                  f"{spread([p[2] for p in plays], 0)}")
        signal = sum((r["signal"] for r in group), Counter())
        print(f"- 届く本数は答えの向きのほうが多い割合（同じ値は半分）: "
              f"{(signal['勝ち'] + signal['同じ'] / 2) / signal['比べた']:.1%}（同じ値 {signal['同じ'] / signal['比べた']:.0%}）")
        print(f"- 回した後の向きが答えの割合: 全体 {signal['答え'] / signal['向き']:.0%}、"
              f"広がったとき {signal['広がる・答え'] / signal['広がる']:.0%}、"
              f"減るだけのとき {signal['減るだけ・答え'] / signal['減るだけ']:.0%}")
        greedy = [r["greedy"] for r in group]
        print(f"- いちばん広がる向きへ回し続けて全部に届く {sum(g == 1 for g in greedy) / len(greedy):.0%}。"
              f"止まったときに届いている割合の中央 {statistics.median(greedy):.0%}")


# ---- 4 ----


def decode(path: Path) -> list[float]:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(RATE), "-"],
                         check=True, capture_output=True).stdout
    samples = array.array("h")
    samples.frombytes(raw)
    if sys.byteorder == "big":
        samples.byteswap()
    return [value / 32768 for value in samples]


def rms50(signal: list[float]) -> float:
    window = RATE // 20
    padded = signal + [0.0] * max(0, window - len(signal))
    running = best = sum(v * v for v in padded[:window])
    for index in range(window, len(padded)):
        running += padded[index] ** 2 - padded[index - window] ** 2
        best = max(best, running)
    return 20 * math.log10(math.sqrt(best / window)) if best > 0 else -math.inf


def mix(parts: list[tuple[list[float], float, float]]) -> list[float]:
    """(音, 始まりの ms, 音量) を重ねる。"""
    placed = [(signal, round(at * RATE / 1000), volume) for signal, at, volume in parts]
    mixed = [0.0] * max(len(signal) + at for signal, at, _ in placed)
    for signal, at, volume in placed:
        for offset, value in enumerate(signal):
            mixed[at + offset] += value * volume
    return mixed


NEAR = (("packing-puzzle", "piece-turned"), ("lights-off", "press"), ("takuzu", "tile-a-placed"),
        ("slide-puzzle", "slid"), ("line-connect", "thread-drawn"), ("line-connect", "blocked"),
        ("water-sort", "pour-drop-1"), ("water-sort", "pour-drop-2"), ("water-sort", "pour-drop-3"),
        ("water-sort", "tube-rattle"), ("bridges", "bridge-removed"), ("fleet-puzzle", "water-placed"),
        ("minesweeper", "flag-placed"), ("minesweeper", "flag-removed"), ("nurikabe", "clue-rejected"),
        ("lights-off", "clear-chord"), ("line-connect", "clear-finish"))
TURNS = (("packing-puzzle", "piece-turned"), ("lights-off", "press"), ("slide-puzzle", "slid"))
WATERS = (("water-sort", "pour-drop-1"), ("bridges", "bridge-removed"))


def report_levels(rows: list[dict]) -> None:
    if shutil.which("ffmpeg") is None:
        print("\n## 4. ffmpeg が無いので飛ばした")
        return
    print("\n## 4. 音量（50ms 窓の最大 RMS dBFS）")
    found = {}
    for row in rows:
        row["signal"] = decode(row["path"])
        row["rms"] = rms50(row["signal"])
        found[row["owner"], row["name"]] = row
    for role in ("操作", "不成立", "ミス", "クリア"):
        print(f"- {role}: {spread([r['rms'] for r in rows if r['role'] == role])}")
    finishes = [r for r in rows if r["role"] == "クリア" and any(w in r["name"] for w in ("chord", "finish", "end"))]
    print(f"- クリアの仕上げ（名前に chord・finish・end、{len(finishes)}本）: {spread([r['rms'] for r in finishes])}、"
          f"秒 {spread([r['seconds'] for r in finishes], 2)}、KB {spread([r['net'] for r in finishes])}")
    print("| 近い前例 | 秒 | KB | RMS |\n|---|---:|---:|---:|")
    for key in NEAR:
        if key in found:
            row = found[key]
            print(f"| {'/'.join(key)} | {row['seconds']:.3f} | {row['net']:.1f} | {row['rms']:.1f} |")
    print("同じパイプを3回続けて回したときの増え方（1回だけとの差 dB。水の音は回す音と同じ大きさにそろえてから重ねる）")
    for key in TURNS:
        turn_row = found[key]
        cells = []
        for gap in (120, 160, 200):
            turns = [(turn_row["signal"], gap * n, 1.0) for n in range(3)]
            cells.append(f"{gap}ms 回す音だけ {rms50(mix(turns)) - turn_row['rms']:+.1f}")
            for water_key in WATERS:
                water = found[water_key]
                level = 10 ** ((turn_row["rms"] - water["rms"]) / 20)
                for label, share in (("同じ", 1.0), ("半分", 0.5)):
                    drops = [(water["signal"], gap * n + 60, level * share) for n in range(3)]
                    cells.append(f"＋{water_key[0]}を{label} {rms50(mix(turns + drops)) - turn_row['rms']:+.1f}")
        print(f"- {'/'.join(key)}（{turn_row['seconds']:.3f}秒）: " + "、".join(cells))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--levels", action="store_true")
    parser.add_argument("--boards", type=int, default=60)
    arguments = parser.parse_args()
    rows = collect_sounds()
    report_sounds(rows)
    count = arguments.boards
    report_play({5: count, 6: count, 7: count, 8: count, 10: max(1, count // 4)})
    if arguments.levels:
        report_levels(rows)


if __name__ == "__main__":
    main()
