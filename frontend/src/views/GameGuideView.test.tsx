import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import {
  enterPlay,
  readPlayPresence,
} from "@/features/records/play-presence-storage";
import { GameHowToView } from "@/views/GameHowToView";
import { GameTutorialView } from "@/views/GameTutorialView";

const homePath = "/puzzles/nanpure";
const playPath = "/puzzles/nanpure/play/np-example";

function renderGuide(path: string, state?: unknown, previousPath = homePath) {
  const router = createMemoryRouter(
    [
      { path: homePath, element: <p>問題選択</p> },
      { path: "/puzzles/nanpure/play/:problemId", element: <p>プレイ画面</p> },
      { path: "/puzzles/:game/how-to", element: <GameHowToView /> },
      { path: "/puzzles/:game/tutorial", element: <GameTutorialView /> },
    ],
    {
      initialEntries: [previousPath, { pathname: path, state }],
      initialIndex: 1,
    },
  );
  render(<RouterProvider router={router} />);
  return router;
}

afterEach(() => cleanup());

describe("GameHowToView", () => {
  test("直接URLで開いて遊び方を表示できること", () => {
    renderGuide("/puzzles/nanpure/how-to");

    const dialog = screen.getByRole("dialog", { name: "ナンプレの遊び方" });

    expect(dialog).toBeTruthy();
  });

  describe("プレイの途中で開いた場合", () => {
    const play = { gameId: "nanpure", startedAt: 1_000 };

    beforeEach(() => {
      window.localStorage.clear();
      const leavePlay = enterPlay(play);
      leavePlay();
    });

    test("開いている間を、そのプレイの遊び方の時間として数えること", () => {
      renderGuide("/puzzles/nanpure/how-to", { returnTo: playPath }, playPath);
      const presence = readPlayPresence(play);

      expect(presence?.current.place).toBe("how-to-play");
    });
  });

  test("ゲームホームから開いて閉じると元の画面へ戻ること", () => {
    const router = renderGuide("/puzzles/nanpure/how-to", {
      returnTo: homePath,
    });
    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));

    expect(router.state.location.pathname).toBe(homePath);
  });

  test("遊び方からチュートリアルを始めると、遊び方を開いた画面を引き継いでチュートリアルへ移ること", async () => {
    const router = renderGuide(
      "/puzzles/nanpure/how-to",
      { returnTo: playPath },
      playPath,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "チュートリアルで遊んで覚える" }),
    );

    await screen.findByRole("dialog", {
      name: "ナンプレ",
      description: "チュートリアル",
    });

    expect(router.state.location).toMatchObject({
      pathname: "/puzzles/nanpure/tutorial",
      state: { returnTo: playPath },
    });
  });
});

describe("GameTutorialView", () => {
  test("直接URLで開いてチュートリアルを表示できること", () => {
    renderGuide("/puzzles/nanpure/tutorial");

    const tutorial = screen.getByRole("dialog", {
      name: "ナンプレ",
      description: "チュートリアル",
    });

    expect(tutorial).toBeTruthy();
  });

  test("プレイから開いて閉じると同じ問題へ戻ること", () => {
    const router = renderGuide(
      "/puzzles/nanpure/tutorial",
      { returnTo: playPath },
      playPath,
    );
    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));

    expect(router.state.location.pathname).toBe(playPath);
  });
});

describe.each([
  ["遊び方", "/puzzles/nanpure/how-to"],
  ["チュートリアル", "/puzzles/nanpure/tutorial"],
])("途中のプレイがあるときに%sを開いた場合", (_, path) => {
  const storageKey = "pa-zzle.active-play.v1.nanpure";

  function readSavedPlay(): unknown {
    return JSON.parse(window.sessionStorage.getItem(storageKey) ?? "null");
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: 1_000 });
    window.sessionStorage.setItem(
      storageKey,
      JSON.stringify({ problemId: "np-example", state: {} }),
    );
  });

  afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
    vi.useRealTimers();
  });

  test("プレイから開くと、閉じるまで時計を止めること", () => {
    renderGuide(path, { returnTo: playPath }, playPath);
    vi.setSystemTime(4_000);
    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
    const saved = readSavedPlay();

    expect(saved).toMatchObject({ pausedMs: 3_000 });
  });

  test("ゲームホームから開くと、時計を止めないこと", () => {
    renderGuide(path, { returnTo: homePath });
    const saved = readSavedPlay();

    expect(saved).toEqual({ problemId: "np-example", state: {} });
  });
});
