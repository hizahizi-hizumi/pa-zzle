import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";

import { lightUpCatalogEntry } from "@/app/game-integration/light-up/light-up-catalog-entry";
import { readPlayRecords } from "@/features/records/storage";
import { testPlayUrl } from "@/testing/play-url";
import { LightUpPlayView } from "@/views/LightUpPlayView";
import { PlayResultView } from "@/views/PlayResultView";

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
  window.sessionStorage.clear();
});

function renderAt(path: string): void {
  render(
    <MemoryRouter initialEntries={[testPlayUrl(lightUpCatalogEntry, path)]}>
      <Routes>
        <Route
          path="/puzzles/light-up/play/:problemId"
          element={<LightUpPlayView />}
        />
        <Route path="/puzzles/light-up" element={<p>ゲームのホーム画面</p>} />
        <Route
          path="/puzzles/:game/result/:recordId"
          element={<PlayResultView />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

// マスは押しても同じ DOM ノードのまま残るので、一連の操作の間は一度引いた盤面のマスを押し続ける。
function boardCells(): HTMLElement[] {
  return within(screen.getByRole("group", { name: "美術館盤面" })).getAllByRole(
    "button",
  );
}

function pressCells(cells: HTMLElement[], cellIndices: readonly number[]) {
  for (const cellIndex of cellIndices) {
    fireEvent.click(cells[cellIndex] as HTMLElement);
  }
}

/** L1 の問題集の先頭の問題（6×6）の答えの電球。 */
const solvingCells = [4, 11, 13, 21, 24, 31] as const;

describe("LightUpPlayView", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/light-up/play/5");
    });

    test("10×10 の盤面を持つプレイ画面を表示すること", () => {
      const cells = boardCells();

      expect(cells).toHaveLength(100);
    });

    test("戻るボタンでゲームのホーム画面へ移ること", () => {
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));

      expect(screen.getByText("ゲームのホーム画面")).toBeTruthy();
    });
  });

  describe("レベル 1 の問題を、電球を1つ外してから解いた場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/light-up/play/1");
      const cells = boardCells();
      // 答えに無い所へ電球を置き、ほかのマスを押した後で戻って印にする。
      pressCells(cells, [5, solvingCells[0], 5]);
      pressCells(cells, solvingCells.slice(1));
    });

    test("結果画面で外した電球と待ったの回数を示すこと", () => {
      const heading = screen.getByRole("heading", { name: "プレイ結果" });
      const definitions = screen
        .getAllByRole("definition")
        .map((definition) => definition.textContent);

      expect(heading).toBeTruthy();
      // 時間・基準時間との差に続く、外した電球と待ったの回数。
      expect(definitions).toEqual([
        expect.any(String),
        expect.any(String),
        "1個",
        "0回",
      ]);
    });

    test("遊んだ問題とプレイの事実を記録へ保存すること", () => {
      const records = readPlayRecords();

      expect(records).toHaveLength(1);
      expect(records[0]).toMatchObject({
        gameId: "light-up",
        payload: {
          difficulty: "1",
          performance: { removedBulbCount: 1, restartCount: 0, undoCount: 0 },
        },
      });
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt("/puzzles/light-up/play/2");
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("レベル 2")).toBeTruthy();
      expect(within(dialog).getByText(/^7×7 \//)).toBeTruthy();
    });
  });

  describe("未定義の難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/light-up/play/9");
    });

    test("選べない問題であることを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は現在遊べません");
      const backLink = screen.getByRole("link", { name: "問題選択へ戻る" });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/light-up");
    });
  });
});
