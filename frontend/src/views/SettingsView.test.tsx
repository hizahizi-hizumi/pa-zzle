import { routes } from "@generouted/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { gameCatalog } from "@/app/game-integration/game-catalog";
import { GameCatalogProvider } from "@/features/settings/GameCatalogContext";

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <GameCatalogProvider games={gameCatalog}>
      <RouterProvider router={router} />
    </GameCatalogProvider>,
  );
}

beforeEach(() => {
  window.scrollTo = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("SettingsView", () => {
  describe("ゲームを指定せずに開いた場合", () => {
    beforeEach(() => {
      renderAt("/settings");
    });

    test.each(["パズルの並び順", "サウンド", "このアプリについて"])(
      "%s を押すと、その画面へ移ること",
      async (title) => {
        fireEvent.click(
          screen.getByRole("button", { name: new RegExp(`^${title}`) }),
        );
        const heading = await screen.findByRole("heading", { name: title });

        expect(heading).toBeTruthy();
      },
    );

    test("ランダム出題を押すと、全パズルを適用先にして開くこと", async () => {
      fireEvent.click(screen.getByRole("button", { name: /^ランダム出題/ }));
      const scope = await screen.findByLabelText<HTMLSelectElement>("適用先");

      expect(scope.value).toBe("global");
    });
  });

  describe("ゲームを指定して開いた場合", () => {
    beforeEach(() => {
      renderAt("/settings?game=nanpure");
    });

    test("ランダム出題を押すと、そのゲームを適用先にして開くこと", async () => {
      fireEvent.click(screen.getByRole("button", { name: /^ランダム出題/ }));
      const scope = await screen.findByLabelText<HTMLSelectElement>("適用先");

      expect(scope.value).toBe("nanpure");
    });
  });
});
