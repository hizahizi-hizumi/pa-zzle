import { act, cleanup, renderHook } from "@testing-library/react";

import {
  createMake24Card,
  createMake24Cards,
} from "@/games/make-24/puzzle/cards";
import {
  combineMake24Cards,
  type Make24Combination,
  type Make24CombinationResult,
} from "@/games/make-24/puzzle/transitions";
import { useMake24BoardInput } from "@/games/make-24/ui/board/use-make-24-board-input";

afterEach(cleanup);

const cards = [...createMake24Cards([2, 5, 7]), createMake24Card(0)];

describe("useMake24BoardInput", () => {
  function renderSelected(
    onCombine: (combination: Make24Combination) => Make24CombinationResult,
  ) {
    const { result } = renderHook(() => useMake24BoardInput(cards, onCombine));
    act(() => result.current.pressCard(1));
    act(() => result.current.pressOperator("divide"));
    return result;
  }

  describe("本番と同じ決まりで合わせる場合", () => {
    let result: ReturnType<typeof renderSelected>;

    beforeEach(() => {
      result = renderSelected((combination) =>
        combineMake24Cards(cards, combination),
      );
    });

    test("2枚を合わせると、できた札を選んだまま知らせること", () => {
      act(() => result.current.pressCard(0));

      expect(result.current.selection).toEqual({
        cardIndex: 0,
        operator: null,
      });
      expect(result.current.operation?.type).toBe("combined");
    });

    test("0で割ると、選びを残して知らせること", () => {
      act(() => result.current.pressCard(3));

      expect(result.current.selection).toEqual({
        cardIndex: 1,
        operator: "divide",
      });
      expect(result.current.operation?.type).toBe("division-by-zero");
    });
  });

  describe("合わせる手を受け付けない場合", () => {
    let result: ReturnType<typeof renderSelected>;

    beforeEach(() => {
      result = renderSelected(() => ({ status: "ignored" }));
    });

    test("選びを外し、知らせを残さないこと", () => {
      act(() => result.current.pressCard(0));

      expect(result.current.selection).toBeNull();
      expect(result.current.operation).toBeNull();
    });
  });
});
