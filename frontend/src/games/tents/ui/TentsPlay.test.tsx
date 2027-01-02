import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import type { GameProgress } from "@/games/play";
import {
  createTentsResult,
  type TentsResult,
} from "@/games/tents/play/use-tents-play";
import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";
import type { TentsInputMode } from "@/games/tents/puzzle/transitions";
import { createTentsBoardView } from "@/games/tents/session/session";
import { TentsPlay } from "@/games/tents/ui/TentsPlay";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const { board, solution } = parseTentsSolvedLayout(["TA.", "...", "AT."]);
const boardView = createTentsBoardView(board, solution);

const result = createTentsResult(
  {
    elapsedMs: 120_000,
    removedTentCount: 1,
    alreadyPitchedRemovedTentCount: 0,
    restartCount: 1,
    undoCount: 2,
    inputCount: 14,
  },
  {
    treeCount: 9,
    basicRoundCount: 5,
    stallCount: 1,
    combiningStallCount: 0,
  },
);

afterEach(cleanup);

function getLastPlayedSound(): string | undefined {
  return (vi.mocked(playSound).mock.lastCall?.[0] as SoundEffect | undefined)
    ?.url;
}

function isBoardCompleted(): boolean {
  return screen
    .getByRole("group", { name: "テントと木盤面" })
    .hasAttribute("data-completed");
}

describe("TentsPlay", () => {
  const callbacks = {
    onToggleGrassInput: vi.fn(),
    onPressCell: vi.fn(),
    onPlaceCell: vi.fn(),
    onSweepGrass: vi.fn(),
    onSweepEnd: vi.fn(),
    onSweepCancel: vi.fn(),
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

  function createPlayElement(
    progress: GameProgress,
    playResult: TentsResult | null = null,
    inputMode: TentsInputMode = "tent",
  ) {
    return (
      <TentsPlay
        difficulty="1"
        board={boardView}
        operation={null}
        inputMode={inputMode}
        progress={progress}
        removedTentCount={3}
        canUndo
        canRestart
        elapsedMs={65_000}
        result={playResult}
        recordFeedback={{ kind: "none" }}
        {...callbacks}
      />
    );
  }

  function renderPlay(
    progress: GameProgress,
    playResult: TentsResult | null = null,
    inputMode: TentsInputMode = "tent",
  ) {
    // 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。
    return render(createPlayElement(progress, playResult, inputMode), {
      wrapper: MemoryRouter,
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay("playing");
    });

    test("表示名と、外したテントの数と経過時間を見出しに表示すること", () => {
      const header = screen.getByRole("heading", { name: "テントと木" })
        .parentElement as HTMLElement;

      expect(within(header).getByText("外したテント")).toBeTruthy();
      expect(within(header).getByText("3")).toBeTruthy();
      expect(within(header).getByText("01:05")).toBeTruthy();
    });

    test("盤面を完成した姿にしないこと", () => {
      const completed = isBoardCompleted();

      expect(completed).toBe(false);
    });

    test("空き地を押したことを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: /^2行1列/ }));

      expect(callbacks.onPressCell).toHaveBeenCalledWith(3, "primary");
    });

    test("木を押すと、枝葉の音を鳴らすこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /^1行1列/ }));

      expect(getLastPlayedSound()).toContain("tree-rustled");
    });

    test("待ったボタンで待ったを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
    });

    test("張らない印を付ける切り替えをオフで見せ、押すと切り替えを通知すること", () => {
      const toggle = screen.getByRole("button", { name: "張らない印を付ける" });
      fireEvent.click(toggle);

      const pressed = toggle.getAttribute("aria-pressed");

      expect(pressed).toBe("false");
      expect(callbacks.onToggleGrassInput).toHaveBeenCalledOnce();
    });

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
        "%s で対応する操作を通知すること",
        (itemName, callbackName) => {
          fireEvent.click(screen.getByRole("menuitem", { name: itemName }));

          expect(callbacks[callbackName]).toHaveBeenCalledOnce();
        },
      );
    });
  });

  describe("張らない印を付ける切り替えがオンの場合", () => {
    beforeEach(() => {
      renderPlay("playing", null, "grass");
    });

    test("オンの姿で見せること", () => {
      const toggle = screen.getByRole("button", { name: "張らない印を付ける" });

      const pressed = toggle.getAttribute("aria-pressed");

      expect(pressed).toBe("true");
    });
  });

  describe("完成演出の間の場合", () => {
    beforeEach(() => {
      renderPlay("clearing", result);
    });

    test("盤面を完成した姿にすること", () => {
      const completed = isBoardCompleted();

      expect(completed).toBe(true);
    });

    test("盤面のタップを通知しないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: /^2行1列/ }));

      expect(callbacks.onPressCell).not.toHaveBeenCalled();
    });

    test("張らない印を付ける切り替えを押せなくすること", () => {
      const toggle = screen.getByRole<HTMLButtonElement>("button", {
        name: "張らない印を付ける",
      });

      const { disabled } = toggle;

      expect(disabled).toBe(true);
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", result);
    });

    test("結果画面で外したテントを主な成績に示すこと", () => {
      const definitions = screen
        .getAllByRole("definition")
        .map((definition) => definition.textContent);

      expect(definitions.slice(2)).toEqual(["1個"]);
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
