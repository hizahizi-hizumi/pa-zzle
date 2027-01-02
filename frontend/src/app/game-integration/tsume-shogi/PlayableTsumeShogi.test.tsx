import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import {
  _private,
  PlayableTsumeShogi,
} from "@/app/game-integration/tsume-shogi/PlayableTsumeShogi";
import type { DifficultyLevel } from "@/games/difficulty";
import { difficultyLevels } from "@/games/difficulty";
import { savePlayState } from "@/games/play-state-persistence";
import { TSUME_SHOGI_DISPLAY_NAME } from "@/games/tsume-shogi/display-name";
import { tsumeShogiPlayStateCodec } from "@/games/tsume-shogi/play/tsume-shogi-play-state";
import {
  createTsumeShogiResult,
  TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS,
} from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import { createTsumeShogiProblemIdentity } from "@/games/tsume-shogi/problem/problem";
import {
  listTsumeShogiPoolEntries,
  toTsumeShogiPooledProblem,
  tsumeShogiProblemPoolFile,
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

// プレイ画面は問題集の本体を読み込んだ後に描かれるので、ファイルの内容を先に置いておく。
tsumeShogiProblemPoolFile.store(problemPoolJson);

const internalDiagnostics = vi.hoisted(() => ({ available: false }));
const problemSeed = "tsume-shogi-play-view";

vi.mock("@/lib/internal-diagnostics", () => ({
  get internalDiagnosticsAvailable() {
    return internalDiagnostics.available;
  },
  buildRevision: null,
}));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.useRealTimers();
  internalDiagnostics.available = false;
});

function renderPlay(
  difficulty: DifficultyLevel,
  { identity } = selectTsumeShogiProblemForDifficulty(difficulty, problemSeed),
): void {
  renderPlayable(PlayableTsumeShogi, "tsume-shogi", {
    difficulty,
    problemId: createProblemId(identity),
  });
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

describe("PlayableTsumeShogi", () => {
  describe("定義済みの難易度の場合", () => {
    beforeEach(() => {
      renderPlay("1");
    });

    test("9×9の盤を表示すること", () => {
      const squares = within(getBoard()).getAllByRole("button");

      expect(squares).toHaveLength(81);
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay("1");
      openMenu();
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });
      const { poolVersion, problemId } = selected.poolReference;

      expect(within(dialog).getAllByText("レベル 1")).toHaveLength(2);
      expect(within(dialog).getByText(selected.identity.seed)).toBeTruthy();
      expect(
        within(dialog).getByText(`v${poolVersion} / ${problemId}`),
      ).toBeTruthy();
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
      renderPlay("1");
    });

    test("待ったを押すと、指した手を取り消して見出しの手数を0に戻すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      const playedPlies = screen.getByText("手数").parentElement;

      expect(playedPlies?.textContent).toMatch(/^手数\s*0$/);
    });
  });

  describe("指している途中の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderPlay("1");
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

    const promotedPiece = getTsumeShogiPieceAt(
      applyTsumeShogiMove(promotable.problem.initialPosition, promotable.move),
      promotable.move.to,
    );
    const promotedLabel = `${formatTsumeShogiSquare(promotable.move.to)} 攻方の${tsumeShogiPieceNames[promotedPiece?.type ?? "king"]}`;

    beforeEach(() => {
      renderPlay(promotable.difficulty, promotable);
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

    test("成を選ぶと成った駒で指すこと", () => {
      fireEvent.click(
        within(screen.getByRole("group", { name: "成・不成" })).getByRole(
          "button",
          { name: "成" },
        ),
      );

      const picker = screen.queryByRole("group", { name: "成・不成" });
      const destination = getSquare(promotable.move.to).getAttribute(
        "aria-label",
      );

      expect(picker).toBeNull();
      expect(destination).toBe(promotedLabel);
    });
  });

  describe("レベル 3 の5問目を開いた場合", () => {
    const requested = toTsumeShogiPooledProblem("3", 4);

    beforeEach(() => {
      renderPlay("3", requested);
    });

    test("その問題の手数を見出しに出すこと", () => {
      const header = screen.getByRole("heading", {
        name: TSUME_SHOGI_DISPLAY_NAME,
      }).parentElement!;
      const plies = within(header).getByText(`${requested.problem.plies}手詰`);

      expect(plies).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    plies: 5,
    rootChecks: 12,
    plausibleWrong: 13,
    deepDecoyCount: 8,
  };
  const poolReference = { poolVersion: "1", problemId: "5-17" };
  const completed = {
    difficulty: "5",
    problemIdentity: createTsumeShogiProblemIdentity(5, 50, {
      minimum: 10,
      maximum: 99,
    }),
    startedAt: 1_000,
    completedAt: 173_800,
    result: createTsumeShogiResult(
      {
        elapsedMs: 172_800,
        wrongCheckCount: 1,
        refutationViewCount: 2,
        returnCount: 1,
        undoCount: 1,
        restartCount: 0,
        illegalInputCount: 3,
        inputCount: 20,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量と、遊んだ問題の問題集の位置を記録に残すこと", () => {
    const record = createPlayRecord(completed, poolReference);

    expect(record.payload.workload).toEqual(workload);
    expect(record.payload.poolReference).toEqual(poolReference);
  });
});
