import {
  editMake24Formula,
  listUsedMake24CardIndexes,
} from "@/games/make-24/puzzle/formula";
import { isMake24ExampleSolved } from "@/games/make-24/ui/Make24HowToPlayDialog/example-board";
import { goalFrames } from "@/games/make-24/ui/Make24HowToPlayDialog/goal-frames";

test("途中まで書いた所から1つずつ増やし、最後の式で初めて24になること", () => {
  const lengths = goalFrames.map(({ tokens }) => tokens.length);
  const solved = goalFrames.map(isMake24ExampleSolved);

  expect(lengths).toEqual(goalFrames.map((_, index) => lengths[0]! + index));
  expect(solved.indexOf(true)).toBe(goalFrames.length - 1);
});

test("4つの数を1回ずつ使うこと", () => {
  const used = listUsedMake24CardIndexes(goalFrames.at(-1)!.tokens);

  expect(used.toSorted()).toEqual([0, 1, 2, 3]);
});

test("どの姿も、本番と同じ入れ方で前の姿に1つ入れてできること", () => {
  const written = goalFrames.slice(1).map(({ tokens }, index) =>
    editMake24Formula(goalFrames[index]!, {
      type: "insert",
      token: tokens.at(-1)!,
    }),
  );

  expect(written.map(({ tokens }) => tokens)).toEqual(
    goalFrames.slice(1).map(({ tokens }) => tokens),
  );
});
