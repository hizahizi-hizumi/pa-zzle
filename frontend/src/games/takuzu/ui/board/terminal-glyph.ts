import type { TakuzuTile } from "@/games/takuzu/puzzle/board";
import {
  TERMINAL_DIGIT_X,
  TERMINAL_DIGIT_Y,
} from "@/games/takuzu/ui/board/terminal-geometry";

const glyphRows = {
  a: [
    ".########.",
    "##########",
    "##......##",
    "##......##",
    "##......##",
    "##......##",
    "##......##",
    "##......##",
    "##......##",
    "##......##",
    "##......##",
    "##......##",
    "##########",
    ".########.",
  ],
  b: [
    "....##....",
    "....##....",
    "..####....",
    "..####....",
    "....##....",
    "....##....",
    "....##....",
    "....##....",
    "....##....",
    "....##....",
    "....##....",
    "....##....",
    "..######..",
    "..######..",
  ],
} as const satisfies Record<TakuzuTile, readonly string[]>;

function glyphPath(tile: TakuzuTile): string {
  return glyphRows[tile]
    .flatMap((rowDots, row) =>
      [...rowDots.matchAll(/#+/g)].map(({ 0: { length }, index }) => {
        const x = TERMINAL_DIGIT_X + index;
        const y = TERMINAL_DIGIT_Y + row;
        return `M${x} ${y}h${length}v1h${-length}z`;
      }),
    )
    .join("");
}

// 点ごとに要素を作らず、盤面の描画要素数を抑えるため、1文字を1本のパスにまとめる。
export const terminalGlyphPaths = {
  a: glyphPath("a"),
  b: glyphPath("b"),
} as const satisfies Record<TakuzuTile, string>;
