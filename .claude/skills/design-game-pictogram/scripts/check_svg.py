#!/usr/bin/env python3
"""ピクトグラムの SVG が、描き方の決まりを守っているかを確かめる。"""

from __future__ import annotations

import argparse
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ACCENTS = {"red", "orange", "gold", "green", "teal", "blue", "violet", "pink"}
TONES = ACCENTS | {"silver", "silver-dim", "plate"}
SHAPES = {"path", "rect", "circle"}
OWN_PAINTS = ("style", "class", "opacity", "filter", "stroke")
LINE_WIDTHS = (3.1, 4.6, 6.9)
MAX_COLOR_PLAY_ACCENTS = 3


def check(path: Path, max_accents: int) -> list[str]:
    root = ET.parse(path).getroot()
    problems = []
    if root.get("viewBox") != "0 0 100 100":
        problems.append('viewBox を "0 0 100 100" にする')
    accents = set()
    for shape in root.iter():
        if shape is root:
            continue
        name = shape.tag.rsplit("}", 1)[-1]
        if name not in SHAPES:
            problems.append(f"<{name}> は使わず、path・rect・circle で描く")
            continue
        tone = shape.get("data-tone", "")
        if tone not in TONES:
            problems.append(f'<{name}> の data-tone="{tone}" は決まった役に無い')
        if tone in ACCENTS:
            accents.add(tone)
        if shape.get("data-finish") not in (None, "flat"):
            problems.append(f"<{name}> の data-finish は flat だけにする")
        for attribute in OWN_PAINTS:
            if attribute in shape.attrib:
                problems.append(f"<{name}> の {attribute} を外し、data-tone で描く")
        stroke_width = shape.get("stroke-width")
        if shape.get("fill") not in (None, "none") or (
            (stroke_width is None) != (shape.get("fill") is None)
        ):
            problems.append(f'<{name}> の fill="none" は、stroke-width と一緒にだけ書く')
        if stroke_width is not None and float(stroke_width) not in LINE_WIDTHS:
            choices = "・".join(map(str, LINE_WIDTHS))
            problems.append(f"<{name}> の線の太さを {choices} のどれかにする")
        for attribute in ("stroke-linecap", "stroke-linejoin"):
            if shape.get(attribute) == "round":
                problems.append(f"<{name}> の {attribute} を外し、端と角を丸めない")
    if not 1 <= len(accents) <= max_accents:
        problems.append(
            f"差し色を 1〜{max_accents} 色にする（今は {sorted(accents) or '無し'}）"
            if max_accents > 1
            else f"差し色を1色にする（今は {sorted(accents) or '無し'}）"
        )
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("svgs", nargs="+", type=Path)
    parser.add_argument(
        "--color-play",
        action="store_true",
        help="色を分けること自体が遊びのゲームとして、差し色を3色まで通す",
    )
    args = parser.parse_args()
    max_accents = MAX_COLOR_PLAY_ACCENTS if args.color_play else 1
    failed = False
    for svg in args.svgs:
        problems = check(svg, max_accents)
        failed = failed or bool(problems)
        print(f"{'NG' if problems else 'OK'} {svg}")
        for problem in problems:
            print(f"  - {problem}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
