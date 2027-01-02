"""ペグソリティア 導入調査（音）の計測。

1. 同梱している効果音（frontend/src/**/*.flac）の本数・大きさ・長さを、ゲームごとと役割ごとにまとめる。
   アプリはタイトルでこれらすべてを読み込んでから入る（frontend/src/lib/app-launch.ts、上限 4000ms）。
   読み方と役割の分け方は、ライツアウトの lights_off_sound.py を写し、役割の指定を足した。
2. 4秒で全部を読み込むのに要る下りの帯域の試算（大きさ×8÷4秒。往復・同時接続・デコードは入れない）。
3. 跳びごとに音を変えると、正しい跳び（跳んだ後も1つにできる跳び）かどうかがどれだけ伝わるか。
   1つのペグから逆に跳ばして作った並びを、正しい跳びだけを乱数で選んで進め、正しい跳びと間違った跳びの
   両方がある局面で、2つの跳びの性質を比べる。
4. 行き詰まりの知らせと跳びの音が、何回鳴るか。跳べる跳びを同じ確率で選ぶ人の模型（厳密に計算する）と、
   d 回先まで続けて跳べることを確かめて選ぶ人の模型（1問20回の試行）で数える。
   1つにできなくなってからも跳び続ける回数も数える。
5. --levels: ffmpeg で PCM に戻し、50ms 窓の最大 RMS、音が 20dB 下がるまでの時間、
   1回の跳びで2つの音を続けて鳴らしたときの大きさの増え方を測る。

十字の33穴の盤とペグの数は計測の条件で、仕様ではない。乱数は random.Random(seed) だけ。5. のほかは標準ライブラリだけで動く。

    python3 docs/パズル/導入調査/ペグソリティア/調査コード/peg_solitaire_sound.py [--levels] [--boards 150]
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
from collections import Counter, defaultdict
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[5]
SOURCE = REPOSITORY / "frontend/src"
SOUND_LOADING_LIMIT_MS = 4000
RATE = 48000

REJECTED = ("invalid", "rejected", "blocked", "refused", "given-pressed", "repelled", "tree-rustled", "tube-rattle")
CLEARS = {("slide-puzzle", "ring-traced"), ("slide-puzzle", "ring-closed"), ("water-sort", "rack-chime"),
          ("water-sort", "tube-lift"), ("shikaku", "lit"), ("shikaku", "housed")}
MISTAKES = ("mistake-entered", "mine-stepped", "refuted", "exhausted")


def role_of(owner: str, stem: str) -> str:
    if owner == "(アプリ)":
        return "アプリ"
    if stem.startswith("clear") or (owner, stem) in CLEARS:
        return "クリア"
    if any(word in stem for word in REJECTED):
        return "不成立"
    if stem in MISTAKES:
        return "ミス・使い切り"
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
            info = {"rate": rate, "channels": ((bits >> 41) & 7) + 1, "bits": ((bits >> 36) & 31) + 1,
                    "seconds": (bits & 0xFFFFFFFFF) / rate}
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
    roles = ("操作", "不成立", "ミス・使い切り", "クリア")
    print("| 持ち主 | 本数 | " + " | ".join(roles) + " | KB | PADDING を除いた KB | 秒 |")
    print("|---|" + "---:|" * 8)
    counts, sizes = [], []
    for owner, group in sorted(groups.items()):
        size = sum(r["bytes"] for r in group) / 1000
        net = sum(r["bytes"] - r["padding"] for r in group) / 1000
        by_role = Counter(r["role"] for r in group)
        print(f"| {owner} | {len(group)} | " + " | ".join(str(by_role[role]) for role in roles)
              + f" | {size:.1f} | {net:.1f} | {sum(r['seconds'] for r in group):.2f} |")
        if owner != "(アプリ)":
            counts.append(len(group))
            sizes.append(net)
    total = sum(r["bytes"] for r in rows)
    padding = sum(r["padding"] for r in rows)
    print(f"合計 {len(rows)} 本・{total / 1000:.1f}KB・PADDING {padding / 1000:.1f}KB・"
          f"{sum(r['seconds'] for r in rows):.2f} 秒")
    print(f"ゲーム {len(counts)} 個。本数: {spread(counts)}。PADDING を除いた KB: {spread(sizes)}")
    print("PADDING を除いた KB の四分位: " + " / ".join(f"{q:.1f}" for q in statistics.quantiles(sizes, n=4)))
    for role in roles:
        group = [r for r in rows if r["role"] == role]
        print(f"- {role} {len(group)} 本: 秒 {spread([r['seconds'] for r in group], 3)}、"
              f"1本 KB {spread([(r['bytes'] - r['padding']) / 1000 for r in group])}、"
              f"1秒あたり KB 中央 "
              f"{statistics.median((r['bytes'] - r['padding']) / 1000 / r['seconds'] for r in group):.1f}")
    print("\n## 2. 4秒で全部を読み込むのに要る下りの帯域（試算）")
    for label, added in (("今", 0), ("+20KB", 20000), ("+25KB", 25000), ("+ゲームの最大", max(sizes) * 1000)):
        needed = (total + added) * 8 / SOUND_LOADING_LIMIT_MS
        print(f"- {label}: {needed:.0f}kbps（+{100 * added / total:.1f}%）")


# ---- 3・4 ----

CELLS = [(r, c) for r in range(7) for c in range(7) if 2 <= r <= 4 or 2 <= c <= 4]
INDEX = {cell: index for index, cell in enumerate(CELLS)}
JUMPS = []  # (跳ぶペグ, 跳び越されるペグ, 跳び先)
for row, column in CELLS:
    for dr, dc in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        over, landing = (row + dr, column + dc), (row + 2 * dr, column + 2 * dc)
        if over in INDEX and landing in INDEX:
            JUMPS.append((INDEX[row, column], INDEX[over], INDEX[landing]))
JUMP_MASKS = [(1 << s | 1 << o, 1 << t, 1 << s | 1 << o | 1 << t, s, o, t) for s, o, t in JUMPS]
NEIGHBOURS = [sum(1 << INDEX[r + dr, c + dc] for dr in (-1, 0, 1) for dc in (-1, 0, 1)
                  if (dr or dc) and (r + dr, c + dc) in INDEX) for r, c in CELLS]


def jumps_of(pegs: int) -> list[tuple[int, int, int]]:
    """跳べる跳びを、(跳んだ後の並び, 跳ぶペグの元の穴, 跳び先) で返す。"""
    return [(pegs ^ change, s, t) for need, empty, change, s, _, t in JUMP_MASKS
            if pegs & need == need and not pegs & empty]


WIN_CHANCE: dict[int, float] = {}


def win_chance(pegs: int) -> float:
    """跳べる跳びを同じ確率で選び続けて1つにできる確率。0 なら、もう1つにできない。"""
    if pegs & (pegs - 1) == 0:
        return 1.0
    known = WIN_CHANCE.get(pegs)
    if known is None:
        options = jumps_of(pegs)
        known = sum(win_chance(after) for after, _, _ in options) / len(options) if options else 0.0
        WIN_CHANCE[pegs] = known
    return known


def is_together(pegs: int) -> bool:
    reached = pegs & -pegs
    while True:
        grown = reached
        for index in range(len(CELLS)):
            if reached >> index & 1:
                grown |= NEIGHBOURS[index] & pegs
        if grown == reached:
            return reached == pegs
        reached = grown


def make_problem(rng: random.Random, count: int) -> int | None:
    pegs = 1 << rng.randrange(len(CELLS))
    while pegs.bit_count() < count:
        options = [pegs ^ change for need, empty, change, *_ in JUMP_MASKS if pegs & empty and not pegs & need]
        if not options:
            return None
        pegs = rng.choice(options)
    return pegs if is_together(pegs) else None


def can_go_on(pegs: int, depth: int) -> bool:
    """あと depth 回続けて跳べるか、その前に1つになるか。"""
    if pegs & (pegs - 1) == 0 or depth == 0:
        return True
    return any(can_go_on(after, depth - 1) for after, _, _ in jumps_of(pegs))


def compare(pairs: list[tuple[float, float]]) -> float:
    """正しい跳びの値のほうが大きい割合。同じ値は半分と数える。手がかりが無ければ 0.5。"""
    return sum(1 if good > bad else 0.5 if good == bad else 0 for good, bad in pairs) / len(pairs)


def measure_play(count: int, boards: int, trials: int = 20) -> None:
    WIN_CHANCE.clear()
    rng = random.Random(f"peg-sound-{count}")
    problems: set[int] = set()
    ordered = []
    while len(ordered) < boards:
        pegs = make_problem(rng, count)
        if pegs is not None and pegs not in problems:
            problems.add(pegs)
            ordered.append(pegs)

    after_counts, again, near = [], [], []
    continuing, other = [0, 0], [0, 0]
    mixed = states = chained = jumps = 0
    for start in ordered:
        pegs, last = start, None
        while pegs & (pegs - 1):
            options = jumps_of(pegs)
            good = [o for o in options if win_chance(o[0]) > 0]
            bad = [o for o in options if win_chance(o[0]) == 0]
            states += 1
            if bad:
                mixed += 1
                for g in good:
                    for b in bad:
                        after_counts.append((len(jumps_of(g[0])), len(jumps_of(b[0]))))
                        again.append(tuple(any(s == x[2] for _, s, _ in jumps_of(x[0])) for x in (g, b)))
                        near.append(tuple((NEIGHBOURS[x[2]] & x[0]).bit_count() for x in (g, b)))
                if any(o[1] == last for o in options):
                    for o in options:
                        tally = continuing if o[1] == last else other
                        tally[0] += win_chance(o[0]) > 0
                        tally[1] += 1
            chosen = rng.choice(good)
            jumps += 1
            chained += chosen[1] == last
            pegs, last = chosen[0], chosen[2]

    chances = [win_chance(p) for p in ordered]
    print(f"\n### ペグ {count} 個（{boards}問、1問の跳び {count - 1} 回、途中の局面 {states}）")
    print(f"- 正しい跳びと間違った跳びの両方がある局面 {mixed / states:.0%}")
    print(f"- 正しい跳びのほうが大きい割合（同じ値は半分）: 跳んだ後に跳べる跳びの数 {compare(after_counts):.2f}、"
          f"同じペグがもう一度跳べる {compare(again):.2f}、跳び先のまわりのペグの数 {compare(near):.2f}")
    print(f"- 直前に跳んだペグをもう一度跳ばせる局面で、正しい割合: 続けて跳ばす {continuing[0] / continuing[1]:.0%}、"
          f"ほかのペグを跳ばす {other[0] / other[1]:.0%}")
    print(f"- 正しい跳びを乱数で選んだとき、同じペグを続けて跳ばす跳び {chained / jumps:.0%}")
    print(f"- 乱数で跳ぶ人が行き詰まる割合（問題ごと）: {spread([100 * (1 - c) for c in chances], 0)}%。"
          f"始めから解き直して1つにするまでに行き詰まる回数: {spread([(1 - c) / c for c in chances])}")
    for depth in (0, 1, 2, 3):
        stuck = lost_jumps = all_jumps = 0
        left, delays = [], []
        for start in ordered:
            for _ in range(trials):
                pegs, lost = start, 0
                while True:
                    options = jumps_of(pegs)
                    if not options:
                        break
                    ahead = [o for o in options if can_go_on(o[0], depth)] if depth else options
                    pegs = rng.choice(ahead or options)[0]
                    all_jumps += 1
                    if lost:
                        lost += 1
                        lost_jumps += 1
                    elif win_chance(pegs) == 0:
                        lost = 1
                if pegs & (pegs - 1):
                    stuck += 1
                    left.append(pegs.bit_count())
                    delays.append(lost - 1)
        plays = boards * trials
        print(f"- {depth} 回先まで続けて跳べるかを見て選ぶ人: 行き詰まる {stuck / plays:.0%}、"
              f"1つにできなくなった後の跳び {lost_jumps / all_jumps:.0%}、"
              f"1つにできなくなってから行き詰まるまでの跳び {spread(delays, 0)}、"
              f"行き詰まったとき残るペグ {spread(left, 0)}")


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


def fall_ms(signal: list[float], drop_db: float = 20) -> float:
    """5ms 窓の RMS がいちばん大きい所から drop_db 下がり、その後も戻らなくなるまでの、鳴り始めからの時間。"""
    window = RATE // 200
    levels = [to_db(math.sqrt(sum(v * v for v in signal[i : i + window]) / window))
              for i in range(0, len(signal), window)]
    loud = [i for i, level in enumerate(levels) if level > max(levels) - drop_db]
    return (loud[-1] + 1) * 5


def followed(signal: list[float], gap_ms: int, second_db: float) -> list[float]:
    step, gain = RATE * gap_ms // 1000, 10 ** (second_db / 20)
    mixed = signal + [0.0] * step
    for index, value in enumerate(signal):
        mixed[index + step] += value * gain
    return mixed


NEAR = {("loop-puzzle", "line-drawn"), ("skyscrapers", "built"), ("hakoiri-musume", "piece-slid"),
        ("tsume-shogi", "piece-moved"), ("shikaku", "furnished"), ("magic-square", "placed"),
        ("shuttle-parking", "boarded-1"), ("lights-off", "press"), ("kotoba-ate", "exhausted"),
        ("hitofude-puzzle", "blocked"), ("shuttle-parking", "blocked"), ("solitaire", "placement-rejected"),
        ("slide-puzzle", "slid"), ("parking-jam", "cleared"), ("loop-puzzle", "clear-chord"),
        ("lights-off", "clear-chord")}


def report_levels(rows: list[dict]) -> None:
    if shutil.which("ffmpeg") is None:
        print("\n## 5. ffmpeg が無いので飛ばした")
        return
    print("\n## 5. 音量（50ms 窓の最大 RMS dBFS）と、20dB 下がるまでの時間")
    for row in rows:
        row["signal"] = decode(row["path"])
        row["rms"] = rms50(row["signal"])
        row["fall"] = fall_ms(row["signal"])
    for role in ("操作", "不成立", "ミス・使い切り", "クリア"):
        group = [r for r in rows if r["role"] == role]
        print(f"- {role}: 音量 {spread([r['rms'] for r in group])}、20dB 下がるまで ms {spread([r['fall'] for r in group], 0)}")
    finishes = [r for r in rows if r["role"] == "クリア" and any(w in r["name"] for w in ("chord", "finish", "end"))]
    print(f"- クリアの仕上げ（名前に chord・finish・end、{len(finishes)}本）: {spread([r['rms'] for r in finishes])}、"
          f"秒 {spread([r['seconds'] for r in finishes], 2)}")
    print("| 近い前例 | 秒 | 音量 | 20dB 下がるまで ms |\n|---|---:|---:|---:|")
    for row in rows:
        if (row["owner"], row["name"]) in NEAR:
            print(f"| {row['owner']}/{row['name']} | {row['seconds']:.3f} | {row['rms']:.1f} | {row['fall']:.0f} |")
    short = [r for r in rows if r["role"] == "操作" and r["seconds"] <= 0.1]
    print(f"0.1秒以下の操作の音 {len(short)}本: 20dB 下がるまで "
          + "、".join(f"{ms}ms 以内 {sum(r['fall'] <= ms for r in short) / len(short):.0%}" for ms in (40, 60, 80, 100)))
    print("同じ音を 4dB 小さくして続けて鳴らしたときの増え方（1回だけとの差 dB）: " + "、".join(
        f"{gap}ms 後 {spread([rms50(followed(r['signal'], gap, -4)) - r['rms'] for r in short])}"
        for gap in (20, 40, 60, 80)))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--levels", action="store_true")
    parser.add_argument("--boards", type=int, default=150)
    arguments = parser.parse_args()
    rows = collect_sounds()
    report_sounds(rows)
    print("\n## 3・4. 跳びの性質と正しさ、行き詰まる回数")
    for count in (6, 8, 10, 12):
        measure_play(count, arguments.boards)
    if arguments.levels:
        report_levels(rows)


if __name__ == "__main__":
    main()
