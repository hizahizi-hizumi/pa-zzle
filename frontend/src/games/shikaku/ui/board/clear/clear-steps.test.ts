import { listShikakuClearSteps } from "@/games/shikaku/ui/board/clear/clear-steps";

/** 左上から右下へ斜めに並ぶ `count` 個の四角。 */
function createDiagonal(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    top: index,
    left: index,
    height: 1,
    width: 2,
  }));
}

describe("listShikakuClearSteps", () => {
  test("引いた順によらず、左上の四角から段を進めること", () => {
    const { stepCount, steps } = listShikakuClearSteps(
      createDiagonal(3).reverse(),
    );

    expect(stepCount).toBe(3);
    expect(steps).toEqual([2, 1, 0]);
  });

  test("四角が多い盤面では、ほぼ同じ数ずつの5段にまとめること", () => {
    const { stepCount, steps } = listShikakuClearSteps(createDiagonal(12));

    expect(stepCount).toBe(5);
    expect(steps).toEqual([0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4]);
  });
});
