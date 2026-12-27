"""キーと内蔵スピーカーを題材に効果音を合成する。

再生成手順: docs/開発/素材再生成.md
"""

from __future__ import annotations

import numpy as np

from sound_synthesis.envelope_time import attack, seconds
from sound_synthesis.first_order_filters import highpass, lowpass
from sound_synthesis.game_sound_directory import game_sound_directory
from sound_synthesis.pcm_flac import Signal, write_flac
from sound_synthesis.rms50_loudness import finish

SOUND_DIRECTORY = game_sound_directory("takuzu")


def key_press(body_pitch: float, rng: np.random.Generator, dullness: float = 1.0) -> Signal:
    """キー軸と筐体の物理的な音源を模す。"""
    time = seconds(0.075)
    click = highpass(lowpass(rng.standard_normal(len(time)), 6500 / dullness), 1800) * np.exp(-time / 0.0035)
    body = np.sin(2 * np.pi * body_pitch * time) * np.exp(-time / 0.012) * attack(time, 0.0006)
    thock = np.sin(2 * np.pi * 150 * time) * np.exp(-time / 0.018) * attack(time, 0.001)
    return 0.9 * click / dullness + 0.45 * body + 0.6 * thock


def speaker_tone(frequency: float, duration: float, release: float, cutoff: float) -> Signal:
    """内蔵スピーカーの音色を模すため、矩形波の角を丸める。"""
    time = seconds(duration)
    square = np.sign(np.sin(2 * np.pi * frequency * time))
    envelope = attack(time, 0.003) * np.minimum(1.0, (duration - time) / release)
    return lowpass(lowpass(square, cutoff), cutoff) * envelope


def write(name: str, signal: Signal) -> None:
    write_flac(SOUND_DIRECTORY / f"{name}.flac", signal, ["-sample_fmt", "s16", "-compression_level", "12"])


def main() -> None:
    rng = np.random.default_rng(20261201)

    write("tile-a-placed", finish(key_press(1150, rng), rms50_db=-37.5, fade_ms=6))
    write("tile-b-placed", finish(key_press(1450, rng), rms50_db=-37.5, fade_ms=6))
    write("emptied", finish(key_press(900, rng, dullness=1.8), rms50_db=-38.5, fade_ms=6))

    write("invalid", finish(speaker_tone(196, 0.13, 0.03, 1400), rms50_db=-39.0, fade_ms=10))

    # 上の行から1行ずつ読んでいく電子音。盤面の行の数だけ、ド・レ・ミ・ファ・ソ・ラ・シ・ドと上がり、後の音ほど少し大きくする。
    scale = [523.25, 587.33, 659.26, 698.46, 783.99, 880.0, 987.77, 1046.5]
    for index, frequency in enumerate(scale, start=1):
        blip = speaker_tone(frequency, 0.06, 0.02, 2600)
        write(f"cleared-wave-{index}", finish(blip, rms50_db=-35.5 + 0.25 * index, fade_ms=6))

    # 読み終えて走り出す和音。ド・ミ・ソ・ドを重ね、余韻を残して消す。
    duration = 0.4
    time = seconds(duration)
    chord = sum(
        weight * speaker_tone(frequency, duration, 0.05, 2200)
        for weight, frequency in [(0.7, 523.25), (0.6, 659.26), (0.6, 783.99), (0.5, 1046.5)]
    ) * np.exp(-time / 0.22)
    write("cleared-chord", finish(chord, rms50_db=-30.0, fade_ms=40))


if __name__ == "__main__":
    main()
