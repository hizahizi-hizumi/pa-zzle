import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { _private as appDecisionSound } from "@/components/app-decision-sound";
import { playSound } from "@/lib/audio/sound-effects";
import { samplePictogram, sampleSilhouette } from "@/testing/sample-pictogram";
import { GameSelectionGallery } from "@/views/PuzzleSelectionView/GameSelectionGallery";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
  playSound: vi.fn(),
}));

const games = [
  {
    name: "ウォーターソート",
    pictogram: {
      ...samplePictogram,
      svg: '<svg viewBox="0 0 120 120" data-game="water-sort" />',
    },
    silhouette: sampleSilhouette,
    to: "/puzzles/water-sort",
    isUnreleased: false,
  },
  {
    name: "ナンプレ",
    searchWords: ["数字"],
    pictogram: {
      ...samplePictogram,
      svg: '<svg viewBox="0 0 120 120" data-game="nanpure" />',
    },
    silhouette: sampleSilhouette,
    to: "/puzzles/nanpure",
    isUnreleased: true,
  },
  {
    name: "マインスイーパー",
    pictogram: {
      groundDesign: { ...samplePictogram.groundDesign, lineColor: "#3e4f1e" },
      svg: '<svg viewBox="0 0 120 120" data-game="minesweeper" />',
    },
    silhouette: sampleSilhouette,
    to: "/puzzles/minesweeper",
    isUnreleased: false,
  },
] as const;

function createManyGames(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    ...games[0],
    to: `/puzzles/water-sort?copy=${index}` as "/puzzles/water-sort",
  }));
}

const onSelect = vi.fn();
const scrollTo = vi.fn();

beforeAll(() => {
  HTMLElement.prototype.scrollTo = scrollTo;
});
beforeEach(() => {
  stubSlideLayout((position) => 75 + position * 240);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  scrollTo.mockClear();
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
  onSelect.mockClear();
  window.localStorage.clear();
});

function OpenedScreenFixture() {
  const { pathname } = useLocation();
  return <p>開いた画面：{pathname}</p>;
}

function createGallery(selectedIndex: number) {
  return (
    <MemoryRouter>
      <Routes>
        <Route
          path="/"
          element={
            <GameSelectionGallery
              games={games}
              recordsTo="/records"
              selectedIndex={selectedIndex}
              onSelect={onSelect}
            />
          }
        />
        <Route path="*" element={<OpenedScreenFixture />} />
      </Routes>
    </MemoryRouter>
  );
}

function renderGallery(selectedIndex = 0) {
  return render(createGallery(selectedIndex));
}

function getCarousel() {
  const carousel = screen.getByRole("group", {
    name: "左右にスライドしてパズルを切り替え",
  });
  Object.defineProperty(carousel, "clientWidth", {
    configurable: true,
    value: 390,
  });
  return carousel;
}

// 中央に近づいた背表紙は別の要素に替わるので、要素ごとではなく、並びの中の位置から求める。
function stubSlideLayout(findOffsetLeft: (position: number) => number) {
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(240);
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(
    function offsetLeft(this: HTMLElement) {
      const siblings = Array.from(this.parentElement?.children ?? []);
      return findOffsetLeft(siblings.indexOf(this));
    },
  );
}

function getSelectedLink(): HTMLElement {
  const [link] = screen
    .getAllByRole("link", { name: /を開く$/ })
    .filter(({ tabIndex }) => tabIndex === 0);
  if (!link) throw new Error("選んでいる背表紙が無い");
  return link;
}

function countLaps(gameCount: number): number {
  return 2 * Math.ceil(196 / gameCount) + 1;
}
const lapCount = countLaps(games.length);
const middleLapStart = games.length * Math.floor(lapCount / 2);

function scrollToSlide(offsetFromMiddleLapStart: number, settle = true) {
  const carousel = getCarousel();
  carousel.scrollLeft = (middleLapStart + offsetFromMiddleLapStart) * 240;
  fireEvent.scroll(carousel);
  if (settle) fireEvent(carousel, new Event("scrollend", { bubbles: true }));
}

