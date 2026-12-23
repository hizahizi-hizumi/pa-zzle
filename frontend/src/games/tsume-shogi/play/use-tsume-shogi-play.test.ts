import { act, cleanup, renderHook } from "@testing-library/react";

import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import { createProblemSeed } from "@/games/problem-seed";
import type { TsumeShogiOperation } from "@/games/tsume-shogi/play/tsume-shogi-operation";
import {
  type TsumeShogiPlayState,
  tsumeShogiPlayStateCodec,
} from "@/games/tsume-shogi/play/tsume-shogi-play-state";
import {
  _private,
  formatTsumeShogiSquareKey,
  listTsumeShogiBoardPieceIds,
  TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS,
  type TsumeShogiPlay,
  useTsumeShogiPlay,
} from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import { storeTsumeShogiProblemPool } from "@/games/tsume-shogi/problem/problem-pool";
import problemPoolJson from "@/games/tsume-shogi/problem/problem-pool.json";
import { selectTsumeShogiProblemForDifficulty } from "@/games/tsume-shogi/problem-selection";
import {
  formatTsumeShogiMoveUsi,
  parseTsumeShogiMoveUsi,
  type TsumeShogiMove,
} from "@/games/tsume-shogi/puzzle/moves";
import {
  createTsumeShogiPosition,
  listTsumeShogiBoardPieces,
} from "@/games/tsume-shogi/puzzle/position";
import {
  chooseTsumeShogiSessionPromotion,
  createTsumeShogiSession,
  playTsumeShogiSessionDefenderReply,
  type TsumeShogiSession,
  type TsumeShogiSessionTurn,
  tapTsumeShogiSessionHand,
  tapTsumeShogiSessionSquare,
  undoTsumeShogiSession,
} from "@/games/tsume-shogi/session/session";

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

// 問題集の本体は画面を開いたときに読み込むので、テストではファイルの内容を先に置いておく。
storeTsumeShogiProblemPool(problemPoolJson);

type HookResult = { current: TsumeShogiPlay };

const difficulty = "2";
const seed = "use-tsume-shogi-play-a";
const pooled = selectTsumeShogiProblemForDifficulty(difficulty, seed);
// 作意の初手（9f9e）は敵陣に入らないので、成・不成を選ばずに指せる。
const fivePly = selectTsumeShogiProblemForDifficulty("3", seed);
const fivePlyId = createProblemId(fivePly.identity);
const fivePlyMainLine = fivePly.problem.mainLine;
const startedAt = 1_000;
const operatedAt = 2_000;

function selectAttackerPiece(
  session: TsumeShogiSession,
  move: TsumeShogiMove,
): TsumeShogiSession {
  return move.kind === "drop"
    ? tapTsumeShogiSessionHand(session, move.pieceType)
    : tapTsumeShogiSessionSquare(session, move.from, operatedAt);
}

function playMainLine(plies: number): TsumeShogiSession {
  let session = createTsumeShogiSession(fivePly.problem, startedAt);
  for (const [index, move] of fivePlyMainLine.slice(0, plies).entries()) {
    if (index % 2 === 1) continue;

    session = tapTsumeShogiSessionSquare(
      selectAttackerPiece(session, move),
      move.to,
      operatedAt,
    );
    if (session.promotionChoice) {
      session = chooseTsumeShogiSessionPromotion(
        session,
        move.kind === "board" && move.promote,
        operatedAt,
      );
    }
    session = playTsumeShogiSessionDefenderReply(session);
  }
  return session;
}

const afterFirstTurn = playMainLine(2);
const afterSecondTurn = playMainLine(4);

function createPlayState(
  session: TsumeShogiSession,
  restoredTurn: TsumeShogiSessionTurn | null = null,
): TsumeShogiPlayState {
  return {
    session,
    restoredTurn,
    operation: null,
    progress: "playing",
    problemIdentity: fivePly.identity,
    workload: fivePly.workload,
    poolReference: fivePly.poolReference,
  };
}

