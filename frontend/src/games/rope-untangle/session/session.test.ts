import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import {
  canRestartRopeUntangleSession,
  canUndoRopeUntangleSession,
  createRopeUntangleSession,
  getRopeUntangleSessionResult,
  moveRopeUntangleSessionEnd,
  type RopeUntangleSession,
  restartRopeUntangleSession,
  undoRopeUntangleSession,
} from "@/games/rope-untangle/session/session";

// 下から 0-4・2-6。2-6 の端を 2 から 5 へ動かすとほどける。
const { board, ropes } = parseRopeUntangleArrangement("8:04-26:");
const initial = createRopeUntangleSession(
  { board, initialRopes: ropes },
  1_000,
);

function moveEnds(
  session: RopeUntangleSession,
  moves: readonly (readonly [fromHole: number, toHole: number])[],
): RopeUntangleSession {
  return moves.reduce(
    (current, [fromHole, toHole]) =>
      moveRopeUntangleSessionEnd(current, fromHole, toHole, 5_000),
    session,
  );
}

const movedTwice = moveEnds(initial, [
  [2, 1],
  [6, 7],
]);
const cleared = moveEnds(initial, [[2, 5]]);

describe("createRopeUntangleSession", () => {
  const solved = parseRopeUntangleArrangement("8:01-23:");

  test("解けている盤では始められないこと", () => {
    const act = () =>
      createRopeUntangleSession(
        { board: solved.board, initialRopes: solved.ropes },
        1_000,
      );

    expect(act).toThrow(RangeError);
  });
});

describe("moveRopeUntangleSessionEnd", () => {
  test("端を動かすと、1手と数えて、動かす前の盤を覚えること", () => {
    const moved = moveEnds(initial, [[2, 1]]);

    expect(moved).toMatchObject({
      status: "playing",
      moveCount: 1,
      history: [ropes],
      puzzleState: [
        { id: 0, holes: [0, 4] },
        { id: 1, holes: [1, 6] },
      ],
    });
  });

  test("手にならない動かし方では、受け取った session をそのまま返すこと", () => {
    const refused = moveEnds(initial, [[2, 4]]);

    expect(refused).toBe(initial);
  });

  test("どのロープも重ならなくなったら、その時刻でクリアにすること", () => {
    const { status, clearedAt } = cleared;

    expect({ status, clearedAt }).toEqual({
      status: "cleared",
      clearedAt: 5_000,
    });
  });

  test("クリアした後は動かさないこと", () => {
    const moved = moveEnds(cleared, [[5, 2]]);

    expect(moved).toBe(cleared);
  });
});

describe("undoRopeUntangleSession", () => {
  test("最後の1手の前の盤に戻し、取り消した手を手数に残すこと", () => {
    const undone = undoRopeUntangleSession(movedTwice);

    expect(undone).toMatchObject({
      puzzleState: movedTwice.history[1],
      history: [ropes],
      moveCount: 2,
      undoCount: 1,
    });
  });

  test.each([
    ["始めの盤", initial],
    ["クリアした盤", cleared],
  ])("%sでは何もせず、回数も数えないこと", (_, session) => {
    const canUndo = canUndoRopeUntangleSession(session);
    const undone = undoRopeUntangleSession(session);

    expect(canUndo).toBe(false);
    expect(undone).toBe(session);
  });
});

describe("restartRopeUntangleSession", () => {
  test("始めの盤に戻して待ったの履歴を空にし、戻す前の手を手数に残すこと", () => {
    const restarted = restartRopeUntangleSession(movedTwice);

    expect(restarted).toMatchObject({
      puzzleState: ropes,
      history: [],
      startedAt: 1_000,
      moveCount: 2,
      restartCount: 1,
    });
  });

  const returnedByHand = moveEnds(initial, [
    [2, 1],
    [1, 2],
  ]);

  test.each([
    ["始めの盤", initial],
    ["手で逆にたどって始めの形に戻した盤", returnedByHand],
    ["クリアした盤", cleared],
  ])("%sでは何もせず、回数も数えないこと", (_, session) => {
    const canRestart = canRestartRopeUntangleSession(session);
    const restarted = restartRopeUntangleSession(session);

    expect(canRestart).toBe(false);
    expect(restarted).toBe(session);
  });
});

describe("getRopeUntangleSessionResult", () => {
  const clearedAfterUndo = moveEnds(
    restartRopeUntangleSession(undoRopeUntangleSession(movedTwice)),
    [[2, 5]],
  );

  test("クリアまでの時間と、取り消した手も含む手数と、完成した盤までの手数を返すこと", () => {
    const result = getRopeUntangleSessionResult(clearedAfterUndo);

    expect(result).toEqual({
      elapsedMs: 4_000,
      moveCount: 3,
      completionMoveCount: 1,
      undoCount: 1,
      restartCount: 1,
    });
  });

  test("クリアするまでは結果を返さないこと", () => {
    const result = getRopeUntangleSessionResult(movedTwice);

    expect(result).toBeNull();
  });
});
