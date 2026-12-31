import {
  act,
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
import {
  _private as _tutorialPrivate,
  PackingPuzzleTutorial,
} from "@/games/packing-puzzle/ui/PackingPuzzleTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const { solution, turnedPieceIndex, longPieceIndex, squarePieceIndex } =
  _private;

const rotateStep = finishTutorialIntro(startTutorial(packingPuzzleTutorial));

function listSolvingActions(
  pieceIndexes: readonly number[],
): PackingPuzzleTutorialAction[] {
  return pieceIndexes.flatMap((pieceIndex): PackingPuzzleTutorialAction[] => [
    ...Array.from({ length: solution[pieceIndex]!.rotation }, () => ({
      type: "tap" as const,
      pieceIndex,
    })),
    { type: "drop", pieceIndex, position: solution[pieceIndex]!.position! },
  ]);
}

function performAll(actions: readonly PackingPuzzleTutorialAction[]) {
  return actions.reduce(
    (progress, action) =>
      performTutorialAction(packingPuzzleTutorial, progress, action),
    rotateStep,
  );
}

const guidedPieces = [turnedPieceIndex, longPieceIndex, squarePieceIndex];
const avoidStep = performAll(
  listSolvingActions([turnedPieceIndex, longPieceIndex]),
);
const freePlay = performAll(listSolvingActions(guidedPieces));
const completed = completeTutorial(
  performAll(listSolvingActions([...guidedPieces, 0, 1])),
);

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

/** キーで持ち上げ、矢印で動かして置く。 */
function placeByKeys(piece: HTMLElement, keys: readonly string[]): void {
  piece.focus();
  for (const key of ["Enter", ...keys, "Enter"]) {
    fireEvent.keyDown(piece, { key });
  }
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
    const [rotateMessage, carryMessage] = packingPuzzleTutorial.steps.map(
      ({ message }) => message.headline,
    );

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      render(
        <PackingPuzzleTutorial
          open
          initialProgress={rotateStep}
          onClose={onClose}
        />,
      );
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("手順を終えた手の結果を見せてから、次の手順の一言に替えること", () => {
      fireEvent.click(getPieceButton(turnedPieceIndex));
      fireEvent.click(getPieceButton(turnedPieceIndex));
      const heldMessage = within(getScreen()).queryByText(rotateMessage!);

      act(() => {
        vi.advanceTimersByTime(_tutorialPrivate.FINISHED_STEP_HOLD_MS);
      });

      expect(heldMessage).not.toBeNull();
      expect(within(getScreen()).queryByText(carryMessage!)).not.toBeNull();
    });

    test("ほかのピースを押すと、手順を進めずに、この手順ですることを言うこと", () => {
      fireEvent.click(getPieceButton(squarePieceIndex));

      const message = within(getScreen()).getByText(
        packingPuzzleTutorial.steps[0]!.offStepMessage.headline,
      );

      expect(message).toBeTruthy();
    });

    test("置けない所で離した後にほかのピースを押すと、済んだ重なりの一言をくり返さないこと", () => {
      placeByKeys(getPieceButton(squarePieceIndex), ["ArrowUp", "ArrowLeft"]);
      const violated = within(getScreen()).queryByText(
        "マスの無い所に重なりました",
      );

      fireEvent.click(getPieceButton(squarePieceIndex));

      expect(violated).not.toBeNull();
      expect(
        within(getScreen()).queryByText("マスの無い所に重なりました"),
      ).toBeNull();
    });
  });

  describe("置く所を選ぶ手順の場合", () => {
    const gapMessage = /^\dマスのすき間が残りました$/;

    beforeEach(() => {
      render(
        <PackingPuzzleTutorial
          open
          initialProgress={avoidStep}
          onClose={onClose}
        />,
      );
    });

    test("違う所に置くと、すき間が残ったことを言い、盤面のほかの所を薄めること", () => {
      placeByKeys(getPieceButton(squarePieceIndex), ["ArrowUp", "ArrowRight"]);

      const message = within(getScreen()).getByText(gapMessage);

      expect(message).toBeTruthy();
      expect(
        document.querySelector("[data-tutorial-focus-scrim]"),
      ).not.toBeNull();
    });

    test("違う所に置いた後にほかのピースを重ねると、当たった物を先に言うこと", () => {
      placeByKeys(getPieceButton(squarePieceIndex), ["ArrowUp", "ArrowRight"]);

      placeByKeys(getPieceButton(1), ["ArrowDown"]);

      expect(within(getScreen()).queryByText(gapMessage)).toBeNull();
      expect(within(getScreen()).queryByText(/に重なりました$/)).not.toBeNull();
    });
  });

  describe("手を離した後の場合", () => {
    const hintMessage = "このピースを置ける所を見比べます";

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

    test("手元に戻した正方形のピースを押すと、本番と同じ回る音を返すこと", () => {
      fireEvent.click(getPieceButton(squarePieceIndex));
      vi.mocked(playSound).mockClear();

      fireEvent.click(getPieceButton(squarePieceIndex));

      expect(playSound).toHaveBeenCalledOnce();
    });

    test("ヒントを押すと手がかりを出し、次の手で消すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );
      const shown = within(getScreen()).queryByText(hintMessage);

      fireEvent.click(getPieceButton(1));

      expect(shown).not.toBeNull();
      expect(within(getScreen()).queryByText(hintMessage)).toBeNull();
    });
  });

  describe("手を離した後に、ピースを枠に置いてある場合", () => {
    const placed = performAll(listSolvingActions([...guidedPieces, 0]));

    beforeEach(() => {
      render(
        <PackingPuzzleTutorial
          open
          initialProgress={placed}
          onClose={onClose}
        />,
      );
    });

    test("持ち上げて R を押すと、手元へ戻して回すこと", () => {
      const piece = getPieceButton(0);
      piece.focus();
      const placedName = piece.getAttribute("aria-label");

      fireEvent.keyDown(piece, { key: "Enter" });
      fireEvent.keyDown(piece, { key: "r" });

      expect(placedName).toMatch(/から$/);
      expect(piece.getAttribute("aria-label")).toMatch(/手元$/);
      expect(vi.mocked(playSound).mock.lastCall![0].url).toContain(
        "piece-turned",
      );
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
