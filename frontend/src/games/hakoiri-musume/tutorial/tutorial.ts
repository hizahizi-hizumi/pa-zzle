import {
  getHakoiriMusumeArrangementKey,
  getHakoiriMusumeCell,
  getHakoiriMusumeCellPosition,
  type HakoiriMusumePiece,
  hakoiriMusumePieceShapes,
  isHakoiriMusumePieceInsideBoard,
  listHakoiriMusumePieceCells,
  listHakoiriMusumePieceCellsAt,
} from "@/games/hakoiri-musume/puzzle/board";
import {
  getHakoiriMusumeClassicCell,
  HAKOIRI_MUSUME_CLASSIC_GOAL_CELL,
  hakoiriMusumeClassicLayout,
  parseHakoiriMusumeClassicBoard,
} from "@/games/hakoiri-musume/puzzle/classic-board";
import {
  createHakoiriMusumePlacementCheck,
  type HakoiriMusumeDirection,
  hakoiriMusumeDirections,
  hakoiriMusumeStepByDirection,
  isHakoiriMusumeCleared,
  moveHakoiriMusumePiece,
} from "@/games/hakoiri-musume/puzzle/rules";
import {
  createHakoiriMusumeInitialState,
  type HakoiriMusumeState,
  isSameHakoiriMusumeBoard,
} from "@/games/hakoiri-musume/puzzle/state";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

/**
 * - `path`: 駒は空いたマスを通して動かす。ふさがれた所は回り込む。
 * - `width`: 大きな駒は、動かす先のマスがすべて空いていれば動かせる。
 * - `clear`: じゃまな駒をどかせないときは、どかす先の駒から動かす。レベル1を進めるのに要る読み。
 */
export type HakoiriMusumeTutorialRuleId = "path" | "width" | "clear";

/**
 * - `move`: 盤面と同じく、何番目の駒をどちらへ1マス動かそうとしたか。なぞりの途中でも、駒が1マス移るたびに1回届く。
 * - `push`: 指で駒を動かそうとしたが、その向きがふさがれていて駒が動かなかった。
 */
export type HakoiriMusumeTutorialAction = {
  type: "move" | "push";
  pieceIndex: number;
  direction: HakoiriMusumeDirection;
};

/**
 * - `pieceIndex`: 手順を終えるのに運ぶ駒。
 * - `goalCells`: 運ぶ駒の左上がどれかに着いたら、手順を終える。
 * - `guidance`: `swipe` は動かす向きまで示し、`target` は着く所だけ、`piece` は動かす駒だけを示す。`none` は印を付けず、どの駒を
 *   動かすかも選ばせる。
 * - `strayMessage`: 触れない駒を押したときや、駒を動かさずに離したときに、今の手順で何をするかを言う一言。
 */
export type HakoiriMusumeTutorialStep =
  TutorialStep<HakoiriMusumeTutorialRuleId> & {
    pieceIndex: number;
    goalCells: readonly number[];
    guidance: "swipe" | "target" | "piece" | "none";
    strayMessage: TutorialMessage;
  };

export type HakoiriMusumeTutorialMove = {
  type: "moved" | "blocked";
  pieceIndex: number;
  direction: HakoiriMusumeDirection;
  /** 動く前の駒の左上のマス。 */
  from: number;
};

export type HakoiriMusumeTutorialBoardState = {
  puzzle: HakoiriMusumeState;
  lastMove: HakoiriMusumeTutorialMove | null;
};

export type HakoiriMusumeTutorialSituation = TutorialSituation<
  HakoiriMusumeTutorialRuleId,
  HakoiriMusumeTutorialStep
>;

/** `directions` は、その駒を続けて動かす1マスごとの向き。 */
export type HakoiriMusumeTutorialHand = {
  pieceIndex: number;
  directions: readonly HakoiriMusumeDirection[];
};

const layout = hakoiriMusumeClassicLayout;

function parseBoard(rows: readonly string[]): HakoiriMusumePiece[] {
  const pieces = parseHakoiriMusumeClassicBoard(rows.join(""));
  if (!pieces) {
    throw new Error(`盤面の書き方が合わない: ${rows.join("/")}`);
  }
  return pieces;
}

const DAUGHTER_INDEX = 0;
const FIRST_SMALL_INDEX = 1;
const DETOUR_SMALL_INDEX = 2;

