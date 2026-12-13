"""効果音の長さと大きさを、同じ測り方で表にする。

大きさは 400ms 窓の最大ラウドネス（LUFS、EBU R128 の momentary）と最大サンプル値（dBFS）で測る。
短い音でも窓が収まるよう、前後に無音を足して測る。
400ms より短い音の最大ラウドネスは長さも込みの値になるので、長さと並べて読む。
ffmpeg が要る。

    python3 .claude/skills/brush-up-puzzle/scripts/measure-sounds.py <音のパス>...
"""

from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
from pathlib import Path

PADDING_SECONDS = 0.5
MOMENTARY = re.compile(r"\bM:\s*(-?[\d.]+|-inf)")
MAX_VOLUME = re.compile(r"max_volume:\s*(-?[\d.]+|-inf) dB")
DURATION = re.compile(r"Duration:\s*(\d+):(\d+):([\d.]+)")


def run_ffmpeg(path: Path, audio_filter: str) -> str:
    result = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", audio_filter, "-f", "null", "-"],
        capture_output=True,
        text=True,
        check=True,
    )
    return result.stderr


def measure(path: Path) -> tuple[float, float, float]:
    padding_ms = int(PADDING_SECONDS * 1000)
    loudness_log = run_ffmpeg(
        path,
        f"adelay={padding_ms}:all=1,apad=pad_dur={PADDING_SECONDS},ebur128",
    )
    duration = DURATION.search(loudness_log)
    if duration is None:
        raise ValueError(f"長さを読めない: {path}")
    hours, minutes, seconds = duration.groups()
    duration_seconds = int(hours) * 3600 + int(minutes) * 60 + float(seconds)
    momentary_values = [float(value) for value in MOMENTARY.findall(loudness_log) if value != "-inf"]
    max_momentary = max(momentary_values) if momentary_values else float("-inf")
    volume = MAX_VOLUME.search(run_ffmpeg(path, "volumedetect"))
    max_volume = float(volume.group(1)) if volume else float("-inf")
    return duration_seconds, max_momentary, max_volume


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("paths", nargs="+", type=Path)
    arguments = parser.parse_args()
    if shutil.which("ffmpeg") is None:
        sys.exit("ffmpeg が見つからない。ffmpeg を入れてから実行する。")
    missing = [str(path) for path in arguments.paths if not path.is_file()]
    if missing:
        sys.exit(f"音のファイルが無い: {', '.join(missing)}")
    print("| 音 | 長さ (s) | 最大ラウドネス (LUFS, 400ms) | 最大サンプル (dBFS) |")
    print("|---|---|---|---|")
    for path in arguments.paths:
        duration_seconds, max_momentary, max_volume = measure(path)
        print(f"| {path} | {duration_seconds:.2f} | {max_momentary:.1f} | {max_volume:.1f} |")


if __name__ == "__main__":
    main()
