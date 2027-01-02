"""タングラム 導入調査（音）の計測。

1. 同梱している効果音（frontend/src/**/*.flac）の本数と大きさを、ゲームごとにまとめる。アプリはタイトルで全部の読み込みを
   最長 4000ms 待つ（frontend/src/lib/app-launch.ts）ので、足した分で要る帯域がどれだけ増えるかを算術で出す。
2. 1問で音が鳴りうる操作の回数の下限。始めの向きを一様に選び、45度ずつ一方向に回して目当ての向きに合わせる。
3. 角に合った置き方のうち、最後まで埋められる置き方の割合。影は、認識合わせのページの4つと、seed で作る影。
   辺の向きは45度の倍数だけ。影の全部の埋め方を列挙し、置き方がどれかの埋め方に入るかで見分ける。
   (a) 1枚目として角に合って置ける置き方すべて  (b) 角に合う置き方をでたらめに選んで置けなくなるまで続けたとき
4. 題材の候補ごとに「置く音」を正弦波と雑音で試しに描き、既存の操作・不成立の音との離れ方を測る。
   離れ方 = 9つのオクターブ帯の力の割合（dB、下限 -30）の差の RMS / 10 と、-20dB に下がるまでの時間の比（log2）を、2乗和の平方根で合わせた値。
   目盛りとして、既存の同じ操作のテイク違いどうしの値と、別のゲームどうしの値の分布を並べる。
5. 厚紙の一式を試しに描き、大きさ（KB）と、組の中の離れ方、詰め込みパズル・箱入り娘の音との離れ方を測る。
   4. と 5. の周波数・減衰は調べた人が決めた値で、録音から取っていない。聞いてもいない。
   --wav <ディレクトリ> を付けると、聞くための WAV を書き出す。

    python3 docs/パズル/導入調査/タングラム/調査コード/tangram_sound.py [--wav DIR]

標準ライブラリだけで動く（4. と 5. は ffmpeg を呼ぶ。無ければ飛ばす）。
"""

import argparse
import array
import cmath
import itertools
import math
import random
import re
import shutil
import statistics as st
import subprocess
import wave
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[5]
SOURCE = ROOT / "frontend/src"
RATE = 48000
FFMPEG = shutil.which("ffmpeg")
REJECTED = {"blocked", "invalid", "rejected", "placement-rejected", "clue-rejected"}
MISTAKES = {"mistake-entered", "mine-stepped", "refuted"}


# ---- 1. 本数と大きさ ----

def without_padding(data):
    pos, padding = 4, 0
    while True:
        length = int.from_bytes(data[pos + 1:pos + 4], "big")
        if data[pos] & 0x7F == 1:
            padding += 4 + length
        if data[pos] & 0x80:
            return len(data) - padding
        pos += 4 + length


def report_sizes():
    print("## 1. 同梱している効果音")
    owners = defaultdict(list)
    for path in sorted(SOURCE.glob("**/*.flac")):
        parts = path.relative_to(SOURCE).parts
        data = path.read_bytes()
        owners[parts[1] if parts[0] == "games" else "(アプリ)"].append((path, len(data), without_padding(data)))
    for owner, rows in sorted(owners.items()):
        print(f"{owner:<18}{len(rows):>3}本 {sum(r[1] for r in rows) / 1000:>6.1f}KB（PADDING を除く {sum(r[2] for r in rows) / 1000:>5.1f}KB）")
    games = [rows for owner, rows in owners.items() if owner != "(アプリ)"]
    counts = sorted(len(rows) for rows in games)
    bare = sorted(sum(r[2] for r in rows) / 1000 for rows in games)
    total = sum(r[1] for rows in owners.values() for r in rows)
    print(f"ゲーム {len(games)}個: 本数 {counts[0]}〜{counts[-1]}（中央 {st.median(counts)}）、"
          f"PADDING を除く {bare[0]:.1f}〜{bare[-1]:.1f}KB（中央 {st.median(bare):.1f}、四分位 "
          f"{bare[len(bare) // 4]:.1f}〜{bare[len(bare) * 3 // 4]:.1f}）")
    print(f"全体 {sum(len(r) for r in owners.values())}本 {total / 1000:.1f}KB")
    for add in (0, 20, 25, 30):
        print(f"  +{add}KB: 4秒で読み切る帯域 {(total + add * 1000) * 8 / 4 / 1000:.0f}kbps（+{add * 1000 / total * 100:.1f}%）")
    return owners