/**
 * 駒の番号は左上のマスの順。手順を終えるまでに、1番の小駒を上へ、2番の小駒を右上へ回し、娘を下ろし、3番の小駒を上げて空けた所へ
 * 4番の縦長をどかして、娘をもう1マス下ろす。残りは、5番の縦長を上げて空けた所へ6番の小駒をどかし、娘を下ろす3手。
 *
 * ```text
 * 始まり      手を離した所   ゴール
 * . 0 0 .     . . . .       . . . .
 * . 0 0 .     1 . . 2       1 . . 2
 * 1 2 . .     3 0 0 .       3 . . 5
 * 3 4 . 5     4 0 0 5       4 0 0 5
 * . 4 6 5     4 . 6 5       4 0 0 6
 * ```
 */
const startPieces = parseBoard([".AA.", ".AA.", "ss..", "sv.v", ".wsw"]);
const goalCells = [
  HAKOIRI_MUSUME_CLASSIC_GOAL_CELL,
  cellAt(1, 0),
  cellAt(1, 3),
  cellAt(2, 0),
  cellAt(3, 0),
  cellAt(2, 3),
  cellAt(4, 3),
];
const goalPieces = startPieces.map((piece, index) => ({
  ...piece,
  cell: goalCells[index]!,
}));

function cellAt(row: number, column: number): number {
  return getHakoiriMusumeClassicCell({ row, column });
}

const DRAG_INSTRUCTION = "駒を押さえたまま\n動かしたい方へなぞって動かします";

const steps: readonly HakoiriMusumeTutorialStep[] = [
  {
    message: {
      headline: DRAG_INSTRUCTION,
      detail: "この駒を上へ動かしてみましょう",
    },
    introducedRuleId: null,
    pieceIndex: FIRST_SMALL_INDEX,
    goalCells: [cellAt(1, 0)],
    guidance: "swipe",
    strayMessage: {
      headline: "枠の付いた駒を押さえたまま\n上へなぞって動かします",
      detail: null,
    },
  },
  {
    message: {
      headline: "空いたマスを通して\nこの駒を枠のマスまで動かしましょう",
      detail: "途中で曲がっても1手と数えます",
    },
    introducedRuleId: "path",
    pieceIndex: DETOUR_SMALL_INDEX,
    goalCells: [cellAt(1, 3)],
    guidance: "target",
    strayMessage: {
      headline: "指の印が付いた駒を\n枠のマスまで動かします",
      detail: null,
    },
  },
  {
    message: {
      headline: "大きな駒は動かす先のマスが\nすべて空いていれば動かせます",
      detail: "娘を動かしてみましょう",
    },
    introducedRuleId: "width",
    pieceIndex: DAUGHTER_INDEX,
    goalCells: [cellAt(1, 1)],
    guidance: "piece",
    strayMessage: {
      headline: "娘を押さえたまま\nマスが空いている方へなぞって動かします",
      detail: null,
    },
  },
  {
    message: {
      headline:
        "娘の下の駒をどかす先がふさがっていたら\nそこにある駒を先に動かします",
      detail: "娘をもう1マス下へ動かしましょう",
    },
    introducedRuleId: "clear",
    pieceIndex: DAUGHTER_INDEX,
    goalCells: [cellAt(2, 0), cellAt(2, 1), cellAt(2, 2)],
    guidance: "none",
    strayMessage: {
      headline: DRAG_INSTRUCTION,
      detail: "娘をもう1マス下へ動かしましょう",
    },
  },
];

function createBoardState(
  pieces: readonly HakoiriMusumePiece[],
): HakoiriMusumeTutorialBoardState {
  return {
    puzzle: createHakoiriMusumeInitialState(pieces),
    lastMove: null,
  };
}

/** 動かす向きの隣で、駒の入る所をふさいでいるほかの駒。箱の外へ向かう向きなら空。 */
function listBlockingPieces(
  { pieces }: HakoiriMusumeState,
  pieceIndex: number,
  direction: HakoiriMusumeDirection,
): number[] {
  const piece = pieces[pieceIndex]!;
  const { row, column } = getHakoiriMusumeCellPosition(layout, piece.cell);
  const step = hakoiriMusumeStepByDirection[direction];
  const next = { row: row + step.row, column: column + step.column };
  if (!isHakoiriMusumePieceInsideBoard(layout, piece.kind, next)) {
    return [];
  }
  const nextCells = listHakoiriMusumePieceCellsAt(layout, piece.kind, next);
  return pieces.flatMap((other, index) =>
    index !== pieceIndex &&
    listHakoiriMusumePieceCells(layout, other).some((cell) =>
      nextCells.includes(cell),
    )
      ? [index]
      : [],
  );
}