function saveFivePlyPlay(state: TsumeShogiPlayState): void {
  savePlayState("tsume-shogi", fivePlyId, state, tsumeShogiPlayStateCodec);
}

function renderFivePlyPlay(): HookResult {
  return renderHook(() => useTsumeShogiPlay("3", fivePly, undefined, fivePlyId))
    .result;
}

function formatShownMoves(result: HookResult): string[] {
  return result.current.shownMoves.map(({ move }) =>
    formatTsumeShogiMoveUsi(move),
  );
}

afterEach(() => {
  cleanup();
  vi.mocked(createProblemSeed).mockReset();
});

describe("useTsumeShogiPlay", () => {
  describe("難易度だけを渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      vi.mocked(createProblemSeed).mockReturnValueOnce(seed);
      ({ result } = renderHook(() => useTsumeShogiPlay(difficulty)));
    });

    test("問題集から選んだ問題の作業の量と問題集の中の位置を返すこと", () => {
      const {
        problemIdentity,
        workload,
        poolReference,
        result: playResult,
      } = result.current;

      expect(problemIdentity).toEqual(pooled.identity);
      expect(workload).toEqual(pooled.workload);
      expect(poolReference).toEqual(pooled.poolReference);
      expect(playResult).toBeNull();
    });

    test("操作する前は操作を知らせないこと", () => {
      const { operation } = result.current;

      expect(operation).toBeNull();
    });
  });

  describe("避ける問題を渡した場合", () => {
    const otherSeed = "use-tsume-shogi-play-b";
    const other = selectTsumeShogiProblemForDifficulty(difficulty, otherSeed);
    let result: HookResult;

    beforeEach(() => {
      vi.mocked(createProblemSeed)
        .mockReturnValueOnce(seed)
        .mockReturnValueOnce(otherSeed);
      ({ result } = renderHook(() =>
        useTsumeShogiPlay(
          difficulty,
          undefined,
          createProblemId(pooled.identity),
        ),
      ));
    });

    test("避ける問題を選ばずに選び直した問題で始めること", () => {
      const { problemIdentity } = result.current;

      expect(other.identity).not.toEqual(pooled.identity);
      expect(problemIdentity).toEqual(other.identity);
    });
  });

  describe("問題集の問題を指定した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => useTsumeShogiPlay(difficulty, pooled)));
    });

    test("指定した問題と作業の量と問題集の中の位置で始めること", () => {
      const { problemIdentity, workload, poolReference } = result.current;

      expect(problemIdentity).toEqual(pooled.identity);
      expect(workload).toEqual(pooled.workload);
      expect(poolReference).toEqual(pooled.poolReference);
    });
  });

  describe("作意の初手の駒を選んだ盤面の場合", () => {
    const firstMove = fivePlyMainLine[0]!;
    let result: HookResult;

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      saveFivePlyPlay(
        createPlayState(
          selectAttackerPiece(
            createTsumeShogiSession(fivePly.problem, startedAt),
            firstMove,
          ),
        ),
      );
      result = renderFivePlyPlay();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("王手を指すと指したことを知らせること", () => {
      act(() => result.current.selectSquare(firstMove.to));
      const { operation } = result.current;

      expect(operation?.type).toBe("moved");
    });

    test("王手を指すと、間を置いて玉方の応手を盤面に指し、応じたことを別の id で知らせること", () => {
      act(() => result.current.selectSquare(firstMove.to));
      const movedId = result.current.operation?.id;
      act(() => vi.advanceTimersByTime(TSUME_SHOGI_DEFENDER_REPLY_DELAY_MS));
      const shownMoves = formatShownMoves(result);
      const { operation } = result.current;

      expect(shownMoves).toEqual(
        fivePlyMainLine.slice(0, 2).map(formatTsumeShogiMoveUsi),
      );
      expect(operation?.type).toBe("replied");
      expect(operation?.id).not.toBe(movedId);
    });
  });

  describe("2つ目の王手に玉方が応じた盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      saveFivePlyPlay(createPlayState(afterSecondTurn));
      result = renderFivePlyPlay();
    });

    test("前の組の玉方の手の移動先を、棋譜の「同」のために返すこと", () => {
      const { precedingMoveTo } = result.current;

      expect(precedingMoveTo).toEqual(fivePlyMainLine[1]!.to);
    });

    test("待ったで、1つ目の組の手を、指した手ではなく盤面に戻ってきた手として返すこと", () => {
      act(() => result.current.undo());
      const shownMoves = formatShownMoves(result);
      const { shownMovesRestored } = result.current;

      expect(shownMoves).toEqual(
        fivePlyMainLine.slice(0, 2).map(formatTsumeShogiMoveUsi),
      );
      expect(shownMovesRestored).toBe(true);
    });
  });

  describe("詰める手の持駒を選んだ盤面の場合", () => {
    const mateMove = fivePlyMainLine[4]!;
    let result: HookResult;

    beforeEach(() => {
      saveFivePlyPlay(
        createPlayState(selectAttackerPiece(afterSecondTurn, mateMove)),
      );
      result = renderFivePlyPlay();
    });

    test("詰めると完成演出へ進み、作業の量で誤王手の無い結果を作ること", () => {
      act(() => result.current.selectSquare(mateMove.to));
      const { status, progress, result: playResult } = result.current;

      expect({ status, progress }).toEqual({
        status: "cleared",
        progress: "clearing",
      });
      expect(playResult).toMatchObject({
        wrongCheckCount: 0,
        workload: fivePly.workload,
      });
    });
  });

  describe("待ったで戻してから駒を選んだプレイを保存した場合", () => {
    const undone = undoTsumeShogiSession(afterSecondTurn);
    const selected = selectAttackerPiece(undone, fivePlyMainLine[2]!);
    let result: HookResult;

    beforeEach(() => {
      saveFivePlyPlay(createPlayState(selected, selected.turns.at(-1)));
      result = renderFivePlyPlay();
    });

    test("開き直すと、手の並び・回数・選んだ駒・開始時刻と、戻ってきた手の見せ方を引き継ぐこと", () => {
      const {
        startedAt: resumedStartedAt,
        selection,
        session,
        shownMovesRestored,
        boardPieces,
      } = result.current;
      const shownMoves = formatShownMoves(result);

      expect(shownMoves).toEqual(
        fivePlyMainLine.slice(0, 2).map(formatTsumeShogiMoveUsi),
      );
      expect(shownMovesRestored).toBe(true);
      expect(session.undoCount).toBe(1);
      expect(selection).toEqual(selected.selection);
      expect(resumedStartedAt).toBe(startedAt);
      expect(boardPieces.length).toBeGreaterThan(0);
    });
  });

  describe("今の版で読めない内容を保存していた場合", () => {
    const key = "pa-zzle.active-play.v1.tsume-shogi";

    type SavedSession = { puzzleState: string; turns: object[] };
    const cases: [string, (session: SavedSession) => void][] = [
      [
        "局面が壊れた",
        (session) => {
          session.puzzleState = "invalid SFEN";
        },
      ],
      [
        "1手分の項目が足りない",
        (session) => {
          Reflect.deleteProperty(session.turns[0]!, "canContinue");
        },
      ],
    ];

    describe.each(cases)("%s場合", (_, breakSession) => {
      let result: HookResult;

      beforeEach(() => {
        saveFivePlyPlay(createPlayState(afterFirstTurn));
        const saved = JSON.parse(window.sessionStorage.getItem(key)!);
        breakSession(saved.state.session);
        window.sessionStorage.setItem(key, JSON.stringify(saved));
        result = renderFivePlyPlay();
      });

      test("開き直すと、保存した内容を使わず初期局面から始めること", () => {
        const { boardPieces, session } = result.current;

        expect(boardPieces.length).toBeGreaterThan(0);
        expect(session.turns).toHaveLength(0);
      });
    });
  });
});

