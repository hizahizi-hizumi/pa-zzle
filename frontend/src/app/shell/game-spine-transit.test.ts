import {
  gameSpineEnterCarrier,
  gameSpineLeaveCarrier,
} from "@/app/shell/game-spine-transit";

type Shelf = { games: readonly string[]; centered: string; opening?: string };

const SPINE_WIDTH = 50;

function openShelf({ games, centered, opening }: Shelf) {
  document.body.innerHTML = games
    .map((game) => {
      const isCentered = game === centered;
      return `<a data-shelf-slide="" href="/puzzles/${game}" ${game === opening ? "data-opening" : ""}>
        <span class="game-spine" ${isCentered ? 'data-screen-shared="spine"' : ""}>
          <span class="game-spine__name">${game}</span>
          <span class="game-spine__silhouette" ${isCentered ? 'data-screen-shared="silhouette"' : ""}></span>
        </span>
      </a>`;
    })
    .join("");
  for (const [index, spine] of document
    .querySelectorAll(".game-spine")
    .entries()) {
    spine.getBoundingClientRect = () =>
      new DOMRect(index * SPINE_WIDTH, 40, SPINE_WIDTH, 400);
  }
}

function openBook(game: string, { spineRect }: { spineRect?: DOMRect } = {}) {
  window.history.replaceState(null, "", `/puzzles/${game}`);
  for (const slide of document.querySelectorAll("[data-shelf-slide]")) {
    slide.remove();
  }
  document.body.insertAdjacentHTML(
    "beforeend",
    '<span data-screen-shared="spine"></span><div data-screen-shared="page"></div>',
  );
  const spine = document.querySelector('[data-screen-shared="spine"]');
  if (spine && spineRect) spine.getBoundingClientRect = () => spineRect;
}

function listGamesOf(selector: string): (string | null)[] {
  return Array.from(
    document.querySelectorAll(selector),
    (part) => part.closest("a")?.getAttribute("href") ?? null,
  );
}

const games = ["water-sort", "nanpure", "minesweeper"];

afterEach(() => {
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("style");
  window.history.replaceState(null, "", "/");
});

function readClosingInset(): string {
  return document.documentElement.style.getPropertyValue(
    "--screen-introduction-to",
  );
}

function findIntroduction(): Element | null {
  return document.querySelector(".game-introduction");
}

describe("gameSpineEnterCarrier", () => {
  describe("中央でない背表紙を押した場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      openShelf({ games, centered: "nanpure", opening: "water-sort" });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("押したゲームを登場させること", () => {
      void gameSpineEnterCarrier.before?.();
      const name = findIntroduction()?.textContent;

      expect(name).toBe("water-sort");
    });

    test("押した背表紙の位置から広げること", () => {
      const spine = document.querySelector("[data-opening] .game-spine");
      if (spine === null) throw new Error("押した背表紙が無い");
      spine.getBoundingClientRect = () =>
        new DOMRect(10, 40, window.innerWidth - 30, window.innerHeight - 100);
      void gameSpineEnterCarrier.before?.();
      const inset = document
        .querySelector<HTMLElement>(".game-introduction")
        ?.style.getPropertyValue("--game-introduction-from");

      expect(inset).toBe("40px 20px 60px 10px");
    });

    test("登場を見せ終えるまで、本を開くのを待たせること", async () => {
      const onShown = vi.fn();
      void Promise.resolve(gameSpineEnterCarrier.before?.()).then(onShown);
      await vi.advanceTimersByTimeAsync(0);
      const callsWhileShowing = onShown.mock.calls.length;
      await vi.runAllTimersAsync();

      expect(callsWhileShowing).toBe(0);
      expect(onShown).toHaveBeenCalledTimes(1);
    });

    describe("本が開いた場合", () => {
      beforeEach(() => {
        void gameSpineEnterCarrier.before?.();
        openBook("water-sort", {
          spineRect: new DOMRect(
            10,
            40,
            window.innerWidth - 30,
            window.innerHeight - 100,
          ),
        });
      });

      test("登場を片付けること", () => {
        gameSpineEnterCarrier.after?.(Promise.resolve());
        const introduction = findIntroduction();

        expect(introduction).toBeNull();
      });

      test("開いた本の背表紙の位置へ閉じること", () => {
        gameSpineEnterCarrier.after?.(Promise.resolve());
        const inset = readClosingInset();

        expect(inset).toBe("40px 20px 60px 10px");
      });
    });

    test("飛ばすと、登場の終わりを待たないこと", async () => {
      const shown = gameSpineEnterCarrier.before?.();
      gameSpineEnterCarrier.skip?.();

      await expect(shown).resolves.toBeUndefined();
    });
  });

  describe("押した背表紙が無い場合", () => {
    beforeEach(() => {
      openShelf({ games, centered: "nanpure" });
      document.documentElement.style.setProperty(
        "--screen-introduction-to",
        "40px",
      );
    });

    test("前の行き来で渡した閉じる先を残さないこと", () => {
      void gameSpineEnterCarrier.before?.();
      gameSpineEnterCarrier.after?.(Promise.resolve());
      const inset = readClosingInset();

      expect(inset).toBe("");
    });

    test("登場を挟まないこと", () => {
      void gameSpineEnterCarrier.before?.();
      const introduction = findIntroduction();

      expect(introduction).toBeNull();
    });
  });
});

describe("gameSpineLeaveCarrier", () => {
  describe("開いていたゲームが棚の中央にある場合", () => {
    beforeEach(() => {
      openBook("nanpure");
      gameSpineLeaveCarrier.before?.();
      openShelf({ games, centered: "nanpure" });
    });

    test("隣の背表紙に、集まってくる向きを付けること", () => {
      gameSpineLeaveCarrier.after?.(Promise.resolve());
      const before = listGamesOf('[data-shelf-side="before"]');
      const after = listGamesOf('[data-shelf-side="after"]');

      expect(before).toEqual(["/puzzles/water-sort"]);
      expect(after).toEqual(["/puzzles/minesweeper"]);
    });

    test("その背表紙へ収めること", () => {
      gameSpineLeaveCarrier.after?.(Promise.resolve());
      const spines = listGamesOf('[data-screen-shared="spine"]');

      expect(spines).toEqual(["/puzzles/nanpure"]);
    });
  });

  describe("末尾に / の付いた URL で開いていた場合", () => {
    beforeEach(() => {
      openBook("nanpure/");
      gameSpineLeaveCarrier.before?.();
      openShelf({ games, centered: "nanpure" });
    });

    test("同じゲームの背表紙へ収めること", () => {
      gameSpineLeaveCarrier.after?.(Promise.resolve());
      const spines = listGamesOf('[data-screen-shared="spine"]');

      expect(spines).toEqual(["/puzzles/nanpure"]);
    });
  });

  describe("開いていたゲームが棚に無い場合", () => {
    beforeEach(() => {
      openBook("tents");
      document.documentElement.style.setProperty("--screen-book-dx", "120px");
      gameSpineLeaveCarrier.before?.();
      openShelf({ games, centered: "nanpure" });
    });

    test("別のゲームの背表紙へ収めないこと", () => {
      gameSpineLeaveCarrier.after?.(Promise.resolve());
      const spines = listGamesOf('[data-screen-shared="spine"]');

      expect(spines).toEqual([]);
    });

    test("前の行き来で渡した距離を残さないこと", () => {
      gameSpineLeaveCarrier.after?.(Promise.resolve());
      const distance =
        document.documentElement.style.getPropertyValue("--screen-book-dx");

      expect(distance).toBe("");
    });
  });
});
