import type { TakuzuTile } from "@/games/takuzu/puzzle/board";

/** 画面の文字の 5×7 の画素。A は 0、B は 1。 */
const glyphRows = {
  a: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  b: ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
} as const satisfies Record<TakuzuTile, readonly string[]>;

/** viewBox（100×100）の中の、画素1つ分の間隔。5×7 の文字を縦いっぱいに置く。 */
const TERMINAL_PIXEL_PITCH = 14;

const originX = 50 - 2.5 * TERMINAL_PIXEL_PITCH;
const originY = 50 - 3.5 * TERMINAL_PIXEL_PITCH;

export type TerminalPixel = { key: string; x: number; y: number };

/** 数字の点いた画素の中心。 */
export function listTerminalGlyphPixels(tile: TakuzuTile): TerminalPixel[] {
  return glyphRows[tile].flatMap((rowPixels, row) =>
    [...rowPixels].flatMap((pixel, column) =>
      pixel === "#"
        ? [
            {
              key: `${row}-${column}`,
              x: originX + TERMINAL_PIXEL_PITCH * (column + 0.5),
              y: originY + TERMINAL_PIXEL_PITCH * (row + 0.5),
            },
          ]
        : [],
    ),
  );
}
