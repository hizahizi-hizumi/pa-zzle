import {
  analyzeNumberPyramidReading,
  listNumberPyramidEnteredCells,
  measureNumberPyramidWorkload,
  numberPyramidReadingLimits,
} from "@/games/number-pyramid/problem/difficulty-analysis";
import {
  type NumberPyramidReadingLimits,
  type NumberPyramidReadingScope,
  readNumberPyramid,
} from "@/games/number-pyramid/problem/generation/read-model";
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

const referenceScopeNames = {
  sums: "足し引き",
  middle: "2回足す",
  pairs: "組",
  "three-rows": "3段を開く",
  "four-rows": "4段を開く",
  "all-rows": "5段以上を開く",
  "two-numbers": "2つの数",
} as const satisfies Record<NumberPyramidReadingScope, string>;

describe("analyzeNumberPyramidReading", () => {
  test("要る読みの範囲と読む回数が、調査の期待値と全問で一致すること", () => {
    const results = referenceProblems.map(({ clues }) => {
      const analysis = analyzeNumberPyramidReading(
        clues,
        referenceReadingLimits,
      );
      return analysis.status === "analyzed"
        ? {
            need: referenceScopeNames[analysis.features.scope],
            readCount: analysis.features.readingCount,
          }
        : analysis;
    });

    expect(results).toEqual(
      referenceProblems.map(({ expected: { need, readCount } }) => ({
        need,
        readCount,
      })),
    );
  });
});

describe("listNumberPyramidEnteredCells", () => {
  test("下の段がそろうと足し算で埋まる上の段のマスを、入れるマスに数えないこと", () => {
    const clues = parseNumberPyramidBoard(["8", ". .", "1 . 3"]);
    const reading = readNumberPyramid(
      clues,
      "middle",
      numberPyramidReadingLimits,
    );

    const entered = listNumberPyramidEnteredCells(clues, reading);

    expect(entered).toEqual([1]);
  });
});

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

  test("下の段がそろうと埋まる上の段のマスを、押す回数に数えないこと", () => {
    // 読みで真ん中の 2 が決まると下の段がそろい、3 と 5 は足し算で埋まる。
    const workload = measure(parseNumberPyramidBoard(["8", ". .", "1 . 3"]));

    expect(workload).toEqual({
      readingCount: 0,
      triedCount: 0,
      sumCount: 0,
      keyPressCount: 2,
    });
  });
});
