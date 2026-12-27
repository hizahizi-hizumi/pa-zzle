import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import { PlayableSolitaire } from "@/app/game-integration/solitaire/PlayableSolitaire";
import { solitaireCatalogEntry } from "@/app/game-integration/solitaire/solitaire-catalog-entry";
import { SOLITAIRE_DISPLAY_NAME } from "@/games/solitaire/display-name";
import { selectSolitaireProblemById } from "@/games/solitaire/problem-selection";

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

const [level1ProblemId] = solitaireCatalogEntry.listPoolProblemIds("1");
const level1Problem = selectSolitaireProblemById("1", level1ProblemId!)!;

function renderPlay(): void {
  renderPlayable(PlayableSolitaire, "solitaire", {
    difficulty: "1",
    problemId: level1ProblemId!,
  });
}

describe("PlayableSolitaire", () => {
  describe("問題集の問題IDで開いた場合", () => {
    beforeEach(() => {
      renderPlay();
    });

    test("ゲーム名の見出しと、配った7列の盤面を表示すること", () => {
      const heading = screen.getByRole("heading", {
        name: SOLITAIRE_DISPLAY_NAME,
      });
      const columns = screen.getAllByRole("button", { name: /^列\d、/ });

      expect(heading).toBeTruthy();
      expect(columns).toHaveLength(7);
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay();
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から、出題中の問題の seed を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = within(screen.getByRole("dialog", { name: "検証情報" }));

      expect(dialog.getByText("レベル 1")).toBeTruthy();
      expect(dialog.getByText(level1Problem.identity.seed)).toBeTruthy();
    });
  });
});
