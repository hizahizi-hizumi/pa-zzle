import { act, cleanup, render, screen } from "@testing-library/react";

import { STATE_MARK_DELAY_MS } from "@/games/loop-puzzle/ui/board/state-mark-timing";
import { LoopPuzzleLoopNotice } from "@/games/loop-puzzle/ui/LoopPuzzlePlay/LoopPuzzleLoopNotice";

const message = "線が1つの輪になっていません";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("LoopPuzzleLoopNotice", () => {
  describe("数字が全部合い、輪が分かれている場合", () => {
    let rerender: ReturnType<typeof render>["rerender"];

    beforeEach(() => {
      ({ rerender } = render(<LoopPuzzleLoopNotice splitIntoLoops />));
    });

    test("× へ進む途中の盤面では知らせないこと", () => {
      act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS - 1));

      const { textContent } = screen.getByRole("status");

      expect(textContent).toBe("");
    });

    test("盤面が落ち着いたら、見える文と読み上げを同時に出すこと", () => {
      act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS));

      const { textContent } = screen.getByRole("status");

      expect(textContent).toBe(message);
    });

    test("待つ間に数字が合わなくなったら、その後も知らせないこと", () => {
      rerender(<LoopPuzzleLoopNotice splitIntoLoops={false} />);
      act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS));

      const { textContent } = screen.getByRole("status");

      expect(textContent).toBe("");
    });

    test("知らせた後に合わなくなり、また合ったときも、改めて待ってから知らせること", () => {
      act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS));
      rerender(<LoopPuzzleLoopNotice splitIntoLoops={false} />);
      rerender(<LoopPuzzleLoopNotice splitIntoLoops />);
      act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS - 1));
      const waiting = screen.getByRole("status").textContent;
      act(() => vi.advanceTimersByTime(1));
      const settled = screen.getByRole("status").textContent;

      expect(waiting).toBe("");
      expect(settled).toBe(message);
    });
  });
});
