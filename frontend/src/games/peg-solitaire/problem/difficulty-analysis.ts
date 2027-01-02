import {
  hasOnePeg,
  listNextPositions,
  listPegHoles,
  type PegPosition,
  readPegPosition,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import {
  createPositionReader,
  type PositionReader,
  type ReadingBurden,
} from "@/games/peg-solitaire/problem/generation/position-reader";
import {
  type ReadingStyleId,
  readingStyles,
} from "@/games/peg-solitaire/problem/generation/reading-styles";
import type { PegSolitaireProblem } from "@/games/peg-solitaire/problem/problem";

/**
 * - `readingDepth`: 自然に見える手を選ぶ人が、何手先まで読めば必ず1つにできるか。
 * - `gatherReadingDepth`: ペグどうしを近づける手だけを選ぶ人の、同じ深さ。
 * - `shallowestOtherReadingDepth`: 自然な手とは別の見方をする人たちの、同じ深さの最小。
 * - `shallowReaderClearRatio`: 3手先までしか読まない人が、取り消さずに1つにできる割合。手の選び方ごとに測った中の最大。
 * - `randomClearRatio`: 跳べる手から同じ確率で選ぶ人が、取り消さずに1つにできる割合。
 * - `openingJumpCount`: 1手目に跳べる手の数。`losingOpeningJumpCount` は、そのうち1つにできなくなる手の数。
 * どの見方でも `MAXIMUM_READING_DEPTH` まで読んで足りないときは、深さを無限大とする。
 */
export type PegSolitaireDifficultyFeatures = ReadingBurden & {
  pegCount: number;
  readingDepth: number;
  gatherReadingDepth: number;
  shallowestOtherReadingDepth: number;
  shallowReaderClearRatio: number;
  randomClearRatio: number;
  openingJumpCount: number;
  losingOpeningJumpCount: number;
};

/**
 * - `invalid`: 始めから1つか、1つにできない並び。
 * - `unsupported`: 1つにできるが、`MAXIMUM_READING_DEPTH` まで読んでも、自然な手では必ずは解けない。
 */
export type PegSolitaireDifficultyAnalysis =
  | { status: "invalid" }
  | { status: "unsupported" }
  | { status: "analyzed"; features: PegSolitaireDifficultyFeatures };

/** 読みの浅い人とみなす、読む手数。 */
export const SHALLOW_READING_DEPTH = 3;

const styleIds = Object.keys(readingStyles) as ReadingStyleId[];
const otherStyleIds = styleIds.filter((styleId) => styleId !== "natural");

export function analyzePegPosition(
  reader: PositionReader,
  position: PegPosition,
): PegSolitaireDifficultyAnalysis {
  if (hasOnePeg(position) || !reader.isClearable(position)) {
    return { status: "invalid" };
  }
  const readingDepth = reader.measureReadingDepth(position, "natural");
  if (readingDepth === null) {
    return { status: "unsupported" };
  }
  function measureOtherDepth(styleId: ReadingStyleId): number {
    return (
      reader.measureReadingDepth(position, styleId) ?? Number.POSITIVE_INFINITY
    );
  }
  const openings = listNextPositions(position);
  return {
    status: "analyzed",
    features: {
      ...reader.measureBurden(position, readingDepth),
      pegCount: listPegHoles(position).length,
      readingDepth,
      gatherReadingDepth: measureOtherDepth("gather"),
      shallowestOtherReadingDepth: Math.min(
        ...otherStyleIds.map(measureOtherDepth),
      ),
      shallowReaderClearRatio: Math.max(
        ...[...styleIds, null].map((styleId) =>
          reader.measureClearRatio(position, styleId, SHALLOW_READING_DEPTH),
        ),
      ),
      randomClearRatio: reader.measureClearRatio(position, null, 0),
      openingJumpCount: openings.length,
      losingOpeningJumpCount: openings.filter(
        (after) => !reader.isClearable(after),
      ).length,
    },
  };
}

/** 十字の33穴の盤の問題を分析する。 */
export function analyzePegSolitaireDifficulty({
  initialPegs,
}: Pick<PegSolitaireProblem, "initialPegs">): PegSolitaireDifficultyAnalysis {
  return analyzePegPosition(
    createPositionReader(),
    readPegPosition(initialPegs),
  );
}
