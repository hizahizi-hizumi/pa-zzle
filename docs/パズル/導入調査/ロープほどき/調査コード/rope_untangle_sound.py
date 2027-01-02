"""ロープほどき 導入調査（音）の計測。条件ごとに別の実行に分ける。標準ライブラリだけで動く。

    python3 rope_untangle_sound.py inventory
        同梱している効果音（frontend/src/**/*.flac）の本数・大きさ・長さをゲームごとにまとめ、4秒（frontend/src/lib/app-launch.ts の
        SOUND_LOADING_LIMIT_MS）で全部を読み込むのに要る帯域を割り算で出す（往復・並列・デコードは入れない）。
    python3 rope_untangle_sound.py levels
        ゲームの効果音の 50ms 窓の最大 RMS を役割ごとにまとめる。役割はファイル名から決めた近似。ffmpeg が要る。
    python3 rope_untangle_sound.py plays --holes 12 --empty 2
        でたらめに置いた盤を幅優先で解き、最短の手順の1つ（同じ手数のうち、seed で決まる順で先に見つかったもの）の1手ごとに、
        重なりが無くなったロープの本数などを数える。比べるために、でたらめに20手動かした場合も数える。
        配る問題の分布ではない。局面が --states に達した問題は捨てるので、手数の長い問題が抜ける。
    python3 rope_untangle_sound.py drafts [--wav DIR]
        縄と穴の音を試しに描き、FLAC にした大きさ・音の力の分布・既存の操作音との近さを測る。ffmpeg が要る。
        層の値は調べた人が決めた仮の値で、録音から取っていない。層の意味は scripts/assets/sound_synthesis/noise_and_tone.ts と同じ。
"""

import argparse
import array
import cmath
import math
import random
import shutil
import statistics as st
import subprocess
import wave
from collections import Counter, defaultdict
from multiprocessing import Pool
from pathlib import Path

ROOT = Path(__file__).resolve().parents[5]
SOURCE = ROOT / "frontend/src"
RATE = 48000
FFMPEG = shutil.which("ffmpeg")
REJECTED = ("blocked", "invalid", "rejected", "placement-rejected", "tube-rattle")


def flac_sizes(data):
    """(全体のバイト数, PADDING のバイト数, 秒)"""
    pos, padding, seconds = 4, 0, 0.0
    while True:
        kind, length = data[pos] & 0x7F, int.from_bytes(data[pos + 1 : pos + 4], "big")
        if kind == 0:
            bits = int.from_bytes(data[pos + 14 : pos + 22], "big")
            seconds = (bits & 0xFFFFFFFFF) / (bits >> 44)
        elif kind == 1:
            padding += 4 + length
        if data[pos] & 0x80:
            return len(data), padding, seconds
        pos += 4 + length


def list_sounds():
    for path in sorted(SOURCE.glob("**/*.flac")):
        parts = path.relative_to(SOURCE).parts
        yield (parts[1] if parts[0] == "games" else "(アプリ)"), path


def inventory():
    owners = defaultdict(list)
    for owner, path in list_sounds():
        owners[owner].append(flac_sizes(path.read_bytes()))
    for owner, rows in sorted(owners.items()):
        size, padding = sum(r[0] for r in rows), sum(r[1] for r in rows)
        print(f"{owner:<18}{len(rows):>3}本 {size / 1000:6.1f}KB（PADDING を除く {(size - padding) / 1000:5.1f}KB）計{sum(r[2] for r in rows):.2f}秒")
    games = [rows for owner, rows in owners.items() if owner != "(アプリ)"]
    counts = sorted(len(rows) for rows in games)
    bare = sorted(sum(r[0] - r[1] for r in rows) / 1000 for rows in games)
    every = [r for rows in owners.values() for r in rows]
    total, padding = sum(r[0] for r in every), sum(r[1] for r in every)
    quarter = st.quantiles(bare, n=4)
    print(f"音のあるゲーム {len(games)}個: 本数 {counts[0]}〜{counts[-1]}（中央 {st.median(counts)}）、PADDING を除く合計 "
          f"{bare[0]:.1f}〜{bare[-1]:.1f}KB（四分位 {quarter[0]:.1f} / {quarter[1]:.1f} / {quarter[2]:.1f}）")
    print(f"全体 {len(every)}本 {total / 1000:.1f}KB、うち PADDING {padding / 1000:.1f}KB")
    for add in (0, 15, 20, 25, 30):
        print(f"+{add}KB: {(total + add * 1000) * 8 / 4 / 1000:.0f}kbps（+{add * 1000 / total * 100:.1f}%）")