# ---- 2. 操作の回数 ----

def report_operations():
    print("\n## 2. 1問の操作の回数（下限。迷い・試しに回す分は入らない）")
    rng, taps, longest, flips = random.Random(0), [], [], []
    for _ in range(20000):
        # 見分けのつく向きの数: 三角形 8、正方形 2、平行四辺形 4（表裏は別）
        turns = [rng.randrange(8) for _ in range(5)] + [rng.randrange(2), rng.randrange(4)]
        taps.append(sum(turns))
        longest.append(max(turns))
        flips.append(rng.randrange(2))
    taps.sort()
    print(f"回す 中央{st.median(taps)}（10%点 {taps[2000]}、90%点 {taps[18000]}）、1枚を続けて回す最大の中央 {st.median(longest)}、"
          f"裏返す 平均{st.mean(flips):.2f}、置く 7")


# ---- 3. 角に合った置き方が、最後まで埋められる置き方か ----

BASE = {"B": [(0, 0), (4, 0), (2, 2)], "M": [(0, 0), (2, 0), (0, 2)], "S": [(0, 0), (2, 0), (1, 1)],
        "Q": [(1, 0), (2, 1), (1, 2), (0, 1)], "P": [(0, 0), (2, 0), (3, 1), (1, 1)]}
COUNT = {"B": 2, "M": 1, "S": 2, "Q": 1, "P": 1}
CAT = ["Q 1 1 2 2 1 3 0 2", "S 1 1 0 2 0 0", "S 1 1 2 2 2 0", "B 0 6 0 2 2 4", "B 4 6 0 6 2 4", "M 4 4 4 6 2 4", "P 5 3 5 5 4 6 4 4"]
BAT = ["B 6 2 2 2 4 0", "Q 6 0 7 1 6 2 5 1", "S 6 0 8 0 7 1", "S 7 1 7 3 6 2", "M 1 1 3 1 1 3", "B 2 2 6 2 4 4", "P 0 0 2 0 3 1 1 1"]
MOTH = ["Q 3 1 4 2 3 3 2 2", "S 1 1 3 1 2 2", "S 4 0 4 2 3 1", "B 5 1 5 5 3 3", "P 0 0 2 0 3 1 1 1", "B 1 5 1 1 3 3", "M 4 0 6 0 4 2"]
SQUARE = ["S 1 1 3 1 2 2", "Q 3 1 4 2 3 3 2 2", "B 4 4 0 4 2 2", "M 4 0 4 2 2 0", "S 4 2 4 4 3 3", "P 0 0 2 0 3 1 1 1", "B 0 4 0 0 2 2"]


def area(q):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1])) / 2


def ccw(q):
    return q if area(q) > 0 else q[::-1]


def overlap(a, b):
    """反時計回りの凸多角形どうしの重なりの面積。"""
    if (max(v[0] for v in a) <= min(v[0] for v in b) + 1e-7 or max(v[0] for v in b) <= min(v[0] for v in a) + 1e-7
            or max(v[1] for v in a) <= min(v[1] for v in b) + 1e-7 or max(v[1] for v in b) <= min(v[1] for v in a) + 1e-7):
        return 0.0
    out = a
    for p, q in zip(b, b[1:] + b[:1]):
        side = [(q[0] - p[0]) * (v[1] - p[1]) - (q[1] - p[1]) * (v[0] - p[0]) for v in out]
        cut = []
        for i, s in enumerate(out):
            e, ds, de = out[(i + 1) % len(out)], side[i], side[(i + 1) % len(out)]
            if ds >= 0:
                cut.append(s)
            if (ds > 0 > de) or (ds < 0 < de):
                t = ds / (ds - de)
                cut.append((s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t))
        out = cut
        if len(out) < 3:
            return 0.0
    return abs(area(out))


