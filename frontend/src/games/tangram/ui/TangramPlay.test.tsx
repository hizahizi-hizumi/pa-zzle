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
  createTangramResult,
  type TangramResult,
} from "@/games/tangram/play/use-tangram-play";
import {
  listTangramPoolEntries,
  toTangramPooledProblem,
} from "@/games/tangram/problem/problem-pool";
import { createInitialTangramState } from "@/games/tangram/puzzle/board";
import { TangramPlay } from "@/games/tangram/ui/TangramPlay";

const { problem, workload } = toTangramPooledProblem(
  listTangramPoolEntries("1")[0]!,
);
const result = createTangramResult(
  { elapsedMs: 120_000, placeCount: 7, returnCount: 2, restartCount: 1 },
  workload,
);

afterEach(cleanup);

describe("TangramPlay", () => {
  const callbacks = {
    onTapPiece: vi.fn(),
    onFlipPiece: vi.fn(),
    onDropPiece: vi.fn(),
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
    playResult: TangramResult | null = null,
  ) {
    render(
      <TangramPlay
        difficulty="1"
        problem={problem}
        puzzleState={createInitialTangramState(problem)}
        operation={null}
        progress={progress}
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

  function getFirstPiece() {
    return within(
      screen.getByRole("group", { name: "タングラム盤面" }),
    ).getByRole("button", { name: /^大きい三角形1 / });
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay("playing");
    });

    test("表示名と経過時間を見出しに表示すること", () => {
      const header = screen.getByRole("heading", { name: "タングラム" })
        .parentElement as HTMLElement;

      expect(within(header).getByText("01:05")).toBeTruthy();
    });

    test("盤面のピースを押すと、押したピースを知らせること", () => {
      fireEvent.click(getFirstPiece());

      expect(callbacks.onTapPiece).toHaveBeenCalledExactlyOnceWith(0);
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

  describe("完成演出の間の場合", () => {
    beforeEach(() => {
      renderPlay("clearing", result);
    });

    test("盤面のピースを押しても知らせないこと", () => {
      fireEvent.click(getFirstPiece());

      expect(callbacks.onTapPiece).not.toHaveBeenCalled();
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", result);
    });

    test("採点内訳に、点に入らない盤面を戻した回数を示すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const items = screen
        .getAllByRole("term")
        .map((term) => `${term.textContent} ${term.nextSibling?.textContent}`);

      expect(items).toContain("盤面を戻す 1回");
    });
  });
});
