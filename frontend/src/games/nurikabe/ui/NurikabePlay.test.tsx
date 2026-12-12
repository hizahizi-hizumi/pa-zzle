import {
  cleanup,
  fireEvent,
  render as renderWithoutRouter,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";

import type { NurikabeResult } from "@/games/nurikabe/play/use-nurikabe-play";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { NurikabePlay } from "@/games/nurikabe/ui/NurikabePlay";
import type { GameProgress } from "@/games/play";

/** 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。 */
function render(ui: ReactElement) {
  return renderWithoutRouter(ui, { wrapper: MemoryRouter });
}

const cells: NurikabeCellView[] = [
  { cell: "island", clue: 2, violating: false, settled: false },
  { cell: "blank", clue: null, violating: false, settled: false },
  { cell: "sea", clue: null, violating: false, settled: false },
  { cell: "island", clue: null, violating: false, settled: false },
];

/** 基準時間 01:55（15秒 + 34マス × 2秒 + 10局面 × 2秒 + 2局面 × 6秒）の問題を 02:10 で、消した海2マス・盤面を戻す1回・待った3回で解いた結果。 */
const result: NurikabeResult = {
  elapsedMs: 130_000,
  seaErasureCount: 2,
  restartCount: 1,
  undoCount: 3,
  strokeCount: 50,
  workload: { seaCellCount: 34, roundCount: 10, hardRoundCount: 2 },
  speedRule: { fullScoreMs: 115_000, zeroScoreMs: 230_000 },
  timeDeltaMs: 15_000,
  score: { total: 85, breakdown: { accuracy: 50, speed: 35 } },
};

afterEach(() => {
  cleanup();
});

describe("NurikabePlay", () => {
  const callbacks = {
    onStartStroke: vi.fn(),
    onExtendStroke: vi.fn(),
    onEndStroke: vi.fn(),
    onUndo: vi.fn(),
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
    onStartNewProblem: vi.fn(),
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
  };

  function renderPlay(
    progress: GameProgress,
    {
      playResult = null,
      canUndo = true,
      onOpenDiagnostics,
    }: {
      playResult?: NurikabeResult | null;
      canUndo?: boolean;
      onOpenDiagnostics?: () => void;
    } = {},
  ) {
    render(
      <NurikabePlay
        difficulty="2"
        width={2}
        height={2}
        cells={cells}
        seaErasureCount={3}
        progress={progress}
        operation={null}
        canUndo={canUndo}
        canRestart
        elapsedMs={65_000}
        result={playResult}
        recordFeedback={{ kind: "none" }}
        {...callbacks}
        onOpenDiagnostics={onOpenDiagnostics}
      />,
    );
  }

  function openMenu() {
    fireEvent.pointerDown(
      screen.getByRole("button", { name: "その他の操作" }),
      { button: 0, ctrlKey: false },
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay("playing");
    });

    test("表示名と消した海のマスの数と経過時間を表示すること", () => {
      const heading = screen.getByRole("heading", { name: "ぬりかべ" });
      const header = heading.parentElement as HTMLElement;

      expect(within(header).getByText("消した海")).toBeTruthy();
      expect(within(header).getByText("3")).toBeTruthy();
      expect(within(header).getByText("01:05")).toBeTruthy();
    });

    test("遊び方を自動では開かないこと", () => {
      const dialog = screen.queryByRole("dialog", {
        name: "ぬりかべの遊び方",
      });

      expect(dialog).toBeNull();
    });

    test("待ったボタンで待ったを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
    });

    test("戻るボタンでゲームのホームへの移動を通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));

      expect(callbacks.onOpenGameHome).toHaveBeenCalledOnce();
      expect(callbacks.onBackToAppHome).not.toHaveBeenCalled();
    });

    describe("メニューを開いた場合", () => {
      const menuCases = [
        ["盤面を戻す", "onRestart"],
        ["リセット", "onReplay"],
        ["別の問題", "onStartNewProblem"],
        ["問題選択", "onOpenGameHome"],
        ["パズル選択", "onBackToAppHome"],
      ] as const;

      beforeEach(() => {
        openMenu();
      });

      test.each(menuCases)(
        "%s で対応する操作を通知すること",
        (itemName, callbackName) => {
          fireEvent.click(screen.getByRole("menuitem", { name: itemName }));

          expect(callbacks[callbackName]).toHaveBeenCalledOnce();
        },
      );

      test("遊び方を選ぶと遊び方を開くこと", () => {
        fireEvent.click(screen.getByRole("menuitem", { name: "遊び方" }));

        const dialog = screen.getByRole("dialog", {
          name: "ぬりかべの遊び方",
        });

        expect(dialog).toBeTruthy();
      });

      test("検証情報のつなぎ先を渡していないので、検証情報を出さないこと", () => {
        const item = screen.queryByRole("menuitem", { name: "検証情報" });

        expect(item).toBeNull();
      });
    });
  });

  describe("検証情報のつなぎ先を渡した場合", () => {
    const onOpenDiagnostics = vi.fn();

    beforeEach(() => {
      renderPlay("playing", { onOpenDiagnostics });
      openMenu();
    });

    test("メニューの検証情報で検証情報を開く操作を通知すること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      expect(onOpenDiagnostics).toHaveBeenCalledOnce();
    });
  });

  describe("待ったで戻せる操作がない場合", () => {
    beforeEach(() => {
      renderPlay("playing", { canUndo: false });
    });

    test("待ったボタンを押せないこと", () => {
      const button = screen.getByRole("button", { name: "待った" });

      expect((button as HTMLButtonElement).disabled).toBe(true);
    });
  });

  describe("完成演出中の場合", () => {
    beforeEach(() => {
      renderPlay("clearing", { playResult: result, canUndo: false });
    });

    test("盤面のマスを操作できないこと", () => {
      const disabled = within(
        screen.getByRole("group", { name: "ぬりかべ盤面 2行2列" }),
      )
        .getAllByRole("button")
        .every((cell) => (cell as HTMLButtonElement).disabled);

      expect(disabled).toBe(true);
    });

    test("結果画面をまだ出さないこと", () => {
      const resultScreen = screen.queryByRole("region", { name: "プレイ結果" });

      expect(resultScreen).toBeNull();
    });
  });

  describe("完成演出が終わった場合", () => {
    const actionCases = [
      ["次の問題", "onStartNewProblem"],
      ["もう一度", "onReplay"],
      ["問題選択", "onOpenGameHome"],
    ] as const;

    beforeEach(() => {
      renderPlay("result", { playResult: result });
    });

    test("時間と基準時間との差・消した海を主な成績として表示すること", () => {
      const terms = screen.getAllByRole("term").map((term) => term.textContent);
      const definitions = screen
        .getAllByRole("definition")
        .map((definition) => definition.textContent);

      expect(terms).toEqual(["時間", "消した海"]);
      expect(definitions).toEqual(["02:10", "基準差 +00:15", "2マス"]);
    });

    test("盤面を表示しないこと", () => {
      const board = screen.queryByRole("group", {
        name: "ぬりかべ盤面 2行2列",
      });

      expect(board).toBeNull();
    });

    test.each(actionCases)(
      "%s ボタンで対応する操作を通知すること",
      (buttonName, callbackName) => {
        fireEvent.click(screen.getByRole("button", { name: buttonName }));

        expect(callbacks[callbackName]).toHaveBeenCalledOnce();
      },
    );

    describe("スコアの内訳を開いた場合", () => {
      const detailLabels = [
        "正確さ",
        "速さ",
        "待った",
        "盤面を戻す",
        "基準時間",
        "塗る海",
        "決まるマスを探す局面",
        "盤を広く読む局面",
      ];
      const detailValues = [
        "50 / 60",
        "35 / 40",
        "3回",
        "1回",
        "01:55",
        "34マス",
        "10回",
        "2回",
      ];

      beforeEach(() => {
        fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));
      });

      test("観点ごとの点数と待った・盤面を戻す回数と、基準時間とその元の作業の量を内訳に表示すること", () => {
        const terms = screen
          .getAllByRole("term")
          .map((term) => term.textContent);
        const definitions = screen
          .getAllByRole("definition")
          .map((definition) => definition.textContent);

        expect(terms).toEqual(expect.arrayContaining(detailLabels));
        expect(definitions).toEqual(expect.arrayContaining(detailValues));
      });
    });
  });

  describe("結果画面で検証情報のつなぎ先を渡した場合", () => {
    const onOpenDiagnostics = vi.fn();

    beforeEach(() => {
      renderPlay("result", { playResult: result, onOpenDiagnostics });
    });

    test("検証情報ボタンで検証情報を開く操作を通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "検証情報" }));

      expect(onOpenDiagnostics).toHaveBeenCalledOnce();
    });
  });
});
