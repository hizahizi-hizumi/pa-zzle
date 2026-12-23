import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import {
  LINE_CONNECT_TUTORIAL_RECAP,
  lineConnectTutorial,
} from "@/games/line-connect/tutorial/tutorial";
import { LineConnectTutorial } from "@/games/line-connect/ui/LineConnectTutorial";
import { finishTutorialIntro, startTutorial } from "@/games/tutorial";

const playing = finishTutorialIntro(startTutorial(lineConnectTutorial));
const completed = {
  ...playing,
  boardState: lineConnectTutorial.goal(),
  phase: "completed",
} as const;

function getScreen() {
  return within(
    screen.getByRole("dialog", { name: LINE_CONNECT_DISPLAY_NAME }),
  );
}

function shownText(text: string): string {
  return text.replaceAll("\n", " ");
}

afterEach(cleanup);

describe("LineConnectTutorial", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      render(<LineConnectTutorial open onClose={vi.fn()} />);
    });

    test("目的とゴールを言い、始める操作を出すこと", () => {
      const purpose = getScreen().getByText(
        shownText(lineConnectTutorial.intro.purpose),
      );

      expect(purpose).toBeTruthy();
      expect(
        getScreen().getByRole("button", { name: "はじめる" }),
      ).toBeTruthy();
    });
  });

  describe("始めの手順の場合", () => {
    beforeEach(() => {
      render(
        <LineConnectTutorial
          open
          initialProgress={playing}
          onClose={vi.fn()}
        />,
      );
    });

    test("手順の一言を出すこと", () => {
      const message = getScreen().getByText(
        shownText(lineConnectTutorial.steps[0]!.message.headline),
      );

      expect(message).toBeTruthy();
    });

    test("手順の丸を押すと、その丸を選ぶこと", () => {
      fireEvent.click(getScreen().getByRole("button", { name: "1行4列 丸1" }));
      const selected = getScreen().getByRole("button", {
        name: "1行4列 丸1 選択中",
      });

      expect(selected).toBeTruthy();
    });

    test("手順でない線の丸を押しても、選ばないこと", () => {
      fireEvent.click(getScreen().getByRole("button", { name: "2行4列 丸2" }));
      const selected = getScreen().queryByRole("button", { name: /選択中/ });

      expect(selected).toBeNull();
    });
  });

  describe("ゲームのホームから開いて完成した場合", () => {
    const onStart = vi.fn();

    beforeEach(() => {
      onStart.mockReset();
      render(
        <LineConnectTutorial
          open
          playStart={{ difficulty: "3", onStart }}
          initialProgress={completed}
          onClose={vi.fn()}
        />,
      );
    });

    test("ルールを振り返ること", () => {
      const recap = LINE_CONNECT_TUTORIAL_RECAP.map((text) =>
        getScreen().queryByText(text),
      );

      expect(recap.every((element) => element !== null)).toBe(true);
    });

    test("ホームで開いていた難易度を遊び始められること", () => {
      fireEvent.click(
        getScreen().getByRole("button", { name: "レベル 3を遊ぶ" }),
      );

      expect(onStart).toHaveBeenCalledOnce();
    });

    test("もう一度で、導入を見せずに始めの手順から始めること", () => {
      fireEvent.click(getScreen().getByRole("button", { name: "もう一度" }));
      const message = getScreen().getByText(
        shownText(lineConnectTutorial.steps[0]!.message.headline),
      );

      expect(message).toBeTruthy();
    });
  });

  describe("プレイ中に開いて完成した場合", () => {
    const onClose = vi.fn();

    beforeEach(() => {
      onClose.mockReset();
      render(
        <LineConnectTutorial
          open
          initialProgress={completed}
          onClose={onClose}
        />,
      );
    });

    test("プレイに戻る操作で閉じること", () => {
      fireEvent.click(
        getScreen().getByRole("button", { name: "プレイに戻る" }),
      );

      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
