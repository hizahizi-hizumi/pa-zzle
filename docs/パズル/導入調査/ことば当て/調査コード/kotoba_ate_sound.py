"""ことば当ての導入調査「音」の計測。

1. 在庫: frontend/src 以下の FLAC（frontend/src/frontend.tsx の import.meta.glob がタイトルで全部読み込む対象）の
   本数・バイト数・長さを、ゲームごとと役割ごとに出す。4秒の上限で転送し終えるのに要る帯域も計算する。
2. 音の強さと高さ: ffmpeg で PCM に戻し、50ms 窓の最大 RMS（50ms 以下の音は全体の RMS）と、
   力の半分が下にある周波数 f50 を出す（ffmpeg が無ければ飛ばす）。
3. 鳴る回数: 1問で、文字の入力・゛゜小・色の開示が何回起きるかを、4・5・6文字で数える。
   答えは頻度の高い言葉から、入れる言葉は「それまでの色に合う言葉から無作為」に選ぶ。
4. 同じ色の続き: 1行の開示で同じ色が何文字続くかを、同じ遊び方で数える。

標準ライブラリだけで動く（2 は ffmpeg を使う）。

    python3 docs/パズル/導入調査/ことば当て/調査コード/kotoba_ate_sound.py <リポジトリのルート>

限界:
- 遊び方は模型で、打ち間違い・消し直し・辞書に無い言葉の決定は入っていない。実際の入力の回数はこれより多い。
- 回数の上限を置かずに当たるまで続けた数と、8回で打ち切った数の両方を出す。8回は比べていない仮の数。
- 言葉の選び方（Zipf 3.5 以上）は、この計測のための条件で、仕様ではない。
- ゛゜小の回数は、認識合わせの見本の巡回（は→ば→ぱ など）で、清音のキーから始める場合の数。
- 帯域は転送だけの計算で、往復の待ち・復号を含まない。回線での計測ではない。
"""

from __future__ import annotations

import array
import cmath
import gzip
import math
import random
import shutil
import statistics
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

SEED = 20261222
SAMPLES_PER_LENGTH = 300
MIN_ZIPF = 3.5
ROW_LIMIT = 8
MAX_GUESSES = 40
SOUND_LOADING_LIMIT_MS = 4000  # frontend/src/lib/app-launch.ts の値（読んだ値）
REJECTED = {"blocked", "invalid", "rejected", "placement-rejected"}
MISTAKE = {"mistake-entered", "mine-stepped", "refuted"}
# 認識合わせの見本（alignment/app.js）の巡回
CYCLES = (
    "あぁ いぃ うぅゔ えぇ おぉ かが きぎ くぐ けげ こご さざ しじ すず せぜ そぞ ただ ちぢ つっづ てで とど "
    "はばぱ ひびぴ ふぶぷ へべぺ ほぼぽ やゃ ゆゅ よょ わゎ"
).split()
MODIFIER_TAPS = {kana: index for cycle in CYCLES for index, kana in enumerate(cycle)}


def role_of(owner: str, name: str) -> str:
    if owner == "(アプリ)":
        return "アプリ"
    if name.startswith("clear"):
        return "クリア"
    if name in REJECTED:
        return "不成立"
    return "ミス" if name in MISTAKE else "操作"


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
    padding = Counter()
    for path in sorted(source.rglob("*.flac")):
        parts = path.relative_to(source).parts
        owner = parts[1] if parts[0] == "games" else "(アプリ)"
        seconds, form = read_seconds(path.read_bytes())
        rows.append((owner, path.stem, role_of(owner, path.stem), path.stat().st_size, seconds, form, path))
        padding[owner] += padding_bytes(path.read_bytes())
    print("## 1. 在庫")
    print("形式", dict(Counter(r[5] for r in rows)))
    by_owner = defaultdict(list)
    for row in rows:
        by_owner[row[0]].append(row)
    for owner, group in sorted(by_owner.items(), key=lambda item: sum(r[3] for r in item[1])):
        clear = [r for r in group if r[2] == "クリア"]
        print(
            f"{owner}: {len(group)}本 {sum(r[3] for r in group)}B"
            f"（クリア {len(clear)}本 {sum(r[3] for r in clear)}B）"
        )
    games = [group for owner, group in by_owner.items() if owner != "(アプリ)"]
    counts = [len(g) for g in games]
    sizes = [sum(r[3] for r in g) for g in games]
    total = sum(r[3] for r in rows)
    print(f"ゲーム {len(games)}: 本数 {min(counts)}〜{max(counts)} 中央 {statistics.median(counts)}、"
          f"バイト {min(sizes)}〜{max(sizes)} 中央 {statistics.median(sizes)}")
    print(f"合計 {len(rows)}本 {total}B")
    unpadded = [sum(r[3] for r in g) - padding[o] for o, g in by_owner.items() if o != "(アプリ)"]
    print(f"PADDING {dict(padding.most_common(5))} 計 {sum(padding.values())}B。"
          f"除いたゲームごとのバイト {min(unpadded)}〜{max(unpadded)} 中央 {statistics.median(unpadded)}")
    for extra in (0, 20_000, 25_000, 30_000):
        print(f"  +{extra}B: 4秒で要る帯域 {(total + extra) * 8 / SOUND_LOADING_LIMIT_MS:.0f} kbps（{extra / total:+.1%}）")
    for role in ("操作", "不成立", "ミス", "クリア"):
        group = [r for r in rows if r[2] == role]
        print(f"{role}: {len(group)}本 バイト中央 {statistics.median(r[3] for r in group):.0f} "
              f"秒中央 {statistics.median(r[4] for r in group):.3f}")
    print("\n## 2. 強さ（50ms 最大 RMS dBFS）と高さ（f50 Hz）")
    if not shutil.which("ffmpeg"):
        print("ffmpeg が無いので飛ばす")
        return
    levels = defaultdict(list)
    for owner, name, role, size, seconds, _, path in rows:
        rms, f50 = measure_tone(path)
        levels[role].append(rms)
        if role in ("操作", "不成立", "ミス"):
            print(f"{role} {owner}/{name}: {size}B {seconds:.3f}秒 {rms:.1f}dB f50 {f50:.0f}Hz")
    for role, values in levels.items():
        print(f"{role}: {min(values):.1f}〜{max(values):.1f} 中央 {statistics.median(values):.1f}")


