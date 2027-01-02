import type { TangramState } from "@/games/tangram/puzzle/board";
import {
  createExactLength,
  type ExactLength,
} from "@/games/tangram/puzzle/exact-length";
import type {
  TangramPoint,
  TangramPolygon,
} from "@/games/tangram/puzzle/geometry";
import {
  isTangramOrientationOf,
  type TangramOrientation,
  type TangramPieceKind,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";

const pointSeparator = " ";
const pieceSeparator = " ";
const coordinateSeparator = ",";

const lengthPattern =
  /^(?:(?<whole>-?\d+)(?:(?<addedRoot>[+-]\d+)r)?|(?<root>-?\d+)r)$/;

function formatLength({ whole, root }: ExactLength): string {
  if (root === 0) {
    return `${whole}`;
  }
  return whole === 0 ? `${root}r` : `${whole}${root > 0 ? "+" : ""}${root}r`;
}

function parseLength(text: string): ExactLength {
  const groups = lengthPattern.exec(text)?.groups;
  if (groups === undefined) {
    throw new RangeError(`Invalid tangram length: ${text}`);
  }
  return createExactLength(
    Number(groups.whole ?? 0),
    Number(groups.root ?? groups.addedRoot ?? 0),
  );
}

function formatPoint({ x, y }: TangramPoint): string {
  return [formatLength(x), formatLength(y)].join(coordinateSeparator);
}

/** `x,y` を読む。`2+1r` は `2 + 1√2`。 */
export function parseTangramPoint(notation: string): TangramPoint {
  const coordinates = notation.split(coordinateSeparator);
  if (coordinates.length !== 2) {
    throw new RangeError(`Invalid tangram point: ${notation}`);
  }
  return { x: parseLength(coordinates[0]!), y: parseLength(coordinates[1]!) };
}

/** `parseTangramPoint` の記法の角を、空白でつなぐ。 */
export function formatTangramOutline(outline: TangramPolygon): string {
  return outline.map(formatPoint).join(pointSeparator);
}

export function parseTangramOutline(notation: string): TangramPolygon {
  return notation.split(pointSeparator).map(parseTangramPoint);
}

/** 向きは8つまでなので、数は1桁。 */
const orientationPattern = /^(?<turn>\d)(?<flipMark>f)?$/;

function parseOrientation(
  notation: string,
  kind: TangramPieceKind,
): TangramOrientation {
  const groups = orientationPattern.exec(notation)?.groups;
  const orientation = {
    turn: Number(groups?.turn),
    flipped: groups?.flipMark !== undefined,
  };
  if (!isTangramOrientationOf(kind, orientation)) {
    throw new RangeError(`Invalid tangram ${kind} orientation: ${notation}`);
  }
  return orientation;
}

function splitPieces(notation: string): string[] {
  const pieces = notation.split(pieceSeparator);
  if (pieces.length !== tangramPieces.length) {
    throw new RangeError(
      `Tangram notation must list ${tangramPieces.length} pieces: ${notation}`,
    );
  }
  return pieces;
}

/** `tangramPieces` の順に、`turn` の数を空白でつなぐ。裏返したピースは数に `f` を続ける。 */
export function formatTangramOrientations(
  orientations: readonly TangramOrientation[],
): string {
  return orientations
    .map(({ turn, flipped }) => `${turn}${flipped ? "f" : ""}`)
    .join(pieceSeparator);
}

export function parseTangramOrientations(
  notation: string,
): TangramOrientation[] {
  return splitPieces(notation).map((piece, pieceIndex) =>
    parseOrientation(piece, tangramPieces[pieceIndex]!),
  );
}

/** `parseTangramOrientations` の記法に、影の上に置いたピースだけ、`@` と `parseTangramPoint` の記法の位置を続ける。 */
export function parseTangramState(notation: string): TangramState {
  return splitPieces(notation).map((piece, pieceIndex) => {
    const [orientation, position] = piece.split("@");
    return {
      ...parseOrientation(orientation!, tangramPieces[pieceIndex]!),
      position: position === undefined ? null : parseTangramPoint(position),
    };
  });
}
