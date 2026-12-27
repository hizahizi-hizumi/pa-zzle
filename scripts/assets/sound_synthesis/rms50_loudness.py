from __future__ import annotations

import numpy as np

from .pcm_flac import SAMPLE_RATE, Signal


def rms50(signal: Signal) -> float:
    """50ms 窓の最大 RMS。窓より短い音は全体の RMS。"""
    window = int(0.05 * SAMPLE_RATE)
    if len(signal) <= window:
        return float(np.sqrt(np.mean(signal**2)))
    energy = np.convolve(signal**2, np.ones(window) / window, "valid")
    return float(np.sqrt(energy.max()))


def scale_to_rms50(signal: Signal, rms50_db: float) -> Signal:
    return signal / rms50(signal) * 10 ** (rms50_db / 20)


def finish(signal: Signal, *, rms50_db: float, fade_ms: float) -> Signal:
    """終わりの `fade_ms` を消し、50ms 窓の最大 RMS を `rms50_db`（dBFS）にそろえる。"""
    fade = int(SAMPLE_RATE * fade_ms / 1000)
    shaped = signal.copy()
    shaped[-fade:] *= np.linspace(1, 0, fade) ** 2
    return scale_to_rms50(shaped, rms50_db)
