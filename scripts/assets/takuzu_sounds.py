"""バイナリパズルの効果音を、80年代のパソコンのキーボードと内蔵スピーカーの音として合成して書き出す。

書き出し先は frontend/src/games/takuzu/assets/sounds/ の次の13個。

- tile-a-placed.flac / tile-b-placed.flac: 0 と 1 を打つキーの音。軸が底に当たる短いクリックと、キーの胴の鳴り。
  1 は胴の鳴りを高くし、0 と聞き分けられるようにする。
- emptied.flac: 数字を消すキーの音。打つ音より軽くこもらせる。
- invalid.flac: 最初からある数字は変えられないことを返す、内蔵スピーカーの低い短いブザー。
- cleared-wave-1〜8.flac: 打ち上がった表を上の行から1行ずつ読んでいくときの、内蔵スピーカーの短い電子音。1 から順に高くなる。
- cleared-chord.flac: 表を読み終えて、プログラムが走り出すことを知らせる和音。

録音は使わず、キーの音は雑音と減衰する正弦波、スピーカーの音は角を丸めた矩形波で作る。
雑音は種を決めた乱数で作るので、同じ版の numpy・ffmpeg なら同じ音になる。ffmpeg（6.1）が要る。

    uv run --python 3.13 --with numpy==2.5.3 python scripts/assets/takuzu_sounds.py

大きさは、50ms 窓の最大 RMS を、ほかのゲームの同じ種類の音（数字を入れる・通らない・クリア）にそろえる。
"""

from __future__ import annotations

import subprocess
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from numpy.typing import NDArray

REPOSITORY = Path(__file__).resolve().parents[2]
SOUND_DIRECTORY = REPOSITORY / "frontend/src/games/takuzu/assets/sounds"
SAMPLE_RATE = 48000

Signal = NDArray[np.float64]


def seconds(duration: float) -> NDArray[np.float64]:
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


def attack(time: NDArray[np.float64], duration: float) -> NDArray[np.float64]:
    return np.minimum(1.0, time / duration)


def key_press(body_pitch: float, rng: np.random.Generator, dullness: float = 1.0) -> Signal:
    """キーの音。軸が底に当たるクリックと、キーの胴の短い鳴りと、筐体の低い響き。"""
    time = seconds(0.075)
    click = highpass(lowpass(rng.standard_normal(len(time)), 6500 / dullness), 1800) * np.exp(-time / 0.0035)
    body = np.sin(2 * np.pi * body_pitch * time) * np.exp(-time / 0.012) * attack(time, 0.0006)
    thock = np.sin(2 * np.pi * 150 * time) * np.exp(-time / 0.018) * attack(time, 0.001)
    return 0.9 * click / dullness + 0.45 * body + 0.6 * thock


def speaker_tone(frequency: float, duration: float, release: float, cutoff: float) -> Signal:
    """内蔵スピーカーの音。矩形波の角を低域通過で丸め、始まりと終わりを短くなだらかにする。"""
    time = seconds(duration)
    square = np.sign(np.sin(2 * np.pi * frequency * time))
    envelope = attack(time, 0.003) * np.minimum(1.0, (duration - time) / release)
    return lowpass(lowpass(square, cutoff), cutoff) * envelope


def rms50(signal: Signal) -> float:
    window = int(0.05 * SAMPLE_RATE)
    if len(signal) <= window:
        return float(np.sqrt(np.mean(signal**2)))
    energy = np.convolve(signal**2, np.ones(window) / window, "valid")
    return float(np.sqrt(energy.max()))


@dataclass(frozen=True)
class Finish:
    """書き出す前の仕上げ。`rms50_db` は 50ms 窓の最大 RMS（dBFS）、`fade_ms` は終わりを消す長さ。"""

    rms50_db: float
    fade_ms: float = 6


def finish(signal: Signal, settings: Finish) -> Signal:
    fade = int(SAMPLE_RATE * settings.fade_ms / 1000)
    shaped = signal.copy()
    shaped[-fade:] *= np.linspace(1, 0, fade) ** 2
    return shaped / rms50(shaped) * 10 ** (settings.rms50_db / 20)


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
    rng = np.random.default_rng(20261201)

    write("tile-a-placed", finish(key_press(1150, rng), Finish(rms50_db=-37.5)))
    write("tile-b-placed", finish(key_press(1450, rng), Finish(rms50_db=-37.5)))
    write("emptied", finish(key_press(900, rng, dullness=1.8), Finish(rms50_db=-38.5)))

    write("invalid", finish(speaker_tone(196, 0.13, 0.03, 1400), Finish(rms50_db=-39.0, fade_ms=10)))

    # 上の行から1行ずつ読んでいく電子音。盤面の行の数だけ、ド・レ・ミ・ファ・ソ・ラ・シ・ドと上がり、後の音ほど少し大きくする。
    scale = [523.25, 587.33, 659.26, 698.46, 783.99, 880.0, 987.77, 1046.5]
    for index, frequency in enumerate(scale, start=1):
        blip = speaker_tone(frequency, 0.06, 0.02, 2600)
        write(f"cleared-wave-{index}", finish(blip, Finish(rms50_db=-35.5 + 0.25 * index)))

    # 読み終えて走り出す和音。ド・ミ・ソ・ドを重ね、余韻を残して消す。
    duration = 0.4
    time = seconds(duration)
    chord = sum(
        weight * speaker_tone(frequency, duration, 0.05, 2200)
        for weight, frequency in [(0.7, 523.25), (0.6, 659.26), (0.6, 783.99), (0.5, 1046.5)]
    ) * np.exp(-time / 0.22)
    write("cleared-chord", finish(chord, Finish(rms50_db=-30.0, fade_ms=40)))


if __name__ == "__main__":
    main()
