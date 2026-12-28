import { routes } from "@generouted/react-router";
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { takuzuCatalogEntry } from "@/app/game-integration/takuzu/takuzu-catalog-entry";
import { waterSortCatalogEntry } from "@/app/game-integration/water-sort/water-sort-catalog-entry";
import { appTour } from "@/features/app-tour/app-tour";

vi.mock("@/lib/internal-diagnostics", () => ({
  internalDiagnosticsAvailable: false,
  buildRevision: null,
}));
vi.mock("@/lib/feature-flags", () => ({
  isFeatureEnabled: (flag: string) => flag !== "/puzzles/takuzu",
  isFeatureUnreleased: () => false,
}));

vi.mock("@/views/GameHowToView", () => ({
  GameHowToView(): never {
    throw new Error("broken screen");
  },
}));

type AppRouter = ReturnType<typeof createMemoryRouter>;

// jsdom はレイアウトを計算しないため、見つからない画面の盤面を描ける寸法を返させる。
const area = { width: 390, height: 796 };
const notFoundHeading = "ページが見つかりません";
const viewportClassName = "h-[calc(100dvh-2.5rem-env(safe-area-inset-top))]";
const containedClassName = "max-w-5xl";

let router: AppRouter;

function renderAppAt(path: string): void {
  router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  // 案内を終えた人に見せる画面を確かめる。
  appTour.close();
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(
    area.width,
  );
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(
    area.height,
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});

describe("AppPage", () => {
  describe("ページを持たないディレクトリのルートで終わるURLの場合", () => {
    beforeEach(() => {
      renderAppAt("/puzzles/water-sort/play");
    });

    test("見つからない画面を出すこと", () => {
      const heading = screen.getByRole("heading", { name: notFoundHeading });

      expect(heading).toBeTruthy();
    });
  });

  describe("どのルートにも一致しないURLの場合", () => {
    beforeEach(() => {
      renderAppAt("/missing/page");
    });

    test("見つからない画面を出すこと", () => {
      const heading = screen.getByRole("heading", { name: notFoundHeading });

      expect(heading).toBeTruthy();
    });
  });

  describe.each([
    ["ホーム", "/puzzles/unknown-game"],
    ["プレイ画面", "/puzzles/unknown-game/play/problem-1"],
  ])("無いゲームの%sのURLの場合", (_, path) => {
    beforeEach(() => {
      renderAppAt(path);
    });

    test("見つからない画面を出すこと", () => {
      const heading = screen.getByRole("heading", { name: notFoundHeading });

      expect(heading).toBeTruthy();
    });
  });

  describe.each([
    ["ホーム", takuzuCatalogEntry.homePath],
    [
      "プレイ画面",
      `/puzzles/takuzu/play/${takuzuCatalogEntry.listPoolProblemIds("1")[0]}`,
    ],
    ["遊び方", "/puzzles/takuzu/how-to"],
    ["チュートリアル", "/puzzles/takuzu/tutorial"],
    ["結果", "/puzzles/takuzu/result/record-1"],
  ])("隠しているゲームの%sのURLの場合", (_, path) => {
    beforeEach(() => {
      renderAppAt(path);
    });

    test("見つからない画面を出すこと", () => {
      const heading = screen.getByRole("heading", { name: notFoundHeading });

      expect(heading).toBeTruthy();
    });
  });

  describe("ゲームのホームのURLの場合", () => {
    beforeEach(() => {
      renderAppAt(waterSortCatalogEntry.homePath);
    });

    test("ゲームのホームを画面の高さに収める領域へ出すこと", () => {
      const main = screen.getByRole("main");
      const heading = screen.getByRole("heading", { level: 1 });

      expect(heading.textContent).toBe(waterSortCatalogEntry.name);
      expect(main.className).toContain(viewportClassName);
    });
  });

  describe("画面を描いている途中で例外が出た場合", () => {
    beforeEach(() => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      renderAppAt("/puzzles/water-sort/how-to");
    });

    test("画面を表示できなかったことを出すこと", () => {
      const message = screen.getByText("画面を表示できませんでした");

      expect(message).toBeTruthy();
    });
  });

  describe("記録画面のURLの場合", () => {
    beforeEach(() => {
      renderAppAt("/records");
    });

    test("読みやすい幅に収める領域へ出すこと", () => {
      const main = screen.getByRole("main");

      expect(main.className).toContain(containedClassName);
      expect(main.className).not.toContain(viewportClassName);
    });
  });
});
