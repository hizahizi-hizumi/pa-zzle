import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import {
  createMemoryRouter,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
} from "react-router";
import { tsumeShogiCatalogEntry } from "@/app/game-integration/tsume-shogi/tsume-shogi-catalog-entry";
import { difficultyLevels } from "@/games/difficulty";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import { TSUME_SHOGI_DISPLAY_NAME } from "@/games/tsume-shogi/display-name";
import { tsumeShogiPlayStateCodec } from "@/games/tsume-shogi/play/tsume-shogi-play-state";
import { TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS } from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import {
  listTsumeShogiPoolEntries,
  storeTsumeShogiProblemPool,
  toTsumeShogiPooledProblem,
} from "@/games/tsume-shogi/problem/problem-pool";
import problemPoolJson from "@/games/tsume-shogi/problem/problem-pool.json";
import { selectTsumeShogiProblemForDifficulty } from "@/games/tsume-shogi/problem-selection";
import {
  applyTsumeShogiMove,
  formatTsumeShogiMoveUsi,
  listTsumeShogiAttackerChecks,
  listTsumeShogiLegalMoves,
  type TsumeShogiMove,
} from "@/games/tsume-shogi/puzzle/moves";
import {
  getTsumeShogiPieceAt,
  type TsumeShogiSquare,
} from "@/games/tsume-shogi/puzzle/position";
import {
  chooseTsumeShogiSessionPromotion,
  createTsumeShogiSession,
  playTsumeShogiSessionDefenderReply,
  type TsumeShogiSession,
  tapTsumeShogiSessionHand,
  tapTsumeShogiSessionSquare,
} from "@/games/tsume-shogi/session/session";
import {
  formatTsumeShogiSquare,
  tsumeShogiHandPieceNames,
  tsumeShogiPieceNames,
} from "@/games/tsume-shogi/ui/piece-label";
import { testPlayUrl } from "@/testing/play-url";
import { TsumeShogiPlayView } from "@/views/TsumeShogiPlayView";

// 問題集の本体は画面を開いたときに読み込むので、テストではファイルの内容を先に置いておく。
storeTsumeShogiProblemPool(problemPoolJson);

const internalDiagnostics = vi.hoisted(() => ({ available: false }));
const problemSeed = "tsume-shogi-play-view";

vi.mock("@/lib/internal-diagnostics", () => ({
  get internalDiagnosticsAvailable() {
    return internalDiagnostics.available;
  },
  buildRevision: null,
}));

const problemPool = vi.hoisted(() => ({
  status: "loaded" as "loading" | "loaded" | "failed",
}));

vi.mock("@/games/tsume-shogi/play/use-tsume-shogi-problem-pool", () => ({
  useTsumeShogiProblemPool: () => problemPool.status,
}));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.useRealTimers();
  internalDiagnostics.available = false;
  problemPool.status = "loaded";
});

