import { routes } from "@generouted/react-router";
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { gameCatalog } from "@/app/game-integration/game-catalog";
import { GameCatalogProvider } from "@/features/settings/GameCatalogContext";
import { _private } from "@/features/settings/home-screen-guide";
import { HomeScreenGuideView } from "@/views/HomeScreenGuideView";

function renderGuide() {
  const router = createMemoryRouter(routes, {
    initialEntries: ["/home-screen"],
  });
  render(
    <GameCatalogProvider games={gameCatalog}>
      <RouterProvider router={router} />
    </GameCatalogProvider>,
  );
}

beforeEach(() => {
  window.scrollTo = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
  _private.resetCache();
});

describe("HomeScreenGuideView", () => {
  describe("iPhone のブラウザで開いた場合", () => {
    beforeEach(() => {
      vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)",
      );
      renderGuide();
    });

    test("ホーム画面に追加する手順を出すこと", async () => {
      const step = await screen.findByText("「ホーム画面に追加」を選ぶ");

      expect(step).toBeTruthy();
    });
  });

  describe("手順を出さない端末で開いた場合", () => {
    beforeEach(() => {
      const router = createMemoryRouter(
        [
          { path: "/", element: <p>ホーム</p> },
          { path: "/home-screen", element: <HomeScreenGuideView /> },
        ],
        { initialEntries: ["/home-screen"] },
      );
      render(<RouterProvider router={router} />);
    });

    test("ホームへ移ること", async () => {
      const home = await screen.findByText("ホーム");

      expect(home).toBeTruthy();
    });
  });
});
