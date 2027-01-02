import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  createHowToPlayExampleSelections,
  HowToPlayExampleSelectionsContext,
} from "@/components/how-to-play-example-selection";
import { UNMEASURED_BOARD_AREA } from "@/components/play-board-area";
import {
  type BoardPoint,
  createBoardLayout,
  getPieceCenter,
  toBoardPoint,
} from "@/games/tangram/ui/board/board-geometry";
import {
  completionRuleExample,
  flipOperationExample,
  placementRuleExamples,
  returnOperationExample,
  type TangramHowToPlayExample,
  turnOperationExample,
} from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/tangram/ui/TangramHowToPlayDialog/TouchableExample";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const selections = createHowToPlayExampleSelections();
const [fittingGap, overlappingGap] = placementRuleExamples;

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

function renderExample(
  example: TangramHowToPlayExample,
  caption?: "completion" | "placement",
): void {
  render(
    <HowToPlayExampleSelectionsContext value={selections}>
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={example} caption={caption} />
      </HowToPlayExamplePanel>
    </HowToPlayExampleSelectionsContext>,
  );
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "タングラム盤面" });
}

function getPiece(name: RegExp): HTMLElement {
  return within(getBoard()).getByRole("button", { name });
}

function countHints(): number {
  return document.querySelectorAll("[data-action-hint]").length;
}

function readSoundUrls(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([{ url }]) => url.replace(/^.*\/|\.flac.*$/g, ""));
}

function isResetShown(): boolean {
  return !screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
    hidden: true,
  }).disabled;
}

/** 手がかりのとおりに、始めの所からマウスで運んで離す。 */
function carryAsHinted({
  board,
  state,
  handPieces,
  action,
}: TangramHowToPlayExample): void {
  if (action.type !== "drop") {
    throw new Error("The hinted action must carry a piece");
  }
  const layout = createBoardLayout(
    board.outline,
    UNMEASURED_BOARD_AREA,
    handPieces,
  );
  function at({ x, y }: BoardPoint) {
    return {
      pointerId: 1,
      isPrimary: true,
      pointerType: "mouse",
      button: 0,
      clientX: x,
      clientY: y,
    };
  }
  const from = at(getPieceCenter(layout, state, action.pieceIndex)!);
  const to = at(toBoardPoint(layout, action.center));
  fireEvent.pointerDown(getBoard(), from);
  fireEvent.pointerMove(getBoard(), to);
  fireEvent.pointerUp(getBoard(), to);
}

describe("TouchableExample", () => {
  describe("置ける例の場合", () => {
    beforeEach(() => {
      renderExample(fittingGap, "placement");
    });

    test("触る前は、判定と手がかりを出し、元に戻すボタンは出さないこと", () => {
      const figure = screen.getByRole("figure", { name: /^置ける/ });

      expect(figure).toBeTruthy();
      expect(countHints()).toBe(1);
      expect(isResetShown()).toBe(false);
    });

    test("運んで置くと、本番と同じ音で置けたと言い、元に戻すボタンを出すこと", () => {
      carryAsHinted(fittingGap);

      const figure = screen.getByRole("figure", { name: /^置けた/ });

      expect(figure).toBeTruthy();
      expect(readSoundUrls()).toEqual(["piece-placed"]);
      expect(countHints()).toBe(0);
      expect(isResetShown()).toBe(true);
    });

    test("元に戻すと、始めの判定と手がかりに戻ること", () => {
      carryAsHinted(fittingGap);

      fireEvent.click(screen.getByRole("button", { name: "例を元に戻す" }));

      expect(screen.getByRole("figure", { name: /^置ける/ })).toBeTruthy();
      expect(countHints()).toBe(1);
      expect(isResetShown()).toBe(false);
    });

    test("始めから置いてあるピースも、押すと手元に戻ること", () => {
      fireEvent.click(getPiece(/^小さい三角形1 影の上$/));

      const returned = getPiece(/^小さい三角形1 手元$/);

      expect(returned).toBeTruthy();
      expect(readSoundUrls()).toEqual(["piece-returned"]);
    });
  });

  describe("置けない例の場合", () => {
    beforeEach(() => {
      renderExample(overlappingGap, "placement");
    });

    test("触る前から、置けないわけを言うこと", () => {
      const figure = screen.getByRole("figure", {
        name: /^置けない.*ピースに重なる/,
      });

      expect(figure).toBeTruthy();
    });

    test("運んで離すと、本番と同じ印と音を返し、元に戻すボタンは出さないこと", () => {
      carryAsHinted(overlappingGap);

      const cue = document.querySelector("[data-rejection-cue]");

      expect(cue).not.toBeNull();
      expect(readSoundUrls()).toEqual(["placement-rejected"]);
      expect(countHints()).toBe(0);
      expect(isResetShown()).toBe(false);
    });
  });

  describe("完成の例の場合", () => {
    beforeEach(() => {
      renderExample(completionRuleExample, "completion");
    });

    test("触る前は、途中と言うこと", () => {
      const figure = screen.getByRole("figure", { name: /^途中/ });

      expect(figure).toBeTruthy();
    });

    test("最後のピースを置くと、完成と言い、クリア音は鳴らさないこと", () => {
      carryAsHinted(completionRuleExample);

      const figure = screen.getByRole("figure", { name: /^完成/ });

      expect(figure).toBeTruthy();
      expect(readSoundUrls()).toEqual(["piece-placed"]);
    });

    test("持ち上げている間は手がかりを隠し、遊び方の層の取り消しで離すとまた出すこと", () => {
      const piece = getPiece(/手元$/);
      piece.focus();
      fireEvent.keyDown(piece, { key: "Enter" });
      const hintsWhileHeld = countHints();

      act(() => {
        selections.cancelAll();
      });

      expect([hintsWhileHeld, countHints()]).toEqual([0, 1]);
    });
  });

  const pressCases = [
    ["回す", turnOperationExample, /^中くらいの三角形 手元$/, "piece-turned"],
    ["裏返す", flipOperationExample, /^平行四辺形を裏返す$/, "piece-flipped"],
    [
      "手元に戻す",
      returnOperationExample,
      /^中くらいの三角形 影の上$/,
      "piece-returned",
    ],
  ] as const;

  test.each(pressCases)(
    "%s例で、手がかりの示す所を押すと、本番と同じ音で動くこと",
    (_, example, name, sound) => {
      renderExample(example);

      fireEvent.click(getPiece(name));

      expect(readSoundUrls()).toEqual([sound]);
      expect(countHints()).toBe(0);
    },
  );

  test("置いたピースを持ち上げて R を押すと、手元へ戻して回すこと", () => {
    renderExample(returnOperationExample);
    const piece = getPiece(/^中くらいの三角形 影の上$/);
    piece.focus();
    fireEvent.keyDown(piece, { key: "Enter" });

    fireEvent.keyDown(piece, { key: "r" });

    expect(getPiece(/^中くらいの三角形 手元$/)).toBeTruthy();
    expect(readSoundUrls()).toEqual(["piece-turned"]);
  });
});
