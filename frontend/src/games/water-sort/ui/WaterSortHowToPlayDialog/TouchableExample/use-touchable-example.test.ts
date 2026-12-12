import { cleanup, fireEvent, renderHook } from "@testing-library/react";

import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import { _private } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/TouchableExample/use-touchable-example";

const { useStopPouringOnScroll } = _private;

describe("useStopPouringOnScroll", () => {
  const onStop = vi.fn<() => void>();
  let scroller: HTMLDivElement;

  beforeEach(() => {
    onStop.mockClear();
    scroller = document.createElement("div");
    scroller.append(document.createElement("div"));
    document.body.append(scroller);
  });

  afterEach(() => {
    cleanup();
    scroller.remove();
  });

  function renderWith(operation: WaterSortOperation): void {
    const boardRef = { current: scroller.firstElementChild as HTMLDivElement };
    renderHook(() => useStopPouringOnScroll(operation, boardRef, onStop));
  }

  describe("注いでいる場合", () => {
    const operation: WaterSortOperation = {
      id: 1,
      type: "poured",
      sourceBottleIndex: 0,
      destinationBottleIndex: 1,
      stateBefore: [],
      stateAfter: [],
      isClearingMove: false,
    };

    beforeEach(() => {
      renderWith(operation);
    });

    test("盤面を含む領域が送られると、注ぐ動きを止めること", () => {
      fireEvent.scroll(scroller);

      expect(onStop).toHaveBeenCalledOnce();
    });
  });

  describe("注ぐ試験管を選んだだけの場合", () => {
    const operation: WaterSortOperation = {
      id: 1,
      type: "source-selected",
      bottleIndex: 0,
    };

    beforeEach(() => {
      renderWith(operation);
    });

    test("盤面を含む領域が送られても、止めないこと", () => {
      fireEvent.scroll(scroller);

      expect(onStop).not.toHaveBeenCalled();
    });
  });
});