def decode(path):
    raw = subprocess.run([FFMPEG, "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(RATE), "-"],
                         check=True, capture_output=True).stdout
    samples = array.array("h")
    samples.frombytes(raw)
    return [v / 32768 for v in samples]


def rms50(x):
    window = min(2400, len(x))
    power = sum(v * v for v in x[:window])
    best = power
    for i in range(window, len(x)):
        power += x[i] * x[i] - x[i - window] * x[i - window]
        best = max(best, power)
    return 10 * math.log10(best / window + 1e-15)


def role(name):
    if name.startswith("clear"):
        return "クリア"
    return "不成立" if name in REJECTED else "操作ほか"


def load_level(item):
    owner, path = item
    size, padding, seconds = flac_sizes(path.read_bytes())
    return owner, path.stem, seconds, size - padding, rms50(decode(path))


def levels():
    with Pool(2) as pool:
        rows = pool.map(load_level, [s for s in list_sounds() if s[0] != "(アプリ)"])
    for kind in ("操作ほか", "不成立", "クリア"):
        chosen = [r for r in rows if role(r[1]) == kind]
        level = st.quantiles([r[4] for r in chosen], n=4)
        print(f"{kind} {len(chosen)}本: 秒 中央{st.median(r[2] for r in chosen):.3f}、KB 中央{st.median(r[3] for r in chosen) / 1000:.1f}、"
              f"RMS50 四分位 {level[0]:.1f} / {level[1]:.1f} / {level[2]:.1f}")
    near = {"line-connect", "number-snake", "hakoiri-musume", "packing-puzzle", "parking-jam", "shuttle-parking", "water-sort", "tents"}
    for owner, name, seconds, size, level in rows:
        if owner in near:
            print(f"  {owner}/{name}: {seconds:.3f}秒 {size / 1000:.1f}KB {level:.1f}")


# ---- 1手ごとの出来事 ----

def crosses(r, s):
    return (r[0] < s[0] < r[1]) != (r[0] < s[1] < r[1])


def canonical(ropes):
    """重ならないロープどうしの上下は盤の見た目に出ないので、同じ盤を1つの並びにそろえる（前が下、後ろが上）。"""
    rest, out = list(ropes), []
    while rest:
        low = [r for i, r in enumerate(rest) if not any(crosses(r, s) for s in rest[:i])]
        pick = min(low)
        rest.remove(pick)
        out.append(pick)
    return tuple(out)


def tangled(ropes):
    return {r for r in ropes if any(r != s and crosses(r, s) for s in ropes)}


def movable(ropes):
    return [r for i, r in enumerate(ropes) if not any(crosses(r, s) for s in ropes[i + 1 :])]


def moves(ropes, holes):
    used = {h for r in ropes for h in r}
    open_holes = [h for h in range(holes) if h not in used]
    for rope in movable(ropes):
        rest = [r for r in ropes if r != rope]
        for stay in rope:
            for hole in open_holes:
                new = (min(stay, hole), max(stay, hole))
                yield rope, new, canonical(rest + [new])


def solve(start, holes, limit, rng):
    parent, layer = {start: None}, [start]
    while layer:
        following = []
        for state in layer:
            options = list(moves(state, holes))
            rng.shuffle(options)
            for rope, new, after in options:
                if after in parent:
                    continue
                parent[after] = (state, rope, new)
                if not tangled(after):
                    path = []
                    while parent[after]:
                        before, rope, new = parent[after]
                        path.append((before, rope, new, after))
                        after = before
                    return path[::-1]
                if len(parent) >= limit:
                    return None
                following.append(after)
        layer = following
    return None


def describe(before, rope, new, after):
    """(重なりが無くなったロープの本数, 新しく重なったロープの本数, 動かしたロープが何かの上に乗ったか)"""
    was, now = tangled(before), tangled(after)
    stayed = [r for r in before if r != rope]
    freed = sum(r in was and r not in now for r in stayed) + (rope in was and new not in now)
    caught = sum(r not in was and r in now for r in stayed) + (rope not in was and new in now)
    return freed, caught, new in now


def summarize(events, title):
    n = len(events)
    freed = Counter(e[0] for e in events)
    print(f"{title}（{n}手）: 重なりが無くなるロープが1本以上 {sum(e[0] > 0 for e in events) / n:.0%}"
          f"（本数ごと {', '.join(f'{k}本 {v / n:.0%}' for k, v in sorted(freed.items()))}）、"
          f"何かの上に乗る {sum(e[2] for e in events) / n:.0%}、ほどけていたロープがまた重なる {sum(e[1] > 0 for e in events) / n:.0%}")


def plays(holes, empty, count, limit):
    rng = random.Random(20270102 + holes * 100 + empty)
    ropes = (holes - empty) // 2
    lengths, solved, wandered, blocked, last, dropped = [], [], [], [], [], 0
    sounded = []
    for _ in range(count):
        while True:
            ends = rng.sample(range(holes), ropes * 2)
            start = canonical([tuple(sorted(ends[i : i + 2])) for i in range(0, ropes * 2, 2)])
            if tangled(start):
                break
        path = solve(start, holes, limit, rng)
        if path is None:
            dropped += 1
            continue
        events = [describe(*step) for step in path]
        lengths.append(len(path))
        sounded.append(sum(e[0] > 0 for e in events))
        solved += events
        last.append(events[-1][0])
        blocked += [1 - len(movable(step[0])) / ropes for step in path]
        state = start
        for _ in range(20):
            rope, new, after = rng.choice(list(moves(state, holes)))
            wandered.append(describe(state, rope, new, after))
            state = after
            if not tangled(state):
                break
    print(f"穴{holes}・空き{empty}・ロープ{ropes}本: {count}問のうち打ち切り{dropped}問（上限 {limit}局面）")
    print(f"  最短の手数 中央{st.median(lengths)}（{min(lengths)}〜{max(lengths)}）、1問でほどける音が鳴る手 中央{st.median(sounded)}（{min(sounded)}〜{max(sounded)}）")
    summarize(solved, "  最短の手順")
    summarize(wandered, "  でたらめ20手")
    print(f"  最後の1手で重なりが無くなる本数 {min(last)}〜{max(last)}、上に乗られていて動かせないロープの割合（最短の手順の各局面の平均）{st.mean(blocked):.0%}")


# ---- 縄と穴の試しの音 ----

def rub(seed, at, hz, gain=0.5, decay=3.0, q=1.2):
    return ("noise", seed, at, decay, gain, "bandpass", hz, q)


def tone(hz, at, decay, gain, attack=1.0):
    return ("tone", hz, at, decay, gain, attack)


def peg(hz, at, decay, gain):
    """木の栓が穴で鳴る、丸い「ぽん」。倍音は基音よりずっと早く消える。"""
    return [tone(hz, at, decay, gain, 3), tone(hz * 2.0, at, decay * 0.45, gain * 0.28, 2), tone(hz * 3.9, at, decay * 0.15, gain * 0.12)]


DRAFTS = {
    # 栓が穴に収まる「こつ」と、遅れて縄が盤に落ち着く小さな擦れ
    "rope-plugged": (105, -37, [rub(11, 0, 1700, 1.6, 3, 0.8), tone(415, 0, 13, 0.3), tone(1040, 0, 7, 0.16),
                                rub(12, 24, 1500, 0.7, 7), rub(13, 37, 1250, 0.5, 8)]),
    # 縄の撚り目が6つ、間をあけながら抜けて、軽く「ぽん」と緩む
    "rope-untangled": (270, -35, [rub(21 + i, at, hz, 2.2, 3.6) for i, (at, hz) in
                                  enumerate([(0, 1000), (9, 1150), (20, 1300), (33, 1500), (48, 1750), (65, 2050)])] + peg(587.33, 78, 55, 0.36)),
    # 上に乗られた縄が張って止まる、短い「ぎゅ」。スマホのスピーカーで痩せないよう、350Hz より上の擦れを主にする
    "rope-held": (95, -38, [rub(31 + i, i * 7, 760 - i * 40, 1.5, 4, 1.4) for i in range(5)] + [tone(233, 0, 18, 0.14, 2), tone(466, 0, 14, 0.2, 2)]),
    # クリアで順に鳴らす1音（高さを変えて使い回す）
    "clear-peg": (280, -35, peg(523.25, 0, 62, 0.5)),
    # クリアの仕上げの和音
    "clear-finish": (820, -28, [layer for i, hz in enumerate([261.63, 392, 523.25, 659.25, 783.99]) for layer in peg(hz, i * 18, 230 - i * 22, 0.3)]),
}


def biquad(x, kind, hz, q):
    """Web Audio の BiquadFilterNode と同じ係数（bandpass だけ使う）。"""
    assert kind == "bandpass"
    w = 2 * math.pi * hz / RATE
    alpha = math.sin(w) / (2 * q)
    a0, a1, a2, b0 = 1 + alpha, -2 * math.cos(w), 1 - alpha, alpha
    x1 = x2 = y1 = y2 = 0.0
    out = []
    for v in x:
        y = (b0 * v - b0 * x2 - a1 * y1 - a2 * y2) / a0
        x2, x1, y2, y1 = x1, v, y1, y
        out.append(y)
    return out


def draw(duration_ms, target, layers):
    n = round(duration_ms * RATE / 1000)
    x = [0.0] * n
    for layer in layers:
        if layer[0] == "noise":
            _, seed, at, decay, gain, kind, hz, q = layer
            rng = random.Random(seed)
            source = biquad([rng.uniform(-1, 1) for _ in range(n)], kind, hz, q)
            attack = 0.0
        else:
            _, hz, at, decay, gain, attack = layer
            source = None
        begin = round(at * RATE / 1000)
        for i in range(begin, n):
            t = (i - begin) * 1000 / RATE
            level = gain * (t / attack if t < attack else math.exp(-(t - attack) / decay))
            x[i] += level * (source[i] if source else math.sin(2 * math.pi * hz * t / 1000))
    fade = round(0.005 * RATE)
    for i in range(fade):
        x[n - 1 - i] *= i / fade
    scale = 10 ** ((target - rms50(x)) / 20)
    return [v * scale for v in x]


def fft(x):
    n = len(x)
    if n == 1:
        return x
    a, b = fft(x[::2]), fft(x[1::2])
    t = [cmath.exp(-2j * math.pi * k / n) * b[k] for k in range(n // 2)]
    return [a[k] + t[k] for k in range(n // 2)] + [a[k] - t[k] for k in range(n // 2)]


BANDS = [100 * 2 ** (k / 3) for k in range(22)]  # 100Hz〜12.8kHz を 1/3 オクターブごと


def profile(x):
    n = 16384  # 0.34秒。これより長い音は初めの部分だけを見る
    power = [abs(v) ** 2 for v in fft([complex(v) for v in (x + [0.0] * n)[:n]])[: n // 2]]
    total = sum(power) + 1e-20
    run, f50 = 0.0, 0.0
    for k, p in enumerate(power):
        run += p
        if run >= total / 2:
            f50 = k * RATE / n
            break
    bands = [math.sqrt(sum(power[int(low * n / RATE) : int(high * n / RATE) + 1]) / total) for low, high in zip(BANDS, BANDS[1:])]
    step = 96
    env = [math.sqrt(sum(v * v for v in x[i : i + step]) / step) for i in range(0, len(x), step)]
    last = max(i for i, v in enumerate(env) if v >= max(env) / 10)
    return f50, sum(power[int(350 * n / RATE) :]) / total, (last + 1) * 2, bands


def load_profile(item):
    owner, path = item
    return f"{owner}/{path.stem}", profile(decode(path))


def similarity(a, b):
    """1/3 オクターブごとの振幅のコサイン類似度。1 に近いほど高さの分布が同じ。時間の形は見ない。"""
    return sum(p * q for p, q in zip(a, b)) / (math.sqrt(sum(p * p for p in a) * sum(q * q for q in b)) + 1e-20)


def encoded_size(x):
    raw = array.array("h", [round(v * 32767) for v in x]).tobytes()
    out = subprocess.run([FFMPEG, "-v", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                          "-map_metadata", "-1", "-bitexact", "-f", "flac", "-"], input=raw, check=True, capture_output=True).stdout
    size, padding, _ = flac_sizes(out)
    return size - padding


def drafts(wav):
    with Pool(2) as pool:
        known = pool.map(load_profile, [s for s in list_sounds() if s[0] != "(アプリ)"])
    whole, drawn = 0, {}
    for name, recipe in DRAFTS.items():
        x = drawn[name] = draw(*recipe)
        size = encoded_size(x)
        whole += size
        f50, over, fall, bands = profile(x)
        print(f"{name}: {size / 1000:.1f}KB {len(x) / RATE:.3f}秒 RMS50 {rms50(x):.1f} ピーク {20 * math.log10(max(map(abs, x))):.1f} "
              f"f50 {f50:.0f}Hz 350Hzより上 {over:.0%} -20dBまで {fall}ms")
        near = sorted(((similarity(bands, p[3]), key, p[0], p[2]) for key, p in known), reverse=True)[:4]
        print("    高さの分布が近い既存の音: " + "、".join(f"{key} {s:.2f}（f50 {f:.0f}Hz, {t}ms）" for s, key, f, t in near))
        if wav:
            wav.mkdir(parents=True, exist_ok=True)
            with wave.open(str(wav / f"{name}.wav"), "wb") as file:
                file.setnchannels(1), file.setsampwidth(2), file.setframerate(RATE)
                file.writeframes(array.array("h", [round(v * 32767) for v in x]).tobytes())
    print(f"合計 {len(DRAFTS)}本 {whole / 1000:.1f}KB")
    print("差す音に、ほどける音を遅らせて重ねたときの RMS50:")
    first, second = drawn["rope-plugged"], drawn["rope-untangled"]
    for delay in (0, 60, 90):
        offset = delay * RATE // 1000
        mixed = [0.0] * (offset + len(second))
        for i, v in enumerate(first):
            mixed[i] += v
        for i, v in enumerate(second):
            mixed[offset + i] += v
        print(f"  {delay}ms 遅らせる: {rms50(mixed):.1f}dBFS、ピーク {20 * math.log10(max(map(abs, mixed))):.1f}dBFS")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("part", choices=("inventory", "levels", "plays", "drafts"))
    parser.add_argument("--holes", type=int, default=12)
    parser.add_argument("--empty", type=int, default=2)
    parser.add_argument("--count", type=int, default=60)
    parser.add_argument("--states", type=int, default=20000)
    parser.add_argument("--wav", type=Path)
    args = parser.parse_args()
    if args.part == "inventory":
        inventory()
    elif args.part == "levels":
        levels()
    elif args.part == "plays":
        plays(args.holes, args.empty, args.count, args.states)
    else:
        drafts(args.wav)


if __name__ == "__main__":
    main()
