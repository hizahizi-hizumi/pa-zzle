import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { nurikabeCatalogEntry } from "@/app/game-integration/nurikabe/nurikabe-catalog-entry";
import { NURIKABE_DISPLAY_NAME } from "@/games/nurikabe/display-name";
import { selectNurikabeProblemForDifficulty } from "@/games/nurikabe/problem-selection";
import { testPlayUrl } from "@/testing/play-url";
import { NurikabePlayView } from "@/views/NurikabePlayView";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));
const problemSeed = "nurikabe-play-view";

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

function renderAt(path: string): void {
  render(
    <MemoryRouter
      initialEntries={[
        testPlayUrl(nurikabeCatalogEntry, path, (difficulty) =>
          createProblemId(
            selectNurikabeProblemForDifficulty(difficulty, problemSeed)
              .identity,
          ),
        ),
      ]}
    >
      <Routes>
        <Route
          path="/puzzles/nurikabe/play/:problemId"
          element={<NurikabePlayView />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("NurikabePlayView", () => {
  describe("定義済みの難易度の場合", () => {
    const { problem } = selectNurikabeProblemForDifficulty("1", problemSeed);

    beforeEach(() => {
      renderAt("/puzzles/nurikabe/play/1");
    });

    test("その難易度の問題の盤面を持つプレイ画面を表示すること", () => {
      const cells = within(
        screen.getByRole("group", {
          name: `${NURIKABE_DISPLAY_NAME}盤面 ${problem.height}行${problem.width}列`,
        }),
      ).getAllByRole("button");

      expect(cells).toHaveLength(problem.width * problem.height);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    const { identity } = selectNurikabeProblemForDifficulty("2", problemSeed);

    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt("/puzzles/nurikabe/play/2");
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("レベル 2")).toBeTruthy();
      expect(within(dialog).getByText(identity.seed)).toBeTruthy();
    });
  });

  describe("未定義の難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/nurikabe/play/9");
    });

    test("選べない難易度であることを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は遊べません");
      const backLink = screen.getByRole("link", {
        name: "問題選択へ戻る",
      });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/nurikabe");
    });
  });
});
