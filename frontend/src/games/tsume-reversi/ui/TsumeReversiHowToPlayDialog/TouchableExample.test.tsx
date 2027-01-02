import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TSUME_REVERSI_WHITE_MOVE_DELAY_MS } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import {
  flipRuleExample,
  replyRuleExample,
  type TsumeReversiHowToPlayExample,
} from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/TouchableExample";

function renderExample(example: TsumeReversiHowToPlayExample) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample example={example} judged />
    </HowToPlayExamplePanel>,
  );
}

/** 手がかりが指しているマス。 */
function findHintedCell(): HTMLElement | undefined {
  return screen
    .getAllByRole("button")
    .find((button) => button.querySelector("[data-how-to-play-press-hint]"));
}

function countStones(stone: string): number {
  return screen.queryAllByRole("button", { name: new RegExp(`${stone}$`) })
    .length;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("TouchableExample", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  describe("はさみ方の例の場合", () => {
    beforeEach(() => {
      renderExample(flipRuleExample);
    });

    test("指しているマスに置くと、白が全部黒に変わって完成になり、手がかりが消えること", () => {
      fireEvent.click(findHintedCell()!);

      const whiteCount = countStones("白");
      const cleared = screen.queryByRole("figure", { name: "完成" });
      const hinted = findHintedCell();

      expect(whiteCount).toBe(0);
      expect(cleared).not.toBeNull();
      expect(hinted).toBeUndefined();
    });
  });

  describe("打ち返しの例の場合", () => {
    beforeEach(() => {
      renderExample(replyRuleExample);
    });

    test("指しているマスに置くと、間を置いて白が打ち返すこと", () => {
      fireEvent.click(findHintedCell()!);
      const whiteCountBefore = countStones("白");
      act(() => {
        vi.advanceTimersByTime(TSUME_REVERSI_WHITE_MOVE_DELAY_MS);
      });

      const whiteCount = countStones("白");

      expect(whiteCount).toBeGreaterThan(whiteCountBefore);
    });
  });
});
