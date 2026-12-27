import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { _private as appDecisionSound } from "@/components/app-decision-sound";
import { playSound } from "@/lib/audio/sound-effects";
import { samplePictogram } from "@/testing/sample-pictogram";
import {
  type GameSelectionContinuation,
  GameSelectionGallery,
} from "@/views/PuzzleSelectionView/GameSelectionGallery";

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
    to: "/puzzles/water-sort",
    isUnreleased: false,
  },
  {
    name: "ナンプレ",
    pictogram: {
      ...samplePictogram,
      svg: '<svg viewBox="0 0 120 120" data-game="nanpure" />',
    },
    to: "/puzzles/nanpure",
    isUnreleased: true,
  },
  {
    name: "マインスイーパー",
    pictogram: {
      ...samplePictogram,
      svg: '<svg viewBox="0 0 120 120" data-game="minesweeper" />',
    },
    to: "/puzzles/minesweeper",
    isUnreleased: false,
  },
] as const;
const onSelect = vi.fn();
const scrollTo = vi.fn();

beforeAll(() => {
  HTMLElement.prototype.scrollTo = scrollTo;
});
afterEach(() => {
  cleanup();
  scrollTo.mockClear();
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
  onSelect.mockClear();
  window.localStorage.clear();
});

function renderGallery(
  selectedIndex = 0,
  continuation: GameSelectionContinuation | null = null,
) {
  return render(
    <MemoryRouter>
      <GameSelectionGallery
        games={games}
        recordsTo="/records"
        selectedIndex={selectedIndex}
        continuation={continuation}
        onSelect={onSelect}
      />
    </MemoryRouter>,
  );
}

function getCarousel() {
  const carousel = screen.getByRole("group", {
    name: "左右にスライドしてパズルを切り替え",
  });
  Object.defineProperty(carousel, "clientWidth", {
    configurable: true,
    value: 390,
  });
  for (const [position, item] of Array.from(carousel.children).entries()) {
    Object.defineProperty(item, "offsetLeft", {
      configurable: true,
      value: 75 + position * 240,
    });
    Object.defineProperty(item, "offsetWidth", {
      configurable: true,
      value: 240,
    });
  }
  return carousel;
}

