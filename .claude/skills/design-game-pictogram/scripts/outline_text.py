#!/usr/bin/env python3
"""字の輪郭を、中心と高さを合わせた path の d にして出す。

表示する環境の書体に左右されないよう、ピクトグラムの字は文字ではなく輪郭で描く。
縦の画が線とほぼ同じ太さになる書体と高さを、渡した高さの近くから選ぶ。
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

FONT_FILES = "frontend/node_modules/@fontsource/m-plus-2/files"
MIN_HEIGHT = 23
LINE_WIDTHS = (3.1, 4.6, 6.9)
# 字の高さに対する、縦の画の太さ。書体の太さごとに、数字は「1」、漢字は「玉」の字形で測った。
STEM_RATIOS = {300: 0.068, 400: 0.112, 500: 0.153, 600: 0.174, 700: 0.196, 800: 0.238}
KANJI_STEM_RATIOS = {300: 0.063, 400: 0.100, 500: 0.136, 600: 0.150, 700: 0.166}


def choose_weight(
    character: str, height: float, line_width: float
) -> tuple[int, float]:
    is_kanji = "\u4e00" <= character <= "\u9fff"
    ratios = KANJI_STEM_RATIOS if is_kanji else STEM_RATIOS
    heights = {
        weight: line_width / ratio
        for weight, ratio in ratios.items()
        if line_width / ratio >= MIN_HEIGHT
    }
    weight = min(heights, key=lambda weight: abs(heights[weight] - height))
    return weight, heights[weight]


def find_glyph(font_dir: Path, character: str, weight: int) -> tuple[TTFont, str]:
    fonts = [
        font_dir / f"m-plus-2-latin-{weight}-normal.woff",
        *sorted(font_dir.glob(f"m-plus-2-[0-9]*-{weight}-normal.woff")),
    ]
    for path in fonts:
        if not path.exists():
            continue
        font = TTFont(path)
        glyph = font.getBestCmap().get(ord(character))
        if glyph is not None:
            return font, glyph
    sys.exit(f"{character} の字形が {font_dir} に無い（bun install --cwd frontend を済ませる）")


def format_number(value: float) -> str:
    return f"{value:.2f}".rstrip("0").rstrip(".")


def outline(
    font_dir: Path,
    character: str,
    center_x: float,
    center_y: float,
    height: float,
    line_width: float,
) -> str:
    weight, height = choose_weight(character, height, line_width)
    font, glyph = find_glyph(font_dir, character, weight)
    glyphs = font.getGlyphSet()
    bounds = BoundsPen(glyphs)
    glyphs[glyph].draw(bounds)
    left, bottom, right, top = bounds.bounds
    scale = height / (top - bottom)
    pen = SVGPathPen(glyphs, ntos=format_number)
    glyphs[glyph].draw(
        TransformPen(
            pen,
            (
                scale,
                0,
                0,
                -scale,
                center_x - scale * (left + right) / 2,
                center_y + scale * (bottom + top) / 2,
            ),
        )
    )
    return pen.getCommands()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("character")
    parser.add_argument("center_x", type=float)
    parser.add_argument("center_y", type=float)
    parser.add_argument("height", type=float)
    parser.add_argument(
        "--line-width",
        type=float,
        choices=LINE_WIDTHS,
        required=True,
        help="字の画をそろえる線の太さ",
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=Path(__file__).resolve().parents[4],
        help="書体を読むリポジトリ。別の worktree の依存を使うときに指す",
    )
    args = parser.parse_args()
    if args.height < MIN_HEIGHT:
        parser.error(f"小さい表示で読めるよう、高さを {MIN_HEIGHT} 以上にする")
    if len(args.character) != 1:
        parser.error("字は1つずつ渡す")
    print(
        outline(
            args.root / FONT_FILES,
            args.character,
            args.center_x,
            args.center_y,
            args.height,
            args.line_width,
        )
    )


if __name__ == "__main__":
    main()
