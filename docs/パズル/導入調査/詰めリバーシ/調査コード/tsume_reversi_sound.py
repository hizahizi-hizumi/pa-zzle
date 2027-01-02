"""詰めリバーシの導入調査「音」の計測。

1. 在庫: frontend/src 以下の FLAC（frontend/src/frontend.tsx の import.meta.glob がタイトルで全部読み込む対象）の
   本数・バイト数・長さを、ゲームごとと役割ごとに出す。4秒の上限で転送し終えるのに要る帯域も計算する。
2. 音の強さと高さ: ffmpeg で PCM に戻し、50ms 窓の最大 RMS（50ms 以下の音は全体の RMS）と、
   力の半分が下にある周波数 f50 を出す（ffmpeg が無ければ飛ばす）。
3. 鳴る回数: 試しに作った問題で、1手で裏返る石の数、置いた石からいちばん遠い裏返る石までのマス数、休みの回数、
   黒が1回押した後に白が続けて打つ回数を数える。
4. 手がかりになるか: 1手目の候補ごとに、裏返る石の数と、直後に白が休みになるかを、正解の手とはずれの手で比べる。

標準ライブラリだけで動く（2 は ffmpeg を使う）。

    python3 docs/パズル/導入調査/詰めリバーシ/調査コード/tsume_reversi_sound.py <リポジトリのルート> [inventory|counts]

限界:
- 問題は乱数で打ち進めた盤から拾った試作で、難易度の観点が決める問題ではない。盤の大きさも比較のための条件。
- 8×8 は乱数だけでは問題が採れにくいので、どの大きさでも黒だけは BLACK_GREED の割合で最も多く裏返る手を打たせる。
- はずれの後の黒は、置ける所から乱数で選ぶ。人の打ち方ではない。
- 帯域は転送だけの計算で、往復の待ち・復号を含まない。回線での計測ではない。
"""

from __future__ import annotations

import array
import cmath
import math
import multiprocessing
import random
import shutil
import statistics
import subprocess
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

SEED = 20270102
SOUND_LOADING_LIMIT_MS = 4000  # frontend/src/lib/app-launch.ts の値（読んだ値）
SIZES = (4, 6, 8)
PUZZLES_PER_SIZE = 100
SECONDS_PER_SIZE = 150
MAX_EMPTIES = 8
MIN_CHOICES = 3
MAX_BLACK_MOVES = 5
STATE_LIMIT = 30_000
BLACK_GREED = 0.5
REJECTED = {"blocked", "invalid", "rejected", "placement-rejected", "repelled", "clue-refused", "clue-rejected", "tube-rattle"}
FAILED = {"mistake-entered", "mine-stepped", "refuted", "exhausted"}
NEVER = math.inf


# ---- 1・2 在庫 ----


def role_of(owner: str, name: str) -> str:
    if owner == "(アプリ)":
        return "アプリ"
    if name.startswith(("clear", "ring-", "rack-chime", "housed")):
        return "クリア"
    if name in REJECTED:
        return "不成立"
    return "ミス・失敗" if name in FAILED else "操作"


def read_seconds(data: bytes) -> tuple[float, str]:
    """先頭の STREAMINFO から長さと形式を読む。"""
    if data[:4] != b"fLaC" or data[4] & 0x7F != 0:
        raise ValueError("FLAC の STREAMINFO が無い")
    packed = int.from_bytes(data[18:26], "big")
    rate = packed >> 44
    form = f"{((packed >> 41) & 7) + 1}ch/{((packed >> 36) & 31) + 1}bit/{rate}Hz"
    return (packed & ((1 << 36) - 1)) / rate, form


def padding_bytes(data: bytes) -> int:
    """再生に要らない PADDING ブロックの大きさ。"""
    offset, total, last = 4, 0, False
    while not last:
        last = bool(data[offset] & 0x80)
        length = int.from_bytes(data[offset + 1 : offset + 4], "big")
        total += 4 + length if data[offset] & 0x7F == 1 else 0
        offset += 4 + length
    return total


