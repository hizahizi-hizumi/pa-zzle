import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import {
  type FukumenzanSelection,
  fukumenzanPlayStateCodec,
} from "@/games/fukumenzan/play/fukumenzan-play-state";
import { createFukumenzanProblemIdentity } from "@/games/fukumenzan/problem/problem";
import { selectFukumenzanProblemById } from "@/games/fukumenzan/problem-selection";
import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";
import {
  createFukumenzanSession,
  placeFukumenzanSessionDigit,
} from "@/games/fukumenzan/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import { FukumenzanPlayView } from "@/views/FukumenzanPlayView";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));

vi.mock("@/lib/internal-diagnostics", () => ({
  get internalDiagnosticsAvailable() {
    return internalDiagnostics.available;
  },
  buildRevision: null,
}));

afterEach(() => {
  cleanup();
  internalDiagnostics.available = false;
  window.localStorage.clear();
  window.sessionStorage.clear();
  Reflect.deleteProperty(document, "elementFromPoint");
});

// レベル1の問題。文字は M B D F L の順で、121 + 981 = 1102 で解ける。
const identity = createFukumenzanProblemIdentity({
  addends: ["MBM", "DFM"],
  result: "MMLB",
});
const problemId = createProblemId(identity);
const playPath = `/puzzles/fukumenzan/play/${problemId}`;
const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };

/** 文字に札を入れ、メモの切り替えと選びを持つプレイを、プレイ画面が読み戻す所へ保存する。 */
function saveFukumenzanPlay({
  placements = [],
  notesMode = false,
  selection = null,
}: {
  placements?: readonly (readonly [letter: number, digit: FukumenzanDigit])[];
  notesMode?: boolean;
  selection?: FukumenzanSelection;
}): void {
  const startedAt = Date.now();
  const pooled = selectFukumenzanProblemById("1", problemId)!;
  const session = placements.reduce(
    (current, [letter, digit]) =>
      placeFukumenzanSessionDigit(current, letter, digit, startedAt + 1_000),
    createFukumenzanSession(pooled.problem, startedAt),
  );
  savePlayState(
    "fukumenzan",
    problemId,
    {
      problemIdentity: identity,
      workload: pooled.workload,
      session,
      progress: "playing",
      operation: null,
      notesMode,
      selection,
    },
    fukumenzanPlayStateCodec,
  );
}

function LocationPath() {
  return <output aria-label="プレイURL">{useLocation().pathname}</output>;
}

function renderAt(path: string): void {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/puzzles/fukumenzan/play/:problemId"
          element={
            <>
              <FukumenzanPlayView />
              <LocationPath />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

function getEquation() {
  return within(screen.getByRole("group", { name: "式" }));
}

function getCardRow() {
  return within(screen.getByRole("group", { name: "札" }));
}

function readTiles(letter: string): string[] {
  return getEquation()
    .getAllByRole("button", {
      name: new RegExp(`^${letter}( に \\d|（候補 \\d+）)?$`),
    })
    .map((tile) => tile.textContent ?? "");
}

describe("FukumenzanPlayView", () => {
  describe("問題集の問題 ID で開いた場合", () => {
    beforeEach(() => {
      renderAt(playPath);
    });

    test("空の式と 0〜9 の札を並べ、その問題 ID の URL を示すこと", () => {
      const tiles = getEquation().getAllByRole("button");
      const cards = getCardRow().getAllByRole("button");
      const path = screen.getByRole("status", { name: "プレイURL" });

      expect(tiles.map((tile) => tile.textContent).join("")).toBe("MBMDFMMMLB");
      expect(cards.map((card) => card.textContent)).toEqual([..."0123456789"]);
      expect(path.textContent).toBe(playPath);
    });

    describe("指を離す位置の下に F がある場合", () => {
      beforeEach(() => {
        const [target] = getEquation().getAllByRole("button", { name: "F" });
        // 指を離した位置の下だけに文字を置く。
        document.elementFromPoint = vi.fn((x: number, y: number) =>
          x === 10 && y === 100 ? target! : null,
        );
      });

      test("札を押したまま運んで離すと、F に札が入ること", () => {
        const card = getCardRow().getByRole("button", { name: "8 の札" });
        fireEvent.pointerDown(card, {
          ...touch,
          button: 0,
          clientX: 10,
          clientY: 300,
        });
        fireEvent.pointerMove(card, { ...touch, clientX: 10, clientY: 200 });
        fireEvent.pointerUp(card, { ...touch, clientX: 10, clientY: 100 });

        const fTiles = readTiles("F");

        expect(fTiles).toEqual(["8"]);
      });
    });
  });

  describe("M に札を入れたプレイを読み戻した場合", () => {
    beforeEach(() => {
      saveFukumenzanPlay({ placements: [[0, 1]] });
      renderAt(playPath);
    });

    test("待ったを押すと、入れた札を列へ戻すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      const mTiles = readTiles("M");

      expect(mTiles).toEqual(["M", "M", "M", "M", "M"]);
    });
  });

  describe("M と D の順に札を入れて M を選んだプレイを読み戻した場合", () => {
    beforeEach(() => {
      saveFukumenzanPlay({
        placements: [
          [0, 1],
          [2, 9],
        ],
        selection: { kind: "letter", letter: 0 },
      });
      renderAt(playPath);
    });

    test("札の並びの空いた所を押すと、M の札だけを列へ戻すこと", () => {
      fireEvent.click(
        getCardRow().getByRole("button", { name: "1 の札の場所" }),
      );

      const mTiles = readTiles("M");
      const dTiles = readTiles("D");
      const card = getCardRow().queryByRole("button", { name: "1 の札" });

      expect(mTiles).toEqual(["M", "M", "M", "M", "M"]);
      expect(dTiles).toEqual(["9"]);
      expect(card).not.toBeNull();
    });
  });

  describe("メモをオンにして D を選んだプレイを読み戻した場合", () => {
    beforeEach(() => {
      saveFukumenzanPlay({
        notesMode: true,
        selection: { kind: "letter", letter: 2 },
      });
      renderAt(playPath);
    });

    test("札を押すと、D に候補を書き、札は入れないこと", () => {
      fireEvent.click(getCardRow().getByRole("button", { name: "0 の札" }));

      const dTiles = readTiles("D");
      const writtenCard = getCardRow().queryByRole("button", {
        name: "0 の札（候補に書いた）",
      });

      expect(dTiles).toEqual(["D0"]);
      expect(writtenCard).not.toBeNull();
    });
  });

  describe("存在しない問題 ID で開いた場合", () => {
    beforeEach(() => renderAt("/puzzles/fukumenzan/play/invalid"));

    test("別の問題にすり替えず、開けないことを知らせること", () => {
      const notice = screen.getByText("この問題は現在遊べません");

      expect(notice).toBeTruthy();
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt(playPath);
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から、出題中の問題の式を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = within(screen.getByRole("dialog", { name: "検証情報" }));

      expect(dialog.getByText("MBM+DFM=MMLB")).toBeTruthy();
    });
  });
});
