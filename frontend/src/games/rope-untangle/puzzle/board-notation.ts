import {
  assertRopeUntangleBoard,
  type RopeUntangleBoard,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";

export type RopeUntangleArrangement = {
  board: RopeUntangleBoard;
  ropes: RopeUntangleRopes;
};

const HOLE_RADIX = 36;
const PART_SEPARATOR = ":";
const ROPE_SEPARATOR = "-";

function formatHole(hole: number): string {
  return hole.toString(HOLE_RADIX);
}

function parseHole(text: string): number {
  return Number.parseInt(text, HOLE_RADIX);
}

/**
 * 盤を `<穴の数>:<ロープ>:<動かせない端の穴>` の1行で書く。穴は36進の1字、ロープは両端の穴の2字で、
 * 下から上の順に `-` でつなぐ。動かせない端が無ければ最後は空になる。例: `13:1c-24-03-6b-59-8a:ab`
 */
export function formatRopeUntangleArrangement({
  board: { holeCount, pinnedHoles },
  ropes,
}: RopeUntangleArrangement): string {
  return [
    holeCount,
    ropes
      .map(({ holes }) => holes.map(formatHole).join(""))
      .join(ROPE_SEPARATOR),
    pinnedHoles.map(formatHole).join(""),
  ].join(PART_SEPARATOR);
}

/** ロープの番号は、下から順に 0 から付ける。 */
export function parseRopeUntangleArrangement(
  text: string,
): RopeUntangleArrangement {
  const [, holeCountText, ropesText = "", pinnedHolesText = ""] =
    /^(\d+):((?:[\da-z]{2}(?:-[\da-z]{2})*)?):([\da-z]*)$/.exec(text) ?? [];
  if (holeCountText === undefined) {
    throw new RangeError(`Invalid Rope Untangle arrangement: ${text}`);
  }
  const board = {
    holeCount: Number(holeCountText),
    pinnedHoles: Array.from(pinnedHolesText, parseHole),
  };
  const ropes = ropesText
    .split(ROPE_SEPARATOR)
    .filter((ropeText) => ropeText !== "")
    .map((ropeText, id) => ({
      id,
      holes: [parseHole(ropeText[0]!), parseHole(ropeText[1]!)] as const,
    }));
  assertRopeUntangleBoard(board, ropes);
  return { board, ropes };
}
