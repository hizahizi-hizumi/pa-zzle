import { act, cleanup, renderHook } from "@testing-library/react";

import type { Make24Selection } from "@/games/make-24/play/press";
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

const fiveAndDivide = { cardIndex: 1, operator: "divide" } as const;
const cards = [...createMake24Cards([2, 5, 7]), createMake24Card(0)];

describe("useMake24BoardInput", () => {
  let result: { current: ReturnType<typeof useMake24BoardInput> };

  function renderInput(
    onCombine: (combination: Make24Combination) => Make24CombinationResult,
    initialSelection: Make24Selection | null,
  ) {
    result = renderHook(() =>
      useMake24BoardInput(cards, onCombine, initialSelection),
    ).result;
  }

  describe("数と割る記号を選んだ場合", () => {
    beforeEach(() => {
      renderInput(
        (combination) => combineMake24Cards(cards, combination),
        fiveAndDivide,
      );
    });

    test("別の札を押すと合わせ、できた札を選んだままにすること", () => {
      act(() => result.current.pressCard(0));

      expect(result.current).toMatchObject({
        selection: { cardIndex: 0, operator: null },
        operation: { type: "combined" },
      });
    });

    test("0の札を押すと、選びを残して0で割れないと知らせること", () => {
      act(() => result.current.pressCard(3));

      expect(result.current).toMatchObject({
        selection: { cardIndex: 1, operator: "divide" },
        operation: { type: "division-by-zero" },
      });
    });
  });

  describe("合わせる手を受け付けない場合", () => {
    beforeEach(() => {
      renderInput(() => ({ status: "ignored" }), fiveAndDivide);
    });

    test("別の札を押すと選びを外し、知らせを残さないこと", () => {
      act(() => result.current.pressCard(0));

      expect(result.current).toMatchObject({
        selection: null,
        operation: null,
      });
    });
  });

  describe("知らせを出した後に初めへ戻した場合", () => {
    let operationIdBeforeReset = 0;

    beforeEach(() => {
      renderInput(
        (combination) => combineMake24Cards(cards, combination),
        null,
      );
      act(() => result.current.pressOperator("add"));
      operationIdBeforeReset = result.current.operation?.id ?? 0;
      act(() => result.current.reset());
    });

    test("次の知らせの番号を、前の知らせより大きくすること", () => {
      act(() => result.current.pressOperator("add"));

      expect(result.current.operation?.id).toBeGreaterThan(
        operationIdBeforeReset,
      );
    });
  });
});