describe("パズルの選択", () => {
  beforeEach(() => renderGallery());

  test("左右が連続するよう全候補を15周並べ、比較画面や小さな一覧を出さないこと", () => {
    const carousel = getCarousel();
    expect(
      within(carousel).getAllByRole("link", { hidden: true }),
    ).not.toHaveLength(0);
    expect(carousel.children).toHaveLength(games.length * lapCount);
    expect(
      screen.queryByRole("navigation", { name: "デザイン案の比較" }),
    ).toBeNull();
    expect(screen.queryByRole("navigation", { name: "パズル一覧" })).toBeNull();
    expect(screen.queryByText("遊ぶ")).toBeNull();
  });

  test("本番に出していないゲームの背表紙にだけ、未公開と付けること", () => {
    const unreleasedPaths = new Set(
      within(getCarousel())
        .getAllByText("未公開")
        .map((badge) => badge.closest("a")?.getAttribute("href")),
    );

    expect([...unreleasedPaths]).toEqual(["/puzzles/nanpure"]);
  });

  test("中央の背表紙は選択確定の待機なしで開けること", () => {
    scrollToSlide(1, false);
    fireEvent.click(getSelectedLink());

    expect(screen.getByText("開いた画面：/puzzles/nanpure")).toBeTruthy();
    expect(playSound).toHaveBeenCalledExactlyOnceWith(
      appDecisionSound.playStartSound,
    );
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("隣の背表紙を1回押すと、決定音を鳴らしてそのゲームを開くこと", () => {
    fireEvent.click(getCarousel().children[middleLapStart + 1] as HTMLElement);

    expect(screen.getByText("開いた画面：/puzzles/nanpure")).toBeTruthy();
    expect(playSound).toHaveBeenCalledExactlyOnceWith(
      appDecisionSound.playStartSound,
    );
  });

  describe("マウスで横に引いて離した場合", () => {
    const mouse = { pointerType: "mouse", pointerId: 1, button: 0 };
    let slide: HTMLElement;

    beforeEach(() => {
      const carousel = getCarousel();
      carousel.setPointerCapture = vi.fn();
      carousel.hasPointerCapture = () => false;
      slide = carousel.children[middleLapStart + 1] as HTMLElement;
    });

    test("離した所の背表紙を開かないこと", () => {
      fireEvent.pointerDown(slide, { ...mouse, clientX: 200 });
      fireEvent.pointerMove(slide, { ...mouse, clientX: 100 });
      fireEvent.pointerUp(slide, { ...mouse, clientX: 100 });
      fireEvent.click(slide, { detail: 1 });

      expect(screen.queryByText(/^開いた画面/)).toBeNull();
      expect(playSound).not.toHaveBeenCalledWith(
        appDecisionSound.playStartSound,
      );
    });
  });

  test("新しいタブで開く押し方では、本が開く動きの印を付けないこと", () => {
    const slide = getSelectedLink();
    fireEvent.click(slide, { metaKey: true });

    expect(slide.hasAttribute("data-opening")).toBe(false);
  });

  test("スクロール中の表示は即時更新し、確定音は停止まで鳴らさないこと", () => {
    scrollToSlide(2, false);
    expect(getSelectedLink().getAttribute("aria-label")).toBe(
      "マインスイーパーを開く",
    );
    expect(onSelect).not.toHaveBeenCalled();
    scrollToSlide(2);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(2);
  });

  test("最後から最初へスライドし、中央の周へ継ぎ目なく戻ること", () => {
    cleanup();
    renderGallery(2);
    getCarousel();
    scrollToSlide(3);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(0);
    expect(getSelectedLink().getAttribute("aria-label")).toBe(
      "ウォーターソートを開く",
    );
    expect(getCarousel().scrollLeft).toBe(middleLapStart * 240);
  });

  test("最初から最後へ逆方向にも循環できること", () => {
    scrollToSlide(-1);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(2);
    expect(getSelectedLink().getAttribute("aria-label")).toBe(
      "マインスイーパーを開く",
    );
    expect(getCarousel().scrollLeft).toBe((middleLapStart + 2) * 240);
  });

  describe("中央の周から何周も先まで送って止まる前の場合", () => {
    const sentSlideCount = 3 * games.length + 1;

    beforeEach(() => {
      scrollToSlide(sentSlideCount, false);
    });

    test("マウスで押すと、同じ候補を中央にしたまま中央の周へ位置を移し、端で止まらないようにすること", () => {
      const carousel = getCarousel();

      fireEvent.pointerDown(carousel, { pointerType: "mouse", pointerId: 1 });
      const activeName = getSelectedLink().getAttribute("aria-label");

      expect(carousel.scrollLeft).toBe((middleLapStart + 1) * 240);
      expect(activeName).toBe(`${games[1]?.name}を開く`);
    });
  });

  describe("中央の周から何周も先まで一度に送った場合", () => {
    const sentSlides = [
      ["右", 3 * games.length + 2, 2],
      ["左", -(3 * games.length + 2), games.length - 2],
    ] as const;

    test.each(sentSlides)(
      "%sへ送ると、送った先の候補を中央として見せ、止まると中央の周の同じ候補へ位置を移すこと",
      (_, slideCount, expectedIndex) => {
        const carousel = getCarousel();

        carousel.scrollLeft = (middleLapStart + slideCount) * 240;
        fireEvent.scroll(carousel);
        const activeName = getSelectedLink().getAttribute("aria-label");
        fireEvent(carousel, new Event("scrollend", { bubbles: true }));

        expect(activeName).toBe(`${games[expectedIndex]?.name}を開く`);
        expect(carousel.scrollLeft).toBe(
          (middleLapStart + expectedIndex) * 240,
        );
      },
    );
  });

  test("トラック端で次のホイール入力が来ても同じゲームを保って循環できること", () => {
    const carousel = getCarousel();
    carousel.scrollLeft = (games.length * lapCount - 1) * 240;
    fireEvent.scroll(carousel);

    fireEvent.wheel(carousel, { deltaX: 240 });

    expect(carousel.scrollLeft).toBe((middleLapStart + games.length - 1) * 240);
    expect(getSelectedLink().getAttribute("aria-label")).toBe(
      "マインスイーパーを開く",
    );
  });

  test("スワイプ中の候補の移動に効果音を返し、停止後に決定音を重ねないこと", () => {
    const carousel = getCarousel();
    fireEvent.pointerDown(carousel, { pointerType: "touch", pointerId: 1 });
    scrollToSlide(1, false);
    const soundsDuringSwipe = vi.mocked(playSound).mock.calls;
    fireEvent(carousel, new Event("scrollend", { bubbles: true }));

    expect(soundsDuringSwipe).toHaveLength(1);
    expect(soundsDuringSwipe[0]?.[0]).toEqual(
      appDecisionSound.carouselMoveSound,
    );
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(1);
    expect(playSound).toHaveBeenCalledTimes(1);
  });

  test("画面サイズが変わっても中央の周と選択中のゲームを維持すること", () => {
    cleanup();
    renderGallery(2);
    getCarousel();
    scrollTo.mockClear();

    fireEvent(window, new Event("resize"));

    expect(scrollTo).toHaveBeenLastCalledWith({
      left: (middleLapStart + 2) * 240,
      behavior: "instant",
    });
    expect(getSelectedLink().getAttribute("aria-label")).toBe(
      "マインスイーパーを開く",
    );
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("同じ候補へのスクロールでは効果音を鳴らさないこと", () => {
    scrollToSlide(0);
    expect(onSelect).not.toHaveBeenCalled();
    expect(playSound).not.toHaveBeenCalled();
  });

  test("記録へ進む操作ではゲーム選択音を鳴らさないこと", () => {
    const link = screen.getByRole("link", { name: "記録" });
    fireEvent.click(link);
    expect(link.getAttribute("href")).toBe("/records");
    expect(playSound).not.toHaveBeenCalled();
  });
});

describe("矢印・Home・End キー", () => {
  beforeEach(() => {
    renderGallery(1);
  });

  const cases = [
    ["ArrowRight", "マインスイーパーを開く"],
    ["ArrowLeft", "ウォーターソートを開く"],
    ["Home", "ウォーターソートを開く"],
    ["End", "マインスイーパーを開く"],
  ] as const;

  test.each(cases)("%s で「%s」の背表紙を選ぶこと", (key, expected) => {
    fireEvent.keyDown(getCarousel(), { key });
    const selected = getSelectedLink();

    expect(selected.getAttribute("aria-label")).toBe(expected);
  });

  describe("先頭のゲームを選んでいる場合", () => {
    beforeEach(() => {
      cleanup();
      renderGallery();
    });

    test("左矢印キーで、最後のゲームへ循環すること", () => {
      fireEvent.keyDown(getCarousel(), { key: "ArrowLeft" });
      const selected = getSelectedLink();

      expect(selected.getAttribute("aria-label")).toBe(
        "マインスイーパーを開く",
      );
    });
  });
});

describe("壁の色", () => {
  function readWallColor(): string | undefined {
    return document
      .querySelector<HTMLElement>("[data-browser-surface]")
      ?.style.getPropertyValue("--game-color");
  }

  beforeEach(() => {
    renderGallery(1);
  });

  test("送り終える前から、中央に来たゲームの色にすること", () => {
    fireEvent.keyDown(getCarousel(), { key: "ArrowRight" });
    const wallColor = readWallColor();

    expect(wallColor).toBe("#3e4f1e");
  });

  describe("送り終える前の場合", () => {
    beforeEach(() => {
      fireEvent.keyDown(getCarousel(), { key: "ArrowRight" });
    });

    test("画面の大きさが変わると、元のゲームの色へ戻すこと", () => {
      fireEvent(window, new Event("resize"));
      const wallColor = readWallColor();

      expect(wallColor).toBe(samplePictogram.groundDesign.lineColor);
    });
  });
});

describe("中央の背表紙にフォーカスがある場合", () => {
  beforeEach(() => {
    renderGallery();
    (getCarousel().children[middleLapStart] as HTMLElement).focus();
  });

  test("矢印キーで送ると、続けて押した Enter で開けるよう、中央に来た背表紙へフォーカスを移すこと", () => {
    const carousel = getCarousel();
    fireEvent.keyDown(carousel, { key: "ArrowRight" });

    expect(document.activeElement).toBe(carousel.children[middleLapStart + 1]);
  });
});

describe("候補が1件の場合", () => {
  beforeEach(() => {
    render(
      <MemoryRouter>
        <GameSelectionGallery
          games={games.slice(0, 1)}
          recordsTo="/records"
          selectedIndex={0}
          onSelect={onSelect}
        />
      </MemoryRouter>,
    );
  });

  test("スクロール位置から間隔を求められなくても、その背表紙を選んで名前を見せること", () => {
    const selected = screen.getByRole("link", {
      name: "ウォーターソートを開く",
    });

    expect(selected.tabIndex).toBe(0);
    expect(within(selected).getByText("ウォーターソート")).toBeTruthy();
  });
});

describe("背表紙の間隔が整数でない場合", () => {
  const gameCount = 29;
  const step = 52.6;
  let carousel: HTMLElement;

  beforeEach(() => {
    render(
      <MemoryRouter>
        <GameSelectionGallery
          games={createManyGames(gameCount)}
          recordsTo="/records"
          selectedIndex={0}
          onSelect={onSelect}
        />
      </MemoryRouter>,
    );
    stubSlideLayout((position) => Math.round(75 + position * step));
    carousel = getCarousel();
  });

  test("何周も先に止まっても、中央にある背表紙を選ぶこと", () => {
    const centeredSlide = gameCount * (countLaps(gameCount) - 1);
    carousel.scrollLeft = Math.round(centeredSlide * step);

    fireEvent.scroll(carousel);

    expect(getSelectedLink()).toBe(carousel.children[centeredSlide]);
  });
});

describe("指で端の周まで送った場合", () => {
  const firstLapLastSlide = -(middleLapStart + 1) + games.length;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    renderGallery();
    fireEvent.touchStart(getCarousel(), { touches: [{ identifier: 1 }] });
    scrollToSlide(firstLapLastSlide, false);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("指が触れている間は、触れた直後にスクロールの終わりが知らされても、次に触れても、動きが止んでも、位置を移さないこと", () => {
    const carousel = getCarousel();

    fireEvent(carousel, new Event("scrollend", { bubbles: true }));
    fireEvent.pointerDown(carousel, { pointerType: "touch", pointerId: 2 });
    vi.runAllTimers();

    expect(carousel.scrollLeft).toBe((games.length - 1) * 240);
  });

  test("指を離した知らせが来ないまま、触れてしばらくしてからスクロールの終わりが知らされたら、中央の周へ位置を移すこと", () => {
    const carousel = getCarousel();
    vi.advanceTimersByTime(1000);

    fireEvent(carousel, new Event("scrollend", { bubbles: true }));

    expect(carousel.scrollLeft).toBe((middleLapStart + games.length - 1) * 240);
  });

  test("指を離して動きが止んだら、スクロールの終わりが知らされなくても、中央の周へ位置を移して選ぶこと", () => {
    const carousel = getCarousel();

    fireEvent.touchEnd(carousel, { touches: [] });
    vi.runAllTimers();

    expect([carousel.scrollLeft, onSelect.mock.calls]).toEqual([
      (middleLapStart + games.length - 1) * 240,
      [[games.length - 1]],
    ]);
  });
});

describe("次の周の先頭まで送って止まる前の場合", () => {
  let pictogramBefore: Element | null;

  function middleLapPictogram() {
    return getCarousel().children[middleLapStart]?.querySelector("svg") ?? null;
  }

  beforeEach(() => {
    const { rerender } = renderGallery(1);
    onSelect.mockImplementation((index: number) =>
      rerender(createGallery(index)),
    );
    scrollToSlide(games.length, false);
    pictogramBefore = middleLapPictogram();
  });
  afterEach(() => {
    onSelect.mockReset();
  });

  test("止まって中央の周へ位置を移しても、移した先の姿を描き替えないこと", () => {
    fireEvent(getCarousel(), new Event("scrollend", { bubbles: true }));

    expect(getCarousel().scrollLeft).toBe(middleLapStart * 240);
    expect(pictogramBefore).not.toBeNull();
    expect(middleLapPictogram()).toBe(pictogramBefore);
  });
});

describe("背表紙の中身", () => {
  // 画面の幅（1024px）の半分に入る数と、続けて送ったときに先に見える分。
  const furnishedDistance = 21;
  // 選んだ背表紙から中身を作る範囲の外へ、Home キーの1回で送れる数と位置にする。
  const startIndex = furnishedDistance + 1;
  const manyGames = createManyGames(2 * startIndex + 1);
  const startSlide =
    manyGames.length * Math.floor(countLaps(manyGames.length) / 2) + startIndex;
  let carousel: HTMLElement;

  function furnishedSlides() {
    return Array.from(carousel.children).flatMap((slide, index) =>
      slide.textContent === "" ? [] : [index - startSlide],
    );
  }

  function slidesAround(center: number) {
    return Array.from(
      { length: 2 * furnishedDistance + 1 },
      (_, index) => center - furnishedDistance + index,
    );
  }

  beforeEach(() => {
    render(
      <MemoryRouter>
        <GameSelectionGallery
          games={manyGames}
          recordsTo="/records"
          selectedIndex={startIndex}
          onSelect={onSelect}
        />
      </MemoryRouter>,
    );
    carousel = getCarousel();
  });

  test("開いたときは、中央の背表紙とその近くの背表紙だけ中身を作ること", () => {
    const furnished = furnishedSlides();

    expect(furnished).toEqual(slidesAround(0));
  });

  test("離れた周まで送ると、送った先の近くと、移す先になる中央の周の近くの中身を作ること", () => {
    const sentSlideCount = 3 * manyGames.length;
    carousel.scrollLeft = (startSlide + sentSlideCount) * 240;
    fireEvent.scroll(carousel);
    const furnished = furnishedSlides();

    expect(furnished).toEqual([
      ...slidesAround(0),
      ...slidesAround(sentSlideCount),
    ]);
  });

  test("Home キーで送り始めるときにまだ見えている、止まっていた背表紙の中身を残すこと", () => {
    fireEvent.keyDown(carousel, { key: "Home" });
    const name = within(
      carousel.children[startSlide] as HTMLElement,
    ).queryByText(games[0].name);

    expect(name).not.toBeNull();
  });

  describe("止まらずに送っている途中の場合", () => {
    const passingSlide = startSlide + manyGames.length;

    beforeEach(() => {
      carousel.scrollLeft = passingSlide * 240;
      fireEvent.scroll(carousel);
    });

    test("Home キーで送り始めるときにまだ見えている、通り過ぎる背表紙の中身を残すこと", () => {
      fireEvent.keyDown(carousel, { key: "Home" });
      const name = within(
        carousel.children[passingSlide] as HTMLElement,
      ).queryByText(games[0].name);

      expect(name).not.toBeNull();
    });
  });
});

describe("メニュー", () => {
  beforeEach(() => {
    renderGallery();
  });

  test("メニューを開いても、ゲームを選ぶ音を鳴らさないこと", () => {
    fireEvent.pointerDown(screen.getByRole("button", { name: "メニュー" }), {
      button: 0,
      ctrlKey: false,
    });
    const settings = screen.queryByRole("menuitem", { name: "設定" });

    expect(settings).toBeTruthy();
    expect(playSound).not.toHaveBeenCalled();
  });
});

describe("パズルの検索", () => {
  beforeEach(() => {
    renderGallery();
    fireEvent.click(screen.getByRole("button", { name: "パズルを探す" }));
  });

  test("開くと、すぐ打てるよう入力欄へフォーカスを移すこと", () => {
    const input = screen.getByRole("searchbox", { name: "パズルを探す" });

    expect(document.activeElement).toBe(input);
  });

  test("言葉を打つ前から、件数を読み上げる場所を空で置いておくこと", () => {
    const announced = screen.getByRole("status").textContent;

    expect(announced).toBe("");
  });

  test("Escape を押すと、検索を閉じること", () => {
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });
    const input = screen.queryByRole("searchbox");

    expect(input).toBeNull();
  });

  test("変換中の Escape では、検索を閉じないこと", () => {
    fireEvent.keyDown(screen.getByRole("searchbox"), {
      key: "Escape",
      isComposing: true,
    });
    const input = screen.queryByRole("searchbox");

    expect(input).not.toBeNull();
  });

  test("打った言葉に当たるゲームの背表紙だけを見せ、件数を読み上げること", () => {
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "数字" },
    });
    const foundNames = within(
      screen.getByRole("group", { name: "見つかったパズル" }),
    )
      .getAllByRole("link")
      .map((link) => link.getAttribute("aria-label"));
    const announced = screen.getByRole("status").textContent;

    expect(foundNames).toEqual(["ナンプレを開く"]);
    expect(announced).toBe("1件");
  });

  test("閉じると、すべての背表紙を並べ直し、探すボタンへフォーカスを戻すこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
    const searchButton = screen.getByRole("button", { name: "パズルを探す" });

    expect(getCarousel().children).toHaveLength(games.length * lapCount);
    expect(document.activeElement).toBe(searchButton);
  });
});
