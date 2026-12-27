#!/usr/bin/env python3
"""ピクトグラムの SVG が、描き方の決まりを守っているかを確かめる。"""

from __future__ import annotations

import argparse
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

TONES = {"silver", "silver-dim", "accent", "plate"}
SHAPES = {"path", "rect", "circle"}
OWN_PAINTS = ("style", "class", "opacity", "filter", "stroke")
LINE_WIDTHS = (3.1, 4.6, 6.9)


def check(path: Path) -> list[str]:
    root = ET.parse(path).getroot()
    problems = []
    if root.get("viewBox") != "0 0 100 100":
        problems.append('viewBox を "0 0 100 100" にする')
    has_accent = False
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
        has_accent = has_accent or tone == "accent"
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
    if not has_accent:
        problems.append("差し色（accent）を入れる")
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("svgs", nargs="+", type=Path)
    args = parser.parse_args()
    failed = False
    for svg in args.svgs:
        problems = check(svg)
        failed = failed or bool(problems)
        print(f"{'NG' if problems else 'OK'} {svg}")
        for problem in problems:
            print(f"  - {problem}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
