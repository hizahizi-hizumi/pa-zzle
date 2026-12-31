import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import {
  addPourAnimation,
  createPourAnimation,
  finishPourAnimation,
  getAnimatedBottleIndexes,
  groupPourAnimationsByDestination,
  hurryPourAnimationsForBottle,
} from "@/games/water-sort/ui/board/pour/pour-animation";

const rect = { left: 100, top: 300, width: 40, height: 111 };
const placement = {
  sourceRect: rect,
  destinationRect: { ...rect, left: 160 },
  viewportWidth: 390,
};

function pouredOperation(
  id: number,
  sourceBottleIndex: number,
  destinationBottleIndex: number,
  stateBefore: readonly (readonly number[])[],
  stateAfter: readonly (readonly number[])[],
): Extract<WaterSortOperation, { type: "poured" }> {
  return {
    id,
    type: "poured",
    sourceBottleIndex,
    destinationBottleIndex,
    stateBefore,
    stateAfter,
    isClearingMove: false,
  };
}

function animation(
  id: number,
  sourceBottleIndex: number,
  destinationBottleIndex: number,
) {
  const result = createPourAnimation(
    pouredOperation(
      id,
      sourceBottleIndex,
      destinationBottleIndex,
      Array.from({ length: 4 }, (_, index) =>
        index === sourceBottleIndex ? [0] : [],
      ),
      Array.from({ length: 4 }, (_, index) =>
        index === destinationBottleIndex ? [0] : [],
      ),
    ),
    placement,
    [],
  );
  if (!result) {
    throw new Error("注水表示を作成できませんでした");
  }
  return result;
}

describe("addPourAnimation", () => {
  test("同じ注ぎ先への注水を並行して保持すること", () => {
    const first = animation(1, 0, 2);
    const second = animation(2, 1, 2);

    const result = addPourAnimation([first], second);

    expect(result.map(({ id }) => id)).toEqual([1, 2]);
  });

  test.each([
    ["同じ注ぎ元", animation(2, 0, 3), [0]],
    ["既存の注ぎ先を次の注ぎ元にする操作", animation(2, 2, 3), [0, 2]],
    ["既存の注ぎ元を次の注ぎ先にする操作", animation(2, 1, 0), [0]],
  ])(
    "競合する先行注水は液を移し終えるまで残し、注ぎ元と次の注ぎ元をすぐ盤面に返すこと: %s",
    (_label, next, released) => {
      const first = animation(1, 0, 2);

      const result = addPourAnimation([first], next);

      expect(result.map(({ id }) => id)).toEqual([1, 2]);
      expect(result.map(({ hurried }) => hurried)).toEqual([true, false]);
      expect(result[0]?.releasedBottleIndexes).toEqual(released);
    },
  );
});

describe("hurryPourAnimationsForBottle", () => {
  test("操作対象の試験管が関与する注水だけを急がせること", () => {
    const animations = [
      animation(1, 0, 2),
      animation(2, 1, 3),
      animation(3, 3, 2),
    ];

    const result = hurryPourAnimationsForBottle(animations, 2);

    expect(result.map(({ hurried }) => hurried)).toEqual([true, false, true]);
  });

  test("選んだ注ぎ元をすぐ盤面に返し、注ぎ先は液を移し終えるまで演出で描き続けること", () => {
    const result = hurryPourAnimationsForBottle([animation(1, 0, 2)], 0);

    expect([...getAnimatedBottleIndexes(result)]).toEqual([2]);
  });
});

describe("groupPourAnimationsByDestination", () => {
  test("同じ注ぎ先の注水を成立順のまままとめること", () => {
    const animations = [
      animation(1, 0, 2),
      animation(2, 1, 2),
      animation(3, 2, 3),
    ];

    const result = groupPourAnimationsByDestination(animations);

    expect(result.map((group) => group.map(({ id }) => id))).toEqual([
      [1, 2],
      [3],
    ]);
  });
});

describe("finishPourAnimation", () => {
  const first = animation(1, 0, 2);
  const second = animation(2, 1, 2);

  test("同じ注ぎ先への注ぎが残っていれば、液を描き続け、注ぎ元だけを盤面へ返すこと", () => {
    const result = finishPourAnimation([first, second], second.id);

    expect(result.map(({ id, finished }) => [id, finished])).toEqual([
      [1, false],
      [2, true],
    ]);
    expect([...getAnimatedBottleIndexes(result)].sort()).toEqual([0, 2]);
  });

  test("同じ注ぎ先への注ぎがすべて終わったら、まとめて外すこと", () => {
    const afterSecond = finishPourAnimation([first, second], second.id);

    const result = finishPourAnimation(afterSecond, first.id);

    expect(result).toEqual([]);
  });
});
