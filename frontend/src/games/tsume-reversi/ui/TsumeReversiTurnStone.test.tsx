import { cleanup, render } from "@testing-library/react";

import type { TsumeReversiOperation } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import type { TsumeReversiSide } from "@/games/tsume-reversi/puzzle/board";
import { createTsumeReversiCellSet } from "@/games/tsume-reversi/puzzle/cell-set";
import { TsumeReversiTurnStone } from "@/games/tsume-reversi/ui/TsumeReversiTurnStone";

function createPlacement(
  id: number,
  side: TsumeReversiSide,
): TsumeReversiOperation {
  return {
    id,
    type: "placed",
    placement: {
      side,
      cellIndex: 0,
      flipped: createTsumeReversiCellSet([1]),
    },
  };
}

describe("TsumeReversiTurnStone", () => {
  let animate: ReturnType<typeof vi.fn<Element["animate"]>>;
  let cancel: ReturnType<typeof vi.fn<() => void>>;
  let rerender: ReturnType<typeof render>["rerender"];
  let container: HTMLElement;

  beforeEach(() => {
    cancel = vi.fn<() => void>();
    animate = vi.fn<Element["animate"]>(
      () => ({ cancel }) as unknown as Animation,
    );
    Element.prototype.animate = animate;
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(Element.prototype, "animate");
    vi.unstubAllGlobals();
  });

  /** 裏の色を見せる長さ。動かした石の色だけを数える。 */
  function getShownBackMs(): number {
    return animate.mock.calls.reduce((total, [, options], call) => {
      const element = animate.mock.contexts[call] as Element;
      return element.hasAttribute("data-stone-back")
        ? total + Number((options as KeyframeAnimationOptions).duration)
        : total;
    }, 0);
  }

  describe("動かす設定の場合", () => {
    beforeEach(() => {
      ({ rerender, container } = render(
        <TsumeReversiTurnStone
          side="black"
          passedSide={null}
          operation={createPlacement(1, "white")}
        />,
      ));
    });

    test("次に打つ側の石を見せ、読み込み直した直後には動かさないこと", () => {
      const stones = container.querySelectorAll("[data-stone='black']");

      expect(stones).toHaveLength(1);
      expect(animate).not.toHaveBeenCalled();
    });

    test("手番が替わると、替わる前の色から裏返ること", () => {
      rerender(
        <TsumeReversiTurnStone
          side="white"
          passedSide={null}
          operation={createPlacement(2, "black")}
        />,
      );

      const stones = container.querySelectorAll("[data-stone='white']");

      expect(stones).toHaveLength(1);
      expect(getShownBackMs()).toBeGreaterThan(0);
    });

    test("相手が休みになると、手番が替わるときより長く、休む側の色を見せてから戻ること", () => {
      rerender(
        <TsumeReversiTurnStone
          side="white"
          passedSide={null}
          operation={createPlacement(2, "black")}
        />,
      );
      const turnMs = getShownBackMs();
      animate.mockClear();
      rerender(
        <TsumeReversiTurnStone
          side="black"
          passedSide="white"
          operation={createPlacement(3, "black")}
        />,
      );

      const passMs = getShownBackMs();

      expect(passMs).toBeGreaterThan(turnMs);
    });

    test("待ったで戻すと、途中の動きを止めること", () => {
      rerender(
        <TsumeReversiTurnStone
          side="black"
          passedSide="white"
          operation={createPlacement(2, "black")}
        />,
      );
      const startedCount = animate.mock.calls.length;
      rerender(
        <TsumeReversiTurnStone
          side="black"
          passedSide={null}
          operation={null}
        />,
      );

      expect(startedCount).toBeGreaterThan(0);
      expect(cancel).toHaveBeenCalledTimes(startedCount);
      expect(animate).toHaveBeenCalledTimes(startedCount);
    });

    test("打った側のまま変わらないと、石を動かさないこと", () => {
      rerender(
        <TsumeReversiTurnStone
          side="black"
          passedSide={null}
          operation={createPlacement(2, "black")}
        />,
      );

      expect(animate).not.toHaveBeenCalled();
    });

    test("どちらも打てなくなると、石を見せないこと", () => {
      rerender(
        <TsumeReversiTurnStone
          side={null}
          passedSide={null}
          operation={createPlacement(2, "white")}
        />,
      );

      const stones = container.querySelectorAll("[data-stone]");

      expect(stones).toHaveLength(0);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      ({ rerender, container } = render(
        <TsumeReversiTurnStone
          side="black"
          passedSide={null}
          operation={null}
        />,
      ));
    });

    test("相手が休みになると、石を動かさずに、休む側の色だけを見せること", () => {
      rerender(
        <TsumeReversiTurnStone
          side="black"
          passedSide="white"
          operation={createPlacement(1, "black")}
        />,
      );

      const moved = animate.mock.contexts.filter(
        (element) => !(element as Element).hasAttribute("data-stone-back"),
      );

      expect(moved).toEqual([]);
      expect(getShownBackMs()).toBeGreaterThan(0);
    });
  });
});