def judge(guess: str, answer: str) -> str:
    marks = ["灰"] * len(guess)
    left = Counter()
    for index, (g, a) in enumerate(zip(guess, answer)):
        if g == a:
            marks[index] = "緑"
        else:
            left[a] += 1
    for index, g in enumerate(guess):
        if marks[index] == "灰" and left[g]:
            marks[index] = "黄"
            left[g] -= 1
    return "".join(marks)


def quantiles(values: list[int]) -> str:
    ordered = sorted(values)
    return (f"中央 {statistics.median(ordered):g}・平均 {statistics.mean(ordered):.1f}"
            f"・上位1割の境 {ordered[int(len(ordered) * 0.9)]}")


def longest_run(marks: str) -> int:
    best = run = 1
    for before, after in zip(marks, marks[1:]):
        run = run + 1 if before == after else 1
        best = max(best, run)
    return best


def report_counts(root: Path) -> None:
    path = root / "docs/パズル/導入調査/ことば当て/調査コード/kotoba_ate_vocabulary.tsv.gz"
    words = defaultdict(list)
    with gzip.open(path, "rt", encoding="utf-8") as source:
        next(source)
        for line in source:
            kana, length, _, zipf, *_ = line.rstrip("\n").split("\t")
            if float(zipf) >= MIN_ZIPF:
                words[int(length)].append(kana)
    print(f"\n## 3・4. 1問で鳴る回数（Zipf {MIN_ZIPF} 以上、{SAMPLES_PER_LENGTH}問、seed {SEED}）")
    for length in (4, 5, 6):
        rng = random.Random(SEED + length)
        pool = words[length]
        stats = defaultdict(list)
        colors, runs, first_gray, all_gray, solved = Counter(), Counter(), 0, 0, 0
        for _ in range(SAMPLES_PER_LENGTH):
            answer, candidates = rng.choice(pool), pool
            rows = []
            while len(rows) < MAX_GUESSES:
                guess = rng.choice(candidates)
                marks = judge(guess, answer)
                rows.append((guess, marks))
                if guess == answer:
                    break
                candidates = [w for w in candidates if w != guess and judge(guess, w) == marks]
            solved += len(rows) <= ROW_LIMIT
            shown = rows[:ROW_LIMIT]
            first_gray += set(rows[0][1]) == {"灰"}
            for _, marks in shown:
                colors.update(marks)
                runs[longest_run(marks)] += 1
                all_gray += set(marks) == {"灰"}
            stats["当たるまでの回数"].append(len(rows))
            stats["文字の入力（8回まで）"].append(length * len(shown))
            stats["゛゜小（8回まで）"].append(sum(MODIFIER_TAPS.get(c, 0) for g, _ in shown for c in g))
            stats["黄か緑の開示（8回まで）"].append(sum(m != "灰" for _, marks in shown for m in marks))
        row_total = sum(runs.values())
        color_total = sum(colors.values())
        print(f"{length}文字: 言葉 {len(pool)}、8回以内 {solved / SAMPLES_PER_LENGTH:.0%}")
        for name, values in stats.items():
            print(f"  {name}: {quantiles(values)}")
        print("  色の割合:", " ".join(f"{c}{colors[c] / color_total:.0%}" for c in "灰黄緑"))
        print(f"  1回目が全部灰 {first_gray / SAMPLES_PER_LENGTH:.0%}、全部の行のうち全部灰 {all_gray / row_total:.0%}")
        print("  同じ色が続く最長の文字数:", " ".join(f"{k}:{runs[k] / row_total:.0%}" for k in sorted(runs)))


if __name__ == "__main__":
    repository = Path(sys.argv[1]).resolve()
    report_inventory(repository)
    report_counts(repository)
