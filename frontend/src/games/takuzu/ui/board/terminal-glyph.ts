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

type TerminalPixelCenter = { x: number; y: number };

function listLitPixelCenters(tile: TakuzuTile): TerminalPixelCenter[] {
  return glyphRows[tile].flatMap((rowPixels, row) =>
    [...rowPixels].flatMap((pixel, column) =>
      pixel === "#"
        ? [
            {
              x: originX + TERMINAL_PIXEL_PITCH * (column + 0.5),
              y: originY + TERMINAL_PIXEL_PITCH * (row + 0.5),
            },
          ]
        : [],
    ),
  );
}

function roundedSquarePath(
  { x, y }: TerminalPixelCenter,
  size: number,
  radius: number,
): string {
  const half = size / 2;
  const edge = size - 2 * radius;
  return `M${x - half + radius} ${y - half}h${edge}a${radius} ${radius} 0 0 1 ${radius} ${radius}v${edge}a${radius} ${radius} 0 0 1 ${-radius} ${radius}h${-edge}a${radius} ${radius} 0 0 1 ${-radius} ${-radius}v${-edge}a${radius} ${radius} 0 0 1 ${radius} ${-radius}z`;
}

function glyphPath(tile: TakuzuTile, size: number, radius: number): string {
  return listLitPixelCenters(tile)
    .map((center) => roundedSquarePath(center, size, radius))
    .join("");
}

// 画素ごとに要素を置くと盤面1枚が約1000要素になり、チュートリアルのテストの時間が倍以上になるので、層ごとに1本のパスにまとめる。
export const terminalGlyphPaths = {
  a: { glow: glyphPath("a", 16, 4), core: glyphPath("a", 11, 1) },
  b: { glow: glyphPath("b", 16, 4), core: glyphPath("b", 11, 1) },
} as const satisfies Record<TakuzuTile, { glow: string; core: string }>;
