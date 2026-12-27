"""目標の駒に書く字の字形を SVG パスへ書き出す。書体は詰将棋の駒の字と同じで、入力の書体名と版を検証する。

再生成手順: docs/開発/素材再生成.md
"""

from __future__ import annotations

import argparse
from pathlib import Path

from tsume_shogi_glyph_paths import (
    PIECE_FONT,
    REPOSITORY,
    Glyph,
    RelativePathPen,
    load_glyphs,
    write_license,
    write_typescript,
)

BOARD_DIRECTORY = REPOSITORY / "frontend/src/games/hakoiri-musume/ui/board"
CHARACTERS = "娘姉妹"
EM = 100
# 駒の中心から、字を並べる線（ベースライン）までの距離（1em に対する比）。
BASELINE_RATIO = 0.355

HEADER = """/**
 * 目標の駒に書く字の字形。1em を 100 とする相対座標で、駒の中心に合わせる点を原点に置く。
 * 書体は Zen Old Mincho Black（Copyright 2021 The Zen Old Mincho Project Authors、SIL Open Font License 1.1、
 * `@fontsource/zen-old-mincho` 5.3.0 の 900）。字形は変えず、座標を 0.1 に丸めた。
 * `scripts/assets/hakoiri_musume_glyph_paths.py` が書き出す。
 * 実行時に書体を読み込まず、どの端末でも同じ字形で描くため、書体ではなく輪郭で持つ。
 * 書体の使用許諾は同じ階層の `target-mark-paths.OFL.txt` にある。
 */
export const hakoiriMusumeTargetMarkPaths = {
"""
FOOTER = "} as const;\n"


def mark_path(glyph: Glyph) -> str:
    scale = EM / glyph.units_per_em
    middle_x = glyph.advance / 2
    middle_y = BASELINE_RATIO * glyph.units_per_em
    pen = RelativePathPen(lambda point: ((point[0] - middle_x) * scale, -(point[1] - middle_y) * scale))
    glyph.draw(pen)
    return pen.path()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--zen-old-mincho", type=Path, required=True, help="@fontsource/zen-old-mincho の package ディレクトリ")
    arguments = parser.parse_args()

    glyphs = load_glyphs(arguments.zen_old_mincho, PIECE_FONT, CHARACTERS)
    paths = {character: mark_path(glyphs[character]) for character in CHARACTERS}

    write_typescript(BOARD_DIRECTORY / "target-mark-paths.ts", HEADER, paths, FOOTER)
    write_license(BOARD_DIRECTORY / "target-mark-paths.OFL.txt", arguments.zen_old_mincho)


if __name__ == "__main__":
    main()
