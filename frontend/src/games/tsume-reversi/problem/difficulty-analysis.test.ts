import {
  analyzeTsumeReversiDifficulty,
  type TsumeReversiDifficultyFeatures,
} from "@/games/tsume-reversi/problem/difficulty-analysis";
import researchCases from "@/games/tsume-reversi/problem/generation/research-difficulty-cases.json";
import { listTsumeReversiOrientations } from "@/games/tsume-reversi/problem/generation/symmetry";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";

// 期待値は docs/パズル/導入調査/詰めリバーシ/調査コード/tsume_reversi_difficulty.py の結果。
const researchProblems = researchCases.cases.map(
  ([, , notation, empty, turns, choices, right, , replies, forks, splits]) =>
    ({
      notation: notation as string,
      emptyCellCount: empty,
      blackTurnCount: turns,
      firstMoveCount: choices,
      rightFirstMoveCount: right,
      forcedReplyCount: replies,
      forcedChoiceCount: forks,
      answerSplitCount: splits,
    }) as const,
);

function analyze(notation: string): TsumeReversiDifficultyFeatures | null {
  const analysis = analyzeTsumeReversiDifficulty({
    initialBoard: parseTsumeReversiBoard(notation),
  });
  return analysis.status === "analyzed" ? analysis.features : null;
}

describe("analyzeTsumeReversiDifficulty", () => {
  const analyzed = researchProblems.map(({ notation }) => analyze(notation));

  test("導入調査の全問で、盤と手から数える特徴が一致すること", () => {
    const counted = analyzed.map((features, index) => ({
      notation: researchProblems[index]!.notation,
      emptyCellCount: features?.emptyCellCount,
      blackTurnCount: features?.blackTurnCount,
      firstMoveCount: features?.firstMoveCount,
      rightFirstMoveCount: features?.rightFirstMoveCount,
      forcedReplyCount: features?.forcedReplyCount,
      forcedChoiceCount: features?.forcedChoiceCount,
      answerSplitCount: features?.answerSplitCount,
    }));

    expect(counted).toEqual(researchProblems);
  });

  test("導入調査の全問で、読みの長さと読む盤の数が一致すること", () => {
    const read = analyzed.map((features) => [
      features?.readingDepths.standard,
      features?.readPositionCount,
    ]);

    expect(read).toEqual(
      researchCases.cases.map((row) => [row[7], row.at(-1)]),
    );
  });

  test("導入調査の全問で、乱数と、多く返す手だけで解ける割合が一致すること", () => {
    const rates = analyzed.flatMap((features) => [
      features?.randomClearRate ?? Number.NaN,
      features?.mostFlipsClearRate ?? Number.NaN,
    ]);
    const largestGap = Math.max(
      ...researchCases.cases
        .flatMap((row) => [row[11], row[12]])
        .map((expected, index) => Math.abs(Number(expected) - rates[index]!)),
    );

    expect(largestGap).toBeLessThan(1e-9);
  });

  const styleCases = [
    [
      "返す数を比べない人だけが、3手先まで読む",
      ".W.BBB/BWBW../.WWB../WWBWWW/BBBBWB/BWWWW.",
      {
        standard: 1,
        ignoringFlips: 3,
        seeingFixedStones: 1,
        seeingLostEdges: 1,
        facingBestReplies: 1,
      },
    ],
    [
      "角のほかの返らない白も見る人だけが、2手先までで済む",
      "B.WW.B/.WBWBB/W.WWWB/WWBWBB/W..B.B/..BBB.",
      {
        standard: 5,
        ignoringFlips: 5,
        seeingFixedStones: 2,
        seeingLostEdges: 2,
        facingBestReplies: 5,
      },
    ],
    [
      "アプリの白の手にだけ備える人だけが、1手先までで済む",
      "BBBBBB/BBBBBB/BBBBBB/BWWWWW/BW.BB./......",
      {
        standard: 2,
        ignoringFlips: 2,
        seeingFixedStones: 2,
        seeingLostEdges: 2,
        facingBestReplies: 1,
      },
    ],
  ] as const;

  test.each(styleCases)(
    "%s盤で、読み方ごとに測ること",
    (_, notation, depths) => {
      const features = analyze(notation);

      expect(features?.readingDepths).toEqual(depths);
    },
  );

  test("乱数で解ける割合が、盤をどの向きにしても同じ値になること", () => {
    const orientations = listTsumeReversiOrientations(
      parseTsumeReversiBoard("BBBBBB/BBBBBB/BBBBBB/.WWWBB/..W.BB/...W.B"),
    );

    const rates = orientations.map((initialBoard) => {
      const analysis = analyzeTsumeReversiDifficulty({ initialBoard });
      return analysis.status === "analyzed"
        ? analysis.features.randomClearRate
        : null;
    });

    expect(rates).toEqual(orientations.map(() => 0.05));
  });

  const invalidCases = [
    [
      "白の打ち返しによっては全部黒にできない",
      ".W...B/BWWBBB/BBWBBB/.BWBB./.WWB../W.WWWW",
    ],
    ["もう全部黒になっている", "BBB.../....../....../....../....../......"],
  ] as const;

  test.each(invalidCases)("%s盤を、問題にならないとすること", (_, notation) => {
    const features = analyze(notation);

    expect(features).toBeNull();
  });
});
