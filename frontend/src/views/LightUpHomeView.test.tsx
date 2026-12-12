import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { lightUpCatalogEntry } from "@/app/game-integration/light-up/light-up-catalog-entry";
import { difficultyLevels } from "@/games/difficulty";
import { GameHowToView } from "@/views/GameHowToView";
import { LightUpHomeView } from "@/views/LightUpHomeView";

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  window.ResizeObserver = vi.fn(function ResizeObserver() {
    return { observe() {}, unobserve() {}, disconnect() {} };
  }) as unknown as typeof ResizeObserver;
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  Reflect.deleteProperty(window, "ResizeObserver");
});

function chooseLevel(label: string) {
  fireEvent.mouseDown(
    screen.getByRole("tab", { name: new RegExp(`^${label}、`) }),
    { button: 0, ctrlKey: false },
  );
}

function openHowToPlay() {
  fireEvent.pointerDown(screen.getByRole("button", { name: "メニュー" }), {
    button: 0,
    ctrlKey: false,
  });
  fireEvent.click(screen.getByRole("menuitem", { name: "遊び方" }));
}

describe("LightUpHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/light-up", element: <LightUpHomeView /> },
        { path: "/puzzles/:game/how-to", element: <GameHowToView /> },
        {
          path: "/puzzles/light-up/tutorial",
          element: <p>チュートリアルの画面</p>,
        },
        {
          path: "/puzzles/light-up/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/light-up"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ゲームの表示名を見出しに出すこと", () => {
    const heading = screen.getByRole("heading", { level: 1 });

    expect(heading.textContent).toBe(lightUpCatalogEntry.name);
  });

  test("レベルのカードを5つ並べること", () => {
    const cards = screen.getAllByRole("tab");

    expect(cards).toHaveLength(difficultyLevels.length);
  });

  test("遊び方からチュートリアルを始めると、遊び方を閉じてチュートリアルを開くこと", async () => {
    openHowToPlay();
    fireEvent.click(
      within(
        await screen.findByRole("dialog", { name: "美術館の遊び方" }),
      ).getByRole("button", { name: "チュートリアルで遊んで覚える" }),
    );

    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/puzzles/light-up/tutorial"),
    );
  });

  test("レベルを選んでランダムに遊ぶを押すと、そのレベルのプレイ画面へ進むこと", async () => {
    chooseLevel("レベル 5");
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    await waitFor(() =>
      expect(router.state.location.pathname).toMatch(
        /^\/puzzles\/light-up\/play\//,
      ),
    );
    const problemId = router.state.location.pathname.replace(
      "/puzzles/light-up/play/",
      "",
    );

    expect(lightUpCatalogEntry.listPoolProblemIds("5")).toContain(problemId);
  });
});
