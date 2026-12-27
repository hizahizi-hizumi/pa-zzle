"""詰め込みパズル 導入調査（音）の計測。

1. 同梱している効果音（frontend/src/**/*.flac）の本数・大きさ・長さを、ゲームごとにまとめる。
   アプリはタイトルでこれらすべての読み込みを待つ（frontend/src/lib/app-launch.ts。上限 4000ms）。
2. 上限の 4 秒で全部を読み込むのに要る下りの帯域の試算（bytes×8÷4秒。往復・並列・デコードは入れない算術）。
3. 1問で音を付けうる操作の回数。枠とピースは packing_puzzle_alignment.py の作り方（random.Random(seed)）。
   答えが1つかは見ない（回数には効かないため）。回すタップは、最初の向きを4通りから一様に選び、
   切り分けた時の向きと同じ形になるまで90度ずつ回した回数。迷い・置き直し・試しに回す分は入らない下限。
4. 既存の操作の音の、大きさ（50ms 窓の最大 RMS）・力の半分が下にある周波数（f50）・山から -20dB に下がるまでの時間。
   ffmpeg が要る（無ければ飛ばす）。
5. 推奨の題材（焼き菓子の缶）の音を減衰する正弦波と雑音で試しに描き、4. と同じ量と、FLAC にした大きさを測る。
   周波数・減衰は調べた人が決めた値で、実物の録音から取っていない。大きさの見積もりと、既存の音との離れ方を見るためのもの。
   --wav <ディレクトリ> を付けると、聞くための WAV を書き出す。

    python3 docs/パズル/導入調査/詰め込みパズル/調査コード/packing_puzzle_sound.py [--wav DIR]

標準ライブラリだけで動く（4. と 5. の FLAC の大きさだけ ffmpeg を呼ぶ）。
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
from collections import defaultdict
from pathlib import Path

import packing_puzzle_alignment as alignment

ROOT = Path(__file__).resolve().parents[5]
SOURCE = ROOT / "frontend/src"
RATE = 48000
FFMPEG = shutil.which("ffmpeg")
REJECTED = {"blocked", "invalid", "rejected", "placement-rejected"}
MISTAKES = {"mistake-entered", "mine-stepped", "refuted"}


def flac(path):
    data = path.read_bytes()
    pos, padding, seconds, rate = 4, 0, 0.0, 0
    while True:
        kind, length = data[pos] & 0x7F, int.from_bytes(data[pos + 1:pos + 4], "big")
        if kind == 0:
            bits = int.from_bytes(data[pos + 14:pos + 22], "big")
            rate = bits >> 44
            seconds = (bits & 0xFFFFFFFFF) / rate
        elif kind == 1:
            padding += 4 + length
        if data[pos] & 0x80:
            return len(data), padding, seconds, rate
        pos += 4 + length


def role(name):
    if name.startswith("clear"):
        return "クリア"
    return "不成立" if name in REJECTED else "ミス" if name in MISTAKES else "操作"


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


def db(value):
    return 20 * math.log10(value) if value > 0 else -math.inf


def measure(x):
    window = min(2400, len(x))
    energy = [0.0]
    for v in x:
        energy.append(energy[-1] + v * v)
    rms50 = math.sqrt(max(energy[i + window] - energy[i] for i in range(len(x) - window + 1)) / window)
    n = 32768
    spectrum = fft([complex(v) for v in (x + [0.0] * n)[:n]])
    power = [abs(v) ** 2 for v in spectrum[: n // 2]]
    total, run, f50 = sum(power), 0.0, 0
    for k, p in enumerate(power):
        run += p
        if run >= total / 2:
            f50 = k * RATE / n
            break
    over350 = sum(power[int(350 * n / RATE):]) / total
    step = 96  # 2ms
    env = [math.sqrt((energy[min(i + step, len(x))] - energy[i]) / step) for i in range(0, len(x), step)]
    top = env.index(max(env))
    last = max(i for i, v in enumerate(env) if v >= max(env) / 10)
    return db(rms50), f50, over350, (last - top + 1) * 2


# ---- 5. 試しに描く音（層: 正弦波 (Hz, dB, 1/e の ms, 始まり ms) / 雑音 (低域 Hz, 高域 Hz, dB, 1/e の ms, 始まり ms)） ----

def band_noise(seconds, low, high, seed):
    rng, n = random.Random(seed), int(seconds * RATE)
    a, b = 1 - math.exp(-2 * math.pi * high / RATE), 1 - math.exp(-2 * math.pi * low / RATE)
    p = q = s = 0.0
    out = []
    for _ in range(n):
        p += a * (rng.uniform(-1, 1) - p)
        q += a * (p - q)
        s += b * (q - s)
        out.append(q - s)
    peak = max(map(abs, out))
    return [v / peak for v in out]


def draw(seconds, tones, noises, target):
    n = int(seconds * RATE)
    x = [0.0] * n
    for f, gain, decay, start in tones:
        s, g = int(start * RATE / 1000), 10 ** (gain / 20)
        for i in range(s, n):
            t = (i - s) / RATE
            x[i] += g * min(1, t / 0.0008) * math.exp(-t * 1000 / decay) * math.sin(2 * math.pi * f * t)
    for j, (low, high, gain, decay, start) in enumerate(noises):
        s, g = int(start * RATE / 1000), 10 ** (gain / 20)
        for i, v in enumerate(band_noise(seconds, low, high, 41 + j)[: n - s]):
            t = i / RATE
            x[s + i] += g * min(1, t / 0.0008) * math.exp(-t * 1000 / decay) * v
    fade = int(0.012 * RATE)
    for i in range(fade):
        x[n - 1 - i] *= math.sin(math.pi / 2 * i / fade) ** 2
    gain = 10 ** ((target - measure(x)[0]) / 20)
    return [v * gain for v in x]


# 焼き菓子の堅い当たり（低めで速く消える）＋ 敷き紙のかさつき ＋ 缶の底の薄い響き
DRAFTS = {
    "piece-placed（缶に収まる）": (0.13, [(620, 0, 9, 0), (1040, -5, 6, 0), (1730, -8, 32, 1), (2890, -15, 24, 1)],
                          [(900, 3800, -10, 7, 0)], -36),
    "piece-turned（手元で回る）": (0.045, [(980, -8, 4, 0)], [(1200, 4200, 0, 9, 0)], -44),
    "placement-rejected（はまらず戻る）": (0.10, [(430, 0, 14, 0), (700, -8, 9, 0)], [(400, 1500, -10, 10, 0)], -40),
    "cleared-lid（蓋が閉まる）": (0.62, [(410, 0, 45, 0), (820, -3, 110, 0), (1490, -9, 140, 0), (2360, -15, 120, 0),
                                (3510, -20, 90, 0)], [(300, 3000, -4, 14, 0)], -29),
    "cleared-chime（缶の澄んだ余韻）": (0.75, [(1047, 0, 190, 0), (1568, -5, 170, 40), (2093, -10, 150, 80)], [], -31),
}


def flac_size(x):
    raw = array.array("h", [max(-32768, min(32767, round(v * 32768))) for v in x]).tobytes()
    out = subprocess.run([FFMPEG, "-v", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                          "-compression_level", "12", "-f", "flac", "-"], input=raw, check=True, capture_output=True).stdout
    pos, padding = 4, 0
    while True:
        length = int.from_bytes(out[pos + 1:pos + 4], "big")
        if out[pos] & 0x7F == 1:
            padding += 4 + length
        if out[pos] & 0x80:
            return len(out) - padding
        pos += 4 + length


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--wav", type=Path)
    args = parser.parse_args()

    print("## 1. 同梱している効果音")
    owners, sounds = defaultdict(list), []
    for path in sorted(SOURCE.glob("**/*.flac")):
        parts = path.relative_to(SOURCE).parts
        owner = parts[1] if parts[0] == "games" else "(アプリ)"
        size, padding, seconds, rate = flac(path)
        owners[owner].append((size, padding, seconds, rate))
        sounds.append((owner, path.stem, path, size - padding, seconds))
    for owner, rows in sorted(owners.items()):
        print(f"{owner:<18}{len(rows):>3}本 {sum(r[0] for r in rows) / 1000:>6.1f}KB "
              f"（PADDING を除く {sum(r[0] - r[1] for r in rows) / 1000:>5.1f}KB） 計{sum(r[2] for r in rows):.2f}秒 "
              f"{sorted({r[3] for r in rows})}Hz")
    games = [rows for owner, rows in owners.items() if owner != "(アプリ)"]
    counts = sorted(len(rows) for rows in games)
    sizes = sorted(sum(r[0] for r in rows) / 1000 for rows in games)
    bare = sorted(sum(r[0] - r[1] for r in rows) / 1000 for rows in games)
    total = sum(r[0] for rows in owners.values() for r in rows)
    padding = sum(r[1] for rows in owners.values() for r in rows)
    print(f"ゲーム {len(games)}個: 本数 {counts[0]}〜{counts[-1]}（中央 {st.median(counts)}）、"
          f"合計 {sizes[0]:.1f}〜{sizes[-1]:.1f}KB（中央 {st.median(sizes):.1f}）、"
          f"PADDING を除く {bare[0]:.1f}〜{bare[-1]:.1f}KB（中央 {st.median(bare):.1f}）")
    print(f"全体 {len(sounds)}本 {total / 1000:.1f}KB、うち PADDING {padding / 1000:.1f}KB")

    print("\n## 2. 4秒で全部を読み込むのに要る帯域（算術）")
    for add in (0, 20, 30, 45):
        print(f"+{add}KB: {(total + add * 1000) * 8 / 4 / 1000:.0f}kbps（+{add * 1000 / total * 100:.1f}%）")

    print("\n## 3. 1問の操作の回数（下限。seed 0〜199）")
    for height, width, cut in ((5, 5, 3), (6, 6, 4), (7, 7, 5), (8, 8, 6)):
        pieces, turns = [], []
        for seed in range(200):
            rng = random.Random(seed)
            cut_pieces = None
            while not cut_pieces:
                cut_pieces = alignment.dissect(alignment.frame(height, width, cut, rng), rng, 4, 6)
            pieces.append(len(cut_pieces))
            taps = 0
            for piece in cut_pieces:
                goal = alignment.norm(piece)
                now = goal
                for _ in range(rng.randrange(4)):
                    now = alignment.rot(now)
                while now != goal:
                    now = alignment.rot(now)
                    taps += 1
            turns.append(taps)
        both = sorted(p + t for p, t in zip(pieces, turns))
        print(f"{height}x{width} 欠け{cut}: 置く 中央{st.median(pieces)}（{min(pieces)}〜{max(pieces)}）、"
              f"回す 中央{st.median(turns)}（{min(turns)}〜{max(turns)}）、合計 中央{st.median(both)}（{both[0]}〜{both[-1]}）")

    if not FFMPEG:
        return
    print("\n## 4. 既存の音（50ms RMS dBFS / f50 Hz / 350Hz より上の力の割合 / -20dB までの ms）")
    by_role = defaultdict(list)
    for owner, name, path, size, seconds in sounds:
        if owner == "(アプリ)":
            continue
        values = measure(pcm(path))
        by_role[role(name)].append((owner, name, size, seconds, *values))
    for kind, rows in by_role.items():
        print(f"{kind} {len(rows)}本: 秒 中央{st.median(r[3] for r in rows):.3f}（最大{max(r[3] for r in rows):.3f}） "
              f"KB 中央{st.median(r[2] for r in rows) / 1000:.1f} RMS 中央{st.median(r[4] for r in rows):.1f}"
              f"（{min(r[4] for r in rows):.1f}〜{max(r[4] for r in rows):.1f}）")
    for kind in ("操作", "不成立"):
        for owner, name, size, seconds, rms, f50, over, fall in by_role[kind]:
            print(f"  {kind} {owner}/{name}: {size / 1000:.1f}KB {seconds:.3f}秒 {rms:.1f} / {f50:.0f} / {over:.0%} / {fall}")

    print("\n## 5. 焼き菓子の缶の音の試し（値は調べた人が決めた。聞いていない）")
    whole = 0
    for name, (seconds, tones, noises, target) in DRAFTS.items():
        x = draw(seconds, tones, noises, target)
        size = flac_size(x)
        whole += size
        rms, f50, over, fall = measure(x)
        print(f"{name}: {size / 1000:.1f}KB {seconds:.3f}秒 {rms:.1f} / {f50:.0f} / {over:.0%} / {fall} "
              f"ピーク {db(max(map(abs, x))):.1f}")
        if args.wav:
            args.wav.mkdir(parents=True, exist_ok=True)
            with wave.open(str(args.wav / (name.split("（")[0] + ".wav")), "wb") as file:
                file.setnchannels(1), file.setsampwidth(2), file.setframerate(RATE)
                file.writeframes(array.array("h", [round(v * 32767) for v in x]).tobytes())
    print(f"合計 {len(DRAFTS)}本 {whole / 1000:.1f}KB")


if __name__ == "__main__":
    main()
