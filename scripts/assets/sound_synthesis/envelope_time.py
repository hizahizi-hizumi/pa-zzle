from __future__ import annotations

import numpy as np

from .pcm_flac import SAMPLE_RATE, Signal


def seconds(duration: float) -> Signal:
    """0 から `duration` 秒までの、標本ごとの時刻。"""
    return np.arange(int(SAMPLE_RATE * duration)) / SAMPLE_RATE


def attack(time: Signal, duration: float) -> Signal:
    return np.minimum(1.0, time / duration)
