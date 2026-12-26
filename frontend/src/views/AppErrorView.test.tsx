import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { hasSavedPlay, savePlayState } from "@/games/play-state-persistence";
import { AppErrorView } from "@/views/AppErrorView";

const errorMessage = "Cannot read properties of undefined";
const discardButton = { name: "途中のプレイを捨ててやり直す" };

function BrokenScreen(): never {
  throw new Error(errorMessage);
}

function renderBrokenScreenAt(path: string): void {
  const router = createMemoryRouter(
    [
      { path: "/", element: <p>ホーム画面</p> },
      {
        path: "*",
        element: <BrokenScreen />,
        errorElement: <AppErrorView />,
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

describe("AppErrorView", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  describe("途中のプレイが無い画面で例外が出た場合", () => {
    beforeEach(() => {
      renderBrokenScreenAt("/records");
    });

    test("例外の文を見せず、表示できなかったことと再読み込みを出すこと", () => {
      const message = screen.getByText("画面を表示できませんでした");
      const reload = screen.getByRole("button", { name: "再読み込み" });
      const detail = screen.queryByText(errorMessage, { exact: false });
      const discard = screen.queryByRole("button", discardButton);

      expect(message).toBeTruthy();
      expect(reload).toBeTruthy();
      expect(detail).toBeNull();
      expect(discard).toBeNull();
    });

    test("パズル選択へ戻るを押すと、ホームを出すこと", async () => {
      fireEvent.click(screen.getByRole("link", { name: "パズル選択へ戻る" }));
      const home = await screen.findByText("ホーム画面");

      expect(home).toBeTruthy();
    });
  });

  describe("途中のプレイを保存している場合", () => {
    beforeEach(() => {
      savePlayState("nanpure", "saved-problem", {
        problemIdentity: { seed: "saved" },
        progress: "playing",
        session: {
          status: "playing",
          problem: {},
          puzzleState: [],
          startedAt: 1_000,
          clearedAt: null,
        },
      });
    });

    describe("その問題の画面で例外が出た場合", () => {
      beforeEach(() => {
        renderBrokenScreenAt("/puzzles/nanpure/play/saved-problem");
      });

      test("途中のプレイを捨ててやり直すを押すと、保存を消すこと", () => {
        fireEvent.click(screen.getByRole("button", discardButton));
        const saved = hasSavedPlay("nanpure", "saved-problem");

        expect(saved).toBe(false);
      });
    });

    describe("別の問題の画面で例外が出た場合", () => {
      beforeEach(() => {
        renderBrokenScreenAt("/puzzles/nanpure/play/other-problem");
      });

      test("途中のプレイを捨てる操作を出さないこと", () => {
        const discard = screen.queryByRole("button", discardButton);

        expect(discard).toBeNull();
      });
    });
  });
});