/** 手を引く間は運ぶ駒だけを受け付け、どの駒を動かすかも選ばせる手順と手を離した後は、どの駒も受け付ける。 */
export function acceptsHakoiriMusumeTutorialPiece(
  { step }: HakoiriMusumeTutorialSituation,
  pieceIndex: number,
): boolean {
  return (
    step === null || step.guidance === "none" || pieceIndex === step.pieceIndex
  );
}

function performHakoiriMusumeTutorialAction(
  situation: HakoiriMusumeTutorialSituation,
  state: HakoiriMusumeTutorialBoardState,
  { type, pieceIndex, direction }: HakoiriMusumeTutorialAction,
): { state: HakoiriMusumeTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { step, earnedRuleIds } = situation;
  const piece = state.puzzle.pieces[pieceIndex];
  if (!piece || !acceptsHakoiriMusumeTutorialPiece(situation, pieceIndex)) {
    return { state, outcome: "ignored" };
  }
  const puzzle =
    type === "move"
      ? moveHakoiriMusumePiece(layout, state.puzzle, pieceIndex, direction)
      : null;
  if (!puzzle) {
    return earnedRuleIds.includes("path")
      ? {
          state: {
            ...state,
            lastMove: {
              type: "blocked",
              pieceIndex,
              direction,
              from: piece.cell,
            },
          },
          outcome: "violated",
        }
      : { state, outcome: "ignored" };
  }
  const next: HakoiriMusumeTutorialBoardState = {
    puzzle,
    lastMove: { type: "moved", pieceIndex, direction, from: piece.cell },
  };
  if (isHakoiriMusumeCleared(layout, puzzle)) {
    return { state: next, outcome: "solved" };
  }
  const arrived = step?.goalCells.includes(
    puzzle.pieces[step.pieceIndex]!.cell,
  );
  return { state: next, outcome: arrived ? "stepped" : "continued" };
}

const directionNames = {
  up: "上",
  right: "右",
  down: "下",
  left: "左",
} as const satisfies Record<HakoiriMusumeDirection, string>;

const blockedDetails = {
  path: "空いたマスを通して動かします",
  width: "動かす先のマスがすべて空いている方へ動かします",
  clear: "ふさいでいる駒を先に動かします",
} as const satisfies Record<HakoiriMusumeTutorialRuleId, string>;

function describeHakoiriMusumeTutorialViolation(
  { step }: HakoiriMusumeTutorialSituation,
  { puzzle, lastMove }: HakoiriMusumeTutorialBoardState,
): TutorialMessage {
  if (lastMove?.type !== "blocked") {
    return step?.message ?? hakoiriMusumeTutorial.freePlay;
  }
  const { pieceIndex, direction } = lastMove;
  const blockers = listBlockingPieces(puzzle, pieceIndex, direction);
  if (blockers.length === 0) {
    return {
      headline: `${directionNames[direction]}は箱のふちがふさいでいます`,
      detail: "マスが空いている方へ動かします",
    };
  }
  const blockerName = blockers.includes(DAUGHTER_INDEX) ? "娘" : "ほかの駒";
  return {
    headline: `${directionNames[direction]}は${blockerName}がふさいでいます`,
    detail: blockedDetails[step?.introducedRuleId ?? "clear"],
  };
}

type HandResult = HakoiriMusumeTutorialHand & { state: HakoiriMusumeState };

