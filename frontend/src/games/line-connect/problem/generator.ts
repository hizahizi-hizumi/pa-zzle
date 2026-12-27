import {
  analyzeLineConnectDifficulty,
  type LineConnectDifficultyAnalysis,
} from "@/games/line-connect/problem/difficulty-analysis";
import {
  deepenLayout,
  findReadableLayout,
} from "@/games/line-connect/problem/generation/layout-refinement";
import { toLayoutPairs } from "@/games/line-connect/problem/generation/line-layout";
import { getLineConnectReadingGrid } from "@/games/line-connect/problem/generation/reading-grid";
import {
  LINE_CONNECT_GENERATOR_VERSION,
  type LineConnectIdentifiedProblem,
  type LineConnectProblemIdentity,
} from "@/games/line-connect/problem/problem";
import type { LineConnectPair } from "@/games/line-connect/puzzle/board";
import { createProblemSeededRandom } from "@/games/problem-seed";

export type LineConnectGenerationResult =
  | (LineConnectIdentifiedProblem & {
      status: "generated";
      difficultyAnalysis: LineConnectDifficultyAnalysis;
    })
  | { status: "rejected"; reason: "unreadable" };

/** 線の番号は、盤面を左上から読んで丸が先に出てくる順に付ける。 */
function arrangePairs(pairs: readonly LineConnectPair[]): LineConnectPair[] {
  return pairs
    .map(
      ([left, right]) =>
        [Math.min(left, right), Math.max(left, right)] as const,
    )
    .sort(([left], [right]) => left - right);
}

/** 難易度は指定できない。問題集の生成スクリプトが、できた問題を分類して各難易度へ振り分ける。 */
export function generateLineConnectProblem(
  identity: LineConnectProblemIdentity,
): LineConnectGenerationResult {
  if (identity.generatorVersion !== LINE_CONNECT_GENERATOR_VERSION) {
    throw new Error(
      `Unsupported Line Connect generator version: ${identity.generatorVersion}`,
    );
  }
  const { width, height, lineCount, readingDepthLimit, deepeningStepCount } =
    identity.conditions;
  const random = createProblemSeededRandom(`line-connect:${identity.seed}`);
  const grid = getLineConnectReadingGrid(width, height);
  const readable = findReadableLayout(
    grid,
    lineCount,
    readingDepthLimit,
    random,
  );
  if (readable === null) {
    return { status: "rejected", reason: "unreadable" };
  }
  const layout = deepenLayout(
    grid,
    readable,
    readingDepthLimit,
    deepeningStepCount,
    random,
  );
  const problem = {
    board: { width, height, pairs: arrangePairs(toLayoutPairs(layout)) },
  };
  return {
    status: "generated",
    problem,
    identity,
    difficultyAnalysis: analyzeLineConnectDifficulty(problem),
  };
}
