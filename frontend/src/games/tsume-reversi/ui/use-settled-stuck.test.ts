import { act, cleanup, renderHook } from "@testing-library/react";

import type { TsumeReversiOperation } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import { createTsumeReversiCellSet } from "@/games/tsume-reversi/puzzle/cell-set";
import type { TsumeReversiSessionPhase } from "@/games/tsume-reversi/session/session";
import { getTsumeReversiFlipsDurationMs } from "@/games/tsume-reversi/ui/board/stone-flip";
import { useSettledStuck } from "@/games/tsume-reversi/ui/use-settled-stuck";

const placement = {
  side: "white",
  cellIndex: 0,
  flipped: createTsumeReversiCellSet([1, 2]),
} as const;
const operation: TsumeReversiOperation = { id: 1, type: "placed", placement };
const flipsMs = getTsumeReversiFlipsDurationMs(placement);

type HookProps = {
  phase: TsumeReversiSessionPhase;
  operation: TsumeReversiOperation | null;
};

describe("useSettledStuck", () => {
  const onSettled = vi.fn();

  function renderSettledStuck(initialProps: HookProps) {
    return renderHook(
      (props: HookProps) =>
        useSettledStuck(props.phase, props.operation, onSettled),
      { initialProps },
    );
  }

  beforeEach(() => {
    onSettled.mockClear();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  describe("白の最後の手で、どちらも打てなくなった場合", () => {
    let hook: ReturnType<typeof renderSettledStuck>;

    beforeEach(() => {
      hook = renderSettledStuck({ phase: "white", operation: null });
      hook.rerender({ phase: "stuck", operation });
    });

    test("最後の石が裏返り終えてから、1回だけ知らせること", () => {
      act(() => vi.advanceTimersByTime(flipsMs - 1));
      const shownEarly = hook.result.current;
      act(() => vi.advanceTimersByTime(1));
      hook.rerender({
        phase: "stuck",
        operation: { id: 2, type: "rejected", cellIndex: 5 },
      });

      const shown = hook.result.current;

      expect(shownEarly).toBe(false);
      expect(shown).toBe(true);
      expect(onSettled).toHaveBeenCalledOnce();
    });

    test("裏返り終える前に待ったで戻すと、知らせないこと", () => {
      hook.rerender({ phase: "black", operation: null });
      act(() => vi.advanceTimersByTime(flipsMs));

      const shown = hook.result.current;

      expect(shown).toBe(false);
      expect(onSettled).not.toHaveBeenCalled();
    });

    test("知らせた後に戻してもう一度打てなくなると、また裏返り終えるのを待つこと", () => {
      act(() => vi.advanceTimersByTime(flipsMs));
      hook.rerender({ phase: "black", operation: null });
      hook.rerender({ phase: "stuck", operation: { ...operation, id: 3 } });
      const shownEarly = hook.result.current;
      act(() => vi.advanceTimersByTime(flipsMs));

      const shown = hook.result.current;

      expect(shownEarly).toBe(false);
      expect(shown).toBe(true);
    });
  });

  describe("どちらも打てない盤を読み戻した場合", () => {
    test("待たずに見せ、終わったことはもう一度伝えないこと", () => {
      const { result } = renderSettledStuck({ phase: "stuck", operation });

      const shown = result.current;

      expect(shown).toBe(true);
      expect(onSettled).not.toHaveBeenCalled();
    });
  });
});