function listOneHandResults(
  state: HakoiriMusumeState,
  pieceIndex: number,
): HandResult[] {
  const canPlace = createHakoiriMusumePlacementCheck(layout, state, pieceIndex);
  const start = state.pieces[pieceIndex]!.cell;
  const reached = new Set([start]);
  const queue: { cell: number; directions: HakoiriMusumeDirection[] }[] = [
    { cell: start, directions: [] },
  ];
  for (let head = 0; head < queue.length; head += 1) {
    const from = queue[head]!;
    const { row, column } = getHakoiriMusumeCellPosition(layout, from.cell);
    for (const direction of hakoiriMusumeDirections) {
      const step = hakoiriMusumeStepByDirection[direction];
      const next = { row: row + step.row, column: column + step.column };
      if (!canPlace(next)) {
        continue;
      }
      const cell = getHakoiriMusumeCell(layout, next);
      if (!reached.has(cell)) {
        reached.add(cell);
        queue.push({ cell, directions: [...from.directions, direction] });
      }
    }
  }
  return queue.slice(1).map(({ cell, directions }) => ({
    pieceIndex,
    directions,
    state: placePiece(state, pieceIndex, cell),
  }));
}

function placePiece(
  { pieces }: HakoiriMusumeState,
  pieceIndex: number,
  cell: number,
): HakoiriMusumeState {
  return {
    pieces: pieces.map((piece, index) =>
      index === pieceIndex ? { ...piece, cell } : piece,
    ),
  };
}

/**
 * `reaches` を満たす盤面までの、手の数がいちばん少ない手順。同じ種類の駒どうしが入れ替わっただけの盤面は同じとみなして、手ごとの
 * 幅優先でたどる。同じ手の数なら、娘を遠ざけるより、ほかの駒をどかす手順を選ぶ。
 */
function findFewestHands(
  start: HakoiriMusumeState,
  reaches: (state: HakoiriMusumeState) => boolean,
): HakoiriMusumeTutorialHand[] | null {
  if (reaches(start)) {
    return [];
  }
  const pieceOrder = [
    ...start.pieces
      .map((_, index) => index)
      .filter((index) => index !== DAUGHTER_INDEX),
    DAUGHTER_INDEX,
  ];
  const visited = new Set([getHakoiriMusumeArrangementKey(start.pieces)]);
  let layer: {
    state: HakoiriMusumeState;
    hands: HakoiriMusumeTutorialHand[];
  }[] = [{ state: start, hands: [] }];
  while (layer.length > 0) {
    const next: typeof layer = [];
    for (const { state, hands } of layer) {
      for (const pieceIndex of pieceOrder) {
        for (const result of listOneHandResults(state, pieceIndex)) {
          const { directions } = result;
          const nextHands = [...hands, { pieceIndex, directions }];
          if (reaches(result.state)) {
            return nextHands;
          }
          const key = getHakoiriMusumeArrangementKey(result.state.pieces);
          if (!visited.has(key)) {
            visited.add(key);
            next.push({ state: result.state, hands: nextHands });
          }
        }
      }
    }
    layer = next;
  }
  return null;
}

/** 一言・印・薄めない駒が、描くたびに同じ盤面の次の1手を引くので、盤面ごとに覚えておく。手順を終えて手を離した後は `null` で引く。 */
const nextHandsByStep = new Map<
  HakoiriMusumeTutorialStep | null,
  WeakMap<HakoiriMusumeState, HakoiriMusumeTutorialHand | null>
>([null, ...steps].map((step) => [step, new WeakMap()]));

/** 今の手順を終えるまで、手を離した後なら解き終えるまでの、次の1手。 */
export function findHakoiriMusumeTutorialNextHand(
  { step }: HakoiriMusumeTutorialSituation,
  { puzzle }: HakoiriMusumeTutorialBoardState,
): HakoiriMusumeTutorialHand | null {
  const known = nextHandsByStep.get(step)?.get(puzzle);
  if (known !== undefined) {
    return known;
  }
  const hands = findFewestHands(puzzle, (state) =>
    step === null
      ? isHakoiriMusumeCleared(layout, state)
      : step.goalCells.includes(state.pieces[step.pieceIndex]!.cell),
  );
  const next = hands?.[0] ?? null;
  nextHandsByStep.get(step)?.set(puzzle, next);
  return next;
}

/** 娘が出口の前に着いたときに占めるマス。 */
const daughterGoalCells = listHakoiriMusumePieceCells(
  layout,
  goalPieces[DAUGHTER_INDEX]!,
);

function isInDaughterGoal(state: HakoiriMusumeState, pieceIndex: number) {
  return listHakoiriMusumePieceCells(layout, state.pieces[pieceIndex]!).some(
    (cell) => daughterGoalCells.includes(cell),
  );
}

