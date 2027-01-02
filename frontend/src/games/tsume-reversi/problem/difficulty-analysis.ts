import { countTsumeReversiForcedReplies } from "@/games/tsume-reversi/problem/generation/forced-replies";
import { measureTsumeReversiNaiveClearRate } from "@/games/tsume-reversi/problem/generation/naive-play";
import {
  countHeaviestTsumeReversiReading,
  measureTsumeReversiReadingDepth,
  type TsumeReversiReadingStyle,
} from "@/games/tsume-reversi/problem/generation/reading-model";
import { TsumeReversiReadingTree } from "@/games/tsume-reversi/problem/generation/reading-tree";
import type { TsumeReversiProblem } from "@/games/tsume-reversi/problem/problem";
import {
  getTsumeReversiOccupiedCells,
  TSUME_REVERSI_CELL_COUNT,
} from "@/games/tsume-reversi/puzzle/board";
import { countTsumeReversiCells } from "@/games/tsume-reversi/puzzle/cell-set";

/**
 * 人によって分かれる読み方。基準は `standard` で、ほかの読み方でレベルが変わる問題は、難易度を決められない。
 * - `ignoringFlips`: 一目の手で、返す数を比べない。
 * - `seeingFixedStones`: 角のほかの、通る4本の線が全部埋まった白も、目で分かる負けとする。
 * - `seeingLostEdges`: さらに、もう黒にならない辺の白も、目で分かる負けとする。
 * - `facingBestReplies`: 白の打ち返しを、アプリの白が選ぶ手だけに備える。
 */
const readingStyles = {
  standard: { comparesFlips: true, visibleLoss: "corners", replies: "every" },
  ignoringFlips: {
    comparesFlips: false,
    visibleLoss: "corners",
    replies: "every",
  },
  seeingFixedStones: {
    comparesFlips: true,
    visibleLoss: "fixed-stones",
    replies: "every",
  },
  seeingLostEdges: {
    comparesFlips: true,
    visibleLoss: "lost-edges",
    replies: "every",
  },
  facingBestReplies: {
    comparesFlips: true,
    visibleLoss: "corners",
    replies: "best",
  },
} as const satisfies Record<string, TsumeReversiReadingStyle>;

type ReadingStyleId = keyof typeof readingStyles;

const readingStyleIds = Object.keys(readingStyles) as ReadingStyleId[];

export type TsumeReversiDifficultyFeatures = {
  emptyCellCount: number;
  /** 白がいちばん長く粘るときに、全部黒にするまでに黒が打つ、最も少ない回数。 */
  blackTurnCount: number;
  /** 始めに黒が置ける所。 */
  firstMoveCount: number;
  rightFirstMoveCount: number;
  /** 読み方ごとの、解くのに要る読みの長さ。 */
  readingDepths: Readonly<Record<ReadingStyleId, number>>;
  /** 黒がいちばん少なく済む進め方でも、白が打つ回数。 */
  forcedReplyCount: number;
  /** そのうち、白が2か所以上から選べる回数。 */
  forcedChoiceCount: number;
  /** 白がどこへ打つかで、黒の次の正しい手が変わる回数。 */
  answerSplitCount: number;
  /** 置ける所から乱数で選び続けて解ける割合。 */
  randomClearRate: number;
  /** いちばん多く返す手を選び続けて解ける割合。 */
  mostFlipsClearRate: number;
  /** はずれの手を全部外すのに読む盤の数。1問の中で、いちばん重い場面の値。 */
  readPositionCount: number;
};

export type TsumeReversiDifficultyAnalysis =
  | { status: "analyzed"; features: TsumeReversiDifficultyFeatures }
  /** 問題にならない。白の打ち返しによっては全部黒にできないか、始めから白が無いか、始めに黒が打てない。 */
  | { status: "invalid" };

export function analyzeTsumeReversiDifficulty({
  initialBoard,
}: TsumeReversiProblem): TsumeReversiDifficultyAnalysis {
  const tree = new TsumeReversiReadingTree();
  const blackTurnCount = tree.search.countBlackTurns(initialBoard, "black");
  const start = tree.getPosition(initialBoard);
  const firstMoves = tree.judgeBlackMoves(start);
  if (!Number.isFinite(blackTurnCount) || firstMoves.length === 0) {
    return { status: "invalid" };
  }
  const { replyCount, choiceCount, splitCount } =
    countTsumeReversiForcedReplies(tree, start);
  return {
    status: "analyzed",
    features: {
      emptyCellCount:
        TSUME_REVERSI_CELL_COUNT -
        countTsumeReversiCells(getTsumeReversiOccupiedCells(initialBoard)),
      blackTurnCount,
      firstMoveCount: firstMoves.length,
      rightFirstMoveCount: firstMoves.filter(({ isRight }) => isRight).length,
      readingDepths: Object.fromEntries(
        readingStyleIds.map((id) => [
          id,
          measureTsumeReversiReadingDepth(tree, start, readingStyles[id]),
        ]),
      ) as Record<ReadingStyleId, number>,
      forcedReplyCount: replyCount,
      forcedChoiceCount: choiceCount,
      answerSplitCount: splitCount,
      randomClearRate: measureTsumeReversiNaiveClearRate(tree, start, "random"),
      mostFlipsClearRate: measureTsumeReversiNaiveClearRate(
        tree,
        start,
        "most-flips",
      ),
      readPositionCount: countHeaviestTsumeReversiReading(tree, start),
    },
  };
}
