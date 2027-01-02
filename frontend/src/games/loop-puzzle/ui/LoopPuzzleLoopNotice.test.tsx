import { act, cleanup, render, screen } from "@testing-library/react";

import { STATE_MARK_DELAY_MS } from "@/games/loop-puzzle/ui/board/state-mark-timing";
import { LoopPuzzleLoopNotice } from "@/games/loop-puzzle/ui/LoopPuzzleLoopNotice";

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

    test("盤面が落ち着くまでは知らせないこと", () => {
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

    test("知らせた後、押し間違えた線をすぐに消すまでの間に合わなくなっても、文を出し続けること", () => {
      act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS));
      rerender(<LoopPuzzleLoopNotice splitIntoLoops={false} />);
      act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS - 1));
      const passing = screen.getByRole("status").textContent;
      rerender(<LoopPuzzleLoopNotice splitIntoLoops />);
      act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS));
      const returned = screen.getByRole("status").textContent;

      expect(passing).toBe(message);
      expect(returned).toBe(message);
    });

    test("知らせた後に合わないまま盤面が落ち着いたら、文を消すこと", () => {
      act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS));
      rerender(<LoopPuzzleLoopNotice splitIntoLoops={false} />);
      act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS));

      const { textContent } = screen.getByRole("status");

      expect(textContent).toBe("");
    });
  });
});
