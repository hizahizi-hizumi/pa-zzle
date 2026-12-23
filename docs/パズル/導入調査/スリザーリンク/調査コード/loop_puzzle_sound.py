"""スリザーリンク（ループパズル）導入調査（音）の計測。

1. 同梱している効果音（frontend/src/**/*.flac）の本数・大きさ・長さ・音量・重心周波数を、ゲームごと・役割ごとにまとめる。
   アプリはタイトルでこれらすべてを読み込んでから入る（frontend/src/frontend.tsx、frontend/src/lib/app-launch.ts）。
2. 4秒（SOUND_LOADING_LIMIT_MS）で全部を読み込むのに要る下りの帯域の試算。往復・同時接続・デコードは入れない算術。
3. 1問で音を付けうる操作の回数。盤は認識合わせの見本の作り方（ランダムな輪 → 数字 → 一意のまま数字を減らす）を写す。
   解き方は「推理する人」の模型で、局所の読み・輪を早く閉じない読みを順に当て、止まったら1段の仮置きで1辺を決める。
   最後の線を引いた時点でクリアになるので、その後の×は数えない。迷い・引き直し・誤りは入っていない。
   盤の条件（大きさ・数字の減らし方）は計測のための条件で、仕様ではない。
4. 題材の案ごとに操作とクリアの音を合成し、FLAC の大きさ・重心・小さなスピーカーに残る割合と、
   なぞって続けて鳴ったときの音量の積み上がりを測る。合成は大きさと重なりを見積もるための試しで、製品の音ではない。
   人が聞いて選んだものでもない。

    python3 docs/パズル/導入調査/スリザーリンク/調査コード/loop_puzzle_sound.py [--puzzles 20] [--write <試しの音の書き出し先>]

標準ライブラリだけで書いてある。1. の音量と 4. の FLAC の書き出しには ffmpeg が要る。乱数の種は固定。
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
from collections import defaultdict
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[5]
SOURCE = REPOSITORY / "frontend/src"
RATE = 48000
LIMIT_SECONDS = 4.0  # frontend/src/lib/app-launch.ts の SOUND_LOADING_LIMIT_MS
median = statistics.median


# --- 音の測り方 ---------------------------------------------------------------

def flac_info(data: bytes) -> tuple[float, int]:
    """(秒, PADDING のバイト数)"""
    assert data[:4] == b"fLaC"
    at, seconds, padding = 4, 0.0, 0
    while True:
        kind, length = data[at] & 0x7F, int.from_bytes(data[at + 1:at + 4], "big")
        last, body = data[at] & 0x80, data[at + 4:at + 4 + length]
        if kind == 0:
            bits = int.from_bytes(body[10:18], "big")
            seconds = (bits & 0xFFFFFFFFF) / (bits >> 44)
        elif kind == 1:
            padding += 4 + length
        at += 4 + length
        if last:
            return seconds, padding


def without_padding(data: bytes) -> bytes:
    blocks, at = [], 4
    while True:
        last, kind = data[at] & 0x80, data[at] & 0x7F
        length = int.from_bytes(data[at + 1:at + 4], "big")
        if kind != 1:
            blocks.append((kind, data[at + 1:at + 4 + length]))
        at += 4 + length
        if last:
            break
    out = b"fLaC"
    for index, (kind, rest) in enumerate(blocks):
        out += bytes([kind | (0x80 if index == len(blocks) - 1 else 0)]) + rest
    return out + data[at:]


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
    """先頭 size 標本のパワー（足りなければ 0 で埋める）。"""
    values = [complex(v) for v in (signal[:size] + [0.0] * (size - len(signal)))]

    def fft(x: list[complex]) -> list[complex]:
        n = len(x)
        if n == 1:
            return x
        even, odd = fft(x[::2]), fft(x[1::2])
        turned = [cmath.exp(-2j * math.pi * k / n) * odd[k] for k in range(n // 2)]
        return [e + t for e, t in zip(even, turned)] + [e - t for e, t in zip(even, turned)]

    return [abs(v) ** 2 for v in fft(values)[:size // 2]]


def tone(signal: list[float]) -> tuple[float, float, float]:
    """(重心 Hz, 500Hz 以上の割合, ピークから −20dB まで減る ms)"""
    power = spectrum(signal)
    hz = [k * RATE / 8192 for k in range(len(power))]
    total = sum(power) or 1.0
    centroid = sum(f * p for f, p in zip(hz, power)) / total
    above = sum(p for f, p in zip(hz, power) if f >= 500) / total
    hop = RATE // 200
    level = [math.sqrt(sum(v * v for v in signal[i:i + hop]) / hop) for i in range(0, len(signal), hop)]
    peak = level.index(max(level))
    decay = next((i - peak for i in range(peak, len(level)) if level[i] < level[peak] / 10), len(level) - peak)
    return centroid, above, decay * 5


# --- 1. と 2. 同梱している効果音 ------------------------------------------------

REJECTED = {"blocked", "invalid", "rejected", "placement-rejected"}
MISTAKE = {"mistake-entered", "mine-stepped", "refuted"}
NEAR = ("hitofude-puzzle/path-extended", "hitofude-puzzle/path-shortened", "bridges/bridge-placed", "bridges/bridge-removed",
        "nanpure/digit-entered", "nanpure/note-added", "nanpure/note-removed", "light-up/bulb-lit", "light-up/mark-placed",
        "light-up/emptied", "minesweeper/flag-placed", "minesweeper/flag-removed", "takuzu/tile-a-placed", "takuzu/emptied",
        "slide-puzzle/slid", "magic-square/placed")


def report_existing() -> None:
    rows = []
    for path in sorted(SOURCE.glob("**/*.flac")):
        parts, data = path.relative_to(SOURCE).parts, path.read_bytes()
        owner = parts[1] if parts[0] == "games" else "(アプリ)"
        seconds, padding = flac_info(data)
        signal = decode(path)
        role = ("アプリ" if owner == "(アプリ)" else "クリア" if path.stem.startswith("clear") else
                "不成立" if path.stem in REJECTED else "ミス" if path.stem in MISTAKE else "操作")
        rows.append({"owner": owner, "name": f"{owner}/{path.stem}", "role": role, "seconds": seconds,
                     "bytes": len(data), "body": len(data) - padding, "rms": rms50_db(signal), "signal": signal})
    print("## 1. 同梱している効果音（KB は 1000 バイト）")
    print("| 持ち主 | 本数 | 合計 KB | PADDING を除いた KB | 操作の音の本数 |\n|---|---:|---:|---:|---:|")
    games = []
    for owner in sorted({row["owner"] for row in rows}):
        group = [row for row in rows if row["owner"] == owner]
        total, body = sum(r["bytes"] for r in group), sum(r["body"] for r in group)
        if owner != "(アプリ)":
            games.append((len(group), total, body))
        print(f"| {owner} | {len(group)} | {total / 1000:.1f} | {body / 1000:.1f} | {sum(r['role'] == '操作' for r in group)} |")
    print(f"ゲーム {len(games)} 個")
    for label, index, unit in (("本数", 0, 1), ("合計 KB", 1, 1000), ("PADDING を除いた KB", 2, 1000)):
        values = sorted(game[index] / unit for game in games)
        print(f"- {label}: 最小 {values[0]:.1f}・中央 {median(values):.1f}・最大 {values[-1]:.1f}")
    print("\n| 役割 | 本数 | 秒 中央 | 秒 最大 | 1本の KB 中央（PADDING 除く） | 50ms RMS dBFS 最小・中央・最大 |\n|---|---:|---:|---:|---:|---|")
    for role in ("操作", "不成立", "ミス", "クリア"):
        group = [row for row in rows if row["role"] == role]
        levels = sorted(row["rms"] for row in group)
        print(f"| {role} | {len(group)} | {median(r['seconds'] for r in group):.3f} | {max(r['seconds'] for r in group):.3f} | "
              f"{median(r['body'] for r in group) / 1000:.1f} | {levels[0]:.1f}・{median(levels):.1f}・{levels[-1]:.1f} |")
    print("\n近い役割の音\n| 音 | 秒 | KB（PADDING 除く） | RMS dBFS | 重心 Hz | 500Hz 以上 | −20dB まで ms |\n|---|---:|---:|---:|---:|---:|---:|")
    for row in rows:
        if row["name"] in NEAR or (row["role"] == "クリア" and row["name"].endswith(("chord", "end", "finish"))):
            centroid, above, decay = tone(row["signal"])
            print(f"| {row['name']} | {row['seconds']:.3f} | {row['body'] / 1000:.1f} | {row['rms']:.1f} | {centroid:.0f} | {above:.0%} | {decay} |")
    total, body = sum(r["bytes"] for r in rows), sum(r["body"] for r in rows)
    print("\n## 2. 4秒で全部を読み込むのに要る下りの帯域（算術の試算）")
    print(f"全 {len(rows)} 本・{total / 1000:.1f} KB（PADDING を除くと {body / 1000:.1f} KB、PADDING {(total - body) / total:.1%}）")
    for label, extra in (("今", 0), ("+20KB", 20_000), ("+25KB", 25_000), ("+30KB", 30_000), ("+ゲームの最大", max(g[1] for g in games))):
        print(f"- {label}: {(total + extra) * 8 / LIMIT_SECONDS / 1000:.0f} kbps（{extra / total:+.1%}）")


# --- 3. 1問で起きる操作 ---------------------------------------------------------

class Contradiction(Exception):
    pass


class Board:
    """辺は 0未定・1線・-1引かない。認識合わせの見本の gen.py を写した。"""

    def __init__(self, width: int, height: int) -> None:
        self.width, self.height = width, height
        self.edges = [((r, c), (r, c + 1)) for r in range(height + 1) for c in range(width)]
        self.edges += [((r, c), (r + 1, c)) for r in range(height) for c in range(width + 1)]
        ids = {edge: index for index, edge in enumerate(self.edges)}
        self.cell = {(r, c): [ids[(r, c), (r, c + 1)], ids[(r + 1, c), (r + 1, c + 1)],
                              ids[(r, c), (r + 1, c)], ids[(r, c + 1), (r + 1, c + 1)]]
                     for r in range(height) for c in range(width)}
        self.point: dict[tuple[int, int], list[int]] = defaultdict(list)
        for index, (a, b) in enumerate(self.edges):
            self.point[a].append(index)
            self.point[b].append(index)
        self.cells_of: list[list[tuple[int, int]]] = [[] for _ in self.edges]
        for key, around in self.cell.items():
            for edge in around:
                self.cells_of[edge].append(key)

    def region(self, rng: random.Random, density: float) -> set[tuple[int, int]]:
        w, h = self.width, self.height
        inside = {(rng.randrange(h), rng.randrange(w))}
        failed = 0
        while len(inside) < int(w * h * density) and failed < 4000:
            r, c = rng.randrange(h), rng.randrange(w)
            ring = [(r - 1, c - 1), (r - 1, c), (r - 1, c + 1), (r, c + 1), (r + 1, c + 1), (r + 1, c), (r + 1, c - 1), (r, c - 1)]
            flags = [cell in inside for cell in ring]
            beside = sum(flags[1::2])
            if (r, c) in inside or sum(flags[i] != flags[(i + 1) % 8] for i in range(8)) != 2 or not beside \
                    or (beside >= 2 and rng.random() < 0.75):
                failed += 1
                continue
            inside.add((r, c))
        return inside

    def propagate(self, clues: dict, state: list[int], log: list | None = None) -> list[int]:
        def put(edge: int, value: int) -> None:
            state[edge] = value
            if log is not None:
                log.append((edge, value))

        while True:
            changed = False
            for groups, is_cell in (((self.cell[k], n) for k, n in clues.items()), True), (((e, 2) for e in self.point.values()), False):
                for around, n in groups:
                    on = sum(state[e] == 1 for e in around)
                    unknown = [e for e in around if state[e] == 0]
                    if on > n or (is_cell and on + len(unknown) < n) or (not is_cell and on == 1 and not unknown):
                        raise Contradiction
                    if not unknown:
                        continue
                    if on == n:
                        value = -1
                    elif is_cell and on + len(unknown) == n:
                        value = 1
                    elif not is_cell and len(unknown) == 1:
                        value = 1 if on == 1 else -1
                    else:
                        continue
                    for edge in unknown:
                        put(edge, value)
                    changed = True
            if changed:
                continue
            parent: dict = {}

            def find(x):
                while parent.setdefault(x, x) != x:
                    x = parent[x]
                return x

            lines = [e for e, value in enumerate(state) if value == 1]
            closed = 0
            for edge in lines:
                a, b = map(find, self.edges[edge])
                if a == b:
                    closed += 1
                else:
                    parent[a] = b
            roots = {find(self.edges[e][0]) for e in lines}
            fits = lambda extra=None: all(sum(state[e] == 1 or e == extra for e in self.cell[k]) == n for k, n in clues.items())
            if closed:
                if closed > 1 or len(roots) > 1 or not fits():
                    raise Contradiction
                return [value or -1 for value in state]
            for edge, value in enumerate(state):
                a, b = self.edges[edge]
                if value == 0 and a in parent and b in parent and find(a) == find(b) and not (len(roots) == 1 and fits(edge)):
                    put(edge, -1)
                    changed = True
                    break
            if not changed:
                return state

    def count(self, clues: dict, state: list[int], budget: list[int]) -> int:
        """解の数（2 で打ち切り）。budget を使い切ったら 9。"""
        try:
            state = self.propagate(clues, state[:])
        except Contradiction:
            return 0
        unknown = [e for e, value in enumerate(state) if value == 0]
        if not unknown:
            return int(1 in state)
        budget[0] -= 1
        if budget[0] < 0:
            return 9
        edge = max(unknown, key=lambda e: sum(k in clues for k in self.cells_of[e])
                   + 3 * sum(sum(state[x] == 1 for x in self.point[p]) == 1 for p in self.edges[e]))
        total = 0
        for value in (1, -1):
            branch = state[:]
            branch[edge] = value
            total += self.count(clues, branch, budget)
            if total >= 2:
                break
        return total

    def reason(self, clues: dict) -> tuple[list[tuple[int, int]], int] | None:
        """推理の順に決まる辺の列と、1段の仮置きの回数。仮置き1段で決まらなければ None。"""
        log: list[tuple[int, int]] = []
        tries, state = 0, self.propagate(clues, [0] * len(self.edges), log)
        while 0 in state:
            for edge in (e for e, value in enumerate(state) if value == 0):
                for value in (1, -1):
                    trial = state[:]
                    trial[edge] = value
                    try:
                        self.propagate(clues, trial)
                    except Contradiction:
                        state[edge] = -value
                        log.append((edge, -value))
                        break
                if state[edge]:
                    break
            else:
                return None
            tries += 1
            state = self.propagate(clues, state, log)
        return log, tries


def make_puzzle(width: int, height: int, seed: int, by_logic: bool):
    rng = random.Random(seed)
    board = Board(width, height)
    inside = board.region(rng, 0.5)
    answer = {e for e, cells in enumerate(board.cells_of) if sum(cell in inside for cell in cells) == 1}
    clues = {key: sum(e in answer for e in around) for key, around in board.cell.items()}

    def good(candidate: dict) -> bool:
        if by_logic:
            solved = board.reason(candidate)
            return solved is not None and solved[1] == 0
        return board.count(candidate, [0] * len(board.edges), [60]) == 1

    if not good(clues):
        return None
    keys = list(clues)
    rng.shuffle(keys)
    for key in keys:
        fewer = {k: n for k, n in clues.items() if k != key}
        if good(fewer):
            clues = fewer
    return board, answer, clues


def play(board: Board, answer: set[int], clues: dict) -> dict | None:
    solved = board.reason(clues)
    if solved is None:
        return None
    log, tries = solved
    known = {e for e, value in log if value == 1}
    assert known <= answer, "模型の推理が答えと食い違った"
    # propagate は輪が閉じると残りを一度に埋めるので、記録に無い線は無い。
    assert known == answer
    last = max(i for i, (_, value) in enumerate(log) if value == 1)
    log = log[:last + 1]
    lines: set[int] = set()
    crosses = flashes = fitted = joined = 0
    previous: int | None = None
    for edge, value in log:
        if value == 1:
            lines.add(edge)
            fitted += sum(1 for k in board.cells_of[edge] if clues.get(k) == sum(e in lines for e in board.cell[k]))
            joined += previous is not None and bool(set(board.edges[previous]) & set(board.edges[edge]))
            previous = edge
        else:
            crosses += 1
            over = any(k in clues and sum(e in lines for e in board.cell[k]) >= clues[k] for k in board.cells_of[edge])
            branch = any(sum(e in lines for e in board.point[p]) >= 2 for p in board.edges[edge])
            flashes += over or branch
    return {"lines": len(lines), "crosses": crosses, "flashes": flashes, "fitted": fitted, "joined": joined, "tries": tries}


def spread(values) -> str:
    values = sorted(values)
    return f"{values[0]}・{median(values):g}・{values[-1]}"


def report_play(wanted: int) -> None:
    print("\n## 3. 1問で起きる操作（推理する人の模型。値は 最小・中央・最大）")
    for label, width, height, by_logic in (("5×6・仮置きなしで解ける", 5, 6, True), ("8×10・1段の仮置きまでで解ける", 8, 10, False)):
        results, seed, rejected = [], 0, 0
        while len(results) < wanted:
            made = make_puzzle(width, height, seed, by_logic)
            seed += 1
            result = play(*made) if made else None
            if result is None:
                rejected += 1
            else:
                results.append(result)
        pick = lambda key: [r[key] for r in results]
        print(f"### 横×縦 {label}: seed 0〜{seed - 1} のうち {len(results)} 問（作れない・解けない {rejected}）")
        print(f"- 線を引く: {spread(pick('lines'))} 回。前に引いた線の隣に続く線は {sum(pick('joined')) / sum(pick('lines')):.0%}")
        print(f"- ×（クリアまでに引けないと決まる辺すべて）: {spread(pick('crosses'))} 回")
        print(f"- 鳴る回数。×を付けない: {spread(pick('lines'))}、×を全部タップで付ける（線→×で2回）: "
              f"{spread(r['lines'] + 2 * r['crosses'] for r in results)}")
        print(f"- 途中の線で引きすぎか枝分かれが一瞬出る×: {sum(pick('flashes'))}/{sum(pick('crosses'))}（{sum(pick('flashes')) / sum(pick('crosses')):.0%}）")
        print(f"- 数字がちょうどになる瞬間: {spread(pick('fitted'))} 回。仮置き: {spread(pick('tries'))} 回")


# --- 4. 題材の案の試しの音 --------------------------------------------------------

def partials(ms: float, parts: list[tuple[float, float, float]], attack_ms: float = 1.0) -> list[float]:
    """(Hz, 大きさ, 1/e まで減る ms) の正弦波を重ねる。"""
    out = []
    for i in range(int(RATE * ms / 1000)):
        t = i / RATE
        out.append(min(1.0, t * 1000 / attack_ms) * sum(g * math.sin(2 * math.pi * f * t) * math.exp(-t * 1000 / d) for f, g, d in parts))
    return out


def noise(ms: float, seed: int, low: float, high: float, decay_ms: float, attack_ms: float = 0.5) -> list[float]:
    """1次の低域・高域通過を掛けた雑音。"""
    rng, a, b = random.Random(seed), math.exp(-2 * math.pi * high / RATE), math.exp(-2 * math.pi * low / RATE)
    out, lp, hp = [], 0.0, 0.0
    for i in range(int(RATE * ms / 1000)):
        t = i / RATE * 1000
        lp = (1 - a) * rng.gauss(0, 1) + a * lp
        hp = (1 - b) * lp + b * hp
        out.append((lp - hp) * min(1.0, t / attack_ms) * math.exp(-t / decay_ms))
    return out


def pluck(ms: float, hz: float, decay_ms: float, seed: int, damping: float) -> list[float]:
    """弾いた弦（Karplus-Strong）。ピンに張ったひもを指で弾いて止めた音の型。"""
    rng = random.Random(seed)
    line = [rng.uniform(-1, 1) for _ in range(int(RATE / hz))]
    for _ in range(6):  # 爪でなく指の腹で弾いた丸さ
        line = [(line[i] + line[i - 1]) / 2 for i in range(len(line))]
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
    fade = min(len(signal) // 4, RATE // 100)
    signal = signal[:-fade] + [v * (1 - i / fade) ** 2 for i, v in enumerate(signal[-fade:])]
    gain = 10 ** ((target_db - rms50_db(signal)) / 20)
    signal = [v * gain for v in signal]
    assert max(map(abs, signal)) < 1
    return signal


def chord(kind: str) -> list[float]:
    roots = (523.25, 659.26, 783.99, 1046.5)
    if kind == "cord":
        return mix(*((pluck(600, hz, 260, 30 + i, 0.25), 1.0, i * 18) for i, hz in enumerate(roots)))
    if kind == "fence":
        return mix(*((partials(600, [(hz, 1, 110), (hz * 2.6, 0.3, 45)]), 1.0, i * 18) for i, hz in enumerate(roots)))
    return mix(*((partials(600, [(hz, 1, 300), (hz * 2, 0.25, 160)], 12), 1.0, 0) for hz in roots))


def candidates() -> dict[str, dict[str, list[float]]]:
    levels = {"line": -38.0, "cross": -43.0, "emptied": -42.0, "step": -36.0, "chord": -29.0}
    themes = {
        "ピンに張るひも": {
            "line": mix((pluck(80, 392, 22, 1, 0.5), 1.0, 0), (noise(12, 2, 1500, 5000, 3), 0.35, 0)),
            "cross": mix((noise(25, 3, 1200, 4500, 5), 1.0, 0), (noise(25, 4, 1200, 4500, 5), 0.9, 22)),
            "emptied": mix((noise(60, 5, 400, 1800, 14, 8), 1.0, 0)),
            "step": pluck(260, 523.25, 80, 6, 0.3), "chord": chord("cord")},
        "牧場の柵": {
            "line": mix((partials(80, [(330, 1, 18), (858, 0.5, 9), (1419, 0.2, 5)]), 1.0, 0), (noise(12, 7, 400, 2400, 3), 0.5, 0)),
            "cross": noise(50, 8, 900, 3500, 9), "emptied": partials(60, [(240, 1, 12), (560, 0.3, 6)], 3),
            "step": partials(260, [(523.25, 1, 50), (1360, 0.3, 20)]), "chord": chord("fence")},
        "電気の回路": {
            "line": mix((noise(10, 9, 2500, 9000, 2), 0.6, 0), (partials(80, [(1174.7, 1, 16), (2349, 0.2, 8)], 2), 1.0, 4)),
            "cross": noise(40, 10, 2500, 8000, 4), "emptied": partials(60, [(587, 1, 12), (1174, 0.2, 6)], 2),
            "step": partials(260, [(1046.5, 1, 70), (2093, 0.2, 40)], 4), "chord": chord("circuit")},
    }
    return {theme: {name: finish(signal, levels[name]) for name, signal in sounds.items()} for theme, sounds in themes.items()}


def encode(signal: list[float], path: Path) -> bytes:
    samples = array.array("h", (round(v * 32767) for v in signal)).tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                    "-sample_fmt", "s16", "-compression_level", "12", str(path)], input=samples, check=True)
    data = without_padding(path.read_bytes())
    path.write_bytes(data)
    return data


def report_candidates(directory: Path) -> None:
    print("\n## 4. 題材の案の試しの音（合成。段の音は1本を playbackRate で高さを変えて使う）")
    print("| 題材 | 音 | 秒 | KB | RMS dBFS | 重心 Hz | 500Hz 以上 | −20dB まで ms |\n|---|---|---:|---:|---:|---:|---:|---:|")
    names = {"ピンに張るひも": "cord", "牧場の柵": "fence", "電気の回路": "circuit"}
    themes = candidates()
    for theme, sounds in themes.items():
        total = 0
        for name, signal in sounds.items():
            data = encode(signal, directory / f"{names[theme]}-{name}.flac")
            total += len(data)
            centroid, above, decay = tone(signal)
            print(f"| {theme} | {name} | {len(signal) / RATE:.3f} | {len(data) / 1000:.1f} | {rms50_db(signal):.1f} | "
                  f"{centroid:.0f} | {above:.0%} | {decay} |")
        print(f"| {theme} | 合計 {len(sounds)} 本 | | {total / 1000:.1f} | | | | |")
    print("\n線の音を20回続けて鳴らしたときの、1回だけとの 50ms RMS の差（点の間 40px と置いた算術の間隔）")
    print("| 題材 | 200px/秒（200ms） | 400px/秒（100ms） | 800px/秒（50ms） | 1600px/秒（25ms） |\n|---|---:|---:|---:|---:|")
    for theme, sounds in themes.items():
        line, cells = sounds["line"], []
        for interval in (200, 100, 50, 25):
            step = interval * RATE // 1000
            out = [0.0] * (step * 19 + len(line))
            for k in range(20):
                for i, value in enumerate(line):
                    out[k * step + i] += value
            cells.append(f"{rms50_db(out) - rms50_db(line):+.1f}dB")
        print(f"| {theme} | {' | '.join(cells)} |")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--puzzles", type=int, default=20)
    parser.add_argument("--write", type=Path, help="試しの音を残すディレクトリ（省くと残さない）")
    args = parser.parse_args()
    report_existing()
    report_play(args.puzzles)
    if args.write:
        args.write.mkdir(parents=True, exist_ok=True)
        report_candidates(args.write)
    else:
        with tempfile.TemporaryDirectory() as directory:
            report_candidates(Path(directory))


if __name__ == "__main__":
    main()
