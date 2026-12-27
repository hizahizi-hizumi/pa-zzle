import { createProblemId } from "@pa-zzle/shared/problem-id";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import {
  _private,
  PlayableFukumenzan,
} from "@/app/game-integration/fukumenzan/PlayableFukumenzan";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import {
  type FukumenzanSelection,
  fukumenzanPlayStateCodec,
} from "@/games/fukumenzan/play/fukumenzan-play-state";
import { createFukumenzanResult } from "@/games/fukumenzan/play/use-fukumenzan-play";
import { createFukumenzanProblemIdentity } from "@/games/fukumenzan/problem/problem";
import { selectFukumenzanProblemById } from "@/games/fukumenzan/problem-selection";
import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";
import {
  createFukumenzanSession,
  placeFukumenzanSessionDigit,
} from "@/games/fukumenzan/session/session";
import { savePlayState } from "@/games/play-state-persistence";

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

const identity = createFukumenzanProblemIdentity({
  addends: ["MBM", "DFM"],
  result: "MMLB",
});
const problemId = createProblemId(identity);
const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };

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

function renderPlay(): void {
  renderPlayable(PlayableFukumenzan, "fukumenzan", {
    difficulty: "1",
    problemId: problemId,
  });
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

describe("PlayableFukumenzan", () => {
  describe("問題集の問題 ID で開いた場合", () => {
    beforeEach(() => {
      renderPlay();
    });

    test("空の式と 0〜9 の札を並べること", () => {
      const tiles = getEquation().getAllByRole("button");
      const cards = getCardRow().getAllByRole("button");

      expect(tiles.map((tile) => tile.textContent).join("")).toBe("MBMDFMMMLB");
      expect(cards.map((card) => card.textContent)).toEqual([..."0123456789"]);
    });

    describe("指を離す位置の下に F がある場合", () => {
      beforeEach(() => {
        const [target] = getEquation().getAllByRole("button", { name: "F" });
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

        expect(fTiles).toEqual(["8F"]);
      });
    });
  });

  describe("M に札を入れたプレイを読み戻した場合", () => {
    beforeEach(() => {
      saveFukumenzanPlay({ placements: [[0, 1]] });
      renderPlay();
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
      renderPlay();
    });

    test("札の並びの空いた所を押すと、M の札だけを列へ戻すこと", () => {
      fireEvent.click(
        getCardRow().getByRole("button", { name: "1 の札の場所" }),
      );

      const mTiles = readTiles("M");
      const dTiles = readTiles("D");
      const card = getCardRow().queryByRole("button", { name: "1 の札" });

      expect(mTiles).toEqual(["M", "M", "M", "M", "M"]);
      expect(dTiles).toEqual(["9D"]);
      expect(card).not.toBeNull();
    });
  });

  describe("メモをオンにして D を選んだプレイを読み戻した場合", () => {
    beforeEach(() => {
      saveFukumenzanPlay({
        notesMode: true,
        selection: { kind: "letter", letter: 2 },
      });
      renderPlay();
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

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay();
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

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = { letterCount: 8, letterCellCount: 15, splitCount: 1 };
  const completed = {
    difficulty: "4",
    problemIdentity: createFukumenzanProblemIdentity({
      addends: ["SEND", "MORE"],
      result: "MONEY",
    }),
    startedAt: 1_000,
    completedAt: 241_000,
    result: createFukumenzanResult(
      {
        elapsedMs: 240_000,
        undoCount: 1,
        restartCount: 0,
        placeCount: 9,
        returnCount: 1,
        noteToggleCount: 6,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
