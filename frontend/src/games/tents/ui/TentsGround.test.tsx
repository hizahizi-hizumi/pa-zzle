import {
  act,
  cleanup,
  type RenderResult,
  render,
} from "@testing-library/react";

import {
  DUSK_DELAY_MS,
  DUSK_DURATION_MS,
  getSkippedDuskDurationMs,
} from "@/games/tents/ui/board/clear/clear-timing";
import { TentsGround } from "@/games/tents/ui/TentsGround";

function getGroundColor(container: HTMLElement): string {
  return (container.firstElementChild as HTMLElement).style.backgroundColor;
}

/** 昼の野原を見せてから、日を暮れさせる。 */
function renderAtSunset(): RenderResult {
  const result = render(<TentsGround dusk={false} duskSkipped={false} />);
  result.rerender(<TentsGround dusk duskSkipped={false} />);
  return result;
}

describe("TentsGround", () => {
  const MEADOW = "rgb(188, 207, 154)";
  const TWILIGHT = "rgb(201, 209, 232)";

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  test("日が暮れ始めた瞬間は、まだ昼の野原の色であること", () => {
    const { container } = renderAtSunset();

    expect(getGroundColor(container)).toBe(MEADOW);
  });

  describe("暮れていく間の場合", () => {
    let callback: FrameRequestCallback;
    let container: HTMLElement;
    let rerender: RenderResult["rerender"];

    function runFrame(now: number): void {
      act(() => callback(now));
    }

    beforeEach(() => {
      vi.stubGlobal("requestAnimationFrame", (next: FrameRequestCallback) => {
        callback = next;
        return 1;
      });
      vi.stubGlobal("cancelAnimationFrame", vi.fn());
      ({ container, rerender } = renderAtSunset());
      runFrame(0);
    });

    test("段ごとに地の要素を入れ替え、最後に宵の色へ着くこと", () => {
      const daytimeGround = container.firstElementChild;
      runFrame(DUSK_DELAY_MS + DUSK_DURATION_MS / 2);
      const midwayGround = container.firstElementChild;
      const midwayColor = getGroundColor(container);
      runFrame(DUSK_DELAY_MS + DUSK_DURATION_MS);

      expect(midwayGround).not.toBe(daytimeGround);
      expect([MEADOW, TWILIGHT]).not.toContain(midwayColor);
      expect(getGroundColor(container)).toBe(TWILIGHT);
    });

    test("途中で飛ばすと、一度に替えず、残りを短く進めて宵の色へ着くこと", () => {
      runFrame(DUSK_DELAY_MS + DUSK_DURATION_MS / 2);
      const colorBeforeSkip = getGroundColor(container);

      rerender(<TentsGround dusk duskSkipped />);
      const colorAtSkip = getGroundColor(container);
      runFrame(10_000);
      runFrame(10_000 + getSkippedDuskDurationMs(0.5));

      expect(colorAtSkip).toBe(colorBeforeSkip);
      expect(getGroundColor(container)).toBe(TWILIGHT);
    });

    test("昼に戻すと、野原の色へ戻ること", () => {
      runFrame(DUSK_DELAY_MS + DUSK_DURATION_MS);

      rerender(<TentsGround dusk={false} duskSkipped={false} />);

      expect(getGroundColor(container)).toBe(MEADOW);
    });
  });

  const daybreaks = [
    ["入口のゴールから始めると、だんだん明るくすること", true, 1],
    ["解き終えた盤面を戻すと、すぐ昼にすること", false, 0],
  ] as const;

  test.each(daybreaks)("%s", (_, goalShown, expectedLayers) => {
    const { container, rerender } = render(
      <TentsGround
        dusk={!goalShown}
        goalShown={goalShown}
        duskSkipped={false}
      />,
    );

    rerender(<TentsGround dusk={false} duskSkipped={false} />);

    expect(container.firstElementChild?.childElementCount).toBe(expectedLayers);
  });

  test("解き終えた盤面を開き直すと、初めから宵の色であること", () => {
    const { container } = render(<TentsGround dusk duskSkipped={false} />);

    expect(getGroundColor(container)).toBe(TWILIGHT);
  });
});