def fft(values: list[complex]) -> list[complex]:
    size = len(values)
    if size == 1:
        return values
    even, odd = fft(values[0::2]), fft(values[1::2])
    twisted = [cmath.exp(-2j * math.pi * k / size) * odd[k] for k in range(size // 2)]
    return [even[k] + twisted[k] for k in range(size // 2)] + [even[k] - twisted[k] for k in range(size // 2)]


def measure_tone(path: Path) -> tuple[float, float]:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", "48000", "-"],
        check=True,
        capture_output=True,
    ).stdout
    samples = array.array("h")
    samples.frombytes(raw)
    values = [v / 32768 for v in samples]
    squares = [v * v for v in values]
    window = min(2400, len(squares))
    running = best = sum(squares[:window])
    for index in range(window, len(squares)):
        running += squares[index] - squares[index - window]
        best = max(best, running)
    size = 8192  # 先頭の約 0.17 秒。短い操作音の全体が入る
    head = (values + [0.0] * size)[:size]
    power = [abs(v) ** 2 for v in fft([complex(v) for v in head])[: size // 2]]
    half, total = sum(power) / 2, 0.0
    for index, value in enumerate(power):
        total += value
        if total >= half:
            return 10 * math.log10(best / window), index * 48000 / size
    raise AssertionError


def report_inventory(root: Path) -> None:
    source = root / "frontend/src"
    rows = []
    padding: Counter[str] = Counter()
    for path in sorted(source.rglob("*.flac")):
        parts = path.relative_to(source).parts
        owner = parts[1] if parts[0] == "games" else "(アプリ)"
        data = path.read_bytes()
        seconds, form = read_seconds(data)
        pad = padding_bytes(data)
        padding[owner] += pad
        rows.append((owner, path.stem, role_of(owner, path.stem), len(data), seconds, form, path, pad))
    print("## 1. 在庫")
    print("形式", dict(Counter(r[5] for r in rows)))
    by_owner = defaultdict(list)
    for row in rows:
        by_owner[row[0]].append(row)
    for owner, group in sorted(by_owner.items(), key=lambda item: sum(r[3] for r in item[1])):
        clear = [r for r in group if r[2] == "クリア"]
        print(f"{owner}: {len(group)}本 {sum(r[3] for r in group)}B"
              f"（クリア {len(clear)}本 {sum(r[3] for r in clear)}B、PADDING {padding[owner]}B）")
    games = {owner: group for owner, group in by_owner.items() if owner != "(アプリ)"}
    counts = [len(g) for g in games.values()]
    sizes = [sum(r[3] for r in g) for g in games.values()]
    unpadded = [sum(r[3] - r[7] for r in g) for g in games.values()]
    total = sum(r[3] for r in rows)
    print(f"ゲーム {len(games)}: 本数 {min(counts)}〜{max(counts)} 中央 {statistics.median(counts)}")
    for label, values in (("バイト", sizes), ("PADDING を除いたバイト", unpadded)):
        cuts = statistics.quantiles(values, n=4)
        print(f"  {label} {min(values)}〜{max(values)} 中央 {statistics.median(values):.0f}"
              f"（四分位 {cuts[0]:.0f}・{cuts[2]:.0f}）")
    print(f"合計 {len(rows)}本 {total}B、PADDING 計 {sum(padding.values())}B")
    for extra in (0, 20_000, 25_000, 30_000):
        print(f"  +{extra}B: 4秒で要る帯域 {(total + extra) * 8 / SOUND_LOADING_LIMIT_MS:.0f} kbps（{extra / total:+.1%}）")
    for role in ("操作", "不成立", "ミス・失敗", "クリア"):
        group = [r for r in rows if r[2] == role]
        net = [r[3] - r[7] for r in group]
        rate = [(r[3] - r[7]) / r[4] for r in group]
        print(f"{role}: {len(group)}本 PADDING を除いたバイト中央 {statistics.median(net):.0f} "
              f"秒中央 {statistics.median(r[4] for r in group):.3f} 1秒あたり中央 {statistics.median(rate):.0f}B")
    print("\n## 2. 強さ（50ms 最大 RMS dBFS）と高さ（f50 Hz）")
    if not shutil.which("ffmpeg"):
        print("ffmpeg が無いので飛ばす")
        return
    levels = defaultdict(list)
    with multiprocessing.Pool(4) as pool:
        tones = pool.map(measure_tone, [r[6] for r in rows])
    for (owner, name, role, size, seconds, _, _, pad), (rms, f50) in zip(rows, tones):
        levels[role].append(rms)
        if role in ("操作", "不成立", "ミス・失敗") or owner == "tsume-shogi":
            print(f"{role} {owner}/{name}: {size - pad}B {seconds:.3f}秒 {rms:.1f}dB f50 {f50:.0f}Hz")
    for role, values in levels.items():
        print(f"{role}: {min(values):.1f}〜{max(values):.1f} 中央 {statistics.median(values):.1f}")


# ---- 3・4 試しの問題 ----


class Board:
    """石はビット。黒番か白番かは呼ぶ側が渡す。"""

    def __init__(self, size: int):
        self.size = size
        self.full = (1 << size * size) - 1
        last = size - 1
        self.corners = sum(1 << (y * size + x) for y in (0, last) for x in (0, last))
        self.rays = [self._rays(y, x) for y in range(size) for x in range(size)]

    def _rays(self, y: int, x: int) -> list[list[int]]:
        rays = []
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                ray, v, u = [], y + dy, x + dx
                while (dy or dx) and 0 <= v < self.size and 0 <= u < self.size:
                    ray.append(1 << (v * self.size + u))
                    v, u = v + dy, u + dx
                if len(ray) >= 2:
                    rays.append(ray)
        return rays

    def runs(self, mine: int, theirs: int, cell: int) -> list[list[int]]:
        """向きごとの裏返る石を、置いた石に近い順に並べる。"""
        runs = []
        for ray in self.rays[cell]:
            run = []
            for bit in ray:
                if theirs & bit:
                    run.append(bit)
                    continue
                if mine & bit and run:
                    runs.append(run)
                break
        return runs

    def moves(self, mine: int, theirs: int) -> list[tuple[int, int]]:
        found, empty = [], self.full & ~(mine | theirs)
        while empty:
            bit = empty & -empty
            empty ^= bit
            cell = bit.bit_length() - 1
            flipped = sum(sum(run) for run in self.runs(mine, theirs, cell))
            if flipped:
                found.append((bit, flipped))
        return found


class TooManyStates(Exception):
    pass


class Solver:
    """黒が全部黒にできるときの残りの黒の手数。できなければ NEVER。白はいちばん長く粘る。"""

    def __init__(self, board: Board):
        self.board = board
        self.memo: dict[tuple[int, int, bool], float] = {}

    def distance(self, black: int, white: int, black_turn: bool) -> float:
        if not white:
            return 0
        if white & self.board.corners:  # 角の石は二度と裏返らない
            return NEVER
        key = (black, white, black_turn)
        if key in self.memo:
            return self.memo[key]
        if len(self.memo) > STATE_LIMIT:
            raise TooManyStates
        if black_turn:
            moves = self.board.moves(black, white)
            if moves:
                result = min(1 + self.distance(black | b | f, white & ~f, False) for b, f in moves)
            else:
                replies = self.board.moves(white, black)
                result = self.distance(black, white, False) if replies else NEVER
        else:
            result = 0
            moves = self.board.moves(white, black)
            for b, f in moves:
                result = max(result, self.distance(black & ~f, white | b | f, True))
                if result == NEVER:
                    break
            if not moves:
                result = self.distance(black, white, True) if self.board.moves(black, white) else NEVER
        self.memo[key] = result
        return result


def find_puzzles(board: Board, rng: random.Random) -> tuple[list[tuple], int, float]:
    half, puzzles, seen, games = board.size // 2, [], set(), 0
    bit = lambda y, x: 1 << (y * board.size + x)
    started = time.perf_counter()
    while len(puzzles) < PUZZLES_PER_SIZE and time.perf_counter() - started < SECONDS_PER_SIZE:
        games += 1
        black = bit(half - 1, half) | bit(half, half - 1)
        white = bit(half - 1, half - 1) | bit(half, half)
        black_turn, passes = True, 0
        while passes < 2:
            mine, theirs = (black, white) if black_turn else (white, black)
            moves = board.moves(mine, theirs)
            if not moves:
                passes, black_turn = passes + 1, not black_turn
                continue
            passes = 0
            empties = (board.full & ~(black | white)).bit_count()
            if (black_turn and empties <= MAX_EMPTIES and len(moves) >= MIN_CHOICES
                    and not white & board.corners and (black, white) not in seen):
                seen.add((black, white))
                solver = Solver(board)
                try:
                    values = [1 + solver.distance(black | b | f, white & ~f, False) for b, f in moves]
                except TooManyStates:
                    values = []
                good = [v for v in values if v != NEVER]
                if len(good) == 1 and 2 <= good[0] <= MAX_BLACK_MOVES:
                    puzzles.append((black, white, moves, values))
                    break  # 1つの対局から1問まで
            if black_turn and rng.random() < BLACK_GREED:
                chosen = max(moves, key=lambda move: move[1].bit_count())
            else:
                chosen = rng.choice(moves)
            b, f = chosen
            if black_turn:
                black, white = black | b | f, white & ~f
            else:
                black, white = black & ~f, white | b | f
            black_turn = not black_turn
    return puzzles, games, time.perf_counter() - started


def reply(board: Board, black: int, white: int, moves: list[tuple[int, int]]) -> tuple[int, int]:
    """見本の実装と同じく、黒が全部黒にできなくなる手、無ければ黒の手数がいちばん延びる手を選ぶ。"""
    solver = Solver(board)

    def strength(move: tuple[int, int]) -> tuple[float, bool, int]:
        b, f = move
        try:
            value = solver.distance(black & ~f, white | b | f, True)
        except TooManyStates:
            value = 0
        return value, bool(b & board.corners), f.bit_count()

    return max(moves, key=strength)


def play(board: Board, puzzle: tuple, rng: random.Random, correct: bool) -> dict:
    """1問を最後まで打ち、手ごとの記録を返す。"""
    black, white, moves, values = puzzle
    record = {"黒": [], "白": [], "白の休み": 0, "黒の休み": 0, "続けて打つ白": [], "押せる所の割合": [], "最後": None}
    opening = [m for m, v in zip(moves, values) if (v != NEVER) == correct]
    forced = rng.choice(opening)
    black_turn, white_run, solver = True, 0, Solver(board)
    while white:
        own, other = (black, white) if black_turn else (white, black)
        options = board.moves(own, other)
        if not options:
            if not board.moves(other, own):
                break
            record["黒の休み" if black_turn else "白の休み"] += 1
            black_turn = not black_turn
            continue
        if black_turn:
            record["続けて打つ白"] += [white_run] if record["黒"] else []
            white_run = 0
            empties = (board.full & ~(black | white)).bit_count()
            record["押せる所の割合"].append(len(options) / empties)
            if forced:
                b, f = forced
                forced = None
            elif correct:
                b, f = min(options, key=lambda m: solver.distance(black | m[0] | m[1], white & ~m[1], False))
            else:
                b, f = rng.choice(options)
        else:
            white_run += 1
            b, f = reply(board, black, white, options)
        runs = board.runs(own, other, b.bit_length() - 1)
        record["黒" if black_turn else "白"].append((f.bit_count(), max(map(len, runs)), len(runs)))
        if black_turn:
            black, white = black | b | f, white & ~f
        else:
            black, white = black & ~f, white | b | f
        black_turn = not black_turn
    record["最後"] = "全部黒" if not white else "白が残る"
    record["続けて打つ白"].append(white_run)
    return record


def spread(values: list[float]) -> str:
    if not values:
        return "無し"
    ordered = sorted(values)
    return (f"中央 {statistics.median(ordered):g}・上位1割の境 {ordered[int(len(ordered) * 0.9)]:g}"
            f"・最大 {ordered[-1]:g}（{len(ordered)}件）")


def measure_size(size: int) -> str:
    rng = random.Random(SEED + size)
    board = Board(size)
    puzzles, games, seconds = find_puzzles(board, rng)
    lines = [f"### {size}×{size}: {len(puzzles)}問（{games}局、{seconds:.0f}秒）"]
    if not puzzles:
        return "\n".join(lines)
    for correct in (True, False):
        records = [play(board, puzzle, rng, correct) for puzzle in puzzles]
        lines.append(f"{'正解を通す' if correct else '1手目をはずして、その後は乱数'}: "
                     f"終わり方 {dict(Counter(r['最後'] for r in records))}")
        for color in ("黒", "白"):
            turns = [t for r in records for t in r[color]]
            lines.append(f"  {color}の手数/問: {spread([len(r[color]) for r in records])}")
            lines.append(f"  {color}の1手で裏返る石: {spread([t[0] for t in turns])}")
            lines.append(f"  {color}の1手でいちばん遠い石までのマス: {spread([t[1] for t in turns])}"
                         f" 分布 {dict(sorted(Counter(t[1] for t in turns).items()))}")
            lines.append(f"  {color}の1手で裏返る向き: {spread([t[2] for t in turns])}")
        lines.append(f"  1問で裏返る石の合計: {spread([sum(t[0] for c in '黒白' for t in r[c]) for r in records])}")
        lines.append(f"  白の休み/問: {spread([r['白の休み'] for r in records])}、黒の休み/問: {spread([r['黒の休み'] for r in records])}")
        lines.append(f"  白が一度も打たない問題 {sum(not r['白'] for r in records) / len(records):.0%}")
        runs = [n for r in records for n in r["続けて打つ白"]]
        lines.append(f"  黒が1回打った後に白が打つ回数 {dict(sorted(Counter(runs).items()))}")
        lines.append(f"  空いたマスのうち黒が置ける所の割合 中央 {statistics.median([v for r in records for v in r['押せる所の割合']]):.0%}")
        if correct:
            last = [r["黒"][-1] for r in records]
            lines.append(f"  最後の1手の裏返る石 {spread([t[0] for t in last])}、いちばん遠い石まで {spread([t[1] for t in last])}")
    tally, most = Counter(), 0
    counts = {True: [], False: []}
    for black, white, moves, values in puzzles:
        largest = max(f.bit_count() for _, f in moves)
        for (b, f), value in zip(moves, values):
            good = value != NEVER
            after_black, after_white = black | b | f, white & ~f
            rests = bool(after_white) and not board.moves(after_white, after_black)
            tally[good, rests] += 1
            counts[good].append(f.bit_count())
            most += good and f.bit_count() == largest
    lines.append("1手目の候補:")
    for good in (True, False):
        whole = tally[good, True] + tally[good, False]
        lines.append(f"  {'正解' if good else 'はずれ'} {whole}手: 直後に白が休み {tally[good, True] / whole:.0%}、"
                     f"裏返る石 平均 {statistics.mean(counts[good]):.1f} 中央 {statistics.median(counts[good]):g}")
    rest_total = tally[True, True] + tally[False, True]
    chance = (tally[True, True] + tally[True, False]) / sum(tally.values())
    lines.append(f"  白が休みになった手のうち正解 {tally[True, True] / rest_total if rest_total else 0:.0%}（候補全体では {chance:.0%}）")
    lines.append(f"  正解がいちばん多く裏返す手（同数を含む） {most / len(puzzles):.0%}")
    return "\n".join(lines)


def report_counts() -> None:
    print(f"\n## 3・4. 試しの問題（seed {SEED}、空き{MAX_EMPTIES}マス以下、置ける所{MIN_CHOICES}か所以上、"
          f"正解の1手目が1つ、黒2〜{MAX_BLACK_MOVES}手、黒が最も多く返す手を打つ割合 {BLACK_GREED}）")
    with multiprocessing.Pool(len(SIZES)) as pool:
        for text in pool.imap(measure_size, SIZES):
            print(text)


if __name__ == "__main__":
    part = sys.argv[2] if len(sys.argv) > 2 else "all"
    if part in ("all", "inventory"):
        report_inventory(Path(sys.argv[1]).resolve())
    if part in ("all", "counts"):
        report_counts()
