import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import {
  _private,
  PlayableMagicSquare,
} from "@/app/game-integration/magic-square/PlayableMagicSquare";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import { createMagicSquareResult } from "@/games/magic-square/play/use-magic-square-play";
import { listMagicSquarePoolProblemIds } from "@/games/magic-square/problem/problem-pool";
import { selectMagicSquareProblemForDifficulty } from "@/games/magic-square/problem-selection";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));

vi.mock("@/lib/internal-diagnostics", () => ({
  get internalDiagnosticsAvailable() {
    return internalDiagnostics.available;
  },
  buildRevision: null,
}));

afterEach(() => {
  cleanup();
  internalDiagnostics.available = false;
  window.localStorage.clear();
});

const [levelOneProblemId] = listMagicSquarePoolProblemIds("1");

function renderPlay(): void {
  renderPlayable(PlayableMagicSquare, "magic-square", {
    difficulty: "1",
    problemId: levelOneProblemId!,
  });
}

describe("PlayableMagicSquare", () => {
  describe("問題集にある問題IDで開いた場合", () => {
    beforeEach(() => {
      renderPlay();
    });

    test("4×4 の盤面と 1〜16 の数の欄を持つプレイ画面を表示すること", () => {
      const cells = within(
        screen.getByRole("group", { name: "魔方陣の盤面" }),
      ).getAllByRole("button");
      const values = within(
        screen.getByRole("group", { name: "盤面の下に並んだ数" }),
      )
        .getAllByRole("button")
        .filter((button) => /^\d+$/.test(button.textContent ?? ""));

      expect([cells.length, values.length]).toEqual([16, 16]);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay();
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("4×4")).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const { identity, workload } = selectMagicSquareProblemForDifficulty(
    "3",
    "playable-magic-square",
  );
  const completed = {
    difficulty: "3",
    problemIdentity: identity,
    startedAt: 1_000,
    completedAt: 121_000,
    result: createMagicSquareResult(
      {
        elapsedMs: 120_000,
        correctionCount: 1,
        undoCount: 2,
        restartCount: 0,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