function applyHand(
  state: HakoiriMusumeState,
  { pieceIndex, directions }: HakoiriMusumeTutorialHand,
): HakoiriMusumeState {
  return directions.reduce<HakoiriMusumeState>(
    (current, direction) =>
      moveHakoiriMusumePiece(layout, current, pieceIndex, direction) ?? current,
    state,
  );
}

/** 1つの向きにだけ動かす手なら、その向き。途中で曲がる手なら `null`。 */
function findStraightDirection({
  directions,
}: HakoiriMusumeTutorialHand): HakoiriMusumeDirection | null {
  return new Set(directions).size === 1 ? directions[0]! : null;
}

/** 印を付けた駒を、ほかの駒より先に動かすわけ。 */
function describeOpeningHand(hand: HakoiriMusumeTutorialHand): TutorialMessage {
  const straight = findStraightDirection(hand);
  const subject =
    hand.pieceIndex === DAUGHTER_INDEX
      ? `娘を${straight ? `${directionNames[straight]}へ` : "先に"}動かして`
      : "この駒を先に動かして";
  return {
    headline: `${subject}\nほかの駒を動かすマスを空けます`,
    detail: null,
  };
}

/** 「ヒント」で示す手の駒を、いま動かすわけ。 */
export function describeHakoiriMusumeTutorialHint(
  { puzzle }: HakoiriMusumeTutorialBoardState,
  { pieceIndex, directions }: HakoiriMusumeTutorialHand,
): TutorialMessage {
  const moved = applyHand(puzzle, { pieceIndex, directions });
  if (pieceIndex === DAUGHTER_INDEX) {
    if (isHakoiriMusumeCleared(layout, moved)) {
      return { headline: "娘を出口の前まで運べます", detail: null };
    }
    return describeOpeningHand({ pieceIndex, directions });
  }
  return isInDaughterGoal(puzzle, pieceIndex) &&
    !isInDaughterGoal(moved, pieceIndex)
    ? { headline: "この駒を出口の前からどかします", detail: null }
    : describeOpeningHand({ pieceIndex, directions });
}

const sideDirections = ["left", "right"] as const;

/** 駒を選ばせる手順を始めたときの盤面。 */
const clearingStart = createHakoiriMusumeInitialState(
  startPieces.map((piece, index) => {
    const placed = steps.find(
      ({ pieceIndex, guidance }) => pieceIndex === index && guidance !== "none",
    );
    return placed ? { ...piece, cell: placed.goalCells[0]! } : piece;
  }),
);

/** 駒を選ばせる手順で、娘を下ろす所。 */
const clearingGoalCells = steps.at(-1)!.goalCells;

/** 娘を手順の着く所まで下ろすのをふさぐ駒。娘がまだ下へ動かせる盤面では、下ろせる所まで下ろした娘の下の駒。 */
function listPiecesBelowDaughter(state: HakoiriMusumeState): number[] {
  if (clearingGoalCells.includes(state.pieces[DAUGHTER_INDEX]!.cell)) {
    return [];
  }
  const lowered = moveHakoiriMusumePiece(layout, state, DAUGHTER_INDEX, "down");
  return lowered
    ? listPiecesBelowDaughter(lowered)
    : listBlockingPieces(state, DAUGHTER_INDEX, "down");
}

function isTwoRowsHigh({ pieces }: HakoiriMusumeState, pieceIndex: number) {
  return hakoiriMusumePieceShapes[pieces[pieceIndex]!.kind].rows === 2;
}

/** 娘の下の駒の呼び名。娘の下に形の違う駒が並ぶときは形で呼び分け、同じ形が並んで呼び分けられなければ `null`。 */
function getPieceBelowName(
  state: HakoiriMusumeState,
  pieceIndex: number,
): string | null {
  const below = listPiecesBelowDaughter(state);
  if (below.length === 1) {
    return "娘の下の駒";
  }
  const high = isTwoRowsHigh(state, pieceIndex);
  if (
    below.filter((other) => isTwoRowsHigh(state, other) === high).length > 1
  ) {
    return null;
  }
  return high ? "娘の下の縦長の駒" : "娘の下の小さな駒";
}

