"""ましゅ（真珠つなぎ）導入調査（音）の計測。

1. 同梱している効果音（frontend/src/**/*.flac）の本数・大きさ・長さ・音量と、全部を4秒で読み込むのに要る帯域（算術）。
   アプリはタイトルでこれらを全部読み込み、4秒で打ち切る（frontend/src/frontend.tsx、frontend/src/lib/app-launch.ts）。
2. 1問で音を付けうる瞬間の回数。盤は「ランダムな輪 → 置ける丸を全部置く → 推理で解けるまま減らす」で作る。
   解き方は、1マスの通り方の絞り込みと、輪を早く閉じない読みで決まった順に引く模型（条件 look だけ1段の仮置きも使う）。
   迷い・引き直し・誤りは入っていない。盤の大きさと丸の減らし方は計測の条件で、仕様ではない。
3. 題材の案ごとに試しの音を合成し、大きさ・重心・小さなスピーカーに残りやすい割合と、同梱の音とのへだたりを測る。
   へだたりは帯域ごとの強さの形と、時間ごとの音量の形の差（dB）の平均で、聞こえ方そのものではない。
   試しの音は見積もりのための物で、人が聞いて選んだものではない。
4. なぞって続けて鳴ったときの音量の積み上がりと、40ms ずつずらして鳴らすときの遅れ（算術）。

    python3 docs/パズル/導入調査/ましゅ/調査コード/pearl_loop_sound.py \
        [--puzzles 20] [--also <ループパズルのある別の worktree>] [--write <試しの音の書き出し先>]

標準ライブラリだけで書いてある。1. の音量と 3. の FLAC の書き出しには ffmpeg が要る。乱数の種は固定。
音の測り方と弦の模型は、スリザーリンクの調査コード（loop_puzzle_sound.py）と同じにして、値を比べられるようにした。
"""

from __future__ import annotations

import argparse
import array
import cmath
import math
import random
import statistics
import subprocess
import tempfile
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[5]
RATE = 48000
LIMIT_SECONDS = 4.0  # frontend/src/lib/app-launch.ts の SOUND_LOADING_LIMIT_MS
STAGGER_MS = 40  # ループパズルの OPERATION_SOUND_INTERVAL_MS
median = statistics.median


# --- 音の測り方 ---------------------------------------------------------------

def flac_blocks(data: bytes) -> tuple[list[tuple[int, bytes]], int]:
    assert data[:4] == b"fLaC"
    blocks, at = [], 4
    while True:
        last, kind, length = data[at] & 0x80, data[at] & 0x7F, int.from_bytes(data[at + 1:at + 4], "big")
        blocks.append((kind, data[at + 4:at + 4 + length]))
        at += 4 + length
        if last:
            return blocks, at


def without_padding(data: bytes) -> bytes:
    blocks, at = flac_blocks(data)
    kept = [block for block in blocks if block[0] != 1]
    return b"fLaC" + b"".join(bytes([kind | (0x80 if i == len(kept) - 1 else 0)]) + len(body).to_bytes(3, "big") + body
                              for i, (kind, body) in enumerate(kept)) + data[at:]


def decode(path: Path) -> list[float]:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(RATE), "-"],
                         check=True, capture_output=True).stdout
    return [value / 32768 for value in array.array("h", raw)]


