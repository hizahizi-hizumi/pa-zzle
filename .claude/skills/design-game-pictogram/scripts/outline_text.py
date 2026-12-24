#!/usr/bin/env python3
"""字の輪郭を、中心と高さを合わせた path の d にして出す。

表示する環境の書体に左右されないよう、ピクトグラムの字は文字ではなく輪郭で描く。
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


def find_glyph(font_dir: Path, character: str) -> tuple[TTFont, str]:
    fonts = [
        font_dir / "m-plus-2-latin-800-normal.woff",
        *sorted(font_dir.glob("m-plus-2-[0-9]*-800-normal.woff")),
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
    font_dir: Path, character: str, center_x: float, center_y: float, height: float
) -> str:
    font, glyph = find_glyph(font_dir, character)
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
        )
    )


if __name__ == "__main__":
    main()
