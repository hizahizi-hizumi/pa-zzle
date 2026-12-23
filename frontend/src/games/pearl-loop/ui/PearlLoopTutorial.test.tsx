import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { pearlLoopTutorial } from "@/games/pearl-loop/tutorial/tutorial";
import { PearlLoopTutorial } from "@/games/pearl-loop/ui/PearlLoopTutorial";
import { finishTutorialIntro, startTutorial } from "@/games/tutorial";

const started = finishTutorialIntro(startTutorial(pearlLoopTutorial));
/** 手順を全部終えて、手を離した所。 */
const handedOver = { ...started, stepIndex: pearlLoopTutorial.steps.length };
const completed = { ...started, phase: "completed" } as const;

afterEach(cleanup);

describe("PearlLoopTutorial", () => {
  test("始める前に、何をするパズルかを言うこと", () => {
    render(<PearlLoopTutorial open onClose={vi.fn()} />);

    const purpose = screen.getByText(pearlLoopTutorial.intro.purpose);

    expect(purpose).toBeTruthy();
  });

  test("最初の手順で、黒い真珠の通し方を言うこと", () => {
    render(
      <PearlLoopTutorial open initialProgress={started} onClose={vi.fn()} />,
    );

    const headline = screen.getByText(
      "黒い真珠では曲がり、その前と次はまっすぐ通します",
    );

    expect(headline).toBeTruthy();
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      render(
        <PearlLoopTutorial
          open
          initialProgress={handedOver}
          onClose={vi.fn()}
        />,
      );
    });

    test("ヒントを押すと、次に糸を通せる所を言うこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const headline = screen.getByText("次はここに糸を通せます");

      expect(headline).toBeTruthy();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    const onStart = vi.fn();

    beforeEach(() => {
      render(
        <PearlLoopTutorial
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
        <PearlLoopTutorial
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