def rms50_db(signal: list[float]) -> float:
    window = min(len(signal), RATE // 20)
    running = best = sum(value * value for value in signal[:window])
    for index in range(window, len(signal)):
        running += signal[index] ** 2 - signal[index - window] ** 2
        best = max(best, running)
    return 10 * math.log10(max(best / window, 1e-12))


def spectrum(signal: list[float], size: int = 8192) -> list[float]:
    def fft(x: list[complex]) -> list[complex]:
        n = len(x)
        if n == 1:
            return x
        even, odd = fft(x[::2]), fft(x[1::2])
        turned = [cmath.exp(-2j * math.pi * k / n) * odd[k] for k in range(n // 2)]
        return [e + t for e, t in zip(even, turned)] + [e - t for e, t in zip(even, turned)]

    values = [complex(v) for v in (signal[:size] + [0.0] * (size - len(signal)))]
    return [abs(v) ** 2 for v in fft(values)[:size // 2]]


BANDS = [150 * 2 ** (k * 6.5 / 20) for k in range(21)]  # 150Hz から 6.5 オクターブを20に分ける


def shape(signal: list[float]) -> dict:
    """重心・500Hz 以上の割合・減り方と、へだたりに使う帯域と音量の形（どちらも最大を 0dB、下は −40dB で切る）。"""
    power = spectrum(signal)
    hz = [k * RATE / 8192 for k in range(len(power))]
    total = sum(power) or 1.0
    in_bands = [sum(p for f, p in zip(hz, power) if low <= f < high) for low, high in zip(BANDS, BANDS[1:])]
    hop = RATE // 200
    start = next((i for i, v in enumerate(signal) if abs(v) > 0.05 * max(map(abs, signal))), 0)
    level = [sum(v * v for v in signal[i:i + hop]) / hop for i in range(start, len(signal), hop)]
    peak = level.index(max(level))
    decibels = lambda values: [max(-40.0, 10 * math.log10(max(v, 1e-15) / max(values))) for v in values]
    envelope = decibels(level)
    return {"centroid": sum(f * p for f, p in zip(hz, power)) / total,
            "above": sum(p for f, p in zip(hz, power) if f >= 500) / total,
            "decay": 5 * next((i - peak for i in range(peak, len(level)) if envelope[i] < -20), len(level) - peak),
            "bands": decibels(in_bands), "envelope": (envelope + [-40.0] * 30)[:30]}


def apart(a: dict, b: dict) -> float:
    difference = lambda key: statistics.fmean(abs(x - y) for x, y in zip(a[key], b[key]))
    return (difference("bands") + difference("envelope")) / 2


# --- 1. 同梱している効果音 -------------------------------------------------------

REJECTED = {"blocked", "invalid", "rejected", "placement-rejected"}
MISTAKE = {"mistake-entered", "mine-stepped", "refuted"}


def load_existing(also: Path | None) -> list[dict]:
    files = sorted((REPOSITORY / "frontend/src").glob("**/*.flac"))
    here = {path.relative_to(REPOSITORY) for path in files}
    if also:
        files += [path for path in sorted((also / "frontend/src/games").glob("**/*.flac")) if path.relative_to(also) not in here]
    rows = []
    for path in files:
        added = also is not None and path.is_relative_to(also)
        parts = path.relative_to((also if added else REPOSITORY) / "frontend/src").parts
        data = path.read_bytes()
        blocks, _ = flac_blocks(data)
        bits = int.from_bytes(blocks[0][1][10:18], "big")
        owner = parts[1] if parts[0] == "games" else "(アプリ)"
        signal = decode(path)
        role = ("アプリ" if owner == "(アプリ)" else "クリア" if path.stem.startswith("clear") else
                "不成立" if path.stem in REJECTED else "ミス" if path.stem in MISTAKE else "操作")
        rows.append({"owner": owner, "name": f"{owner}/{path.stem}", "role": role, "seconds": (bits & 0xFFFFFFFFF) / (bits >> 44),
                     "bytes": len(data), "body": len(data) - sum(4 + len(b) for k, b in blocks if k == 1),
                     "rms": rms50_db(signal), "added": added, "shape": shape(signal)})
    return rows


def report_existing(rows: list[dict]) -> None:
    print("## 1. 同梱している効果音（KB は 1000 バイト。* は --also で足した作業中のゲーム）")
    print("| 持ち主 | 本数 | 合計 KB | PADDING を除いた KB | 操作の音の本数 |\n|---|---:|---:|---:|---:|")
    games = []
    for owner in sorted({row["owner"] for row in rows}):
        group = [row for row in rows if row["owner"] == owner]
        total, body = sum(r["bytes"] for r in group), sum(r["body"] for r in group)
        if owner != "(アプリ)":
            games.append((group[0]["added"], len(group), total / 1000, body / 1000))
        print(f"| {owner}{'*' if group[0]['added'] else ''} | {len(group)} | {total / 1000:.1f} | {body / 1000:.1f} | "
              f"{sum(r['role'] == '操作' for r in group)} |")
    for title, chosen in (("main のゲーム", [g for g in games if not g[0]]), ("作業中も含む", games)):
        cells = [f"{label} {min(v):.1f}・{median(v):.1f}・{max(v):.1f}" for label, index in (("本数", 1), ("KB", 2), ("PADDING を除いた KB", 3))
                 for v in [[g[index] for g in chosen]]]
        print(f"- {title} {len(chosen)} 個（最小・中央・最大）: {' / '.join(cells)}")
    print("\n| 役割 | 本数 | 秒 中央・最大 | 1本の KB 中央（PADDING 除く） | 50ms RMS dBFS 最小・中央・最大 |\n|---|---:|---:|---:|---|")
    for role in ("操作", "不成立", "ミス", "クリア"):
        group = [row for row in rows if row["role"] == role]
        levels = [row["rms"] for row in group]
        print(f"| {role} | {len(group)} | {median(r['seconds'] for r in group):.3f}・{max(r['seconds'] for r in group):.3f} | "
              f"{median(r['body'] for r in group) / 1000:.1f} | {min(levels):.1f}・{median(levels):.1f}・{max(levels):.1f} |")
    print("\n4秒で全部を読み込むのに要る下りの帯域（大きさ×8÷4秒。往復・同時接続・デコードは入れない）")
    for title, chosen in (("main", [r for r in rows if not r["added"]]), ("作業中も含む", rows)):
        total, body = sum(r["bytes"] for r in chosen), sum(r["body"] for r in chosen)
        needs = "、".join(f"+{extra}KB {(total + extra * 1000) * 8 / LIMIT_SECONDS / 1000:.0f}kbps（{extra * 1000 / total:+.1%}）" for extra in (0, 20, 25, 30))
        print(f"- {title}: {len(chosen)} 本・{total / 1000:.1f}KB（PADDING を除くと {body / 1000:.1f}KB）。{needs}")


# --- 2. 1問で起きる瞬間 ----------------------------------------------------------

STEP = ((-1, 0), (0, 1), (1, 0), (0, -1))
SHAPES = ((), (0, 2), (1, 3), (0, 1), (1, 2), (2, 3), (3, 0))


class Board:
    """辺をビットで持つ。横 r*W+c（右との間）、縦 H*W+r*W+c（下との間）。認識合わせの見本の solver.mjs と同じ番号。"""

    def __init__(self, size: int) -> None:
        self.size = size
        self.cells = [(r, c) for r in range(size) for c in range(size)]
        self.edges = [e for r, c in self.cells for d in (1, 2) if (e := self.edge(r, c, d)) >= 0]
        self.ends = {self.edge(r, c, d): (r * size + c, (r + STEP[d][0]) * size + c + STEP[d][1])
                     for r, c in self.cells for d in (1, 2) if self.edge(r, c, d) >= 0}
        self.around = [[self.edge(r, c, d) for d in range(4)] for r, c in self.cells]
        self.cache: dict = {}

    def edge(self, r: int, c: int, d: int) -> int:
        n, r2, c2 = self.size, r + STEP[d][0], c + STEP[d][1]
        if not (0 <= r < n and 0 <= c < n and 0 <= r2 < n and 0 <= c2 < n):
            return -1
        return (r if d != 0 else r2) * n + (c if d != 3 else c2) + (0 if d % 2 else n * n)

    def patterns(self, cell: int, pearl: str) -> list[tuple[int, int]]:
        """1マスの通り方。(線の辺, 引かない辺)。丸は次のマスの通り方まで含む。"""
        if (cell, pearl) in self.cache:
            return self.cache[cell, pearl]
        r, c = self.cells[cell]
        found = []
        for used in SHAPES:
            if pearl != "." and (not used or (used[0] % 2 == used[1] % 2) != (pearl == "W")):
                continue
            base = [(self.edge(r, c, d), d in used) for d in range(4)]
            onward = [self.edge(r + STEP[d][0], c + STEP[d][1], d) if base[d][0] >= 0 else -1 for d in used]
            extras = [[]] if pearl == "." else [[(e, True) for e in onward]] if pearl == "B" else [[(e, False)] for e in onward]
            for extra in extras:
                if all(e >= 0 or not on for e, on in base + extra):
                    line = sum(1 << e for e in {e for e, on in base + extra if on})
                    none = sum(1 << e for e in {e for e, on in base + extra if not on and e >= 0})
                    if not line & none:
                        found.append((line, none))
        self.cache[cell, pearl] = found
        return found

    def propagate(self, pearls: list[str], line: int, none: int, log: list | None = None) -> tuple[int, int] | None:
        ways = [self.patterns(k, p) for k, p in enumerate(pearls)]
        touches = [0] * len(ways)
        for k, options in enumerate(ways):
            for a, b in options:
                touches[k] |= a | b
        waiting = set(range(len(ways)))
        while True:
            while waiting:
                k = min(waiting)
                waiting.discard(k)
                all_line = all_none = -1
                for a, b in ways[k]:
                    if not a & none and not b & line:
                        all_line &= a
                        all_none &= b
                if all_line == -1:
                    return None
                new_line, new_none = all_line & ~line, all_none & ~none
                if new_line | new_none:
                    line, none = line | new_line, none | new_none
                    if log is not None:
                        log += [(e, True) for e in self.edges if new_line >> e & 1] + [(e, False) for e in self.edges if new_none >> e & 1]
                    waiting |= {j for j, mask in enumerate(touches) if mask & (new_line | new_none)}
            # 輪を早く閉じない読み
            parent = list(range(len(ways)))

            def find(x: int) -> int:
                while parent[x] != x:
                    parent[x] = parent[parent[x]]
                    x = parent[x]
                return x

            closed, lines = 0, [e for e in self.edges if line >> e & 1]
            for e in lines:
                a, b = map(find, self.ends[e])
                closed += a == b
                parent[a] = b
            must = {find(k) for k, p in enumerate(pearls) if p != "."} | {find(self.ends[e][0]) for e in lines}
            unknown = [e for e in self.edges if not (line | none) >> e & 1]
            if closed:
                if closed > 1 or len(must) > 1:
                    return None
                blocked = unknown
            else:
                blocked = [e for e in unknown if find(self.ends[e][0]) == find(self.ends[e][1]) and len(must) > 1]
            if not blocked:
                return line, none
            for e in blocked:
                none |= 1 << e
                if log is not None:
                    log.append((e, False))
            waiting |= {j for j, mask in enumerate(touches) if any(mask >> e & 1 for e in blocked)}

    def solve(self, pearls: list[str], look: bool, log: list | None = None) -> int | None:
        """推理だけで全部決まれば答えの線。決まらなければ None。"""
        state = self.propagate(pearls, 0, 0, log)
        while state:
            line, none = state
            unknown = [e for e in self.edges if not (line | none) >> e & 1]
            if not unknown:
                return line
            if not look:
                return None
            for e in unknown:
                bit = 1 << e
                if self.propagate(pearls, line | bit, none) is None:
                    none |= bit
                elif self.propagate(pearls, line, none | bit) is None:
                    line |= bit
                else:
                    continue
                if log is not None:
                    log.append((e, bool(line & bit)))
                break
            else:
                return None
            state = self.propagate(pearls, line, none, log)
        return None

    def loop(self, rng: random.Random) -> int:
        """マスの角で区切った内側を育て、その縁を輪にする。認識合わせの見本の gen.mjs を写した。"""
        inner = self.size - 1
        inside = {(rng.randrange(inner), rng.randrange(inner))}
        for _ in range(inner * inner * 14):
            r, c = rng.randrange(inner), rng.randrange(inner)
            flags = [(r + y, c + x) in inside for y, x in ((-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1))]
            beside = sum(flags[1::2])
            starts = sum(not flags[i] and flags[(i + 1) % 8] for i in range(8))
            if (r, c) in inside or not 1 <= beside <= 2 or starts != 1 or (beside == 2 and rng.random() < 0.7):
                continue
            inside.add((r, c))
        line = 0
        for r, c in self.cells:
            if c < inner and ((r - 1, c) in inside) != ((r, c) in inside):
                line |= 1 << self.edge(r, c, 1)
            if r < inner and ((r, c - 1) in inside) != ((r, c) in inside):
                line |= 1 << self.edge(r, c, 2)
        return line

    def ok(self, cell: int, pearl: str, line: int) -> bool:
        """見本の「決まりどおりに通った丸」の印。となりのマスは、糸が2本そろってから見る。"""
        used = [d for d in range(4) if (e := self.around[cell][d]) >= 0 and line >> e & 1]
        if len(used) != 2 or (used[0] % 2 == used[1] % 2) != (pearl == "W"):
            return False
        r, c = self.cells[cell]
        straight, turn = 0, 0
        for d in used:
            y, x = r + STEP[d][0], c + STEP[d][1]
            through = [q for q in range(4) if (e := self.edge(y, x, q)) >= 0 and line >> e & 1]
            if len(through) == 2:
                straight += d in through
                turn += d not in through
        return turn > 0 if pearl == "W" else straight == 2

    def pearls_of(self, answer: int) -> list[str]:
        pearls = []
        for k, (r, c) in enumerate(self.cells):
            used = [d for d in range(4) if (e := self.around[k][d]) >= 0 and answer >> e & 1]
            onward = [(e := self.edge(r + STEP[d][0], c + STEP[d][1], d)) >= 0 and bool(answer >> e & 1) for d in used]
            bent = len(used) == 2 and used[0] % 2 != used[1] % 2
            pearls.append("." if len(used) != 2 or all(onward) != bent else "B" if bent else "W")
        return pearls


def make_puzzle(size: int, seed: int, look: bool):
    rng, board = random.Random(seed), Board(size)
    answer = board.loop(rng)
    if answer.bit_count() < size * size * 0.5:
        return None
    pearls = board.pearls_of(answer)
    if board.solve(pearls, look) != answer:
        return None
    order = [k for k, p in enumerate(pearls) if p != "."]
    rng.shuffle(order)
    for k in order:
        kept, pearls[k] = pearls[k], "."
        if board.solve(pearls, look) != answer:
            pearls[k] = kept
    return board, answer, pearls, rng


def play(board: Board, answer: int, pearls: list[str], rng: random.Random, look: bool) -> dict:
    log: list[tuple[int, bool]] = []
    assert board.solve(pearls, look, log) == answer
    log = log[:max(i for i, (_, on) in enumerate(log) if on) + 1]  # 最後の線でクリアになる
    places = [k for k, p in enumerate(pearls) if p != "."]
    through = lambda line, k: sum(e >= 0 and line >> e & 1 for e in board.around[k]) == 2
    line, passed, fine, late = 0, 0, 0, 0
    for e, on in log:
        if on:
            before, line = line, line | 1 << e
            passed += any(through(line, k) and not through(before, k) for k in places)
            now = [k for k in places if board.ok(k, pearls[k], line) and not board.ok(k, pearls[k], before)]
            fine += bool(now)
            late += any(k not in board.ends[e] for k in now)
    # 輪に沿って1周なぞったとき、丸を通ってから次の丸を通るまでのマス数
    walk, at, last = [], board.ends[next(e for e in board.edges if answer >> e & 1)][0], -1
    while True:
        walk.append(at)
        e = next(e for e in board.around[at] if e >= 0 and answer >> e & 1 and e != last)
        at, last = sum(board.ends[e]) - at, e
        if at == walk[0]:
            break
    spots = [i for i, k in enumerate(walk) if pearls[k] != "."]
    gaps = [(b - a) % len(walk) or len(walk) for a, b in zip(spots, spots[1:] + spots[:1])]
    # 半分まで解いた所で、まだ決まらない丸を決まりに合う通り方から1つ勘で選んだとき、答えと違う通り方になる数
    half = log[:len(log) // 2]
    known_line = sum(1 << e for e, on in half if on)
    known_none = sum(1 << e for e, on in half if not on)
    wrong = open_pearls = 0
    for k in places:
        ways = [(a, b) for a, b in board.patterns(k, pearls[k]) if not a & known_none and not b & known_line]
        if len({a for a, _ in ways}) < 2:
            continue
        open_pearls += 1
        a, b = rng.choice(ways)
        wrong += bool(a & ~answer or b & answer)
    return {"lines": answer.bit_count(), "crosses": sum(not on for _, on in log), "pearls": len(places), "passed": passed, "fine": fine,
            "late": late, "gaps": gaps, "open": open_pearls, "wrong": wrong}


def report_play(wanted: int) -> None:
    print("\n## 2. 1問で起きる瞬間（推理で決まった順に引く模型。値は 最小・中央・最大）")
    print("| 横×縦 | 条件 | 使った seed | 線を1マス引く | 丸を通り抜ける線 | 丸に「合った」印が付く線 | ×を全部付けた数 | 音の回数（×なし／×全部） |")
    print("|---|---|---|---:|---:|---:|---:|---:|")
    notes = []
    for size, look, count in ((6, False, wanted), (8, False, wanted), (10, False, wanted), (8, True, max(1, wanted // 2))):
        results, seed = [], 0
        while len(results) < count:
            made = make_puzzle(size, seed, look)
            seed += 1
            if made:
                results.append(play(*made, look))
        spread = lambda values: "・".join(f"{f(values):g}" for f in (min, median, max))
        pick = lambda key: [r[key] for r in results]
        rate = lambda a, b: f"{sum(pick(a))}/{sum(pick(b))}（{sum(pick(a)) / sum(pick(b)):.0%}）"
        label = f"{size}×{size}{'・仮置き1段' if look else ''}"
        print(f"| {size}×{size} | {'仮置き1段まで' if look else '仮置きなし'} | 0〜{seed - 1} のうち {count} 問 | {spread(pick('lines'))} | "
              f"{spread(pick('passed'))} | {spread(pick('fine'))} | {spread(pick('crosses'))} | {spread(pick('lines'))} ／ "
              f"{spread([r['lines'] + r['crosses'] for r in results])} |")
        gaps = [g for r in results for g in r["gaps"]]
        notes.append(f"- {label}: 丸を通り抜ける線は線全体の {sum(pick('passed')) / sum(pick('lines')):.0%}。輪に沿ってなぞると丸から次の丸まで中央 {median(gaps):g} マス、"
                     f"すぐ次のマスが {sum(g == 1 for g in gaps) / len(gaps):.0%}。「合った」印が、引いた線の両端でない丸に付く {rate('late', 'fine')}。"
                     f"半分まで解いた所で、まだ決まらない丸を決まりに合わせて勘で通すと、答えと違うのに「合った」形になる {rate('wrong', 'open')}")
    print("\n".join(notes))


# --- 3. 題材の案の試しの音 --------------------------------------------------------

def partials(ms: float, parts: list[tuple[float, float, float]], attack_ms: float = 1.0) -> list[float]:
    """(Hz, 大きさ, 1/e まで減る ms) の正弦波を重ねる。"""
    return [min(1.0, i / RATE * 1000 / attack_ms) * sum(g * math.sin(2 * math.pi * f * i / RATE) * math.exp(-i / RATE * 1000 / d) for f, g, d in parts)
            for i in range(int(RATE * ms / 1000))]


def noise(ms: float, seed: int, low: float, high: float, decay_ms: float, attack_ms: float = 0.5) -> list[float]:
    """2次の低域通過と1次の高域通過を掛けた雑音。"""
    rng, a, b = random.Random(seed), math.exp(-2 * math.pi * high / RATE), math.exp(-2 * math.pi * low / RATE)
    out, first, second, drift = [], 0.0, 0.0, 0.0
    for i in range(int(RATE * ms / 1000)):
        t = i / RATE * 1000
        first = (1 - a) * rng.gauss(0, 1) + a * first
        second = (1 - a) * first + a * second
        drift = (1 - b) * second + b * drift
        out.append((second - drift) * min(1.0, t / attack_ms) * math.exp(-max(0.0, t - attack_ms) / decay_ms))
    return out


def pluck(ms: float, hz: float, decay_ms: float, seed: int, damping: float) -> list[float]:
    """弾いた弦（Karplus-Strong）。"""
    rng = random.Random(seed)
    line = [rng.uniform(-1, 1) for _ in range(int(RATE / hz))]
    for _ in range(24):
        line = [(line[i] + line[i - 1]) / 2 for i in range(len(line))]
    middle = statistics.fmean(line)
    line = [v - middle for v in line]
    out = []
    for i in range(int(RATE * ms / 1000)):
        at = i % len(line)
        value = line[at]
        line[at] = (1 - damping) * value + damping * line[(at + 1) % len(line)]
        out.append(value * math.exp(-i / RATE * 1000 / decay_ms))
    return out


def mix(*layers: tuple[list[float], float, float]) -> list[float]:
    """(信号, 大きさ, 始まる ms)。信号は RMS でそろえてから足す。"""
    out = [0.0] * max(len(s) + int(at * RATE / 1000) for s, _, at in layers)
    for signal, gain, at in layers:
        scale = gain / math.sqrt(sum(v * v for v in signal) / len(signal))
        for i, value in enumerate(signal):
            out[i + int(at * RATE / 1000)] += value * scale
    return out


def finish(signal: list[float], target_db: float) -> list[float]:
    fade = min(len(signal) // 4, RATE // 50)
    signal = signal[:-fade] + [v * (1 - i / fade) ** 2 for i, v in enumerate(signal[-fade:])]
    gain = 10 ** ((target_db - rms50_db(signal)) / 20)
    signal = [v * gain for v in signal]
    assert max(map(abs, signal)) < 1
    return signal


def tine(ms: float, hz: float) -> list[float]:
    """オルゴールの歯。片側を留めた棒の2つ目の揺れは、1つ目の約6.27倍の高さ。"""
    return partials(ms, [(hz, 1, ms * 0.32), (hz * 6.27, 0.12, 14)], 1.5)


ROOTS = (523.25, 659.26, 783.99, 1046.5)  # 結果の報酬と同じハ長調
LEVELS = {"line-drawn": -40.0, "pearl-passed": -38.0, "cross-marked": -42.0, "emptied": -42.0, "clear-step": -36.0, "clear-chord": -29.0}


def candidates() -> dict[str, dict[str, list[float]]]:
    chord = lambda voice: mix(*((voice(700 - i * 22, hz), 1.0, i * 22) for i, hz in enumerate(ROOTS)))
    slide = lambda seed: noise(55, seed, 500, 1500, 14, 14)
    click = partials(60, [(2350, 1, 9), (3920, 0.45, 5), (6100, 0.15, 3)], 0.4)  # 小さく硬い粒どうしが触れる音
    prick = mix((noise(12, 21, 900, 2600, 3), 0.6, 0), (partials(40, [(190, 1, 9), (420, 0.5, 6)], 1), 1.0, 1))
    raw = {
        "真珠と糸": {
            "line-drawn": slide(11),
            "pearl-passed": mix((slide(11), 0.35, 0), (click, 1.0, 10)),
            "cross-marked": prick,
            "emptied": noise(70, 13, 700, 2000, 8, 50),
            "clear-step": mix((tine(260, ROOTS[0] * 2), 1.0, 0), (click, 0.35, 0)), "clear-chord": chord(lambda ms, hz: tine(ms, hz * 2))},
        "張った糸をはじく": {
            "line-drawn": pluck(80, 587.33, 20, 1, 0.45),
            "pearl-passed": pluck(90, 880, 26, 2, 0.35),
            "cross-marked": prick,
            "emptied": noise(60, 13, 250, 700, 12, 22),
            "clear-step": pluck(260, ROOTS[0], 80, 6, 0.3), "clear-chord": chord(lambda ms, hz: pluck(ms, hz, 220, int(hz), 0.25))},
        "金の鎖": {
            "line-drawn": partials(60, [(3150, 1, 8), (5480, 0.8, 7), (8200, 0.5, 5)], 0.4),
            "pearl-passed": partials(90, [(2350, 1, 18), (4310, 0.7, 14), (7050, 0.4, 9)], 0.4),
            "cross-marked": prick,
            "emptied": partials(55, [(2100, 1, 7), (3700, 0.6, 5)], 1),
            "clear-step": partials(260, [(1046.5, 1, 90), (2888, 0.4, 60), (5650, 0.2, 30)], 1),
            "clear-chord": chord(lambda ms, hz: partials(ms, [(hz * 2, 1, 240), (hz * 5.52, 0.3, 120)], 1))},
    }
    return {theme: {name: finish(signal, LEVELS[name]) for name, signal in sounds.items()} for theme, sounds in raw.items()}


SLUGS = {"真珠と糸": "pearl", "張った糸をはじく": "pluck", "金の鎖": "chain"}


def encode(signal: list[float], path: Path) -> int:
    samples = array.array("h", (round(v * 32767) for v in signal)).tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-sample_fmt", "s16",
                    "-compression_level", "12", "-map_metadata", "-1", "-bitexact", str(path)], input=samples, check=True)
    path.write_bytes(without_padding(path.read_bytes()))
    return path.stat().st_size


def report_candidates(directory: Path, rows: list[dict]) -> dict[str, dict[str, list[float]]]:
    themes = candidates()
    groups = {"操作": [r for r in rows if r["role"] in ("操作", "不成立", "ミス")], "クリア": [r for r in rows if r["role"] == "クリア"]}
    print("\n## 3. 題材の案の試しの音（合成）と、同梱の音とのへだたり")
    limits = {}
    for role, group in groups.items():
        nearest = sorted(min(apart(a["shape"], b["shape"]) for b in group if b["owner"] != a["owner"]) for a in group)
        limits[role] = nearest
        quarter = statistics.quantiles(nearest, n=4)
        print(f"- 物差し（{role} {len(group)} 本。いちばん近い別のゲームの音とのへだたり）: 最小 {nearest[0]:.1f}・四分位 {quarter[0]:.1f}・"
              f"{quarter[1]:.1f}・{quarter[2]:.1f}・最大 {nearest[-1]:.1f}")
    print("\n| 題材 | 音 | 秒 | KB | RMS dBFS | 重心 Hz | 500Hz 以上 | −20dB まで ms | いちばん近い別のゲームの音 | 物差しの中での位置 | ループパズルのいちばん近い音 |")
    print("|---|---|---:|---:|---:|---:|---:|---:|---|---:|---|")
    for theme, sounds in themes.items():
        total, shapes = 0, {}
        for name, signal in sounds.items():
            size, s = encode(signal, directory / f"{SLUGS[theme]}-{name}.flac"), shape(signal)
            total, shapes[name] = total + size, s
            role = "クリア" if name.startswith("clear") else "操作"
            near = min((apart(s, r["shape"]), r["name"]) for r in groups[role])
            loop = [(apart(s, r["shape"]), r["name"].split("/")[1]) for r in groups[role] if r["owner"] == "loop-puzzle"]
            below = sum(v < near[0] for v in limits[role]) / len(limits[role])
            print(f"| {theme} | {name} | {len(signal) / RATE:.3f} | {size / 1000:.1f} | {rms50_db(signal):.1f} | {s['centroid']:.0f} | {s['above']:.0%} | "
                  f"{s['decay']} | {near[1]} {near[0]:.1f} | 下から {below:.0%} | {f'{min(loop)[1]} {min(loop)[0]:.1f}' if loop else '—'} |")
        operations = [name for name in sounds if not name.startswith("clear")]
        pairs = sorted((apart(shapes[a], shapes[b]), a, b) for i, a in enumerate(operations) for b in operations[i + 1:])
        print(f"| {theme} | 合計 {len(sounds)} 本 | | {total / 1000:.1f} | | | | | 操作の音どうしでいちばん近い組: {pairs[0][1]} と {pairs[0][2]} {pairs[0][0]:.1f} | | |")
    return themes


# --- 4. なぞって続けて鳴る ---------------------------------------------------------

def report_trace(themes: dict[str, dict[str, list[float]]]) -> None:
    print("\n## 4. なぞって続けて鳴る（1マスごとに鳴らす。3マスに1つが丸）")
    print("20マス続けたときの、丸の音1回だけとの 50ms RMS の差")
    print("| 題材 | 200ms 間隔 | 100ms | 50ms | 40ms | 25ms |\n|---|---:|---:|---:|---:|---:|")
    for theme, sounds in themes.items():
        cells = []
        for interval in (200, 100, 50, 40, 25):
            step = interval * RATE // 1000
            out = [0.0] * (step * 20 + max(map(len, sounds.values())))
            for k in range(20):
                for i, value in enumerate(sounds["pearl-passed" if k % 3 == 0 else "line-drawn"]):
                    out[k * step + i] += value
            cells.append(f"{rms50_db(out) - rms50_db(sounds['pearl-passed']):+.1f}dB")
        print(f"| {theme} | {' | '.join(cells)} |")
    print(f"\n{STAGGER_MS}ms ずつずらすとき、10マスを一気になぞった最後の音の遅れ（算術。1マスの幅と指の速さは置いた値）")
    print("| 1マス | 800px/秒 | 1200px/秒 | 2000px/秒 | 3000px/秒 |\n|---|---:|---:|---:|---:|")
    for cell in (36, 48, 60):
        print(f"| {cell}px | " + " | ".join(f"{max(0.0, 9 * (STAGGER_MS - cell / speed * 1000)):.0f}ms" for speed in (800, 1200, 2000, 3000)) + " |")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--puzzles", type=int, default=20)
    parser.add_argument("--also", type=Path, help="main に無いゲームの音を足して比べる worktree")
    parser.add_argument("--write", type=Path, help="試しの音を残すディレクトリ（省くと残さない）")
    args = parser.parse_args()
    rows = load_existing(args.also)
    report_existing(rows)
    report_play(args.puzzles)
    with tempfile.TemporaryDirectory() as temporary:
        directory = args.write or Path(temporary)
        directory.mkdir(parents=True, exist_ok=True)
        report_trace(report_candidates(directory, rows))


if __name__ == "__main__":
    main()
