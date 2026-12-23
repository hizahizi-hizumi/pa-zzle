import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import type { TentsPlacements } from "@/games/tents/puzzle/board";
import {
  type TentsTutorialRuleId,
  tentsTutorial,
} from "@/games/tents/tutorial/tutorial";
import { STATE_MARK_DELAY_MS } from "@/games/tents/ui/board/state-mark-timing";
import { TentsTutorial } from "@/games/tents/ui/TentsTutorial";
import {
  finishTutorialIntro,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

const started = finishTutorialIntro(startTutorial(tentsTutorial));
/** 手を離した直後。手順の3つのテントを張ってある。 */
const freePlay: TutorialProgress<TentsTutorialRuleId, TentsPlacements> = {
  ...started,
  boardState: started.boardState.map((_, cellIndex) =>
    [3, 14, 23].includes(cellIndex) ? "tent" : null,
  ),
  stepIndex: 3,
  earnedRuleIds: ["pair", "spacing", "count"],
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderTutorial(initialProgress: typeof freePlay) {
  render(
    <TentsTutorial open initialProgress={initialProgress} onClose={vi.fn()} />,
  );
}

function hasText(text: string): boolean {
  return document.body.textContent?.includes(text) ?? false;
}

describe("TentsTutorial", () => {
  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(started);
    });

    test("押すマスに1つだけ印を付けること", () => {
      const cues = Array.from(
        document.querySelectorAll('[data-cell-cue="hint"]'),
        (cue) => cue.closest("button")?.getAttribute("aria-label"),
      );

      expect(cues).toEqual(["3行5列 空き地"]);
    });

    test("印のマスを押すと、テントを張って次の一言へ進むこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /^3行5列/ }));

      expect(
        screen.getByRole("button", { name: "3行5列 テント" }),
      ).toBeTruthy();
      expect(hasText("テントどうしはくっつけません")).toBe(true);
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderTutorial(freePlay);
    });

    test("違反が続いたときだけ、直し方の一言に替えること", () => {
      fireEvent.click(screen.getByRole("button", { name: /^2行4列/ }));
      const shownAtOnce = hasText("テントがくっついています");
      act(() => {
        vi.advanceTimersByTime(STATE_MARK_DELAY_MS);
      });
      const shownAfterDelay = hasText("テントがくっついています");

      expect([shownAtOnce, shownAfterDelay]).toEqual([false, true]);
    });
  });
});
