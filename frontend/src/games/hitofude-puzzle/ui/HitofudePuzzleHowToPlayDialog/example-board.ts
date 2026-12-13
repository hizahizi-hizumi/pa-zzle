import type { HitofudePuzzleBlockedMove } from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import {
  findHitofudePuzzleDirection,
  type HitofudePuzzleBoard,
  type HitofudePuzzleDirection,
  listHitofudePuzzleGridNeighbors,
  listHitofudePuzzleOpenCells,
} from "@/games/hitofude-puzzle/puzzle/board";
import {
  isHitofudePuzzleDeadEnd,
  isHitofudePuzzleSolved,
} from "@/games/hitofude-puzzle/puzzle/rules";
import {
  getHitofudePuzzleHead,
  type HitofudePuzzlePuzzleState,
} from "@/games/hitofude-puzzle/puzzle/state";
import {
  extendHitofudePuzzle,
  type HitofudePuzzleExtensionRejection,
  type HitofudePuzzleTraceStep,
} from "@/games/hitofude-puzzle/puzzle/transitions";
import {
  beginHitofudePuzzleSessionStroke,
  createHitofudePuzzleSession,
  endHitofudePuzzleSessionStroke,
  type HitofudePuzzleSession,
  type HitofudePuzzleSessionPathChange,
  haveSameHitofudePuzzlePath,
  traceHitofudePuzzleSessionStroke,
} from "@/games/hitofude-puzzle/session/session";
import { strokeHitofudePuzzleSession } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/backtrack-flow";
import {
  getHitofudePuzzleHowToPlayHintCell,
  type HitofudePuzzleHowToPlayExample,
  type HitofudePuzzleHowToPlayHint,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-boards";

const EXAMPLE_OPERATED_AT = 0;

export type HitofudePuzzleExamplePathMove = {
  change: "extended" | "shortened";
  head: number;
  gesture: "press" | "trace";
};

export type HitofudePuzzleExampleMove =
  | HitofudePuzzleExamplePathMove
  | {
      change: "blocked";
      cell: number;
      direction: HitofudePuzzleDirection | null;
      reason: HitofudePuzzleExtensionRejection;
    };

export type HitofudePuzzleExampleBoard = {
  session: HitofudePuzzleSession;
  initialState: HitofudePuzzlePuzzleState;
  hints: readonly HitofudePuzzleHowToPlayHint[];
  hintStates: readonly HitofudePuzzlePuzzleState[];
  hintStep: number;
  lastMove: HitofudePuzzleExampleMove | null;
  lastPathMove: HitofudePuzzleExamplePathMove | null;
};

export function getHitofudePuzzleExamplePath(
  example: HitofudePuzzleExampleBoard,
): readonly number[] {
  return example.session.puzzleState.path;
}

export function getHitofudePuzzleExampleBoard(
  example: HitofudePuzzleExampleBoard,
): HitofudePuzzleBoard {
  return example.session.problem;
}

function createSessionAt(
  board: HitofudePuzzleBoard,
  path: readonly number[],
): HitofudePuzzleSession {
  return strokeHitofudePuzzleSession(
    createHitofudePuzzleSession(board, EXAMPLE_OPERATED_AT),
    board.start,
    path.slice(1),
  );
}

function applyPathChange(
  example: HitofudePuzzleExampleBoard,
  { session, rejection }: HitofudePuzzleSessionPathChange,
  cell: number,
  gesture: "press" | "trace",
): HitofudePuzzleExampleBoard {
  const before = example.session.puzzleState;
  if (rejection !== null) {
    return {
      ...example,
      session,
      lastMove: {
        change: "blocked",
        cell,
        direction: findHitofudePuzzleDirection(
          session.problem.size,
          getHitofudePuzzleHead(before),
          cell,
        ),
        reason: rejection,
      },
    };
  }
  const after = session.puzzleState;
  if (haveSameHitofudePuzzlePath(after, before)) {
    return { ...example, session };
  }
  const nextHint = example.hints[example.hintStep];
  const nextHintState = example.hintStates[example.hintStep + 1];
  const followsHint =
    nextHint !== undefined &&
    nextHintState !== undefined &&
    haveSameHitofudePuzzlePath(after, nextHintState) &&
    (typeof nextHint === "number" || gesture === "trace");
  const hintStep = haveSameHitofudePuzzlePath(after, example.initialState)
    ? 0
    : followsHint
      ? example.hintStep + 1
      : example.hintStep;
  const pathMove: HitofudePuzzleExamplePathMove = {
    change: after.path.length > before.path.length ? "extended" : "shortened",
    head: getHitofudePuzzleHead(after),
    gesture,
  };
  return {
    ...example,
    session,
    hintStep,
    lastMove: pathMove,
    lastPathMove: pathMove,
  };
}

export function pressHitofudePuzzleExampleCell(
  example: HitofudePuzzleExampleBoard,
  cell: number,
): HitofudePuzzleExampleBoard {
  return applyPathChange(
    example,
    beginHitofudePuzzleSessionStroke(
      example.session,
      cell,
      EXAMPLE_OPERATED_AT,
    ),
    cell,
    "press",
  );
}

export function traceHitofudePuzzleExample(
  example: HitofudePuzzleExampleBoard,
  step: HitofudePuzzleTraceStep,
): HitofudePuzzleExampleBoard {
  return applyPathChange(
    example,
    traceHitofudePuzzleSessionStroke(
      example.session,
      step,
      EXAMPLE_OPERATED_AT,
    ),
    step.to,
    "trace",
  );
}

export function releaseHitofudePuzzleExample(
  example: HitofudePuzzleExampleBoard,
): HitofudePuzzleExampleBoard {
  return {
    ...example,
    session: endHitofudePuzzleSessionStroke(example.session),
  };
}

function playHint(
  session: HitofudePuzzleSession,
  hint: HitofudePuzzleHowToPlayHint,
): HitofudePuzzleSession {
  return typeof hint === "number"
    ? strokeHitofudePuzzleSession(session, hint, [])
    : strokeHitofudePuzzleSession(
        session,
        getHitofudePuzzleHead(session.puzzleState),
        [hint.traceTo],
      );
}

function listHintStates(
  initial: HitofudePuzzleSession,
  hints: readonly HitofudePuzzleHowToPlayHint[],
): HitofudePuzzlePuzzleState[] {
  const states = [initial.puzzleState];
  let session = initial;
  for (const hint of hints) {
    session = playHint(session, hint);
    states.push(session.puzzleState);
  }
  return states;
}

export function createHitofudePuzzleExampleBoard(
  definition: HitofudePuzzleHowToPlayExample,
): HitofudePuzzleExampleBoard {
  const session = createSessionAt(definition.board, definition.path);
  return {
    session,
    initialState: session.puzzleState,
    hints: definition.hints,
    hintStates: listHintStates(session, definition.hints),
    hintStep: 0,
    lastMove: null,
    lastPathMove: null,
  };
}

export function findHitofudePuzzleExampleHintCell(
  example: HitofudePuzzleExampleBoard,
): number | null {
  if (example.lastMove?.change === "blocked") {
    return null;
  }
  const expected = example.hintStates[example.hintStep];
  if (
    expected === undefined ||
    !haveSameHitofudePuzzlePath(example.session.puzzleState, expected)
  ) {
    return null;
  }
  const hint = example.hints[example.hintStep];
  return hint === undefined ? null : getHitofudePuzzleHowToPlayHintCell(hint);
}

/**
 * 手の後に盤面へ渡す阻まれた手。
 * 本番のプレイと同じく、阻まれた手は次に阻まれるまで同じものを渡し続け、×と揺れを途中で消さず、動き直させない。
 * 例には待った・盤面を戻すが無く、元に戻すときは面が例を作り直すので、ほかに替える時は無い。
 */
export function followHitofudePuzzleExampleBlockedMove(
  currentBlockedMove: HitofudePuzzleBlockedMove | null,
  move: HitofudePuzzleExampleMove | null,
  moveId: number,
): HitofudePuzzleBlockedMove | null {
  return move?.change === "blocked"
    ? { id: moveId, direction: move.direction, cell: move.cell }
    : currentBlockedMove;
}

/**
 * 今の道から弾かれた手の、本番の×が点いているマス。そのマスの手ごとの印を消すのに使う。
 * ×が消えた手（`expiredBlockedMoveId`）と、弾かれた後に道を変えた姿では、×はその前の先端から弾かれた手のものなので、
 * ×が消える前でも `null`。
 */
export function findHitofudePuzzleExampleBlockedMarkCell(
  example: HitofudePuzzleExampleBoard,
  blockedMove: HitofudePuzzleBlockedMove | null,
  expiredBlockedMoveId: number | null,
): number | null {
  return example.lastMove?.change === "blocked" &&
    blockedMove !== null &&
    blockedMove.id !== expiredBlockedMoveId
    ? blockedMove.cell
    : null;
}

export function isHitofudePuzzleExampleChanged(
  example: HitofudePuzzleExampleBoard,
): boolean {
  return !haveSameHitofudePuzzlePath(
    example.session.puzzleState,
    example.initialState,
  );
}

export function getHitofudePuzzleExampleStatus(
  example: HitofudePuzzleExampleBoard,
): { isDeadEnd: boolean; solved: boolean } {
  const board = getHitofudePuzzleExampleBoard(example);
  const path = getHitofudePuzzleExamplePath(example);
  return {
    isDeadEnd: isHitofudePuzzleDeadEnd(board, path),
    solved: isHitofudePuzzleSolved(board, path),
  };
}

export function listHitofudePuzzleExampleRemainingCells(
  example: HitofudePuzzleExampleBoard,
): number[] {
  const path = getHitofudePuzzleExamplePath(example);
  return listHitofudePuzzleOpenCells(
    getHitofudePuzzleExampleBoard(example),
  ).filter((cell) => !path.includes(cell));
}

export type HitofudePuzzleExampleShapeVerdict =
  | "allowed"
  | "disallowed"
  | "incomplete";

export function judgeHitofudePuzzleExampleShape(
  example: HitofudePuzzleExampleBoard,
): HitofudePuzzleExampleShapeVerdict {
  const { solved, isDeadEnd } = getHitofudePuzzleExampleStatus(example);
  if (solved) {
    return "allowed";
  }
  return isDeadEnd ? "disallowed" : "incomplete";
}

/**
 * 手のルール（同じマス・穴）の例の下に出す言葉。どれも今の盤面と直前の手から、本番の判定で出し直す。
 * - `candidates`: 先端の隣の手ごとの印の凡例。触る前の姿と、ほかの言葉に当たらない間。
 * - `solved`: すべてのマスを通った（完成）。
 * - `deadEnd`: すべてのマスを通る前に行き止まりになった。`remaining` は残ったマスの数。
 * - `rejected`: 弾かれて、本番の×が点いている間（`blockedMarkShown`）。`reason` は本番の理由で、例が教えるルールで
 *   弾かれたときも、別の理由のときも同じに言う。×が消えたら、弾かれる前の言葉に戻す。
 * - `rewound`: 道のマスを押して、道がそのマスまで戻った。押したマスへ進んだように見える（✕ の印の通ったマスに先端が乗る、
 *   道の始点を押すと道が消える）ので、進んだのではなく道が戻ったことを言う。来た道をなぞって縮めた手は、先端が来たマスへ
 *   戻るだけなので、凡例のままにする。
 */
export type HitofudePuzzleExampleMoveCaption =
  | { kind: "candidates" }
  | { kind: "solved" }
  | { kind: "deadEnd"; remaining: number }
  | { kind: "rejected"; reason: HitofudePuzzleExtensionRejection }
  | { kind: "rewound" };

export function judgeHitofudePuzzleExampleMove(
  example: HitofudePuzzleExampleBoard,
  { blockedMarkShown }: { blockedMarkShown: boolean },
): HitofudePuzzleExampleMoveCaption {
  const { solved, isDeadEnd } = getHitofudePuzzleExampleStatus(example);
  if (solved) {
    return { kind: "solved" };
  }
  if (isDeadEnd) {
    return {
      kind: "deadEnd",
      remaining: listHitofudePuzzleExampleRemainingCells(example).length,
    };
  }
  const move = example.lastMove;
  if (move?.change === "blocked" && blockedMarkShown) {
    return { kind: "rejected", reason: move.reason };
  }
  const pathMove = example.lastPathMove;
  if (
    pathMove?.change === "shortened" &&
    pathMove.gesture === "press" &&
    isHitofudePuzzleExampleChanged(example)
  ) {
    return { kind: "rewound" };
  }
  return { kind: "candidates" };
}

export type HitofudePuzzleExampleCandidate = {
  cell: number;
  rejection: HitofudePuzzleExtensionRejection | null;
};

/**
 * 手のルールの例で、手ごとの印を付ける候補のマス。今の先端の上下左右の隣のうち来たマスを除き、本番の延ばす判定で
 * 通れるマスと、例が教えるルール（`rule`）で通れないマスを返す。別の理由で通れないマスと、盤面の端の向きは候補にしない。
 * 完成か行き止まりの盤面では、判定がその姿を言うので空にする。
 */
export function listHitofudePuzzleExampleCandidates(
  example: HitofudePuzzleExampleBoard,
  rule: HitofudePuzzleExtensionRejection,
): HitofudePuzzleExampleCandidate[] {
  const { solved, isDeadEnd } = getHitofudePuzzleExampleStatus(example);
  if (solved || isDeadEnd) {
    return [];
  }
  const board = getHitofudePuzzleExampleBoard(example);
  const path = getHitofudePuzzleExamplePath(example);
  const previous = path.at(-2);
  return listHitofudePuzzleGridNeighbors(
    board.size,
    getHitofudePuzzleHead(example.session.puzzleState),
  )
    .filter((cell) => cell !== previous)
    .map((cell) => {
      const extension = extendHitofudePuzzle(board, { path }, cell);
      return {
        cell,
        rejection: extension.kind === "rejected" ? extension.reason : null,
      };
    })
    .filter(({ rejection }) => rejection === null || rejection === rule);
}
