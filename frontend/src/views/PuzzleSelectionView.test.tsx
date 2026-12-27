import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import {
  createBrowserRouter,
  createMemoryRouter,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
} from "react-router";
import { gameCatalog } from "@/app/game-integration/game-catalog";
import {
  followHomeOrigin,
  _private as homeOriginPrivate,
} from "@/app/navigation/home-origin";
import { appendPlayRecord } from "@/features/records/storage";
import {
  _private as gameOrderPrivate,
  gameSelectionOrderSetting,
} from "@/features/settings/game-selection-order-setting";
import { createNanpurePlayRecord } from "@/games/nanpure/play-record";
import { listNanpurePoolProblemIds } from "@/games/nanpure/problem/problem-pool";
import { selectNanpureProblemById } from "@/games/nanpure/problem-selection";
import { _private, startAppLaunch } from "@/lib/app-launch";
import { goBackInBrowser } from "@/testing/browser-history";
import { PuzzleSelectionView } from "@/views/PuzzleSelectionView";

vi.mock("@/lib/internal-diagnostics", () => ({
  internalDiagnosticsAvailable: false,
  buildRevision: null,
}));
vi.mock("@/lib/feature-flags", () => ({
  isFeatureEnabled: () => true,
  isFeatureUnreleased: (flag: string) => flag === "/puzzles/nanpure",
}));

const { resetAppLaunch } = _private;
const nanpureHomeText = "ナンプレのホーム";

beforeAll(() => {
  HTMLElement.prototype.scrollTo = vi.fn();
});

const lapCount = 15;
const middleLap = Math.floor(lapCount / 2);

function scrollToGame(name: string) {
  const carousel = screen.getByRole("group", {
    name: "左右にスライドしてパズルを切り替え",
  });
  const links = Array.from(carousel.children);
  const gameCount = links.length / lapCount;
  const centerLapStart = gameCount * middleLap;
  const index = links
    .slice(centerLapStart, centerLapStart + gameCount)
    .findIndex((item) => item.getAttribute("aria-label")?.startsWith(name));
  if (index < 0) throw new Error(`Missing game: ${name}`);
  Object.defineProperty(carousel, "clientWidth", {
    configurable: true,
    value: 390,
  });
  for (const [position, item] of links.entries()) {
    Object.defineProperty(item, "offsetLeft", {
      configurable: true,
      value: 75 + position * 240,
    });
    Object.defineProperty(item, "offsetWidth", {
      configurable: true,
      value: 240,
    });
  }
  carousel.scrollLeft = (centerLapStart + index) * 240;
  fireEvent.scroll(carousel);
  fireEvent(carousel, new Event("scrollend", { bubbles: true }));
}

