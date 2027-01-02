import {
  arrangeNumberPyramidLevel,
  interleaveNumberPyramidSizes,
} from "@/games/number-pyramid/problem/generation/pool-order";
import { describeNumberPyramidPoolProblem } from "@/games/number-pyramid/problem/generation/pool-rules";

describe("interleaveNumberPyramidSizes", () => {
  test("大きさごとの順を保ち、件数の比で均等に混ぜること", () => {
    const interleaved = interleaveNumberPyramidSizes(
      ["6a", "6b", "6c", "6d", "5a"],
      (item) => Number(item[0]),
    );

    expect(interleaved).toEqual(["6a", "6b", "5a", "6c", "6d"]);
  });
});

describe("arrangeNumberPyramidLevel", () => {
  const openings = [[9], [9], [9], [4, 9], [5, 9], [7, 9], [8, 4]];
  const problems = openings.map((clueCellIndices) =>
    describeNumberPyramidPoolProblem("1", {
      baseValues: [1, 2, 3, 4],
      clueCellIndices,
    }),
  );
  const arranged = arrangeNumberPyramidLevel(problems);

  test("考え始める盤の形が同じ問題を、隣に置かないこと", () => {
    const neighbors = arranged.filter(
      ({ position }, index) => position === arranged[index - 1]?.position,
    );

    expect(neighbors).toEqual([]);
  });

  test("問題を増やしも減らしもしないこと", () => {
    const kept = problems.every((problem) => arranged.includes(problem));

    expect(kept).toBe(true);
    expect(arranged).toHaveLength(problems.length);
  });
});
