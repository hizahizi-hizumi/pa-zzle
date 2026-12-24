"""焼き物のタイルを題材に、スライドパズルの効果音を合成する。

再生成手順: docs/開発/素材再生成.md
"""

from __future__ import annotations

import subprocess
from pathlib import Path

import numpy as np
from numpy.typing import NDArray

REPOSITORY = Path(__file__).resolve().parents[2]
SOUND_DIRECTORY = REPOSITORY / "frontend/src/games/slide-puzzle/assets/sounds"
SAMPLE_RATE = 48000

# frontend/src/games/slide-puzzle/ui/board/ の slide-motion.ts と clear-ring.ts の長さに合わせる。
SLIDE_SECONDS = 0.19
RING_TRACE_SECONDS = 0.76

Signal = NDArray[np.float64]


def seconds(duration: float) -> Signal:
    return np.arange(int(SAMPLE_RATE * duration)) / SAMPLE_RATE


def lowpass(signal: Signal, cutoff: float) -> Signal:
    """1次の低域通過。"""
    coefficient = np.exp(-2 * np.pi * cutoff / SAMPLE_RATE)
    output = np.empty_like(signal)
    state = 0.0
    for index, value in enumerate(signal):
        state = (1 - coefficient) * value + coefficient * state
        output[index] = state
    return output


def highpass(signal: Signal, cutoff: float) -> Signal:
    return signal - lowpass(signal, cutoff)


def rubbing(duration: float, low: float, high: float, rng: np.random.Generator) -> Signal:
    """素焼きの下地をこする音。中ほどで最も強く、両端で消える。"""
    time = seconds(duration)
    noise = highpass(lowpass(lowpass(rng.standard_normal(len(time)), high), high), low)
    return noise * np.sin(np.pi * time / duration) ** 1.5


def tap(pitch: float, duration: float, rng: np.random.Generator) -> Signal:
    """釉薬の掛かった小さなタイルが当たる音。"""
    time = seconds(duration)
    onset = np.minimum(1.0, time / 0.0008)
    contact = highpass(lowpass(rng.standard_normal(len(time)), 5000), 1500) * np.exp(-time / 0.002)
    body = np.sin(2 * np.pi * pitch * time) * np.exp(-time / 0.014)
    ring = np.sin(2 * np.pi * pitch * 2.76 * time) * np.exp(-time / 0.007)
    return onset * (0.5 * contact + 0.8 * body + 0.35 * ring)


def chime(frequency: float, duration: float, decay: float) -> Signal:
    """タイルを軽く弾いた響き。"""
    time = seconds(duration)
    onset = np.minimum(1.0, time / 0.004)
    partials = [(1.0, 1.0, 1.0), (2.0, 0.18, 0.5), (3.93, 0.12, 0.2)]
    return onset * sum(
        weight * np.sin(2 * np.pi * frequency * ratio * time) * np.exp(-time / (decay * length))
        for ratio, weight, length in partials
    )


def overlay(duration: float, layers: list[tuple[float, float, Signal]]) -> Signal:
    """`(始まりの秒, 大きさ, 音)` を重ねる。"""
    mixed = np.zeros(int(SAMPLE_RATE * duration))
    for start, gain, signal in layers:
        offset = int(SAMPLE_RATE * start)
        length = min(len(signal), len(mixed) - offset)
        mixed[offset : offset + length] += gain * signal[:length]
    return mixed


def finish(signal: Signal, rms50_db: float, fade_ms: float) -> Signal:
    """終わりを消し、50ms 窓の最大 RMS（dBFS）をそろえる。"""
    fade = int(SAMPLE_RATE * fade_ms / 1000)
    shaped = signal.copy()
    shaped[-fade:] *= np.linspace(1, 0, fade) ** 2
    window = int(0.05 * SAMPLE_RATE)
    energy = np.convolve(shaped**2, np.ones(window) / window, "valid")
    return shaped / np.sqrt(energy.max()) * 10 ** (rms50_db / 20)


def write(name: str, signal: Signal) -> None:
    if np.abs(signal).max() >= 1:
        raise ValueError(f"{name} clips")
    samples = np.round(signal * 32767).astype("<i2")
    subprocess.run(
        [
            "ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(SAMPLE_RATE), "-ac", "1", "-i", "-",
            "-sample_fmt", "s16", "-compression_level", "12", str(SOUND_DIRECTORY / f"{name}.flac"),
        ],
        input=samples.tobytes(),
        check=True,
    )


def main() -> None:
    rng = np.random.default_rng(20261224)

    slid = overlay(
        0.22,
        [
            (0.0, 0.55, rubbing(SLIDE_SECONDS * 0.8, 900, 3200, rng)),
            (SLIDE_SECONDS * 0.7, 1.0, tap(620, 0.08, rng)),
        ],
    )
    write("slid", finish(slid, rms50_db=-39.0, fade_ms=12))

    invalid = overlay(0.16, [(0.0, 1.0, tap(300, 0.08, rng)), (0.075, 0.6, tap(270, 0.08, rng))])
    write("invalid", finish(lowpass(invalid, 1400), rms50_db=-39.5, fade_ms=15))

    # 円をなぞる間に音階を上がり、後の音ほど少し大きくする。
    trace_notes = [523.25, 587.33, 659.26, 783.99, 880.0]
    traced = overlay(
        RING_TRACE_SECONDS + 0.2,
        [
            (0.0, 0.12, rubbing(RING_TRACE_SECONDS, 1200, 3600, rng)),
            *(
                (RING_TRACE_SECONDS * index / len(trace_notes), 0.42 + 0.05 * index, chime(frequency, 0.35, 0.11))
                for index, frequency in enumerate(trace_notes)
            ),
        ],
    )
    write("ring-traced", finish(traced, rms50_db=-34.0, fade_ms=60))

    # 円が閉じた瞬間に響く和音。動きを減らす設定では、これだけを鳴らす。
    closing_notes = [(0.55, 523.25), (0.6, 783.99), (0.8, 1046.5), (0.35, 1318.51)]
    closed = overlay(0.9, [(0.0, weight, chime(frequency, 0.9, 0.32)) for weight, frequency in closing_notes])
    write("ring-closed", finish(closed, rms50_db=-29.5, fade_ms=120))


if __name__ == "__main__":
    main()