describe("applySession", () => {
  const { applySession } = _private;
  const previousOperation: TsumeShogiOperation = { id: 3, type: "replied" };
  const secondMove = fivePlyMainLine[2]!;
  const pieceSelected = selectAttackerPiece(afterFirstTurn, secondMove);
  const afterSecondCheck = tapTsumeShogiSessionSquare(
    pieceSelected,
    secondMove.to,
    operatedAt,
  );
  const undone = undoTsumeShogiSession(afterSecondTurn);
  const afterFirstTurnState: TsumeShogiPlayState = {
    ...createPlayState(afterFirstTurn),
    operation: previousOperation,
  };
  const afterSecondTurnState: TsumeShogiPlayState = {
    ...createPlayState(afterSecondTurn),
    operation: previousOperation,
  };

  describe("盤面の操作の場合", () => {
    test("渡した id で知らせること", () => {
      const next = applySession(afterFirstTurnState, afterSecondCheck, 4);

      expect(next.operation).toEqual({ id: 4, type: "moved" });
    });
  });

  describe("知らせない操作の場合", () => {
    test("前の操作の知らせを残すこと", () => {
      const next = applySession(afterFirstTurnState, pieceSelected, 4);

      expect(next.operation).toBe(previousOperation);
    });
  });

  test("手を戻すと操作の知らせを消し、盤面に戻ってきた最後の組を覚えること", () => {
    const next = applySession(afterSecondTurnState, undone, 4);

    expect(next.operation).toBeNull();
    expect(next.restoredTurn).toBe(undone.turns.at(-1));
  });
});

