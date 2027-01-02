import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
} from "@/games/problem-seed";
import {
  pieceShapes,
  searchKinds,
} from "@/games/tangram/problem/generation/piece-shapes";
import type { PlacedPiece } from "@/games/tangram/problem/generation/placed-piece";
import { listTangramSolutions } from "@/games/tangram/problem/generation/solutions";
import type { TangramPolygon } from "@/games/tangram/puzzle/geometry";
import {
  formatTangramOrientations,
  formatTangramOutline,
} from "@/games/tangram/puzzle/notation";
import {
  countTangramTurns,
  flipTangramOrientation,
  isTangramPieceFlippable,
  type TangramOrientation,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";

/** 1枚の向きを合わせるまでに回す数の上限。狙う向きが分かった後の押す回数を増やさない。 */
const LARGEST_TURN_COUNT = 3;

/** 埋めたときの向きを、`tangramPieces` の順に並べる。 */
function listSolvedOrientations(
  solution: readonly PlacedPiece[],
): TangramOrientation[] {
  const rest = [...solution];
  return tangramPieces.map((pieceKind) => {
    const index = rest.findIndex(({ kind }) => searchKinds[kind] === pieceKind);
    const [piece] = rest.splice(index, 1);
    return pieceShapes[piece!.shape]!.orientation;
  });
}

/** 右へ 0〜3 回回す前の向き。平行四辺形は、半分の割合で裏返しておく。 */
function drawTurnedBack(
  orientation: TangramOrientation,
  pieceIndex: number,
  random: ProblemRandom,
): TangramOrientation {
  const kind = tangramPieces[pieceIndex]!;
  const turnCount = countTangramTurns(kind);
  const turnedBack = Math.floor(
    random() * Math.min(LARGEST_TURN_COUNT + 1, turnCount),
  );
  const turned = {
    ...orientation,
    turn: (orientation.turn - turnedBack + turnCount) % turnCount,
  };
  return isTangramPieceFlippable(kind) && random() < 0.5
    ? flipTangramOrientation(kind, turned)
    : turned;
}

/** 同じ形のピースは入れ替えても同じなので、形ごとに向きを並べて比べる。 */
function getOrientationKey(
  orientations: readonly TangramOrientation[],
): string {
  return orientations
    .map(
      ({ turn, flipped }, pieceIndex) =>
        `${tangramPieces[pieceIndex]} ${turn} ${flipped}`,
    )
    .toSorted()
    .join();
}

/** 始めの向きのままで、影を埋められるか。どの埋め方も調べる。 */
export function canFillWithoutTurning(
  orientations: readonly TangramOrientation[],
  solvedOrientations: readonly (readonly TangramOrientation[])[],
): boolean {
  const key = getOrientationKey(orientations);
  return solvedOrientations.some((solved) => getOrientationKey(solved) === key);
}

/** 影ごとに決まる、手元に並ぶピースの始めの向き（`parseTangramOrientations` の記法）。 */
export function drawTangramInitialOrientations(
  outline: TangramPolygon,
): string {
  const random = createProblemSeededRandom(
    `tangram-orientations ${formatTangramOutline(outline)}`,
  );
  const solvedOrientations = listTangramSolutions(outline).map(
    listSolvedOrientations,
  );
  const solved = pickProblemValue(solvedOrientations, random);
  let orientations: TangramOrientation[];
  do {
    orientations = solved.map((orientation, pieceIndex) =>
      drawTurnedBack(orientation, pieceIndex, random),
    );
  } while (canFillWithoutTurning(orientations, solvedOrientations));
  return formatTangramOrientations(orientations);
}
