import {
  analyzeNumberPyramidReading,
  measureNumberPyramidWorkload,
  numberPyramidReadingLimits,
} from "@/games/number-pyramid/problem/difficulty-analysis";
import type { NumberPyramidReadingLimits } from "@/games/number-pyramid/problem/generation/read-model";
import {
  referenceProblems,
  referenceReadingLimits,
} from "@/games/number-pyramid/problem/generation/reference-problems.test-support";
import {
  type NumberPyramidBoard,
  parseNumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";

function measure(
  clues: NumberPyramidBoard,
  limits: NumberPyramidReadingLimits = numberPyramidReadingLimits,
) {
  const analysis = analyzeNumberPyramidReading(clues, limits);
  return analysis.status === "analyzed"
    ? measureNumberPyramidWorkload(clues, analysis.reading)
    : null;
}

describe("measureNumberPyramidWorkload", () => {
  test("手で入れる足し引きの数が、調査の期待値と全問で一致すること", () => {
    const sumCounts = referenceProblems.map(
      ({ clues }) => measure(clues, referenceReadingLimits)?.sumCount,
    );

    expect(sumCounts).toEqual(
      referenceProblems.map(
        ({ expected: { sums, sumsNeededAfterLastRead } }) =>
          sums.slice(0, -1).reduce((sum, count) => sum + count, 0) +
          sumsNeededAfterLastRead,
      ),
    );
  });

  test("足し引きで進めない所を読みに数え、そこで当てはめる数の個数を返すこと", () => {
    // 残る8個の数を1つのマスに当てはめると、もう1つのマスに入る数が残るのは1通りだけ。
    const workload = measure(parseNumberPyramidBoard(["27", ". .", "1 . ."]));

    expect(workload).toMatchObject({ readingCount: 1, triedCount: 8 });
  });

  test("下の段がそろうと埋まる上の段のマスを、入れるマスにも押す回数にも数えないこと", () => {
    // 読みで真ん中の 2 が決まると下の段がそろい、3 と 5 は足し算で埋まる。
    const workload = measure(parseNumberPyramidBoard(["8", ". .", "1 . 3"]));

    expect(workload).toEqual({
      readingCount: 0,
      triedCount: 0,
      sumCount: 0,
      enteredCellCount: 1,
      keyPressCount: 2,
    });
  });
});