const lapCount = 15;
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
    ).toHaveLength(games.length * lapCount);
    expect(
      screen.queryByRole("navigation", { name: "デザイン案の比較" }),
    ).toBeNull();
    expect(screen.queryByRole("navigation", { name: "パズル一覧" })).toBeNull();
    expect(screen.queryByText("遊ぶ")).toBeNull();
  });

  test("本番に出していないゲームの額にだけ、未公開と付けること", () => {
    const unreleasedPaths = new Set(
      within(getCarousel())
        .getAllByText("未公開")
        .map((badge) => badge.closest("a")?.getAttribute("href")),
    );

    expect([...unreleasedPaths]).toEqual(["/puzzles/nanpure"]);
  });

  test("中央の候補は選択確定の待機なしで開けること", () => {
    scrollToSlide(1, false);
    const current = screen.getByRole("link", { name: "ナンプレを開く" });
    expect(current.getAttribute("href")).toBe("/puzzles/nanpure");
    fireEvent.click(current);
    expect(playSound).toHaveBeenCalledExactlyOnceWith(
      appDecisionSound.playStartSound,
    );
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("隣の候補のタップは中央へ移動させ、スクロール停止後に選択を保存すること", () => {
    fireEvent.click(
      screen.getAllByRole("link", { name: "ナンプレを選択", hidden: true })[1]!,
    );
    expect(onSelect).not.toHaveBeenCalled();
    expect(
      screen.getByRole("link", { name: "ウォーターソートを開く" }),
    ).toBeTruthy();
    scrollToSlide(1);
    expect(screen.getByRole("link", { name: "ナンプレを開く" })).toBeTruthy();
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(1);
    expect(playSound).toHaveBeenCalledExactlyOnceWith(
      appDecisionSound.carouselMoveSound,
      { variation: { pitchCents: 30, volumeRatio: 0.12 }, volume: 0.48 },
    );
  });

  test("スクロール中の表示は即時更新し、確定音は停止まで鳴らさないこと", () => {
    scrollToSlide(2, false);
    expect(
      screen.getByRole("link", { name: "マインスイーパーを開く" }),
    ).toBeTruthy();
    expect(screen.getAllByText("03").length).toBeGreaterThan(0);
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
    expect(
      within(
        screen.getByRole("link", { name: "ウォーターソートを開く" }),
      ).getByText("01"),
    ).toBeTruthy();
    expect(getCarousel().scrollLeft).toBe(middleLapStart * 240);
  });

  test("最初から最後へ逆方向にも循環できること", () => {
    scrollToSlide(-1);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(2);
    expect(screen.getAllByText("03").length).toBeGreaterThan(0);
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
      const activeName = within(carousel)
        .getAllByRole("link", { hidden: true })
        .find((item) => item.getAttribute("aria-label")?.endsWith("を開く"))
        ?.getAttribute("aria-label");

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
        const activeName = within(carousel)
          .getAllByRole("link", { hidden: true })
          .find((item) => item.getAttribute("aria-label")?.endsWith("を開く"))
          ?.getAttribute("aria-label");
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
    expect(
      screen.getByRole("link", { name: "マインスイーパーを開く" }),
    ).toBeTruthy();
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
    expect(
      screen.getByRole("link", { name: "マインスイーパーを開く" }),
    ).toBeTruthy();
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("同じ候補へのスクロールでは効果音を鳴らさないこと", () => {
    scrollToSlide(0);
    expect(onSelect).not.toHaveBeenCalled();
    expect(playSound).not.toHaveBeenCalled();
  });

  test("現在のパズルのタップではプレイ開始音を鳴らすこと", () => {
    fireEvent.click(
      screen.getByRole("link", { name: "ウォーターソートを開く" }),
    );
    expect(playSound).toHaveBeenCalledExactlyOnceWith(
      appDecisionSound.playStartSound,
    );
  });

  test("記録へ進む操作ではゲーム選択音を鳴らさないこと", () => {
    const link = screen.getByRole("link", { name: "記録" });
    fireEvent.click(link);
    expect(link.getAttribute("href")).toBe("/records");
    expect(playSound).not.toHaveBeenCalled();
  });

  test("左右キーは循環し、Home・Endキーで任意の端まで移動できること", () => {
    const carousel = getCarousel();
    fireEvent.keyDown(carousel, { key: "ArrowLeft" });
    expect(
      screen.getByRole("link", { name: "マインスイーパーを開く" }),
    ).toBeTruthy();
    fireEvent.keyDown(carousel, { key: "End" });
    fireEvent.keyDown(carousel, { key: "Home" });
    expect(
      within(
        screen.getByRole("link", { name: "ウォーターソートを開く" }),
      ).getByText("01"),
    ).toBeTruthy();
  });
});

describe("中央の額にフォーカスがある場合", () => {
  beforeEach(() => {
    renderGallery();
    (getCarousel().children[middleLapStart] as HTMLElement).focus();
  });

  test("矢印キーで送ると、続けて押した Enter で開けるよう、中央に来た額へフォーカスを移すこと", () => {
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
          continuation={null}
          onSelect={onSelect}
        />
      </MemoryRouter>,
    );
  });

  test("スクロール位置から間隔を求められなくても選んだゲームを中央の大きさで表示すること", () => {
    const selected = screen.getByRole("link", {
      name: "ウォーターソートを開く",
    });

    expect(selected.style.getPropertyValue("--proximity")).toBe("1.000");
    expect(within(selected).getByText("ウォーターソート")).toBeTruthy();
  });
});

describe("スライドの間隔が整数でない場合", () => {
  const step = 240.8;
  let carousel: HTMLElement;

  beforeEach(() => {
    renderGallery();
    carousel = getCarousel();
    for (const [position, item] of Array.from(carousel.children).entries()) {
      Object.defineProperty(item, "offsetLeft", {
        configurable: true,
        value: Math.round(75 + position * step),
      });
    }
  });

  test("中央の周に止まっている候補を、選んでいる大きさで見せること", () => {
    carousel.scrollLeft = Math.round(middleLapStart * step);

    fireEvent.scroll(carousel);

    const proximity = Number(
      screen
        .getByRole("link", { name: "ウォーターソートを開く" })
        .style.getPropertyValue("--proximity"),
    );
    expect(proximity).toBeGreaterThan(0.99);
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

describe("マウスで周の継ぎ目を越える場合", () => {
  const nextLapFirstSlide = games.length;
  const middleLap = Math.floor(lapCount / 2);
  const continuationText = "レベル 2 ・ 挑戦中 1問";

  function copiesOf(name: string) {
    return within(getCarousel())
      .getAllByRole("link", { hidden: true })
      .filter((link) => link.getAttribute("aria-label")?.startsWith(name));
  }

  beforeEach(() => {
    const { rerender } = renderGallery(1);
    onSelect.mockImplementation((index: number) =>
      rerender(
        <MemoryRouter>
          <GameSelectionGallery
            games={games}
            recordsTo="/records"
            selectedIndex={index}
            continuation={{ difficulty: "2", attemptedCount: 1 }}
            onSelect={onSelect}
          />
        </MemoryRouter>,
      ),
    );
  });
  afterEach(() => {
    onSelect.mockReset();
  });

  test("止まる前から、中央に来た複製と、移す先になる中央の周の複製だけを、選んでいる濃さで見せること", () => {
    scrollToSlide(nextLapFirstSlide, false);

    const selectedLaps = copiesOf("ウォーターソート").flatMap((copy, lap) =>
      copy.style.getPropertyValue("--proximity") === "1.000" ? [lap] : [],
    );
    expect(selectedLaps).toEqual([middleLap, middleLap + 1]);
  });

  describe("次の周の先頭まで送った場合", () => {
    let middleCopy: HTMLElement | undefined;
    let pictogramBefore: Element | null | undefined;

    beforeEach(() => {
      scrollToSlide(nextLapFirstSlide, false);
      middleCopy = copiesOf("ウォーターソート")[middleLap];
      pictogramBefore = middleCopy?.querySelector("svg");
    });

    test("止まって中央の周へ位置を移しても、移した先の姿を描き替えないこと", () => {
      fireEvent(getCarousel(), new Event("scrollend", { bubbles: true }));

      expect([
        getCarousel().scrollLeft,
        middleCopy?.querySelector("svg") === pictogramBefore,
        middleCopy?.getAttribute("aria-label"),
      ]).toEqual([middleLapStart * 240, true, "ウォーターソートを開く"]);
    });

    test("止まった後の続きを、中央の複製にだけ示して説明として結び付けること", () => {
      fireEvent(getCarousel(), new Event("scrollend", { bubbles: true }));

      const copies = copiesOf("ウォーターソート");
      const badgeIds = copies.map(
        (copy) => within(copy).queryByText(continuationText)?.id,
      );
      const describedBy = copies.map((copy) =>
        copy.getAttribute("aria-describedby"),
      );
      expect([badgeIds, describedBy]).toEqual([
        badgeIds.map((_, lap) =>
          lap === middleLap ? badgeIds[middleLap] : undefined,
        ),
        badgeIds.map((_, lap) =>
          lap === middleLap ? badgeIds[middleLap] : null,
        ),
      ]);
      expect(badgeIds[middleLap]).toBeTruthy();
    });

    test("中央の扱いになっていない複製を押しても、選んでいるゲームを開くこと", () => {
      const middleLapCopy = copiesOf("ウォーターソート")[middleLap];

      fireEvent.click(middleLapCopy as HTMLElement);

      expect(playSound).toHaveBeenLastCalledWith(
        appDecisionSound.playStartSound,
      );
    });
  });
});

describe("選んだゲームの情報", () => {
  test("挑戦中の問題は選択中のゲームにだけ表示すること", () => {
    renderGallery(1, { difficulty: "3", attemptedCount: 2 });
    const current = screen.getByRole("link", { name: "ナンプレを開く" });
    const badge = within(current).getByText("レベル 3 ・ 挑戦中 2問");
    expect(current.getAttribute("aria-describedby")).toBe(badge.id);
  });

  describe("挑戦中の問題が無い場合", () => {
    test("レベルのみ表示すること", () => {
      renderGallery(0, { difficulty: "1", attemptedCount: 0 });
      const current = screen.getByRole("link", {
        name: "ウォーターソートを開く",
      });
      expect(within(current).getByText("レベル 1")).toBeTruthy();
    });
  });

  test("未プレイのゲームには続きの情報を表示しないこと", () => {
    renderGallery();
    const current = screen.getByRole("link", {
      name: "ウォーターソートを開く",
    });
    expect(current.getAttribute("aria-describedby")).toBeNull();
  });
});

describe("額の中身", () => {
  const furnishedDistance = 6;

  function furnishedSlides() {
    return Array.from(getCarousel().children).flatMap((slide, index) =>
      within(slide as HTMLElement).queryByText(
        games[index % games.length]!.name,
      )
        ? [index - middleLapStart]
        : [],
    );
  }

  function slidesAround(center: number) {
    return Array.from(
      { length: 2 * furnishedDistance + 1 },
      (_, index) => center - furnishedDistance + index,
    );
  }

  beforeEach(() => {
    renderGallery();
  });

  test("開いたときは、中央の額とその近くの額だけ中身を作ること", () => {
    const furnished = furnishedSlides();

    expect(furnished).toEqual(slidesAround(0));
  });

  test("離れた周まで送ると、送った先の近くと、移す先になる中央の周の近くの中身を作ること", () => {
    scrollToSlide(5 * games.length, false);

    const furnished = furnishedSlides();

    expect(furnished).toEqual([
      ...slidesAround(0),
      ...slidesAround(5 * games.length),
    ]);
  });
});

describe("今の額から遠い候補へ Home キーで飛ぶ場合", () => {
  const manyGames = Array.from({ length: 20 }, (_, index) => ({
    ...games[0],
    to: `/puzzles/water-sort?copy=${index}` as "/puzzles/water-sort",
  }));
  const startIndex = 10;
  const startSlide = manyGames.length * Math.floor(lapCount / 2) + startIndex;
  let carousel: HTMLElement;

  beforeEach(() => {
    render(
      <MemoryRouter>
        <GameSelectionGallery
          games={manyGames}
          recordsTo="/records"
          selectedIndex={startIndex}
          continuation={null}
          onSelect={onSelect}
        />
      </MemoryRouter>,
    );
    carousel = getCarousel();
  });

  test("送り始めるときにまだ見えている、止まっていた額の中身を残すこと", () => {
    fireEvent.keyDown(carousel, { key: "Home" });
    const nameplate = within(
      carousel.children[startSlide] as HTMLElement,
    ).queryByText(games[0].name);

    expect(nameplate).not.toBeNull();
  });

  describe("止まらずに送っている途中の場合", () => {
    const passingSlide = startSlide + manyGames.length;

    beforeEach(() => {
      carousel.scrollLeft = passingSlide * 240;
      fireEvent.scroll(carousel);
    });

    test("送り始めるときにまだ見えている、通り過ぎる額の中身を残すこと", () => {
      fireEvent.keyDown(carousel, { key: "Home" });
      const nameplate = within(
        carousel.children[passingSlide] as HTMLElement,
      ).queryByText(games[0].name);

      expect(nameplate).not.toBeNull();
    });
  });
});

describe("設定", () => {
  beforeEach(() => {
    renderGallery();
  });

  test("設定を押すと、ゲームを選ぶ音を鳴らさずに設定のダイアログを開くこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "設定" }));

    const dialog = screen.getByRole("dialog", { name: "設定" });

    expect(dialog).toBeTruthy();
    expect(playSound).not.toHaveBeenCalled();
  });
});

describe("額に台紙の絵の元がある場合", () => {
  const sheetGames = games.map((game, index) => ({
    ...game,
    sheetPreview: {
      statuses: Array.from({ length: 40 }, () => "untouched" as const),
      columnCount: 8,
      rowCount: 5,
      firstRow: 0,
      lastOpenableRow: 0,
      appearanceKey: `sheet-${index}`,
      gameId: game.to,
      problemCount: 40,
      difficulty: "1",
    },
  }));

  function sheetGameIdsShown() {
    return Array.from(
      getCarousel().querySelectorAll<HTMLElement>("[data-sheet-game-id]"),
    ).map((sheet) => sheet.dataset.sheetGameId);
  }

  beforeEach(() => {
    render(
      <MemoryRouter>
        <GameSelectionGallery
          games={sheetGames}
          recordsTo="/records"
          selectedIndex={0}
          continuation={null}
          onSelect={onSelect}
        />
      </MemoryRouter>,
    );
  });

  test("送っている間は、止まっている額だけに台紙の全体を描くこと", () => {
    scrollToSlide(1, false);

    expect(sheetGameIdsShown()).toEqual(["/puzzles/water-sort"]);
  });

  test("送り終えたら、中央に止まった額に台紙の全体を描くこと", () => {
    scrollToSlide(1);

    expect(sheetGameIdsShown()).toEqual(["/puzzles/nanpure"]);
  });
});
