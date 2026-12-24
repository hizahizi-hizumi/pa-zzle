import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { kotobaAteCatalogEntry } from "@/app/game-integration/kotoba-ate/kotoba-ate-catalog-entry";
import { PLAY_MENU_TRIGGER_LABEL } from "@/components/play-menu-operations";
import { KotobaAtePlayView } from "@/views/KotobaAtePlayView";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));

vi.mock("@/lib/internal-diagnostics", () => ({
  get internalDiagnosticsAvailable() {
    return internalDiagnostics.available;
  },
  buildRevision: null,
}));

vi.mock("@/games/kotoba-ate/problem/accepted-words-loader", () => ({
  loadKotobaAteAcceptedWords: async () => ({ has: () => true }),
}));

const [problemId] = kotobaAteCatalogEntry.listPoolProblemIds("1");

function readSelectedRow(): string | null {
  return screen
    .getByRole("button", { pressed: true, hidden: true })
    .getAttribute("aria-label");
}

function getKanaKey(kana: string): HTMLElement {
  return within(screen.getByRole("group", { name: "文字のキー" })).getByRole(
    "button",
    { name: new RegExp(`^${kana}($|、|。)`) },
  );
}

async function renderAt(path: string): Promise<void> {
  await act(async () => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path={kotobaAteCatalogEntry.playPath}
            element={<KotobaAtePlayView />}
          />
        </Routes>
      </MemoryRouter>,
    );
  });
}

afterEach(() => {
  cleanup();
  internalDiagnostics.available = false;
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("KotobaAtePlayView", () => {
  describe("問題集の問題 ID で開いた場合", () => {
    beforeEach(() => renderAt(`/puzzles/kotoba-ate/play/${problemId}`));

    test("行を選んで画面のキーを押すと、その文字を盤面に入れること", () => {
      fireEvent.click(screen.getByRole("button", { name: "か行" }));
      fireEvent.click(getKanaKey("か"));

      const slots = screen.getAllByRole("button", { name: /^[1-4]文字目 か$/ });

      expect(slots).toHaveLength(1);
    });
  });

  describe("行を選んでから、ほかの画面を開いて戻った場合", () => {
    beforeEach(async () => {
      await renderAt(`/puzzles/kotoba-ate/play/${problemId}`);
      fireEvent.click(screen.getByRole("button", { name: "か行" }));
      cleanup();
      await renderAt(`/puzzles/kotoba-ate/play/${problemId}`);
    });

    test("選んだ行のままにし、リセットで最初の行に戻すこと", () => {
      const restored = readSelectedRow();
      fireEvent.pointerDown(
        screen.getByRole("button", { name: PLAY_MENU_TRIGGER_LABEL }),
        { button: 0, ctrlKey: false },
      );
      fireEvent.click(screen.getByRole("menuitem", { name: "リセット" }));

      const reset = readSelectedRow();

      expect(restored).toBe("か行");
      expect(reset).toBe("あ行");
    });
  });

  describe("文字を入れてから、ほかの画面を開いて戻った場合", () => {
    beforeEach(async () => {
      await renderAt(`/puzzles/kotoba-ate/play/${problemId}`);
      fireEvent.click(getKanaKey("あ"));
      cleanup();
    });

    test("打ちかけの文字を残すこと", async () => {
      await renderAt(`/puzzles/kotoba-ate/play/${problemId}`);
      const slots = screen.getAllByRole("button", { name: /^[1-4]文字目 あ$/ });

      expect(slots).toHaveLength(1);
    });
  });

  describe("存在しない問題 ID で開いた場合", () => {
    beforeEach(() => renderAt("/puzzles/kotoba-ate/play/invalid"));

    test("別の問題にすり替えず、開けないことを知らせること", () => {
      const notice = screen.getByText("この問題は現在遊べません");

      expect(notice).toBeTruthy();
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(async () => {
      internalDiagnostics.available = true;
      await renderAt(`/puzzles/kotoba-ate/play/${problemId}`);
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から、出題中の問題を確かめられること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = within(screen.getByRole("dialog", { name: "検証情報" }));

      expect(dialog.getByText("レベル 1")).toBeTruthy();
    });
  });
});
