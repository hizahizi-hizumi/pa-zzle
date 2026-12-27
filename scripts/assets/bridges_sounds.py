"""橋の操作音とクリアの和音を合成する。

再生成手順: docs/開発/素材再生成.md
"""

from __future__ import annotations

import numpy as np

from sound_synthesis.envelope_time import attack, seconds
from sound_synthesis.first_order_filters import highpass, lowpass
from sound_synthesis.game_sound_directory import game_sound_directory
from sound_synthesis.pcm_flac import SAMPLE_RATE, Signal, write_flac
from sound_synthesis.rms50_loudness import finish

SOUND_DIRECTORY = game_sound_directory("bridges")


def delayed(signal: Signal, delay: float, length: int) -> Signal:
    output = np.zeros(length)
    start = int(SAMPLE_RATE * delay)
    end = min(length, start + len(signal))
    output[start:end] = signal[: end - start]
    return output


def wood_knock(frequency: float, decay: float, rng: np.random.Generator, brightness: float = 1.0) -> Signal:
    """木の板の部分音と乾いた打撃を模す。"""
    time = seconds(0.09)
    body = (
        np.sin(2 * np.pi * frequency * time) * np.exp(-time / decay)
        + 0.5 * brightness * np.sin(2 * np.pi * frequency * 2.6 * time) * np.exp(-time / (decay * 0.45))
        + 0.22 * brightness * np.sin(2 * np.pi * frequency * 4.3 * time) * np.exp(-time / (decay * 0.25))
    )
    noise = rng.standard_normal(len(time))
    click = highpass(lowpass(lowpass(noise, 2400 * brightness), 2400 * brightness), 400) * np.exp(-time / 0.003)
    return (body + 1.2 * click) * attack(time, 0.0012)


def water_plop(rng: np.random.Generator) -> Signal:
    """水面の衝撃と気泡を模す。"""
    time = seconds(0.11)
    splash = lowpass(highpass(rng.standard_normal(len(time)), 300), 2200) * np.exp(-time / 0.012)
    bubble_time = time - 0.012
    pitch = 420 * np.exp(np.clip(bubble_time, 0, None) / 0.05)
    phase = 2 * np.pi * np.cumsum(np.where(bubble_time > 0, pitch, 0)) / SAMPLE_RATE
    bubble = np.where(bubble_time > 0, np.sin(phase) * np.exp(-np.clip(bubble_time, 0, None) / 0.03), 0)
    bubble *= attack(np.clip(bubble_time, 0, None), 0.003)
    return 0.55 * splash + bubble


def dull_thud(rng: np.random.Generator) -> Signal:
    """木と木が鈍く当たる音。低い胴鳴りを短く減らし、こもった当たりの雑音を重ねる。"""
    time = seconds(0.12)
    body = np.sin(2 * np.pi * 165 * time) * np.exp(-time / 0.03) + 0.45 * np.sin(
        2 * np.pi * 165 * 2.3 * time
    ) * np.exp(-time / 0.014)
    knock = lowpass(rng.standard_normal(len(time)), 900) * np.exp(-time / 0.01)
    return lowpass(body + 1.4 * knock, 2500) * attack(time, 0.002)


def bell(frequency: float, duration: float, decay: float) -> Signal:
    """鐘の響きを模すため非整数の部分音を重ねる。"""
    time = seconds(duration)
    partials = [(1.0, 1.0, 1.0), (2.0, 0.35, 0.55), (2.76, 0.22, 0.35), (5.4, 0.08, 0.15)]
    tone = sum(
        amplitude * np.sin(2 * np.pi * frequency * ratio * time) * np.exp(-time / (decay * share))
        for ratio, amplitude, share in partials
    )
    return tone * attack(time, 0.002)


def wave_wash(duration: float, rng: np.random.Generator) -> Signal:
    """浜に寄せて返す波。低くこもった雑音を、ゆっくり膨らませてから引かせる。"""
    time = seconds(duration)
    noise = lowpass(lowpass(highpass(rng.standard_normal(len(time)), 120), 900), 1400)
    swell = np.sin(np.pi * np.clip(time / duration, 0, 1)) ** 1.6
    return noise * swell


def write(name: str, signal: Signal) -> None:
    write_flac(SOUND_DIRECTORY / f"{name}.flac", signal, ["-sample_fmt", "s16", "-compression_level", "12"])


def main() -> None:
    rng = np.random.default_rng(20261111)
    placed_pitch = 392.0
    doubled_pitch = placed_pitch * 2 ** (5 / 12)

    placed = wood_knock(placed_pitch, 0.02, rng)
    write("bridge-placed", finish(placed, rms50_db=-37.0, fade_ms=8))

    length = int(SAMPLE_RATE * 0.15)
    doubled = delayed(wood_knock(placed_pitch, 0.018, rng), 0, length) + 0.9 * delayed(
        wood_knock(doubled_pitch, 0.02, rng), 0.06, length
    )
    write("bridge-doubled", finish(doubled, rms50_db=-37.0, fade_ms=8))

    write("bridge-removed", finish(water_plop(rng), rms50_db=-38.5, fade_ms=8))
    write("blocked", finish(dull_thud(rng), rms50_db=-35.5, fade_ms=8))

    duration = 1.0
    length = int(SAMPLE_RATE * duration)
    chord = (
        0.55 * bell(523.25, duration, 0.5)
        + bell(1046.5, duration, 0.42)
        + 0.8 * bell(1318.5, duration, 0.36)
        + 0.7 * bell(1567.98, duration, 0.32)
    )
    waves = delayed(wave_wash(0.85, rng), 0.05, length)
    chord = chord / np.abs(chord).max() + 0.32 * waves / np.abs(waves).max()
    write("cleared-chord", finish(chord, rms50_db=-28.3, fade_ms=60))


if __name__ == "__main__":
    main()
