from __future__ import annotations

import numpy as np

from .pcm_flac import SAMPLE_RATE, Signal


def lowpass(signal: Signal, cutoff: float) -> Signal:
    coefficient = np.exp(-2 * np.pi * cutoff / SAMPLE_RATE)
    output = np.empty_like(signal)
    state = 0.0
    for index, value in enumerate(signal):
        state = (1 - coefficient) * value + coefficient * state
        output[index] = state
    return output


def highpass(signal: Signal, cutoff: float) -> Signal:
    return signal - lowpass(signal, cutoff)
