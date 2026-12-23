import { isMake24Solved } from "@/games/make-24/puzzle/rules";
import { goalFrames } from "@/games/make-24/ui/Make24HowToPlayDialog/goal-frames";

describe("goalFrames", () => {
  test("4つの数から始まり、本番の押し方で押していって24で終わること", () => {
    const remaining = goalFrames.map(
      ({ cards }) => cards.filter((card) => card !== null).length,
    );
    const solved = goalFrames.map(({ cards }) => isMake24Solved(cards));

    expect(remaining).toEqual([4, 4, 4, 3, 3, 3, 2, 2, 1]);
    expect(solved.indexOf(true)).toBe(goalFrames.length - 1);
  });
});