/** 娘の下の駒を、横へ1マス動かせば娘の下から外れるか。その先がふさがっているかは見ない。 */
function clearsBySideStep(
  state: HakoiriMusumeState,
  pieceIndex: number,
  direction: "left" | "right",
): boolean {
  const { row, column } = getHakoiriMusumeCellPosition(
    layout,
    state.pieces[pieceIndex]!.cell,
  );
  const cell = cellAt(
    row,
    column + hakoiriMusumeStepByDirection[direction].column,
  );
  return !listPiecesBelowDaughter(placePiece(state, pieceIndex, cell)).includes(
    pieceIndex,
  );
}

/** 次に動かす駒 `nextPieceIndex` がふさいでいる、娘の下の駒をどかす先。 */
function findClosedSide(
  state: HakoiriMusumeState,
  nextPieceIndex: number,
): { below: number; name: string; direction: "left" | "right" } | null {
  for (const below of listPiecesBelowDaughter(state)) {
    const name = getPieceBelowName(state, below);
    const direction = sideDirections.find((side) => {
      const blockers = listBlockingPieces(state, below, side);
      return (
        blockers.includes(nextPieceIndex) &&
        blockers.every(
          (blocker) => listOneHandResults(state, blocker).length > 0,
        ) &&
        clearsBySideStep(state, below, side)
      );
    });
    if (name && direction) {
      return { below, name, direction };
    }
  }
  return null;
}

/** `pointedHand` は、一言が「この駒」と指すので、印を付けて見せる手。印を付けずに読ませる一言なら `null`。 */
type ClearingGuide = {
  message: TutorialMessage;
  pointedHand: HakoiriMusumeTutorialHand | null;
};

/**
 * 印を付けず駒を選ばせる手順の一言。次の1手が、娘を下ろす手・娘の下の駒を横へどかす手・そのどかす先を空ける手なら、どこが空いて
 * いるか、どこが空けばよいかを言って駒を選ばせる。寄り道でほかの手が要るようになった盤面では、その駒に印を付けて動かすわけを言う。
 */
function guideClearing(
  situation: HakoiriMusumeTutorialSituation,
  boardState: HakoiriMusumeTutorialBoardState,
  startMessage: TutorialMessage,
): ClearingGuide {
  const { puzzle } = boardState;
  const next = findHakoiriMusumeTutorialNextHand(situation, boardState);
  if (!next || isSameHakoiriMusumeBoard(puzzle, clearingStart)) {
    return { message: startMessage, pointedHand: null };
  }
  const { pieceIndex, directions } = next;
  const moved = applyHand(puzzle, next);
  if (
    pieceIndex === DAUGHTER_INDEX &&
    situation.step?.goalCells.includes(moved.pieces[DAUGHTER_INDEX]!.cell)
  ) {
    return findStraightDirection(next) === "down"
      ? {
          message: {
            headline: "娘の下が2マスとも空いています",
            detail: "娘を下へ動かしましょう",
          },
          pointedHand: null,
        }
      : {
          message: {
            headline: "空いたマスを通して\n娘を下へ動かせます",
            detail: null,
          },
          pointedHand: next,
        };
  }
  if (
    listPiecesBelowDaughter(puzzle).includes(pieceIndex) &&
    !listPiecesBelowDaughter(moved).includes(pieceIndex)
  ) {
    const name = getPieceBelowName(puzzle, pieceIndex);
    const direction = directionNames[directions[0]!];
    const sideways = sideDirections.some((side) => side === directions[0]);
    return name && sideways && directions.length === 1
      ? {
          message: {
            headline: `${name}の${direction}が\n${isTwoRowsHigh(puzzle, pieceIndex) ? "2マスとも" : ""}空いています`,
            detail: `${name}を${direction}へどかしましょう`,
          },
          pointedHand: null,
        }
      : {
          message: { headline: "この駒を娘の下からどかします", detail: null },
          pointedHand: next,
        };
  }
  const closedSide = findClosedSide(puzzle, pieceIndex);
  if (closedSide) {
    const { below, name } = closedSide;
    const direction = directionNames[closedSide.direction];
    return {
      message: {
        headline: `${name}は${direction}が${isTwoRowsHigh(puzzle, below) ? "2マスとも" : ""}空くと\n${direction}へどかせます`,
        detail: `${direction}をふさいでいる駒を先に動かしましょう`,
      },
      pointedHand: null,
    };
  }
  return { message: describeOpeningHand(next), pointedHand: next };
}

