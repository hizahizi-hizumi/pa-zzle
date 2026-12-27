"""滑り出しの短い音とは別に、長く滑る間に重ねる氷の擦れの音を合成する。

再生成手順: docs/開発/素材再生成.md
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from sound_synthesis.game_sound_directory import game_sound_directory
from sound_synthesis.pcm_flac import SAMPLE_RATE, Signal, write_flac

SOUND_DIRECTORY = game_sound_directory("ice-floor-maze")


@dataclass(frozen=True)
class Glide:

    name: str
    duration_seconds: float
    peak_dbfs: float
    seed: int


# 滑り出しの音（−25dBFS）より小さくする。
GLIDES = (
    Glide(name="glided-short", duration_seconds=0.17, peak_dbfs=-31.0, seed=7091),
    Glide(name="glided-long", duration_seconds=0.30, peak_dbfs=-30.0, seed=7092),
)

# 石の重みを模すため、擦れに低い転がりを足す。
HISS_BAND_HZ = (3000.0, 8000.0)
RUMBLE_BAND_HZ = (120.0, 320.0)
RUMBLE_RATIO = 0.35
ATTACK_SECONDS = 0.012
RELEASE_SECONDS = 0.05
SUSTAIN_END_RATIO = 0.7


def band_noise(length: int, band_hz: tuple[float, float], random: np.random.Generator) -> Signal:
    spectrum = np.fft.rfft(random.standard_normal(length))
    frequencies = np.fft.rfftfreq(length, 1 / SAMPLE_RATE)
    low, high = band_hz
    edge = (high - low) * 0.25
    gain = np.clip((frequencies - (low - edge)) / edge, 0, 1) * np.clip(((high + edge) - frequencies) / edge, 0, 1)
    return np.fft.irfft(spectrum * gain, length)


def envelope(length: int) -> Signal:
    time = np.arange(length) / SAMPLE_RATE
    duration = length / SAMPLE_RATE
    attack = np.clip(time / ATTACK_SECONDS, 0, 1)
    release = np.clip((duration - time) / RELEASE_SECONDS, 0, 1)
    sustain = np.linspace(1.0, SUSTAIN_END_RATIO, length)
    return attack**2 * release**2 * sustain


def render(glide: Glide) -> Signal:
    length = round(glide.duration_seconds * SAMPLE_RATE)
    random = np.random.default_rng(glide.seed)
    hiss = band_noise(length, HISS_BAND_HZ, random)
    rumble = band_noise(length, RUMBLE_BAND_HZ, random)
    signal = (hiss / np.abs(hiss).max() + RUMBLE_RATIO * rumble / np.abs(rumble).max()) * envelope(length)
    return signal / np.abs(signal).max() * 10 ** (glide.peak_dbfs / 20)


def main() -> None:
    encoder_options = ["-compression_level", "8", "-map_metadata", "-1", "-bitexact"]
    for glide in GLIDES:
        write_flac(SOUND_DIRECTORY / f"{glide.name}.flac", render(glide), encoder_options)


if __name__ == "__main__":
    main()
