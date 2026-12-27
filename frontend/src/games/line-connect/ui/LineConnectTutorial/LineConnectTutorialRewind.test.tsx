import { act, cleanup, render, screen } from "@testing-library/react";

import type { LineConnectLines } from "@/games/line-connect/puzzle/state";
import {
  _private,
  LineConnectTutorialRewind,
} from "@/games/line-connect/ui/LineConnectTutorial/LineConnectTutorialRewind";

const { REWIND_LINE_MS } = _private;
const lines: LineConnectLines = [
  [[0, 1], []],
  [[2, 3], []],
];

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("LineConnectTutorialRewind", () => {
  const onComplete = vi.fn();

  function renderRewind() {
    render(
      <LineConnectTutorialRewind lines={lines} active onComplete={onComplete}>
        {(shownLines) => <p>{JSON.stringify(shownLines)}</p>}
      </LineConnectTutorialRewind>,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onComplete.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("線を後の番号から1本ずつ外すこと", () => {
    renderRewind();
    advanceTime(REWIND_LINE_MS);
    const shown = screen.getByText("[[[0,1],[]],[[],[]]]");

    expect(shown).toBeTruthy();
    expect(onComplete).not.toHaveBeenCalled();
  });

  test("全部の線を外してから、終わりを知らせること", () => {
    renderRewind();
    advanceTime(REWIND_LINE_MS * (lines.length + 1));
    const shown = screen.getByText("[[[],[]],[[],[]]]");

    expect(shown).toBeTruthy();
    expect(onComplete).toHaveBeenCalledOnce();
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", () => ({ matches: true }));
    });

    test("外す動きを見せずに、すぐ終わりを知らせること", () => {
      renderRewind();
      const calls = onComplete.mock.calls.length;

      expect(calls).toBe(1);
    });
  });
});