function renderAtHome() {
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<PuzzleSelectionView />} />
        <Route path="/puzzles/nanpure" element={<p>{nanpureHomeText}</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function arriveHomeFrom(gamePath: string) {
  const router = createMemoryRouter([{ path: "*", element: null }], {
    initialEntries: [gamePath],
  });
  const stopFollowing = followHomeOrigin(router);
  await router.navigate("/");
  stopFollowing();
  router.dispose();
}

function getCenterLapLinks(): Element[] {
  const carousel = screen.getByRole("group", {
    name: "左右にスライドしてパズルを切り替え",
  });
  const gameCount = carousel.children.length / lapCount;
  return Array.from(carousel.children).slice(
    gameCount * middleLap,
    gameCount * (middleLap + 1),
  );
}

function getSelectedGameLabel(): string | null | undefined {
  const carousel = screen.getByRole("group", {
    name: "左右にスライドしてパズルを切り替え",
    // タイトルが覆っている間は、読み上げから外れている。
    hidden: true,
  });
  return Array.from(carousel.children)
    .find((link) => (link as HTMLElement).tabIndex === 0)
    ?.getAttribute("aria-label");
}

/** テスト環境には Web Audio API がないので、効果音の読み込みを待たない。 */
async function launchApp(showTitle: boolean) {
  await act(async () => {
    startAppLaunch({ showTitle, allSounds: [] });
  });
}

afterEach(() => {
  cleanup();
  resetAppLaunch();
  window.localStorage.clear();
  gameOrderPrivate.resetCache();
  homeOriginPrivate.resetForTest();
});

describe("PuzzleSelectionView", () => {
  describe("すべてのパズルが一度に見える幅の画面の場合", () => {
    beforeEach(() => {
      vi.stubGlobal("innerWidth", 2560);
      renderAtHome();
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    test("パズルを決まった順に、それぞれのゲームのホームへのリンクとして並べること", () => {
      const links = getCenterLapLinks();

      const shown = links.map((link) => [
        link.getAttribute("aria-label"),
        link.getAttribute("href"),
      ]);

      expect(shown).toEqual(
        gameCatalog.map(({ name, homePath }) => [`${name}を開く`, homePath]),
      );
    });
  });

  describe("ゲームの画面からホームへ来た場合", () => {
    beforeEach(async () => {
      await arriveHomeFrom("/puzzles/nanpure/play/np-example");
      renderAtHome();
    });

    test("そのゲームを選んでおくこと", () => {
      const selected = getSelectedGameLabel();

      expect(selected).toBe("ナンプレを開く");
    });
  });

  describe("アプリをホームで開いた場合", () => {
    beforeEach(async () => {
      await launchApp(true);
      renderAtHome();
    });

    test("ホームの上にタイトルを重ね、全ゲームを入口として並べること", () => {
      const title = screen.getByRole("dialog", { name: "pa-zzle" });
      const gameLinks = within(within(title).getByRole("list")).getAllByRole(
        "link",
      );

      expect(gameLinks.map((link) => link.getAttribute("href"))).toEqual(
        gameCatalog.map(({ homePath }) => homePath),
      );
    });

    test("本番に出していないゲームにだけ、未公開と付けること", () => {
      const title = screen.getByRole("dialog", { name: "pa-zzle" });

      const unreleasedPaths = within(title)
        .getAllByText("未公開")
        .map((badge) =>
          badge.closest("li")?.querySelector("a")?.getAttribute("href"),
        );

      expect(unreleasedPaths).toEqual(["/puzzles/nanpure"]);
    });

    test("ピクトグラムを押すと、そのゲームのホームへ直接入ること", () => {
      fireEvent.click(screen.getByRole("link", { name: "ナンプレを遊ぶ" }));

      const gameHome = screen.getByText(nanpureHomeText);
      expect(gameHome).toBeTruthy();
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  describe("アプリをホーム以外で開いた後にホームへ来た場合", () => {
    beforeEach(async () => {
      await launchApp(false);
      renderAtHome();
    });

    test("タイトルを出さないこと", () => {
      const title = screen.queryByRole("dialog");

      expect(title).toBeNull();
    });
  });
});

describe("保存されたホームの並び順", () => {
  describe("並び順だけを保存した場合", () => {
    beforeEach(() => {
      gameSelectionOrderSetting.setOrder(["nanpure", "water-sort"]);
      renderAtHome();
    });

    test("保存された並び順で表示し、履歴がなければ先頭を選んでおくこと", () => {
      const links = getCenterLapLinks();

      const shown = links
        .slice(0, 2)
        .map((link) => [
          link.getAttribute("aria-label"),
          link.getAttribute("href"),
        ]);
      const selected = getSelectedGameLabel();

      expect(shown).toEqual([
        ["ナンプレを開く", "/puzzles/nanpure"],
        ["ウォーターソートを開く", "/puzzles/water-sort"],
      ]);
      expect(selected).toBe("ナンプレを開く");
    });

    test("並び替えた2番目まで送ると、そのゲームを選ぶこと", () => {
      scrollToGame("ウォーターソート");
      const selected = getSelectedGameLabel();

      expect(selected).toBe("ウォーターソートを開く");
    });
  });

  describe("並び替えた2番目のゲームの画面からホームへ来た場合", () => {
    beforeEach(async () => {
      gameSelectionOrderSetting.setOrder(["nanpure", "water-sort"]);
      await arriveHomeFrom("/puzzles/water-sort");
      renderAtHome();
    });

    test("並び順を戻しても、選んでいるゲームを変えないこと", () => {
      act(() => gameSelectionOrderSetting.restoreDefault());
      const selected = getSelectedGameLabel();

      expect(selected).toBe("ウォーターソートを開く");
    });
  });
});

describe("パズルの非表示", () => {
  describe("ウォーターソートを非表示にした場合", () => {
    beforeEach(() => {
      gameSelectionOrderSetting.setGameHidden("water-sort", true, [
        "water-sort",
        "nanpure",
      ]);
    });

    describe("ホームを開いた場合", () => {
      beforeEach(() => {
        renderAtHome();
      });

      test("ホームから除き、残りの先頭を選んでおくこと", () => {
        const links = getCenterLapLinks();

        const labels = links.map((link) => link.getAttribute("aria-label"));
        const selected = getSelectedGameLabel();

        expect(labels).toHaveLength(28);
        expect(labels).not.toContain("ウォーターソートを開く");
        expect(selected).toBe("ナンプレを開く");
      });

      test("表示を戻すと、元の順に戻すこと", () => {
        act(() =>
          gameSelectionOrderSetting.setGameHidden("water-sort", false, [
            "water-sort",
          ]),
        );

        const links = getCenterLapLinks();

        expect(links).toHaveLength(29);
        expect(links[0]?.getAttribute("href")).toBe("/puzzles/water-sort");
      });
    });
  });

  describe("ナンプレを選んでいる場合", () => {
    beforeEach(async () => {
      await arriveHomeFrom("/puzzles/nanpure");
      renderAtHome();
    });

    test("選んでいるゲームを非表示にすると別のゲームを選ぶこと", () => {
      act(() =>
        gameSelectionOrderSetting.setGameHidden("nanpure", true, [
          "water-sort",
          "nanpure",
        ]),
      );

      const selected = getSelectedGameLabel();
      const labels = getCenterLapLinks().map((link) =>
        link.getAttribute("aria-label"),
      );

      expect(selected).toBe("ウォーターソートを開く");
      expect(labels).not.toContain("ナンプレを開く");
    });
  });

  describe("ナンプレを非表示にしてアプリをホームで開いた場合", () => {
    beforeEach(async () => {
      gameSelectionOrderSetting.setGameHidden("nanpure", true, [
        "water-sort",
        "nanpure",
      ]);
      await launchApp(true);
      renderAtHome();
    });

    test("タイトル画面でも非表示のゲームを除外すること", () => {
      const title = screen.getByRole("dialog", { name: "pa-zzle" });

      const hrefs = within(title)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"));

      expect(hrefs).not.toContain("/puzzles/nanpure");
      expect(hrefs).toContain("/puzzles/water-sort");
    });
  });
});

describe("ホームから設定を開いて戻った場合", () => {
  let router: ReturnType<typeof createBrowserRouter>;

  function renderInBrowser() {
    router = createBrowserRouter([
      { path: "/", element: <PuzzleSelectionView /> },
      { path: "/settings", element: null },
    ]);
    render(<RouterProvider router={router} />);
  }

  function saveNanpureRecord() {
    const problem = selectNanpureProblemById(
      "1",
      listNanpurePoolProblemIds("1")[0] ?? "",
    );
    if (!problem) {
      throw new Error("No level 1 Nanpure problem");
    }
    appendPlayRecord(
      createNanpurePlayRecord({
        difficulty: "1",
        problemIdentity: problem.identity,
        startedAt: 1_000,
        completedAt: 121_000,
        result: {
          elapsedMs: 120_000,
          mistakeCount: 0,
          undoCount: 0,
          restartCount: 0,
        },
      }),
    );
  }

  afterEach(() => {
    cleanup();
    router.dispose();
    window.history.replaceState(null, "", "/");
  });

  describe("スライドパズルを選んでいた場合", () => {
    beforeEach(async () => {
      renderInBrowser();
      scrollToGame("スライドパズル");
      await act(() => router.navigate("/settings"));
    });

    test("スライドパズルを選んだままにすること", async () => {
      await goBackInBrowser(router);
      const selected = getSelectedGameLabel();

      expect(selected).toBe("スライドパズルを開く");
    });

    describe("設定でスライドパズルを非表示にした場合", () => {
      beforeEach(() => {
        act(() =>
          gameSelectionOrderSetting.setGameHidden("slide-puzzle", true, [
            "water-sort",
            "nanpure",
            "slide-puzzle",
          ]),
        );
      });

      test("表示するゲームの先頭を選ぶこと", async () => {
        await goBackInBrowser(router);
        const selected = getSelectedGameLabel();

        expect(selected).toBe("ウォーターソートを開く");
      });
    });
  });

  describe("タイトルから開いていた場合", () => {
    beforeEach(async () => {
      await launchApp(true);
      renderInBrowser();
      await act(() => router.navigate("/settings"));
    });

    test("またタイトルを出すこと", async () => {
      await goBackInBrowser(router);
      const title = screen.queryByRole("dialog", { name: "pa-zzle" });

      expect(title).not.toBeNull();
    });

    describe("設定を開いている間に、ほかの端末のナンプレの記録が届いた場合", () => {
      beforeEach(() => {
        saveNanpureRecord();
      });

      test("ナンプレを、最後に遊んだゲームとして選ぶこと", async () => {
        await goBackInBrowser(router);
        const selected = getSelectedGameLabel();

        expect(selected).toBe("ナンプレを開く");
      });
    });
  });
});
