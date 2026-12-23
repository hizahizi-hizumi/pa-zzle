import {
  act,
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

function isMessageShown(text: string): boolean {
  return getScreen().queryByText(shownText(text)) !== null;
}

function pressCells(positions: readonly string[]): void {
  for (const position of positions) {
    fireEvent.click(
      getScreen().getByRole("button", { name: new RegExp(`^${position}`) }),
    );
  }
}

function listMarkedCells(): string[] {
  return getScreen()
    .getAllByRole("button", { name: /^\d行\d列/ })
    .filter((cell) => cell.querySelector('[data-tutorial-cue="mark"]'))
    .map((cell) => cell.getAttribute("aria-label")!.split(" ")[0]!);
}

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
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
      fireEvent.click(getScreen().getByRole("button", { name: "1行1列 丸1" }));
      const selected = getScreen().getByRole("button", {
        name: "1行1列 丸1 選択中",
      });

      expect(selected).toBeTruthy();
    });

    test("手順でない線の丸を押しても、選ばないこと", () => {
      fireEvent.click(getScreen().getByRole("button", { name: "4行1列 丸2" }));
      const selected = getScreen().queryByRole("button", { name: /選択中/ });

      expect(selected).toBeNull();
    });
  });

  describe("手順の線をつないだ場合", () => {
    const [firstStep, secondStep] = lineConnectTutorial.steps;

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      render(
        <LineConnectTutorial
          open
          initialProgress={playing}
          onClose={vi.fn()}
        />,
      );
      pressCells(["1行1列", "2行1列", "3行1列"]);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("つながった姿を読み取れるまで、前の一言を残してから、次の一言へ替えること", () => {
      const lingering = isMessageShown(firstStep!.message.headline);
      advanceTime(1_000);

      expect(lingering).toBe(true);
      expect(isMessageShown(secondStep!.message.headline)).toBe(true);
    });

    test("近道でつなぐと、残るマスの数を伝え、残るマスに印を付けること", () => {
      advanceTime(1_000);
      pressCells(["4行1列", "4行2列"]);
      advanceTime(500);

      expect(isMessageShown("空いたマスが2つ残ります")).toBe(true);
      expect(listMarkedCells()).toEqual(["5行1列", "5行2列"]);
    });
  });

  test("手を離した後に「ヒント」を押すと、次に通すマスの印と一言を出すこと", () => {
    render(
      <LineConnectTutorial
        open
        initialProgress={{
          ...playing,
          stepIndex: lineConnectTutorial.steps.length,
        }}
        onClose={vi.fn()}
      />,
    );
    const before = listMarkedCells();
    fireEvent.click(getScreen().getByRole("button", { name: "ヒント" }));

    expect(before).toEqual([]);
    expect(listMarkedCells()).toHaveLength(1);
    expect(getScreen().queryByRole("button", { name: "ヒント" })).toBeNull();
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
