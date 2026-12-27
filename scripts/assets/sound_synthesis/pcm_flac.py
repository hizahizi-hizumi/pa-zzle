from __future__ import annotations

import subprocess
from collections.abc import Sequence
from pathlib import Path

import numpy as np
from numpy.typing import NDArray

SAMPLE_RATE = 48000

Signal = NDArray[np.float64]


def write_flac(path: Path, signal: Signal, encoder_options: Sequence[str]) -> None:
    """モノラル・16bit の FLAC に書き出す。`encoder_options` は ffmpeg の出力側に足す引数。"""
    if np.abs(signal).max() >= 1:
        raise ValueError(f"{path.name} clips")
    subprocess.run(
        [
            "ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(SAMPLE_RATE), "-ac", "1", "-i", "-",
            "-c:a", "flac", *encoder_options, str(path),
        ],
        input=np.round(signal * 32767).astype("<i2").tobytes(),
        check=True,
    )
