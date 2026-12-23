import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  _private,
  type PackingPuzzleTutorialAction,
  packingPuzzleTutorial,
  packingPuzzleTutorialBoard,
} from "@/games/packing-puzzle/tutorial/tutorial";
import { listTrayOrder } from "@/games/packing-puzzle/ui/board/board-geometry";
import { PackingPuzzleTutorial } from "@/games/packing-puzzle/ui/PackingPuzzleTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const { solution } = _private;

const firstStep = finishTutorialIntro(startTutorial(packingPuzzleTutorial));
const rotateStep = performTutorialAction(packingPuzzleTutorial, firstStep, {
  type: "drop",
  pieceIndex: _private.squarePieceIndex,
  position: solution[_private.squarePieceIndex]!.position!,
});
const solvingOrder = [
  _private.squarePieceIndex,
  _private.wedgedPieceIndex,
  _private.edgePieceIndex,
  2,
  4,
];
const solvingActions = solvingOrder.flatMap(
  (pieceIndex): PackingPuzzleTutorialAction[] => [
    ...Array.from({ length: solution[pieceIndex]!.rotation }, () => ({
      type: "tap" as const,
      pieceIndex,
    })),
    { type: "drop", pieceIndex, position: solution[pieceIndex]!.position! },
  ],
);
function performAll(actions: readonly PackingPuzzleTutorialAction[]) {
  return actions.reduce(
    (progress, action) =>
      performTutorialAction(packingPuzzleTutorial, progress, action),
    firstStep,
  );
}

const freePlay = performAll(
  solvingActions.filter(({ pieceIndex }) => ![2, 4].includes(pieceIndex)),
);
const completed = completeTutorial(performAll(solvingActions));

afterEach(cleanup);

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "詰め込みパズル" });
}

function getPieceButton(pieceIndex: number): HTMLElement {
  const trayIndex = listTrayOrder(packingPuzzleTutorialBoard.pieces).indexOf(
    pieceIndex,
  );
  return within(getScreen()).getByRole("button", {
    name: new RegExp(`^ピース${trayIndex + 1} `),
  });
}

describe("PackingPuzzleTutorial", () => {
  const onClose = vi.fn();
  const onStart = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("開いた場合", () => {
    beforeEach(() => {
      render(<PackingPuzzleTutorial open onClose={onClose} />);
    });

    test("操作より先に、何のパズルかを見せること", () => {
      const purpose = within(getScreen()).getByText(
        packingPuzzleTutorial.intro.purpose.replaceAll("\n", " "),
      );

      expect(purpose).toBeTruthy();
    });
  });

  describe("ピースを回す手順の場合", () => {
    beforeEach(() => {
      render(
        <PackingPuzzleTutorial
          open
          initialProgress={rotateStep}
          onClose={onClose}
        />,
      );
    });

    test("手順のピースを押すと、次の手順の一言に替わること", () => {
      fireEvent.click(getPieceButton(_private.wedgedPieceIndex));

      const message = within(getScreen()).getByText(
        packingPuzzleTutorial.steps[2]!.message.headline.replaceAll("\n", " "),
      );

      expect(message).toBeTruthy();
    });

    test("ほかのピースを押しても、手順を進めないこと", () => {
      fireEvent.click(getPieceButton(_private.edgePieceIndex));

      const message = within(getScreen()).getByText(
        packingPuzzleTutorial.steps[1]!.message.headline,
      );

      expect(message).toBeTruthy();
    });
  });

  describe("手を離した後の場合", () => {
    const hintMessage = "印のすき間に入るピースは 残りの中に1つだけです";

    beforeEach(() => {
      render(
        <PackingPuzzleTutorial
          open
          initialProgress={freePlay}
          onClose={onClose}
        />,
      );
    });

    test("求められるまでは、手がかりを出さないこと", () => {
      const message = within(getScreen()).queryByText(hintMessage);

      expect(message).toBeNull();
    });

    test("ヒントを押すと手がかりを出し、次の手で消すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );
      const shown = within(getScreen()).queryByText(hintMessage);

      fireEvent.click(getPieceButton(4));

      expect(shown).not.toBeNull();
      expect(within(getScreen()).queryByText(hintMessage)).toBeNull();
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
        <PackingPuzzleTutorial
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
