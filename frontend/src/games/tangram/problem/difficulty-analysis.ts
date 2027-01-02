import {
  measureShortestEdge,
  type Outline,
  readOutline,
  turnOutline,
} from "@/games/tangram/problem/generation/outline";
import { SilhouettePlacements } from "@/games/tangram/problem/generation/silhouette-placements";
import {
  SilhouetteReader,
  type TangramReaderTraits,
  type TangramReading,
  TangramSearchLimitError,
} from "@/games/tangram/problem/generation/silhouette-reader";
import type { TangramPolygon } from "@/games/tangram/puzzle/geometry";
import { TANGRAM_SMALL_LEG } from "@/games/tangram/puzzle/pieces";

/** 角だけを見て、先を追う人。 */
const cornerReader = {
  comparesSideLengths: false,
  reservesLastPieces: false,
  followLimit: 3,
} as const satisfies TangramReaderTraits;
/** 角だけを見る人のうち、見落とさず、もっと先まで追う人。 */
const keenCornerReader = {
  comparesSideLengths: false,
  reservesLastPieces: true,
  followLimit: 5,
} as const satisfies TangramReaderTraits;
/** 影の辺の長さとピースの辺も見比べる人。 */
const sideReader = {
  comparesSideLengths: true,
  reservesLastPieces: false,
  followLimit: 3,
} as const satisfies TangramReaderTraits;

/** これより近い別の置ける所は、見ても違いに気づきにくい。いちばん小さい三角形の短い辺を 1 とする。 */
const NEAR_MISS_DISTANCE = 0.42;

export type TangramMistakeEstimate = Readonly<{
  fromTightestCorner: number;
  fromLargestPiece: number;
}>;

/**
 * 影を1つの向きで見たときの特徴。読みは重いので、要るものだけを求められるよう関数で持つ。調べる局面が上限を超えた読みは
 * `null` を返す。
 */
export type TangramSilhouetteView = Readonly<{
  cornerCount: number;
  /** 輪郭のいちばん短い辺。いちばん小さい三角形の短い辺を 1 とする。 */
  shortestEdge: number;
  solutionCount: number;
  /** どの埋め方でも、長さ 1・2 の辺が縦横を向くピースと斜めを向くピースが混ざるか。 */
  mixesSideFamilies: boolean;
  /** 始めの影の角に角を合わせられないピースの数。埋め方のうち最も多いもの。 */
  unanchoredPieceCount: number;
  /** 正しい置き方のうち、すぐ近くに同じ向きで置ける別の所があるものの割合。 */
  nearMissRatio: number;
  readCorners: () => TangramReading | null;
  readKeenly: () => TangramReading | null;
  readSides: () => TangramReading | null;
  estimateMistakes: () => TangramMistakeEstimate | null;
}>;

export type TangramDifficultyAnalysis = {
  status: "analyzed";
  /** 影を回したり裏返したりした向きごとの特徴。先頭は問題の向き。向きごとに重い計算をするので、順に求めて途中で止められる。 */
  openViews: () => Generator<TangramSilhouetteView | null>;
};

/** 問題の向き・右に90度回した向き・左右に裏返した向き・裏返して右に90度回した向き。 */
const viewTurns = [
  { turns: 0, flipped: false },
  { turns: 2, flipped: false },
  { turns: 0, flipped: true },
  { turns: 2, flipped: true },
] as const;

function searchWithinLimit<T>(search: () => T): T | null {
  try {
    return search();
  } catch (error) {
    if (error instanceof TangramSearchLimitError) {
      return null;
    }
    throw error;
  }
}

/** 足す順の丸め誤差で、レベルの境目の影が別のレベルに変わらないようにする。 */
function roundMistakes(count: number): number {
  return Number(count.toFixed(4));
}

function measureStart(
  placements: SilhouettePlacements,
  reader: SilhouetteReader,
) {
  const solutions = reader.listSolutions();
  const { startCandidates } = reader;
  const anchored = new Set(startCandidates);
  const correct = [...new Set(solutions.flat())];
  const nearMissCount = correct.filter((placement) => {
    const { shape, decimalPoints } = placements.getPiece(placement);
    return startCandidates.some((candidate) => {
      const other = placements.getPiece(candidate);
      return (
        candidate !== placement &&
        other.shape === shape &&
        Math.hypot(
          other.decimalPoints[0]!.x - decimalPoints[0]!.x,
          other.decimalPoints[0]!.y - decimalPoints[0]!.y,
        ) <
          NEAR_MISS_DISTANCE * TANGRAM_SMALL_LEG
      );
    });
  }).length;
  return {
    solutionCount: solutions.length,
    mixesSideFamilies: solutions.every(
      (solution) =>
        new Set(
          solution.map(
            (placement) => placements.getPiece(placement).sideFamily,
          ),
        ).size > 1,
    ),
    unanchoredPieceCount: Math.max(
      ...solutions.map(
        (solution) =>
          solution.filter((placement) => !anchored.has(placement)).length,
      ),
    ),
    nearMissRatio: nearMissCount / correct.length,
  };
}

function openView(outline: Outline): TangramSilhouetteView | null {
  const placements = new SilhouettePlacements(outline);
  return searchWithinLimit(() => {
    const reader = new SilhouetteReader(placements, cornerReader);
    return {
      cornerCount: outline.length,
      shortestEdge: measureShortestEdge(outline),
      ...measureStart(placements, reader),
      readCorners: () => searchWithinLimit(() => reader.read()),
      readKeenly: () =>
        searchWithinLimit(() =>
          new SilhouetteReader(placements, keenCornerReader).read(),
        ),
      readSides: () =>
        searchWithinLimit(() =>
          new SilhouetteReader(placements, sideReader).read(),
        ),
      estimateMistakes: () =>
        searchWithinLimit(() => ({
          fromTightestCorner: roundMistakes(
            reader.estimateMistakes("tightest-corner"),
          ),
          fromLargestPiece: roundMistakes(
            reader.estimateMistakes("largest-piece"),
          ),
        })),
    };
  });
}

export function analyzeTangramDifficulty(
  polygon: TangramPolygon,
): TangramDifficultyAnalysis {
  const outline = readOutline(polygon);
  return {
    status: "analyzed",
    *openViews() {
      for (const { turns, flipped } of viewTurns) {
        yield openView(turnOutline(outline, turns, flipped));
      }
    },
  };
}