def inside(q, x, y):
    return all((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) > 0 for a, b in zip(q, q[1:] + q[:1]))


def orientations(kind):
    found = {}
    for flip in (1, -1):
        for turn in range(8):
            c, s = math.cos(turn * math.pi / 4), math.sin(turn * math.pi / 4)
            q = ccw([(flip * x * c - y * s, flip * x * s + y * c) for x, y in BASE[kind]])
            cx, cy = sum(v[0] for v in q) / len(q), sum(v[1] for v in q) / len(q)
            q = [(x - cx, y - cy) for x, y in q]
            found.setdefault(tuple(sorted((round(x, 3) + 0.0, round(y, 3) + 0.0) for x, y in q)), q)
    return list(found.values())


ORIENTED = {kind: orientations(kind) for kind in BASE}
RAYS = [(math.cos((k + 0.5) * math.pi / 4) * 0.04, math.sin((k + 0.5) * math.pi / 4) * 0.04) for k in range(8)]


class Shadow:
    def __init__(self, goal):
        self.goal = [ccw(q) for q in goal]
        self.fit_cache = {}
        corners = {(round(x, 4), round(y, 4)): (x, y) for q in self.goal for x, y in q}.values()
        self.corners = [v for v in corners if self.is_corner(self.free(v, []))]

    def free(self, v, placed):
        """点 v の周りを45度ずつに分け、影の中でまだ埋まっていない方角を返す。"""
        found = []
        for dx, dy in RAYS:
            x, y = v[0] + dx, v[1] + dy
            found.append(any(inside(q, x, y) for q in self.goal) and not any(inside(q, x, y) for _, q in placed))
        return found

    @staticmethod
    def runs(free):
        if all(free) or not any(free):
            return []
        return [(k, next(n for n in range(1, 9) if not free[(k + n) % 8])) for k in range(8) if free[k] and not free[k - 1]]

    def is_corner(self, free):
        return any(length != 4 for _, length in self.runs(free))

    def put(self, kind, index, x, y):
        key = (kind, index, round(x, 3) + 0.0, round(y, 3) + 0.0)
        if key not in self.fit_cache:
            q = [(vx + x, vy + y) for vx, vy in ORIENTED[kind][index]]
            fits = sum(overlap(q, g) for g in self.goal) > abs(area(q)) - 1e-4
            self.fit_cache[key] = q if fits else None
        return key, self.fit_cache[key]

    def placements(self, targets, left, placed):
        found = {}
        for kind, index in ((k, i) for k in left if left[k] for i in range(len(ORIENTED[k]))):
            for vx, vy in ORIENTED[kind][index]:
                for tx, ty in targets:
                    key, q = self.put(kind, index, tx - vx, ty - vy)
                    if q and key not in found and all(overlap(q, other) < 1e-4 for _, other in placed):
                        found[key] = q
        return found

    def solutions(self, cap=20000):
        found = set()

        def search(left, placed):
            if len(found) >= cap:
                return
            if len(placed) == 7:
                found.add(frozenset(key for key, _ in placed))
                return
            # 180度より狭く残った角には、どれかのピースの角が必ず来る。入る置き方が最も少ない角から試す。
            best = None
            points = {(round(x, 4), round(y, 4)): (x, y) for x, y in
                      itertools.chain(self.corners, *(q for _, q in placed))}.values()
            for v in points:
                for start, length in self.runs(self.free(v, placed)):
                    if length > 3:
                        continue
                    x, y = v[0] + RAYS[start][0], v[1] + RAYS[start][1]
                    options = [(k, q) for k, q in self.placements([v], left, placed).items() if inside(q, x, y)]
                    if best is None or len(options) < len(best):
                        best = options
                    if not best:
                        return
            for key, q in best or []:
                left[key[0]] -= 1
                search(left, placed + [(key, q)])
                left[key[0]] += 1

        search(dict(COUNT), [])
        return found


