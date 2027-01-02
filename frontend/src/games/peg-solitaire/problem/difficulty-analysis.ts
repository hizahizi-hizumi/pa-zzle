import { measureLeftoverGroupSize } from "@/games/peg-solitaire/problem/generation/leftover-pegs";
import {
  hasOnePeg,
  listNextPositions,
  listPegHoles,
  type PegPosition,
  readPegPosition,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import {
  createPositionReader,
  MAXIMUM_READING_DEPTH,
  type PositionReader,
  type ReadingBurden,
} from "@/games/peg-solitaire/problem/generation/position-reader";
import {
  type ReadingStyleId,
  readingStyles,
} from "@/games/peg-solitaire/problem/generation/reading-styles";
import {
  createRescuePlayer,
  rescuePlanIds,
} from "@/games/peg-solitaire/problem/generation/rescue-play";
import type { PegSolitaireProblem } from "@/games/peg-solitaire/problem/problem";

/**
 * - `readingDepth`: 自然に見える手を選ぶ人が、何手先まで読めば必ず1つにできるか。
 * - `gatherReadingDepth`: ペグどうしを近づける手だけを選ぶ人の、同じ深さ。
 * - `shallowestOtherReadingDepth`: 自然な手とは別の見方をする人たちと、助けにくいペグを1つ決めて助けに行く人たちの、同じ深さの最小。
 * - `shallowReaderClearRatio`: 3手先までしか読まない人が、取り消さずに1つにできる割合。手の選び方ごとに測った中の最大。
 * - `explainedLossRatio`: 読んで捨てる間違いの手のうち、どう跳んでも必ず残るペグを、3つまでの組で言える手の割合。間違いの手が無ければ1。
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
  explainedLossRatio: number;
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

/** 間違いの理由を短く言えるとみなす、必ずどれかが残るペグの組の大きさ。 */
export const EXPLAINED_GROUP_SIZE = 3;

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
  const rescuePlayer = createRescuePlayer(reader);
  // 助けに行く人の深さは調べるのに時間がかかるので、それまでの最小より浅いところだけを調べる。
  const shallowestOtherReadingDepth = rescuePlanIds.reduce(
    (shallowest, planId) =>
      rescuePlayer.measureReadingDepth(
        position,
        planId,
        Math.min(shallowest - 1, MAXIMUM_READING_DEPTH),
      ) ?? shallowest,
    Math.min(...otherStyleIds.map(measureOtherDepth)),
  );
  const openings = listNextPositions(position);
  const { burden, lostPositions } = reader.readThrough(position, readingDepth);
  const explainedLossCount = lostPositions.filter(
    (lost) => measureLeftoverGroupSize(lost, EXPLAINED_GROUP_SIZE) !== null,
  ).length;
  return {
    status: "analyzed",
    features: {
      ...burden,
      pegCount: listPegHoles(position).length,
      readingDepth,
      gatherReadingDepth: measureOtherDepth("gather"),
      shallowestOtherReadingDepth,
      shallowReaderClearRatio: Math.max(
        ...[...styleIds, null].map((styleId) =>
          reader.measureClearRatio(position, styleId, SHALLOW_READING_DEPTH),
        ),
        ...rescuePlanIds.map((planId) =>
          rescuePlayer.measureClearRatio(
            position,
            planId,
            SHALLOW_READING_DEPTH,
          ),
        ),
      ),
      explainedLossRatio:
        lostPositions.length === 0
          ? 1
          : explainedLossCount / lostPositions.length,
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