describe("isDropAmbiguous", () => {
  const { isDropAmbiguous } = _private;
  const position = createTsumeShogiPosition("8k/9/9/9/9/9/9/9/7S1", {
    silver: 1,
  });
  const cases = [
    ["盤上の同じ駒も動ける升へ打つ", "S*2h", true],
    ["盤上の同じ駒が動けない升へ打つ", "S*5e", false],
    ["盤上の駒を動かす", "2i2h", false],
  ] as const;

  test.each(cases)("%s手 %s を %s とすること", (_, usi, expected) => {
    const ambiguous = isDropAmbiguous(position, parseTsumeShogiMoveUsi(usi));

    expect(ambiguous).toBe(expected);
  });
});

describe("listTsumeShogiBoardPieceIds", () => {
  const position = createTsumeShogiPosition("8k/9/9/9/9/9/9/9/7S1", {
    gold: 1,
  });
  const initialIds = new Map(
    listTsumeShogiBoardPieces(position).map(({ square }, index) => [
      formatTsumeShogiSquareKey(square),
      `piece-${index}`,
    ]),
  );
  function createTurn(
    attackerUsi: string,
    defenderUsi: string,
  ): TsumeShogiSessionTurn {
    return {
      line: "main",
      attackerMove: parseTsumeShogiMoveUsi(attackerUsi),
      positionAfterAttack: position,
      defenderMove: parseTsumeShogiMoveUsi(defenderUsi),
      positionAfterDefense: position,
      canContinue: true,
    };
  }
  const turns = [createTurn("2i2h", "1a2a"), createTurn("G*2b", "2a1a")];

  describe("どの応手も盤面に指した場合", () => {
    test("動いた駒は移動先でも同じ識別を持ち、打った駒には新しい識別を付けること", () => {
      const ids = listTsumeShogiBoardPieceIds(position, turns, false);

      expect(Object.fromEntries(ids)).toEqual({
        "2-8": initialIds.get("2-9"),
        "1-1": initialIds.get("1-1"),
        "2-2": "drop-0",
      });
    });
  });

  describe("最後の応手を待っている場合", () => {
    test("まだ指していない応手で駒を動かさないこと", () => {
      const ids = listTsumeShogiBoardPieceIds(position, turns, true);

      expect(Object.fromEntries(ids)).toEqual({
        "2-8": initialIds.get("2-9"),
        "2-1": initialIds.get("1-1"),
        "2-2": "drop-0",
      });
    });
  });
});
