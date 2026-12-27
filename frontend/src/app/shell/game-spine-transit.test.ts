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

function openBook(game: string) {
  window.history.replaceState(null, "", `/puzzles/${game}`);
  document.body.innerHTML =
    '<span data-screen-shared="spine"></span><div data-screen-shared="page"></div>';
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

describe("gameSpineEnterCarrier", () => {
  describe("中央の背表紙を押した場合", () => {
    beforeEach(() => {
      openShelf({ games, centered: "nanpure", opening: "nanpure" });
    });

    test("隣の背表紙に、離れていく向きを付けること", () => {
      gameSpineEnterCarrier.before?.();
      const before = listGamesOf('[data-shelf-side="before"]');
      const after = listGamesOf('[data-shelf-side="after"]');

      expect(before).toEqual(["/puzzles/water-sort"]);
      expect(after).toEqual(["/puzzles/minesweeper"]);
    });
  });

  describe("中央でない背表紙を押した場合", () => {
    beforeEach(() => {
      openShelf({ games, centered: "nanpure", opening: "water-sort" });
    });

    test("押した背表紙とその影絵だけを運ぶこと", () => {
      gameSpineEnterCarrier.before?.();
      const spines = listGamesOf('[data-screen-shared="spine"]');
      const silhouettes = listGamesOf('[data-screen-shared="silhouette"]');

      expect(spines).toEqual(["/puzzles/water-sort"]);
      expect(silhouettes).toEqual(["/puzzles/water-sort"]);
    });
  });

  describe("前の行き来で付けた向きが、押した背表紙に残っている場合", () => {
    beforeEach(() => {
      openShelf({ games, centered: "nanpure", opening: "water-sort" });
      const spine = document.querySelector<HTMLElement>(".game-spine");
      if (spine) spine.dataset.shelfSide = "before";
    });

    test("運ぶ背表紙から外すこと", () => {
      gameSpineEnterCarrier.before?.();
      const conflicting = listGamesOf(
        '[data-screen-shared="spine"][data-shelf-side]',
      );

      expect(conflicting).toEqual([]);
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