def shares_edge(a, b):
    for p, q in zip(a, a[1:] + a[:1]):
        length = math.dist(p, q)
        ux, uy = (q[0] - p[0]) / length, (q[1] - p[1]) / length
        for r, s in zip(b, b[1:] + b[:1]):
            if all(abs((v[0] - p[0]) * uy - (v[1] - p[1]) * ux) < 1e-6 for v in (r, s)):
                t = sorted((v[0] - p[0]) * ux + (v[1] - p[1]) * uy for v in (r, s))
                if min(length, t[1]) - max(0, t[0]) > 0.5:
                    return True
    return False


def random_shadow(seed):
    rng, kinds = random.Random(seed), list("BBMSSQP")
    rng.shuffle(kinds)
    placed = [rng.choice(ORIENTED[kinds[0]])]
    for kind in kinds[1:]:
        while True:
            q = rng.choice(ORIENTED[kind])
            (tx, ty), (vx, vy) = rng.choice([v for other in placed for v in other]), rng.choice(q)
            q = [(x + tx - vx, y + ty - vy) for x, y in q]
            if all(overlap(q, other) < 1e-6 for other in placed) and any(shares_edge(q, other) for other in placed):
                placed.append(q)
                break
    return placed


def report_snaps():
    print("\n## 3. 角に合って置けた置き方のうち、最後まで埋められるもの")
    shapes = {}
    for name, text in (("ページの猫", CAT), ("ページの羽", BAT), ("ページの L1 の仮の例", MOTH), ("正方形", SQUARE)):
        rows = [[int(n) for n in row.split()[1:]] for row in text]
        shapes[name] = [list(zip(row[::2], row[1::2])) for row in rows]
    shapes.update({f"seed {seed}": random_shadow(seed) for seed in range(12)})
    firsts, walks, ends = [], [], []
    for name, goal in shapes.items():
        shadow = Shadow(goal)
        solutions = shadow.solutions()
        first = shadow.placements(shadow.corners, COUNT, [])
        alive = sum(any(key in s for s in solutions) for key in first)
        rng, kept, total = random.Random(1), 0, 0
        for _ in range(20):
            left, placed = dict(COUNT), []
            while True:
                targets = {(round(x, 4), round(y, 4)): (x, y) for x, y in
                           itertools.chain(shadow.corners, *(q for _, q in placed))}.values()
                options = shadow.placements(list(targets), left, placed)
                if not options:
                    break
                key = rng.choice(sorted(options))
                placed.append((key, options[key]))
                left[key[0]] -= 1
                keys = {k for k, _ in placed}
                total += 1
                kept += any(keys <= s for s in solutions)
            ends.append(len(placed))
        firsts.append(alive / len(first))
        walks.append(kept / total)
        print(f"{name}: 埋め方 {len(solutions)}、1枚目 {alive}/{len(first)}（{alive / len(first):.0%}）、でたらめ {kept}/{total}（{kept / total:.0%}）")
    print(f"1枚目 中央{st.median(firsts):.0%}（{min(firsts):.0%}〜{max(firsts):.0%}）、でたらめ 中央{st.median(walks):.0%}"
          f"（{min(walks):.0%}〜{max(walks):.0%}）。でたらめに置けた枚数 中央{st.median(ends)}、7枚とも置けた回 {ends.count(7)}/{len(ends)}")


# ---- 4. 5. 音 ----