function renderAt(path: string): void {
  render(
    <MemoryRouter
      initialEntries={[
        testPlayUrl(tsumeShogiCatalogEntry, path, (difficulty) =>
          createProblemId(
            selectTsumeShogiProblemForDifficulty(difficulty, problemSeed)
              .identity,
          ),
        ),
      ]}
    >
      <Routes>
        <Route
          path="/puzzles/tsume-shogi/play/:problemId"
          element={<TsumeShogiPlayView />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

type PlayRouter = ReturnType<typeof createMemoryRouter>;

function renderRouterAt(path: string): PlayRouter {
  const router = createMemoryRouter(
    [
      {
        path: "/puzzles/tsume-shogi/play/:problemId",
        element: <TsumeShogiPlayView />,
      },
    ],
    {
      initialEntries: [
        testPlayUrl(tsumeShogiCatalogEntry, path, (difficulty) =>
          createProblemId(
            selectTsumeShogiProblemForDifficulty(difficulty, problemSeed)
              .identity,
          ),
        ),
      ],
    },
  );
  render(<RouterProvider router={router} />);
  return router;
}

function readProblemId(router: PlayRouter): string | null {
  return router.state.location.pathname.split("/").at(-1) ?? null;
}

function openMenu(): void {
  fireEvent.pointerDown(screen.getByRole("button", { name: "その他の操作" }), {
    button: 0,
    ctrlKey: false,
  });
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "盤" });
}

function waitForDefenderReply(): void {
  act(() => {
    vi.advanceTimersByTime(TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS);
  });
}

function getSquare(square: TsumeShogiSquare): HTMLElement {
  return within(getBoard()).getByRole("button", {
    name: new RegExp(`^${formatTsumeShogiSquare(square)}( |$)`),
  });
}

function playAttackerMove(move: TsumeShogiMove): void {
  fireEvent.click(
    move.kind === "drop"
      ? within(screen.getByRole("group", { name: "攻方の持駒" })).getByRole(
          "button",
          {
            name: new RegExp(`^${tsumeShogiHandPieceNames[move.pieceType]} `),
          },
        )
      : getSquare(move.from),
  );
  fireEvent.click(getSquare(move.to));
  const promotionPicker = screen.queryByRole("group", { name: "成・不成" });
  if (promotionPicker && move.kind === "board") {
    fireEvent.click(
      within(promotionPicker).getByRole("button", {
        name: move.promote ? "成" : "不成",
      }),
    );
  }
}

const selected = selectTsumeShogiProblemForDifficulty("1", problemSeed);
const initialPosition = selected.problem.initialPosition;
const [firstMove] = selected.problem.mainLine as [TsumeShogiMove];
const checkUsis = new Set(
  listTsumeShogiAttackerChecks(initialPosition).map(formatTsumeShogiMoveUsi),
);
// 成・不成の片方だけが王手になる移動はその手が指されるので、成・不成のどちらでも王手にならない手を選ぶ。
const nonCheck = listTsumeShogiLegalMoves(initialPosition).find(
  (move) =>
    !checkUsis.has(formatTsumeShogiMoveUsi(move)) &&
    (move.kind === "drop" ||
      !checkUsis.has(
        formatTsumeShogiMoveUsi({ ...move, promote: !move.promote }),
      )),
) as TsumeShogiMove;

/** 初期局面に、成・不成のどちらで指しても王手になる盤上の駒の移動がある問題集の問題と、その成る手。 */
function findPromotableCheck() {
  for (const { id: difficulty } of difficultyLevels) {
    for (const [index] of listTsumeShogiPoolEntries(difficulty).entries()) {
      const pooled = toTsumeShogiPooledProblem(difficulty, index);
      const checks = listTsumeShogiAttackerChecks(
        pooled.problem.initialPosition,
      );
      const usis = new Set(checks.map(formatTsumeShogiMoveUsi));
      const move = checks.find(
        (check) =>
          check.kind === "board" &&
          check.promote &&
          usis.has(formatTsumeShogiMoveUsi({ ...check, promote: false })),
      );
      if (move?.kind === "board") return { ...pooled, difficulty, move };
    }
  }
  throw new Error("No pooled problem has a promotable check");
}

function tapFirstMoveSource(session: TsumeShogiSession): TsumeShogiSession {
  return firstMove.kind === "drop"
    ? tapTsumeShogiSessionHand(session, firstMove.pieceType)
    : tapTsumeShogiSessionSquare(session, firstMove.from, session.startedAt);
}

function getMoveSource(move: TsumeShogiMove): HTMLElement {
  return move.kind === "drop"
    ? within(screen.getByRole("group", { name: "攻方の持駒" })).getByRole(
        "button",
        {
          name: new RegExp(`^${tsumeShogiHandPieceNames[move.pieceType]} `),
        },
      )
    : getSquare(move.from);
}

describe("TsumeShogiPlayView", () => {
  describe("定義済みの難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/tsume-shogi/play/1");
    });

    test("遊び方を自動では開かないこと", () => {
      const dialog = screen.queryByRole("dialog");

      expect(dialog).toBeNull();
    });

    test("9×9の盤を表示すること", () => {
      const squares = within(getBoard()).getAllByRole("button");

      expect(squares).toHaveLength(81);
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt("/puzzles/tsume-shogi/play/1");
      openMenu();
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });
      const { poolVersion, problemId } = selected.poolReference;

      // 出題した難易度と、分析し直した分類。
      expect(within(dialog).getAllByText("レベル 1")).toHaveLength(2);
      expect(within(dialog).getByText(selected.identity.seed)).toBeTruthy();
      expect(
        within(dialog).getByText(`v${poolVersion} / ${problemId}`),
      ).toBeTruthy();
    });
  });

  describe("問題集を読み込んでいる場合", () => {
    beforeEach(() => {
      problemPool.status = "loading";
      renderAt("/puzzles/tsume-shogi/play/1");
    });

    test("盤も案内も出さないこと", () => {
      const board = screen.queryByRole("group", { name: "盤" });
      const alert = screen.queryByRole("alert");

      expect(board).toBeNull();
      expect(alert).toBeNull();
    });
  });

  describe("問題集を読み込めなかった場合", () => {
    beforeEach(() => {
      problemPool.status = "failed";
      renderAt("/puzzles/tsume-shogi/play/1");
    });

    test("盤を出さず、読み込めなかったことと開き直す案内を出すこと", () => {
      const board = screen.queryByRole("group", { name: "盤" });
      const message = screen.getByText("問題を読み込めませんでした");
      const guide = screen.getByText(
        "通信できることを確かめて、もう一度開いてください。",
      );

      expect(board).toBeNull();
      expect(message).toBeTruthy();
      expect(guide).toBeTruthy();
    });
  });

  describe("未定義の難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/tsume-shogi/play/9");
    });

    test("選べない難易度であることを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は現在遊べません");
      const backLink = screen.getByRole("link", { name: "問題選択へ戻る" });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/tsume-shogi");
    });
  });

  describe("作意の初手と玉方の応手まで指したプレイを読み戻した場合", () => {
    beforeEach(() => {
      const startedAt = Date.now();
      const selectedSession = tapFirstMoveSource(
        createTsumeShogiSession(selected.problem, startedAt),
      );
      const movedSession = tapTsumeShogiSessionSquare(
        selectedSession,
        firstMove.to,
        startedAt + 1_000,
      );
      const attackedSession =
        movedSession.promotionChoice && firstMove.kind === "board"
          ? chooseTsumeShogiSessionPromotion(
              movedSession,
              firstMove.promote,
              startedAt + 1_000,
            )
          : movedSession;
      savePlayState(
        "tsume-shogi",
        createProblemId(selected.identity),
        {
          session: playTsumeShogiSessionDefenderReply(attackedSession),
          restoredTurn: null,
          operation: null,
          progress: "playing",
          problemIdentity: selected.identity,
          workload: selected.workload,
          poolReference: selected.poolReference,
        },
        tsumeShogiPlayStateCodec,
      );
      renderAt("/puzzles/tsume-shogi/play/1");
    });

    test("待ったを押すと、指した手を取り消して見出しの手数を0に戻すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      const playedPlies = screen.getByText("手数").parentElement?.textContent;

      expect(playedPlies).toBe("手数0");
    });
  });

  describe("指している途中の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderAt("/puzzles/tsume-shogi/play/1");
    });

    test("作意どおりに指すと、玉方が応手し、見出しの手数を2にすること", () => {
      const [, defenderMove] = selected.problem.mainLine as [
        TsumeShogiMove,
        TsumeShogiMove,
      ];
      playAttackerMove(firstMove);
      waitForDefenderReply();

      const defenderSquare = getSquare(defenderMove.to).getAttribute(
        "aria-label",
      );
      const playedPlies = screen.getByText("手数").parentElement?.textContent;

      expect(defenderSquare).toMatch(/ 玉方の/);
      expect(playedPlies).toBe("手数2");
    });

    describe("王手を指す駒を選び、指す升にフォーカスがある場合", () => {
      let destination: HTMLElement;

      beforeEach(() => {
        fireEvent.click(getMoveSource(firstMove));
        destination = getSquare(firstMove.to);
        destination.focus();
      });

      test("指すと、玉方の応手を待つ間は指した升のフォーカスを残したまま、盤の升を押せなくすること", () => {
        fireEvent.click(destination);
        const promotionPicker = screen.queryByRole("group", {
          name: "成・不成",
        });
        if (promotionPicker && firstMove.kind === "board") {
          fireEvent.click(
            within(promotionPicker).getByRole("button", {
              name: firstMove.promote ? "成" : "不成",
            }),
          );
          getSquare(firstMove.to).focus();
        }

        const playedSquare = getSquare(firstMove.to);

        expect(document.activeElement).toBe(playedSquare);
        expect(playedSquare.getAttribute("aria-disabled")).toBe("true");
      });
    });

    test("王手にならない手は着手させないこと", () => {
      const sourceLabel = getMoveSource(nonCheck).getAttribute("aria-label");
      playAttackerMove(nonCheck);

      expect(screen.getByRole("status").textContent).toBe("");
      expect(getMoveSource(nonCheck).getAttribute("aria-label")).toBe(
        sourceLabel,
      );
      expect(getMoveSource(nonCheck).getAttribute("aria-pressed")).toBe("true");
      expect(screen.getByText("指せません")).toBeTruthy();
    });
  });

  describe("成・不成のどちらも王手になる移動を選んだ場合", () => {
    const promotable = findPromotableCheck();

    function getLabelAfterMove(promote: boolean): string {
      const position = applyTsumeShogiMove(promotable.problem.initialPosition, {
        ...promotable.move,
        promote,
      });
      const piece = getTsumeShogiPieceAt(position, promotable.move.to);
      return `${formatTsumeShogiSquare(promotable.move.to)} 攻方の${tsumeShogiPieceNames[piece?.type ?? "king"]}`;
    }

    beforeEach(() => {
      renderAt(
        `/puzzles/tsume-shogi/play/${promotable.difficulty}?problem=${createProblemId(promotable.identity)}`,
      );
      fireEvent.click(getSquare(promotable.move.from));
      fireEvent.click(getSquare(promotable.move.to));
    });

    test("成・不成を選ぶまで駒を動かさないこと", () => {
      const picker = screen.getByRole("group", { name: "成・不成" });

      expect(picker).toBeTruthy();
      expect(
        getSquare(promotable.move.from).getAttribute("aria-label"),
      ).toMatch(/ 攻方の/);
    });

    const choices = [
      ["成", true],
      ["不成", false],
    ] as const;

    test.each(choices)("%sを選ぶとその駒で指すこと", (choice, promote) => {
      fireEvent.click(
        within(screen.getByRole("group", { name: "成・不成" })).getByRole(
          "button",
          { name: choice },
        ),
      );

      expect(screen.queryByRole("group", { name: "成・不成" })).toBeNull();
      expect(getSquare(promotable.move.to).getAttribute("aria-label")).toBe(
        getLabelAfterMove(promote),
      );
    });
  });

  describe("プレイURLの問題ID", () => {
    const requested = toTsumeShogiPooledProblem("3", 4);
    const requestedProblemId = createProblemId(requested.identity);
    let router: PlayRouter;

    describe("問題集にある問題IDで開いた場合", () => {
      beforeEach(() => {
        router = renderRouterAt(
          `/puzzles/tsume-shogi/play/3?problem=${requestedProblemId}`,
        );
      });

      test("その問題で始めURLを置き換えないこと", () => {
        const problemId = readProblemId(router);
        const header = screen.getByRole("heading", {
          name: TSUME_SHOGI_DISPLAY_NAME,
        }).parentElement;
        const plies = header
          ? within(header).getByText(`${requested.problem.plies}手詰`)
          : null;

        expect(problemId).toBe(requestedProblemId);
        expect(router.state.historyAction).toBe("POP");
        expect(plies).toBeTruthy();
      });
    });

    describe("存在しない問題IDで開いた場合", () => {
      beforeEach(() => {
        router = renderRouterAt("/puzzles/tsume-shogi/play/1?problem=invalid");
      });

      test("指定した問題を開けないことを知らせ、別の問題へ置き換えないこと", () => {
        expect(screen.getByText("この問題は現在遊べません")).toBeTruthy();
        expect(readProblemId(router)).toBe("invalid");
        expect(router.state.historyAction).toBe("POP");
      });
    });
  });
});
