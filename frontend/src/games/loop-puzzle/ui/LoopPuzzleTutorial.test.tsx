import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { loopPuzzleTutorial } from "@/games/loop-puzzle/tutorial/tutorial";
import { LoopPuzzleTutorial } from "@/games/loop-puzzle/ui/LoopPuzzleTutorial";
import { finishTutorialIntro, startTutorial } from "@/games/tutorial";

const started = finishTutorialIntro(startTutorial(loopPuzzleTutorial));
/** 手順を全部終えて、手を離した所。 */
const handedOver = { ...started, stepIndex: loopPuzzleTutorial.steps.length };
const completed = { ...started, phase: "completed" } as const;

afterEach(cleanup);

describe("LoopPuzzleTutorial", () => {
  describe("開いたばかりの場合", () => {
    beforeEach(() => {
      render(<LoopPuzzleTutorial open onClose={vi.fn()} />);
    });

    test("何をするパズルかを言うこと", () => {
      const purpose = screen.getByText(loopPuzzleTutorial.intro.purpose);

      expect(purpose).toBeTruthy();
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      render(
        <LoopPuzzleTutorial open initialProgress={started} onClose={vi.fn()} />,
      );
    });

    test("数字の意味を言うこと", () => {
      const headline = screen.getByText("数字は、まわりに引く線の本数です");

      expect(headline).toBeTruthy();
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      render(
        <LoopPuzzleTutorial
          open
          initialProgress={handedOver}
          onClose={vi.fn()}
        />,
      );
    });

    test("ヒントを押すと、次に引ける所を言うこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const headline = screen.getByText("次はここに線を引けます");

      expect(headline).toBeTruthy();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    const onStart = vi.fn();

    beforeEach(() => {
      render(
        <LoopPuzzleTutorial
          open
          initialProgress={completed}
          playStart={{ difficulty: "1", onStart }}
          onClose={vi.fn()}
        />,
      );
    });

    test("選んでいたレベルを始められること", () => {
      fireEvent.click(screen.getByRole("button", { name: "レベル 1を遊ぶ" }));

      expect(onStart).toHaveBeenCalledOnce();
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    const onClose = vi.fn();

    beforeEach(() => {
      render(
        <LoopPuzzleTutorial
          open
          initialProgress={completed}
          onClose={onClose}
        />,
      );
    });

    test("プレイに戻れること", () => {
      fireEvent.click(screen.getByRole("button", { name: "プレイに戻る" }));

      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
