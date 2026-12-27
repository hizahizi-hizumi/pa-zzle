import { routes } from "@generouted/react-router";
import { act, cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { appendPlayRecord } from "@/features/records/storage";
import {
  announcePlayHistoryImport,
  publishImportedPlayHistory,
} from "@/features/records/sync/play-history-import";
import type { DifficultyLevel } from "@/games/difficulty";
import { createNanpurePlayRecord } from "@/games/nanpure/play-record";
import { listNanpurePoolProblemIds } from "@/games/nanpure/problem/problem-pool";
import { selectNanpureProblemById } from "@/games/nanpure/problem-selection";

function saveRecord(difficulty: DifficultyLevel, startedAt: number) {
  const problem = selectNanpureProblemById(
    difficulty,
    listNanpurePoolProblemIds(difficulty)[0] ?? "",
  );
  if (!problem) {
    throw new Error(`No level ${difficulty} Nanpure problem`);
  }
  appendPlayRecord(
    createNanpurePlayRecord({
      difficulty,
      problemIdentity: problem.identity,
      startedAt,
      completedAt: startedAt + 90_000,
      result: {
        elapsedMs: 90_000,
        mistakeCount: 0,
        undoCount: 0,
        restartCount: 0,
      },
    }),
  );
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  saveRecord("3", 1_000);
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("GamePerformanceView", () => {
  describe("クリアしたレベルを指定して開いた場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/nanpure/performance?level=3");
    });

    test("そのレベルの自己ベストと推移を示すこと", () => {
      const trend = screen.getByRole("combobox", { name: "推移する指標" });

      expect(screen.getByText("ナンプレ レベル 3")).toBeTruthy();
      expect(screen.queryByText("まだクリアしていません")).toBeNull();
      expect(trend).toBeTruthy();
    });

    test("戻る先を、見ていたレベルのゲームのホームにすること", () => {
      const back = screen.getByRole("link", { name: "戻る" });

      expect(back.getAttribute("href")).toBe("/puzzles/nanpure?level=3");
    });
  });

  describe("レベルを指定せずに見ている間に、別のレベルの記録が届いた場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/nanpure/performance");
    });

    test("開いたときのレベルのままにすること", async () => {
      await act(async () => {
        saveRecord("5", 200_000);
        announcePlayHistoryImport();
        await publishImportedPlayHistory(window.localStorage);
      });
      const subject = screen.getByText(/^ナンプレ レベル/);

      expect(subject.textContent).toBe("ナンプレ レベル 3");
    });
  });

  describe("クリアしていないレベルを指定して開いた場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/nanpure/performance?level=2");
    });

    test("ほかのレベルの記録を混ぜないこと", () => {
      const empty = screen.getByText("まだクリアしていません");

      expect(empty).toBeTruthy();
    });
  });

  describe.each([
    ["レベルを指定せずに開いた場合", "/puzzles/nanpure/performance"],
    ["無いレベルを指定して開いた場合", "/puzzles/nanpure/performance?level=9"],
  ])("%s", (_, path) => {
    beforeEach(() => {
      renderAt(path);
    });

    test("最後に遊んだレベルの成績を示すこと", () => {
      const subject = screen.getByText(/^ナンプレ レベル/);

      expect(subject.textContent).toBe("ナンプレ レベル 3");
    });
  });
});