/** 駒を選ばせる手順で、一言が「この駒」と指す手。 */
export function findHakoiriMusumeTutorialPointedHand(
  situation: HakoiriMusumeTutorialSituation,
  boardState: HakoiriMusumeTutorialBoardState,
): HakoiriMusumeTutorialHand | null {
  const { step } = situation;
  return step?.guidance === "none"
    ? guideClearing(situation, boardState, step.message).pointedHand
    : null;
}

/**
 * 薄めずに見せる駒。印のある手順では動かす駒だけにし、触れない駒と見分けられるようにする。駒を選ばせる手順では、娘、今その下を
 * ふさぐ駒、その駒をどかす先をふさぐ駒にして、どれから動かすかを盤面から選ばせ、一言が駒を指すときは娘とその駒だけにする。
 * 空なら、どの駒も薄めない。
 */
export function listHakoiriMusumeTutorialFocusPieces(
  situation: HakoiriMusumeTutorialSituation,
  boardState: HakoiriMusumeTutorialBoardState,
): number[] {
  const { step } = situation;
  const { puzzle } = boardState;
  if (step === null) {
    return [];
  }
  if (step.guidance !== "none") {
    return [step.pieceIndex];
  }
  const pointedHand = findHakoiriMusumeTutorialPointedHand(
    situation,
    boardState,
  );
  const below = listPiecesBelowDaughter(puzzle);
  const compared = pointedHand
    ? [pointedHand.pieceIndex]
    : [
        ...below,
        ...below.flatMap((pieceIndex) =>
          sideDirections.flatMap((direction) =>
            listBlockingPieces(puzzle, pieceIndex, direction),
          ),
        ),
      ];
  return [...new Set([DAUGHTER_INDEX, ...compared])];
}

export function describeHakoiriMusumeTutorialStep(
  situation: HakoiriMusumeTutorialSituation,
  boardState: HakoiriMusumeTutorialBoardState,
): TutorialMessage {
  const { step } = situation;
  if (step === null) {
    return hakoiriMusumeTutorial.freePlay;
  }
  return step.guidance === "none"
    ? guideClearing(situation, boardState, step.message).message
    : step.message;
}

/** 駒を動かさずに離したときなどに、何をするかを言う一言。手を離した後は、動かし方を言い直す。 */
export function describeHakoiriMusumeTutorialStray({
  step,
}: HakoiriMusumeTutorialSituation): TutorialMessage {
  return (
    step?.strayMessage ?? {
      headline: DRAG_INSTRUCTION,
      detail: "娘を出口の前まで運びましょう",
    }
  );
}

/** 手を引く手順に、残りを解く間を足した数。 */
export const HAKOIRI_MUSUME_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

export const hakoiriMusumeTutorial: Tutorial<
  HakoiriMusumeTutorialRuleId,
  HakoiriMusumeTutorialStep,
  HakoiriMusumeTutorialBoardState,
  HakoiriMusumeTutorialAction
> = {
  intro: {
    purpose: "ほかの駒をどかして\n娘を出口の前まで運ぶパズルです",
    goalCaption: "娘が出口の前に着くと完成です",
  },
  rules: [
    { id: "path", label: "駒は空いたマスを通して動かします" },
    {
      id: "width",
      label: "大きな駒は動かす先のマスがすべて空いていれば動かせます",
    },
    { id: "clear", label: "じゃまな駒は動かす先のマスを空けてからどかします" },
  ],
  steps,
  freePlay: {
    headline: "残りのじゃまな駒をどかして\n娘を出口の前まで運びましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "完成です",
      detail:
        "全てのレベルで動かし方は同じです\n壁などの説明は上の「遊び方」から見られます",
    },
    play: {
      headline: "完成です",
      detail:
        "プレイ中の盤面も動かし方は同じです\n壁などの説明は上の「遊び方」から見られます",
    },
  },
  start: () => createBoardState(startPieces),
  goal: () => createBoardState(goalPieces),
  perform: performHakoiriMusumeTutorialAction,
  describeViolation: describeHakoiriMusumeTutorialViolation,
};

export const _private = {
  findFewestHands,
  listBlockingPieces,
  listOneHandResults,
};
