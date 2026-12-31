import { act, cleanup, render, screen } from "@testing-library/react";
import { createBrowserRouter, RouterProvider } from "react-router";
import { useReturnedView } from "@/app/navigation/returned-view";
import { goBackInBrowser } from "@/testing/browser-history";

function ScrolledScreen() {
  const returnedScrollTop = useReturnedView(() => 120);
  return <p>位置：{returnedScrollTop ?? "なし"}</p>;
}

let router: ReturnType<typeof createBrowserRouter>;

function openRouter(url: string) {
  window.history.replaceState(null, "", url);
  router = createBrowserRouter([
    { path: "/puzzles/nanpure", element: <ScrolledScreen /> },
    { path: "*", element: null },
  ]);
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  openRouter("/puzzles/nanpure");
});

afterEach(() => {
  cleanup();
  router.dispose();
  window.history.replaceState(null, "", "/");
});

describe("useReturnedView", () => {
  describe.each([
    "/settings",
    "/settings/random",
    "/about",
    "/home-screen",
    "/puzzles/nanpure/performance",
  ])("%s から戻った場合", (path) => {
    beforeEach(async () => {
      await act(() => router.navigate(path));
    });

    test("離れたときの値を返すこと", async () => {
      await goBackInBrowser(router);
      const view = await screen.findByText(/^位置/);

      expect(view.textContent).toBe("位置：120");
    });
  });

  describe("プレイから戻った場合", () => {
    beforeEach(async () => {
      await act(() => router.navigate("/puzzles/nanpure/play/problem-1"));
    });

    test("値を返さないこと", async () => {
      await goBackInBrowser(router);
      const view = await screen.findByText(/^位置/);

      expect(view.textContent).toBe("位置：なし");
    });
  });

  describe("設定から戻らずに同じ画面を新しく開いた場合", () => {
    beforeEach(async () => {
      await act(() => router.navigate("/settings"));
    });

    test("値を返さないこと", async () => {
      await act(() => router.navigate("/puzzles/nanpure"));
      const view = await screen.findByText(/^位置/);

      expect(view.textContent).toBe("位置：なし");
    });
  });
});
