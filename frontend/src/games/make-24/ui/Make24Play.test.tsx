import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import {
  createMake24Result,
  type Make24Result,
} from "@/games/make-24/play/use-make-24-play";
import {
  createMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import {
  combineMake24Cards,
  type Make24Combination,
} from "@/games/make-24/puzzle/transitions";
import { Make24Play } from "@/games/make-24/ui/Make24Play";
import type { GameProgress } from "@/games/play";

const initialCards = createMake24Cards([2, 5, 7, 10]);

function combineAll(combinations: readonly Make24Combination[]): Make24Cards {
  return combinations.reduce<Make24Cards>((cards, combination) => {
    const combined = combineMake24Cards(cards, combination);
    return combined.status === "combined" ? combined.cards : cards;
  }, initialCards);
}

/** 7−5＝2 と 2＋10＝12 を作った後に、12と2を合わせる。 */
const pairCombinations = [
  { firstIndex: 2, operator: "subtract", secondIndex: 1 },
  { firstIndex: 0, operator: "add", secondIndex: 3 },
] as const satisfies readonly Make24Combination[];
const solvedCards = combineAll([
  ...pairCombinations,
  { firstIndex: 3, operator: "multiply", secondIndex: 1 },
]);
const wrongCards = combineAll([
  ...pairCombinations,
  { firstIndex: 3, operator: "add", secondIndex: 1 },
]);

const result = createMake24Result(
  {
    expression: {
      kind: "operation",
      left: {
        kind: "operation",
        left: { kind: "number", value: 2 },
        operator: "add",
        right: { kind: "number", value: 10 },
      },
      operator: "multiply",
      right: {
        kind: "operation",
        left: { kind: "number", value: 7 },
        operator: "subtract",
        right: { kind: "number", value: 5 },
      },
    },
    elapsedMs: 90_000,
    combinationCount: 6,
    undoCount: 2,
    restartCount: 1,
  },
  { formStage: 1, averageFirstMoveMisses: 3 },
);

afterEach(cleanup);

describe("Make24Play", () => {
  const callbacks = {
    onPressCard: vi.fn(),
    onPressOperator: vi.fn(),
    onClearSelection: vi.fn(),
    onUndo: vi.fn(),
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
    onStartNewProblem: vi.fn(),
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
    onOpenHowToPlay: vi.fn(),
  };

  function renderPlay(
    progress: GameProgress,
    playResult: Make24Result | null = null,
    cards: Make24Cards = initialCards,
  ) {
    render(
      <Make24Play
        difficulty="1"
        cards={cards}
        selection={{ cardIndex: 0, operator: null }}
        operation={null}
        progress={progress}
        canUndo
        canRestart
        elapsedMs={65_000}
        result={playResult}
        recordFeedback={{ kind: "none" }}
        {...callbacks}
      />,
      // 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。
      { wrapper: MemoryRouter },
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay("playing");
    });

    test("表示名と経過時間を見出しに表示すること", () => {
      const header = screen.getByRole("heading", { name: "メイク24" })
        .parentElement as HTMLElement;

      expect(within(header).getByText("01:05")).toBeTruthy();
    });

    test("札を押したことを知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "10" }));

      expect(callbacks.onPressCard).toHaveBeenCalledExactlyOnceWith(3);
    });

    test("待ったボタンで待ったを知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
    });

    const shortcutCases = [
      ["*", "onPressOperator", ["multiply"]],
      ["7", "onPressCard", [2]],
      ["Escape", "onClearSelection", []],
      ["Backspace", "onUndo", []],
    ] as const;

    test.each(shortcutCases)(
      "盤面にフォーカスが無くても、%s のキーで操作を知らせること",
      (key, callbackName, expected) => {
        fireEvent.keyDown(document.body, { key });

        expect(callbacks[callbackName]).toHaveBeenCalledExactlyOnceWith(
          ...expected,
        );
      },
    );

    describe("メニューを開いた場合", () => {
      beforeEach(() => {
        fireEvent.pointerDown(
          screen.getByRole("button", { name: "その他の操作" }),
          { button: 0, ctrlKey: false },
        );
      });

      const menuCases = [
        ["盤面を戻す", "onRestart"],
        ["リセット", "onReplay"],
        ["別の問題", "onStartNewProblem"],
        ["問題選択", "onOpenGameHome"],
        ["パズル選択", "onBackToAppHome"],
        ["遊び方", "onOpenHowToPlay"],
      ] as const;

      test.each(menuCases)(
        "%s で対応する操作を知らせること",
        (itemName, callbackName) => {
          fireEvent.click(screen.getByRole("menuitem", { name: itemName }));

          expect(callbacks[callbackName]).toHaveBeenCalledOnce();
        },
      );
    });
  });

  describe("24以外の1枚が残った場合", () => {
    beforeEach(() => {
      renderPlay("playing", null, wrongCards);
    });

    test("戻すほかに進めないことを、待ったのまわりに示すこと", () => {
      const pad = screen
        .getByRole("button", { name: "待った" })
        .closest("[data-only-way-forward]");

      expect(pad).toBeTruthy();
    });
  });

  describe("完成演出の間の場合", () => {
    beforeEach(() => {
      renderPlay("clearing", result, solvedCards);
    });

    test("鋳型に、作った式を刻んだ金の延べ棒を見せること", () => {
      const goldBar = screen.getByRole("img", { name: "24、(2+10)×(7−5)" });

      expect(goldBar).toBeTruthy();
    });

    test("待ったのキーを受け付けないこと", () => {
      fireEvent.keyDown(document.body, { key: "Backspace" });

      expect(callbacks.onUndo).not.toHaveBeenCalled();
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", result);
    });

    test("主な成績に、遊んだ人が作った式を示すこと", () => {
      const expression = screen.getByText("作った式").nextSibling;

      expect(expression?.textContent).toBe("(2+10)×(7−5)");
    });

    test("採点内訳に、点に入らない待ったと盤面を戻した回数を示すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const items = screen
        .getAllByRole("term")
        .map((term) => `${term.textContent} ${term.nextSibling?.textContent}`);

      expect(items).toEqual(
        expect.arrayContaining(["待った 2回", "盤面を戻す 1回"]),
      );
    });
  });
});