def pcm(path):
    raw = subprocess.run([FFMPEG, "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(RATE), "-"],
                         check=True, capture_output=True).stdout
    samples = array.array("h")
    samples.frombytes(raw)
    return [v / 32768 for v in samples]


def fft(x):
    n = len(x)
    if n == 1:
        return x
    a, b = fft(x[::2]), fft(x[1::2])
    t = [cmath.exp(-2j * math.pi * k / n) * b[k] for k in range(n // 2)]
    return [a[k] + t[k] for k in range(n // 2)] + [a[k] - t[k] for k in range(n // 2)]


def rms50(x):
    window, energy = min(2400, len(x)), [0.0]
    for v in x:
        energy.append(energy[-1] + v * v)
    return 10 * math.log10(max(energy[i + window] - energy[i] for i in range(len(x) - window + 1)) / window + 1e-15)


def profile(x):
    """(9つのオクターブ帯の力の割合 dB, -20dB に下がるまでの ms, 力の半分が下にある周波数, 350Hz より上の力の割合)"""
    n = 8192
    power = [abs(v) ** 2 for v in fft([complex(v) for v in (x + [0.0] * n)[:n]])[: n // 2]]
    total, bands = sum(power), [0.0] * 9
    for k, p in enumerate(power[1:], 1):
        bands[max(0, min(8, round(math.log2(k * RATE / n / 62.5))))] += p
    run, f50 = 0.0, 0.0
    for k, p in enumerate(power):
        run += p
        if run >= total / 2:
            f50 = k * RATE / n
            break
    env = [math.sqrt(sum(v * v for v in x[i:i + 96]) / 96) for i in range(0, len(x), 96)]
    top = env.index(max(env))
    fall = (max(i for i, v in enumerate(env) if v >= max(env) / 10) - top + 1) * 2
    return [max(-30, 10 * math.log10(b / total + 1e-9)) for b in bands], fall, f50, sum(power[int(350 * n / RATE):]) / total


def distance(a, b):
    spectrum = math.sqrt(st.mean((p - q) ** 2 for p, q in zip(a[0], b[0]))) / 10
    return math.hypot(spectrum, math.log2(a[1] / b[1]))


def band_noise(length, low, high, seed):
    rng = random.Random(seed)
    a, b = 1 - math.exp(-2 * math.pi * high / RATE), 1 - math.exp(-2 * math.pi * low / RATE)
    p = q = s = 0.0
    out = []
    for _ in range(length):
        p += a * (rng.uniform(-1, 1) - p)
        q += a * (p - q)
        s += b * (q - s)
        out.append(q - s)
    peak = max(map(abs, out))
    return [v / peak for v in out]


def draw(ms, target, layers, pitch=1.0):
    """層: ("正", Hz, dB, 1/e の ms, 始まり ms[, 立ち上がり ms]) / ("雑", 低域 Hz, 高域 Hz, dB, 1/e の ms, 始まり ms[, 立ち上がり ms])"""
    n = int(ms * RATE / 1000)
    x = [0.0] * n
    for j, layer in enumerate(layers):
        tone = layer[0] == "正"
        gain, decay, start, *rise = layer[2:] if tone else layer[3:]
        s, g, rise = int(start * RATE / 1000), 10 ** (gain / 20), rise[0] if rise else 0.8
        source = ([math.sin(2 * math.pi * layer[1] * pitch * i / RATE) for i in range(n - s)] if tone
                  else band_noise(n - s, layer[1] * pitch, layer[2] * pitch, 41 + j))
        for i, v in enumerate(source):
            t = i * 1000 / RATE
            x[s + i] += g * min(1, t / rise) * math.exp(-t / decay) * v
    fade = int(0.008 * RATE)
    for i in range(fade):
        x[n - 1 - i] *= math.sin(math.pi / 2 * i / fade) ** 2
    gain = 10 ** ((target - rms50(x)) / 20)
    return [v * gain for v in x]


# 題材の候補ごとの「置く音」。大きさは -37dBFS にそろえる。
MATERIALS = {
    "木の薄板": (90, [("正", 520, 0, 9, 0), ("正", 1180, -6, 7, 0), ("正", 2050, -14, 5, 0), ("雑", 500, 2600, -8, 5, 0)]),
    "厚紙（低め）": (80, [("雑", 250, 1100, 0, 9, 0), ("雑", 1400, 4200, -9, 4, 0), ("正", 210, -6, 11, 0)]),
    "厚紙": (80, [("雑", 450, 1700, 0, 8, 0), ("雑", 1400, 4200, -8, 4, 0), ("正", 290, -13, 10, 0)]),
    "石": (100, [("正", 1480, 0, 16, 0), ("正", 2630, -5, 13, 0), ("正", 4100, -12, 9, 0), ("雑", 900, 4200, -8, 4, 0)]),
    "布（フェルト）": (90, [("雑", 120, 650, 0, 17, 0, 4)]),
    "樹脂の板": (80, [("正", 900, 0, 8, 0), ("正", 1830, -4, 7, 0), ("正", 3050, -9, 5, 0), ("雑", 1500, 6000, -8, 3, 0)]),
    "磁石と鉄板": (110, [("正", 330, 0, 14, 0), ("正", 1260, -8, 20, 0), ("正", 2240, -12, 16, 0), ("雑", 800, 3500, -3, 4, 0), ("雑", 800, 3500, -8, 4, 14)]),
}

# 厚紙の一式。クリアは、7枚を順に軽くはじく音（1本を高さを変えて鳴らす）と、丸い響き。
# 響きは、詰め込みパズルのクリア（ド・ミ・ソ・ドを順に重ねる）と同じ並びにならないよう、レ・ラ・ミにする。
CARDBOARD = {
    "piece-placed": (80, -37, MATERIALS["厚紙"][1]),
    "piece-turned": (40, -44, [("雑", 700, 2400, 0, 7, 0, 1.5)]),
    "piece-flipped": (95, -41, [("雑", 900, 3200, -6, 7, 0, 3), ("雑", 300, 1400, 0, 8, 38)]),
    "piece-returned": (70, -42, [("雑", 350, 1500, 0, 12, 0, 5)]),
    "placement-rejected": (110, -40, [("雑", 220, 700, 0, 20, 0, 3), ("正", 240, -8, 22, 0, 3)]),
    "cleared-step": (160, -38, [("正", 587.33, 0, 45, 0, 2), ("正", 1761.99, -14, 18, 0, 2), ("雑", 300, 1400, -12, 5, 0)]),
    "cleared-chord": (700, -33, [("正", 587.33, 0, 190, 0, 6), ("正", 880.0, -3, 170, 0, 6), ("正", 1318.51, -9, 130, 0, 6)]),
}


def flac_size(x):
    raw = array.array("h", [max(-32768, min(32767, round(v * 32768))) for v in x]).tobytes()
    return without_padding(subprocess.run(
        [FFMPEG, "-v", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-compression_level", "12", "-f", "flac", "-"],
        input=raw, check=True, capture_output=True).stdout)


def save(directory, name, x):
    if not directory:
        return
    directory.mkdir(parents=True, exist_ok=True)
    with wave.open(str(directory / f"{name}.wav"), "wb") as file:
        file.setnchannels(1), file.setsampwidth(2), file.setframerate(RATE)
        file.writeframes(array.array("h", [round(v * 32767) for v in x]).tobytes())


def report_sounds(owners, wav):
    existing, clears = {}, {}
    for owner, rows in owners.items():
        for path, _, _ in rows:
            if owner != "(アプリ)" and not path.stem.startswith("clear") and path.stem not in MISTAKES:
                existing[(owner, path.stem)] = profile(pcm(path))
            elif owner != "(アプリ)" and path.stem.startswith("clear"):
                clears[(owner, path.stem)] = profile(pcm(path))
    print(f"\n## 4. 題材の候補の「置く音」と、既存の操作・不成立の音 {len(existing)}本との離れ方（値は調べた人が決めた。聞いていない）")
    takes, others = [], []
    for (a, pa), (b, pb) in itertools.combinations(existing.items(), 2):
        if a[0] != b[0]:
            others.append(distance(pa, pb))
        elif re.sub(r"-(\d|a|b)(?=$|-)", "", a[1]) == re.sub(r"-(\d|a|b)(?=$|-)", "", b[1]):
            takes.append(distance(pa, pb))
    others.sort()
    print(f"目盛り: 同じ操作のテイク違い {len(takes)}組 中央{st.median(takes):.2f}（最大{max(takes):.2f}）、"
          f"別のゲームどうし {len(others)}組 5%点 {others[len(others) // 20]:.2f}・中央 {st.median(others):.2f}")
    packing, box = existing[("packing-puzzle", "piece-placed")], [v for k, v in existing.items() if k[0] == "hakoiri-musume"]
    for name, (ms, layers) in MATERIALS.items():
        x = draw(ms, -37, layers)
        save(wav, f"material-{name}", x)
        own = profile(x)
        ranked = sorted((distance(own, p), key) for key, p in existing.items())
        spread = [profile(draw(ms, -37, layers, pitch)) for pitch in (0.8, 1.0, 1.25)]
        print(f"{name}: f50 {own[2]:.0f}Hz 350Hz超 {own[3]:.0%} -20dBまで {own[1]}ms / 詰め込み {distance(own, packing):.2f}"
              f"（高さ0.8〜1.25倍で最小 {min(distance(p, packing) for p in spread):.2f}） 箱入り娘 {min(distance(own, p) for p in box):.2f}"
              f"（同 {min(distance(p, q) for p in spread for q in box):.2f}） / 近い順 "
              + "、".join(f"{k[0]}/{k[1]} {d:.2f}" for d, k in ranked[:3]))

    print("\n## 5. 厚紙の一式（値は調べた人が決めた。聞いていない）")
    whole, drafts = 0, {}
    for name, (ms, target, layers) in CARDBOARD.items():
        x = draw(ms, target, layers)
        save(wav, name, x)
        size, drafts[name] = flac_size(x), profile(x)
        whole += size
        print(f"{name}: {size / 1000:.1f}KB {ms}ms {rms50(x):.1f}dBFS f50 {drafts[name][2]:.0f}Hz 350Hz超 {drafts[name][3]:.0%} -20dBまで {drafts[name][1]}ms")
    print(f"合計 {len(CARDBOARD)}本 {whole / 1000:.1f}KB")
    operations = [name for name in drafts if not name.startswith("clear")]
    print("組の中: " + "、".join(f"{a}↔{b} {distance(drafts[a], drafts[b]):.2f}" for a, b in itertools.combinations(operations, 2)))
    for a, b in (("piece-placed", "piece-placed"), ("piece-turned", "piece-turned"), ("placement-rejected", "placement-rejected")):
        print(f"詰め込みの {b} と: {distance(drafts[a], existing[('packing-puzzle', b)]):.2f}")
    for name in operations:
        ranked = sorted((distance(drafts[name], p), key) for key, p in existing.items())
        print(f"{name} に近い順: " + "、".join(f"{k[0]}/{k[1]} {d:.2f}" for d, k in ranked[:3]))
    for name in ("cleared-step", "cleared-chord"):
        ranked = sorted((distance(drafts[name], p), key) for key, p in clears.items())
        print(f"{name}: 詰め込みの cleared-chime と {distance(drafts[name], clears[('packing-puzzle', 'cleared-chime')]):.2f}、近い順 "
              + "、".join(f"{k[0]}/{k[1]} {d:.2f}" for d, k in ranked[:3]))
    ms, _, layers = CARDBOARD["piece-placed"]
    for rate in (0.9, 1.1):
        # 再生の速さを変えると、高さと長さが一緒に変わる。
        sized = profile(draw(ms / rate, -37, [(l[0], *l[1:-2], l[-2] / rate, l[-1]) for l in layers], rate))
        print(f"置く音を {rate} 倍の速さで: 基の音との離れ方 {distance(sized, drafts['piece-placed']):.2f}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--wav", type=Path)
    args = parser.parse_args()
    owners = report_sizes()
    report_operations()
    report_snaps()
    if FFMPEG:
        report_sounds(owners, args.wav)


if __name__ == "__main__":
    main()
