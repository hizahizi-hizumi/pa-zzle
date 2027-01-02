import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { assessTangramDifficulty } from "@/games/tangram/difficulty";
import { TANGRAM_DISPLAY_NAME } from "@/games/tangram/display-name";
import { analyzeTangramDifficulty } from "@/games/tangram/problem/difficulty-analysis";
import {
  _private as _tutorialLogic,
  tangramTutorial,
  tangramTutorialBoard,
} from "@/games/tangram/tutorial/tutorial";
import { _private, TangramTutorial } from "@/games/tangram/ui/TangramTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  startTutorial,
} from "@/games/tutorial";

const { solution, start } = _tutorialLogic;
const [mediumIndex, parallelogramIndex] = [2, 3] as const;

const turnStep = finishTutorialIntro(startTutorial(tangramTutorial));
/** あと1回押すと、回す手順を終える。 */
const almostTurned = {
  ...turnStep,
  boardState: {
    rejected: null,
    puzzleState: start.with(mediumIndex, {
      turn: 0,
      flipped: false,
      position: null,
    }),
  },
};
const chooseStep = {
  ...turnStep,
  stepIndex: tangramTutorial.steps.findIndex(({ kind }) => kind === "choose"),
  boardState: {
    rejected: null,
    puzzleState: start.with(mediumIndex, solution[mediumIndex]!),
  },
};
const freePlay = {
  ...turnStep,
  stepIndex: tangramTutorial.steps.length,
  boardState: {
    rejected: null,
    puzzleState: solution.with(parallelogramIndex, {
      ...solution[parallelogramIndex]!,
      position: null,
    }),
  },
};
const completed = completeTutorial({
  ...turnStep,
  phase: "solved",
  boardState: tangramTutorial.goal(),
});

const onClose = vi.fn();
const onStart = vi.fn();

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: TANGRAM_DISPLAY_NAME });
}

function getPiece(name: RegExp): HTMLElement {
  return within(getScreen()).getByRole("button", { name });
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(cleanup);

test("チュートリアルの影は、どのレベルの問題にも分類されないこと", () => {
  const { status } = assessTangramDifficulty(
    analyzeTangramDifficulty(tangramTutorialBoard.outline),
  );

  expect(status).not.toBe("classified");
});

describe("TangramTutorial", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      render(<TangramTutorial open onClose={onClose} />);
    });

    test("操作より先に、何のパズルかを見せること", () => {
      const purpose = within(getScreen()).getByText(
        tangramTutorial.intro.purpose,
      );

      expect(purpose).toBeTruthy();
    });
  });

  describe("ピースを回す手順の場合", () => {
    const [turnMessage, carryMessage] = tangramTutorial.steps.map(
      ({ message }) => message.headline,
    );

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      render(
        <TangramTutorial
          open
          initialProgress={almostTurned}
          onClose={onClose}
        />,
      );
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("手順を終えた手の結果を見せてから、次の手順の一言に替えること", () => {
      fireEvent.click(getPiece(/^中くらいの三角形 /));
      const heldMessage = within(getScreen()).queryByText(turnMessage!);

      act(() => vi.advanceTimersByTime(_private.FINISHED_STEP_HOLD_MS));

      expect(heldMessage).not.toBeNull();
      expect(within(getScreen()).queryByText(carryMessage!)).not.toBeNull();
    });

    test("ほかのピースを押すと、手順を進めずに、この手順ですることを言うこと", () => {
      fireEvent.click(getPiece(/^小さい三角形1 /));

      const message = within(getScreen()).getByText(
        tangramTutorial.steps[0]!.offStepMessage.headline,
      );

      expect(message).toBeTruthy();
    });
  });

  describe("とがった角に入るピースを選ぶ手順の場合", () => {
    beforeEach(() => {
      render(
        <TangramTutorial open initialProgress={chooseStep} onClose={onClose} />,
      );
    });

    test("角だけに印を付け、選ばせるピースと置く形は示さないこと", () => {
      const cues = ["corner", "target"].map(
        (name) => getScreen().querySelectorAll(`[data-${name}-cue]`).length,
      );
      const hands = getScreen().querySelectorAll(
        "[data-tutorial-cue='pointer']",
      );

      expect(cues).toEqual([1, 0]);
      expect(hands).toHaveLength(0);
    });
  });

  describe("置けない所で離した後の場合", () => {
    const rejected = {
      pieceIndex: parallelogramIndex,
      obstacle: "outside",
    } as const;
    const violationHeadline = "影からはみ出しました";

    test("受け付けない手を続けると、前の違反ではなく、今の手順ですることを言うこと", () => {
      render(
        <TangramTutorial
          open
          initialProgress={{
            ...chooseStep,
            violated: true,
            boardState: { ...chooseStep.boardState, rejected },
          }}
          onClose={onClose}
        />,
      );
      const before = within(getScreen()).queryByText(violationHeadline);

      fireEvent.click(getPiece(/^中くらいの三角形 /));

      expect(before).not.toBeNull();
      expect(within(getScreen()).queryByText(violationHeadline)).toBeNull();
      expect(
        within(getScreen()).queryByText(
          tangramTutorial.steps[chooseStep.stepIndex]!.offStepMessage.headline,
        ),
      ).not.toBeNull();
    });

    test("ヒントを押すと、違反の一言をヒントの一言に替えること", () => {
      render(
        <TangramTutorial
          open
          initialProgress={{
            ...freePlay,
            violated: true,
            boardState: { ...freePlay.boardState, rejected },
          }}
          onClose={onClose}
        />,
      );
      const before = within(getScreen()).queryByText(violationHeadline);

      fireEvent.click(getPiece(/^ヒント$/));

      expect(before).not.toBeNull();
      expect(within(getScreen()).queryByText(violationHeadline)).toBeNull();
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      render(
        <TangramTutorial open initialProgress={freePlay} onClose={onClose} />,
      );
    });

    test("求められるまでは、置く所の印を出さないこと", () => {
      const cue = getScreen().querySelector("[data-target-cue]");

      expect(cue).toBeNull();
    });

    test("ヒントを押すと、置く所の印を出すこと", () => {
      fireEvent.click(getPiece(/^ヒント$/));

      const cue = getScreen().querySelector("[data-target-cue]");

      expect(cue).not.toBeNull();
    });
  });

  describe("解き終えた場合", () => {
    const finishCases = [
      [
        "ゲームのホームから開いたら、本番を始めること",
        { difficulty: "2", onStart },
        "レベル 2を遊ぶ",
        onStart,
      ],
      [
        "プレイ中に開いたら、閉じてプレイへ戻すこと",
        undefined,
        "プレイに戻る",
        onClose,
      ],
    ] as const;

    test.each(finishCases)("%s", (_, playStart, buttonName, expectedCall) => {
      render(
        <TangramTutorial
          open
          playStart={playStart}
          initialProgress={completed}
          onClose={onClose}
        />,
      );
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: buttonName }),
      );

      expect(expectedCall).toHaveBeenCalledOnce();
    });
  });
});
