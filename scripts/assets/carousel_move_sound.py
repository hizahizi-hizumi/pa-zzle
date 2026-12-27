"""ゲーム選択のカルーセルを動かしたときの、音程のない短い摩擦音を合成する。

再生成手順: docs/開発/素材再生成.md
"""

from __future__ import annotations

import numpy as np

from sound_synthesis.game_sound_directory import REPOSITORY
from sound_synthesis.pcm_flac import SAMPLE_RATE, Signal, write_flac
from sound_synthesis.rms50_loudness import scale_to_rms50

OUTPUT_PATH = REPOSITORY / "frontend/src/assets/sounds/carousel-move.flac"

# 短いノイズは種によって途中の強さの山とピークが変わるので、滑らかに減る種を選んでいる。
SEED = 351
DURATION_SECONDS = 0.075
LOW_CUTOFF_HZ = 450.0
HIGH_CUTOFF_HZ = 3400.0
ATTACK_SECONDS = 0.002
DECAY_SECONDS = 0.024
RELEASE_SECONDS = 0.015
RMS50_DBFS = -42.8


def friction_noise(length: int, random: np.random.Generator) -> Signal:
    spectrum = np.fft.rfft(random.standard_normal(length))
    frequencies = np.fft.rfftfreq(length, 1 / SAMPLE_RATE)
    low = (frequencies / LOW_CUTOFF_HZ) ** 2
    high = (frequencies / HIGH_CUTOFF_HZ) ** 2
    return np.fft.irfft(spectrum * low / (1 + low) / (1 + high) ** 2, length)


def envelope(length: int) -> Signal:
    time = np.arange(length) / SAMPLE_RATE
    remaining = time[::-1]
    attack = np.sin(np.pi / 2 * np.clip(time / ATTACK_SECONDS, 0, 1)) ** 2
    release = np.sin(np.pi / 2 * np.clip(remaining / RELEASE_SECONDS, 0, 1)) ** 2
    return attack * np.exp(-time / DECAY_SECONDS) * release


def render() -> Signal:
    length = round(DURATION_SECONDS * SAMPLE_RATE)
    signal = friction_noise(length, np.random.default_rng(SEED)) * envelope(length)
    return scale_to_rms50(signal, RMS50_DBFS)


def main() -> None:
    encoder_options = [
        "-compression_level", "8", "-map_metadata", "-1", "-bitexact",
        # ffmpeg の FLAC は 8KB の PADDING を書くため。
        "-metadata_header_padding", "0",
    ]
    write_flac(OUTPUT_PATH, render(), encoder_options)


if __name__ == "__main__":
    main()
