import {
  listNurikabeNeighbors,
  type NurikabeBoard,
  type NurikabeCell,
  parseNurikabePosition,
} from "@/games/nurikabe/puzzle/board";
import {
  findNurikabeRuleViolations,
  hasNurikabeRuleViolation,
  listNurikabeComponents,
  listNurikabeViolatingCells,
  type NurikabeRuleViolations,
} from "@/games/nurikabe/puzzle/rules";
import type { NurikabeCycleDirection } from "@/games/nurikabe/puzzle/transitions";
import {
  cancelNurikabeSessionStroke,
  createNurikabeSession,
  endNurikabeSessionStroke,
  extendNurikabeSessionStroke,
  type NurikabeSession,
  startNurikabeSessionStroke,
} from "@/games/nurikabe/session/session";
import {
  deduceNurikabeTutorialCells,
  listNurikabeTutorialReachingClues,
  type NurikabeTutorialReading,
} from "@/games/nurikabe/tutorial/tutorial-deductions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type NurikabeTutorialRuleId = "size" | "connected" | "block" | "single";

export type NurikabeTutorialAction =
  | {
      type: "start";
      cellIndex: number;
      direction: NurikabeCycleDirection;
      operatedAt: number;
    }
  | { type: "extend"; cellIndex: number; operatedAt: number }
  | { type: "end"; operatedAt: number }
  | { type: "cancel" };

export type NurikabeTutorialStep = TutorialStep<NurikabeTutorialRuleId> & {
  targets: readonly number[];
  targetCell: Exclude<NurikabeCell, "blank">;
  /** 塗るマスを自分で探させる手順では、手が止まるまで印を付けない。 */
  marked: boolean;
  spotlitCells: readonly number[];
  /** 手順に無いマスを押したときに返す一言。押したマスに印が付いている手順では返さない。 */
  missMessage: TutorialMessage | null;
  /** 届かないマスを探させる手順では、外した一言に、押したマスへ届く島の数字を添える。 */
  tellsReachingClue: boolean;
  /** 手が止まって次に押すマスを指すときに、手順の一言から替える一言。 */
  idleMessage: TutorialMessage | null;
};

export type NurikabeTutorialMove = { cellIndex: number; fitsStep: boolean };

export type NurikabeTutorialBoardState = {
  session: NurikabeSession;
  moveCount: number;
  lastMove: NurikabeTutorialMove | null;
};

export type NurikabeTutorialSituation = TutorialSituation<
  NurikabeTutorialRuleId,
  NurikabeTutorialStep
>;

const { clueGrid, board: solution } = parseNurikabePosition([
  "##+3+#",
  "+#####",
  "2#++#2",
  "##3##+",
  "1##3##",
  "##++#1",
]);

const start = createNurikabeSession(clueGrid, 0);

function cellAt(row: number, column: number): number {
  return (row - 1) * clueGrid.width + (column - 1);
}

const steps: readonly NurikabeTutorialStep[] = [
  {
    message: { headline: "このマスをタップして\n海に塗ります", detail: null },
    introducedRuleId: null,
    targets: [cellAt(5, 2)],
    targetCell: "sea",
    marked: true,
    spotlitCells: [],
    missMessage: null,
    tellsReachingClue: false,
    idleMessage: null,
  },
  {
    message: {
      headline: "数字と同じ数のマスを\n島に残します",
      detail: "1の島は1マスだけなので\n1の上下左右を海に塗ります",
    },
    introducedRuleId: "size",
    targets: [cellAt(4, 1), cellAt(6, 1)],
    targetCell: "sea",
    marked: false,
    spotlitCells: [
      cellAt(4, 1),
      cellAt(4, 2),
      cellAt(5, 1),
      cellAt(5, 2),
      cellAt(6, 1),
      cellAt(6, 2),
    ],
    missMessage: {
      headline: "今は左下の1の\n上下左右を海に塗ります",
      detail: null,
    },
    tellsReachingClue: false,
    idleMessage: null,
  },
  {
    message: {
      headline: "すべての海を縦か横につなげて\n1つにします",
      detail: "1か所にしか伸ばせない海は\nそのマスを塗って伸ばします",
    },
    introducedRuleId: "connected",
    targets: [cellAt(4, 2), cellAt(6, 2)],
    targetCell: "sea",
    marked: false,
    spotlitCells: [
      cellAt(3, 1),
      cellAt(4, 1),
      cellAt(4, 2),
      cellAt(5, 1),
      cellAt(5, 2),
      cellAt(5, 3),
      cellAt(6, 1),
      cellAt(6, 2),
      cellAt(6, 3),
    ],
    missMessage: {
      headline: "今は1か所にしか伸ばせない\n海を伸ばします",
      detail: null,
    },
    tellsReachingClue: false,
    idleMessage: null,
  },
  {
    message: {
      headline: "どの島にも数字が\n1つだけ入るようにします",
      detail: "残すと2つの3の島がつながるマスを\n海に塗ります",
    },
    introducedRuleId: "single",
    targets: [cellAt(4, 4), cellAt(5, 3)],
    targetCell: "sea",
    marked: false,
    spotlitCells: [
      cellAt(3, 3),
      cellAt(4, 3),
      cellAt(4, 4),
      cellAt(4, 5),
      cellAt(5, 3),
      cellAt(5, 4),
      cellAt(5, 5),
      cellAt(6, 4),
    ],
    missMessage: {
      headline: "今は2つの3の両方の隣にある\nマスを海に塗ります",
      detail: null,
    },
    tellsReachingClue: false,
    idleMessage: null,
  },
  {
    message: {
      headline: "マスが数字と同じ数になるまで\n島を伸ばします",
      detail:
        "1か所にしか伸ばせない島はそのマスを\n続けて2回タップして島の印の点を付けます",
    },
    introducedRuleId: null,
    targets: [cellAt(3, 3)],
    targetCell: "island",
    marked: false,
    spotlitCells: [
      cellAt(3, 3),
      cellAt(4, 2),
      cellAt(4, 3),
      cellAt(4, 4),
      cellAt(5, 3),
      cellAt(5, 4),
      cellAt(5, 5),
      cellAt(6, 4),
    ],
    missMessage: {
      headline: "今は1か所にしか伸ばせない\n島を伸ばします",
      detail: null,
    },
    tellsReachingClue: false,
    idleMessage: null,
  },
  {
    message: {
      headline: "海が2×2の四角に\nならないように塗ります",
      detail:
        "このマスは塗ると四角になるので\n続けて2回タップして島の印の点を付けます",
    },
    introducedRuleId: "block",
    targets: [cellAt(6, 3)],
    targetCell: "island",
    marked: true,
    spotlitCells: [cellAt(5, 2), cellAt(5, 3), cellAt(6, 2), cellAt(6, 3)],
    missMessage: {
      headline: "今はこのマスに\n島の印の点を付けます",
      detail: "続けて2回タップすると\n海から島の印の点に変わります",
    },
    tellsReachingClue: false,
    idleMessage: null,
  },
  {
    message: {
      headline: "どの島にも数字が\n1つだけ入るようにします",
      detail:
        "どの島を数字の数まで伸ばしても届かないマスは\n残すと数字の無い島になるので海に塗ります",
    },
    introducedRuleId: null,
    targets: [cellAt(2, 2), cellAt(1, 1)],
    targetCell: "sea",
    marked: false,
    spotlitCells: [
      cellAt(1, 1),
      cellAt(1, 2),
      cellAt(1, 3),
      cellAt(1, 4),
      cellAt(2, 1),
      cellAt(2, 2),
      cellAt(2, 3),
      cellAt(3, 1),
      cellAt(3, 3),
      cellAt(4, 3),
    ],
    missMessage: {
      headline: "今はどの島を伸ばしても\n届かないマスを海に塗ります",
      detail: null,
    },
    tellsReachingClue: true,
    idleMessage: {
      headline: "どの島を伸ばしても\nこのマスには届きません",
      detail: "点のマスも島のマスに数えて\nあと何マス伸ばせるかを見ます",
    },
  },
];

function findViolations(board: NurikabeBoard): NurikabeRuleViolations {
  return findNurikabeRuleViolations(clueGrid, board);
}

function isTargetReached(
  { targets, targetCell }: NurikabeTutorialStep,
  board: NurikabeBoard,
  cellIndex: number,
): boolean {
  return targets.includes(cellIndex) && board.cells[cellIndex] === targetCell;
}

function isStepDone(step: NurikabeTutorialStep, board: NurikabeBoard): boolean {
  return step.targets.every((cell) => isTargetReached(step, board, cell));
}

function isStepMove(
  { targets, targetCell }: NurikabeTutorialStep,
  { cells }: NurikabeBoard,
  cellIndex: number,
  direction: NurikabeCycleDirection,
): boolean {
  const cell = cells[cellIndex];
  if (!targets.includes(cellIndex)) {
    return false;
  }
  return targetCell === "island"
    ? cell !== "island"
    : cell === "blank" && direction === "forward";
}

function isActionAccepted(
  step: NurikabeTutorialStep | null,
  board: NurikabeBoard,
  action: NurikabeTutorialAction,
): boolean {
  if (step === null) {
    return true;
  }
  switch (action.type) {
    case "start":
      return isStepMove(step, board, action.cellIndex, action.direction);
    case "extend":
      return isStepMove(step, board, action.cellIndex, "forward");
    case "end":
    case "cancel":
      return true;
  }
}

function applyAction(
  session: NurikabeSession,
  action: NurikabeTutorialAction,
): NurikabeSession {
  switch (action.type) {
    case "start":
      return startNurikabeSessionStroke(
        session,
        action.cellIndex,
        action.direction,
        action.operatedAt,
      );
    case "extend":
      return extendNurikabeSessionStroke(
        session,
        action.cellIndex,
        action.operatedAt,
      );
    case "end":
      return endNurikabeSessionStroke(session, action.operatedAt);
    case "cancel":
      return cancelNurikabeSessionStroke(session);
  }
}

function findChangedCell(
  before: NurikabeBoard,
  after: NurikabeBoard,
): number | null {
  const changed = after.cells.findIndex(
    (cell, cellIndex) => cell !== before.cells[cellIndex],
  );
  return changed < 0 ? null : changed;
}

function performNurikabeTutorialAction(
  { step }: NurikabeTutorialSituation,
  state: NurikabeTutorialBoardState,
  action: NurikabeTutorialAction,
): { state: NurikabeTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { puzzleState: before } = state.session;
  if (!isActionAccepted(step, before, action)) {
    return { state, outcome: "ignored" };
  }
  const session = applyAction(state.session, action);
  if (session === state.session) {
    return { state, outcome: "ignored" };
  }
  const { puzzleState: after } = session;
  const changedCell = findChangedCell(before, after);
  const next: NurikabeTutorialBoardState =
    changedCell === null
      ? { ...state, session }
      : {
          session,
          moveCount: state.moveCount + 1,
          lastMove: {
            cellIndex: changedCell,
            fitsStep:
              step !== null && isTargetReached(step, after, changedCell),
          },
        };
  if (session.status === "cleared") {
    return { state: next, outcome: "solved" };
  }
  if (hasNurikabeRuleViolation(findViolations(after))) {
    return { state: next, outcome: "violated" };
  }
  if (step !== null && isStepDone(step, after)) {
    // 次の一言と印を見てから次のなぞりを始めさせる。
    return {
      state: { ...next, session: cancelNurikabeSessionStroke(session) },
      outcome: "stepped",
    };
  }
  return { state: next, outcome: "continued" };
}

type ViolationKind = keyof NurikabeRuleViolations;

/** 1つの手で2つのルールに反したときは、見て分かりやすい方を先に言う。 */
const violationKinds = [
  "seaBlockCorners",
  "crowdedIslandCells",
  "oversizedIslandCells",
  "undersizedIslandCells",
  "isolatedSeaCells",
  "numberlessIslandCells",
] as const satisfies readonly ViolationKind[];

const noViolations: NurikabeRuleViolations = {
  seaBlockCorners: [],
  crowdedIslandCells: [],
  oversizedIslandCells: [],
  undersizedIslandCells: [],
  numberlessIslandCells: [],
  isolatedSeaCells: [],
};

type ShownViolation = { kind: ViolationKind; cells: readonly number[] };

function listConnectedParts(cells: readonly number[]): number[][] {
  return listNurikabeComponents(clueGrid.width, clueGrid.height, (cellIndex) =>
    cells.includes(cellIndex),
  );
}

/** 同じルールに反した島が2つあっても、それぞれの数字と直し方を言えるよう、離れた所ごとに分ける。 */
function listShownViolations(board: NurikabeBoard): ShownViolation[] {
  const violations = findViolations(board);
  return violationKinds.flatMap((kind) =>
    listConnectedParts(
      listNurikabeViolatingCells(clueGrid.width, {
        ...noViolations,
        [kind]: violations[kind],
      }),
    ).map((cells) => ({ kind, cells })),
  );
}

function isMistaken(board: NurikabeBoard, cellIndex: number): boolean {
  const cell = board.cells[cellIndex];
  return cell !== "blank" && cell !== solution.cells[cellIndex];
}

function listMistakenCells(board: NurikabeBoard): number[] {
  return [...board.cells.keys()].filter((cell) => isMistaken(board, cell));
}

function touchesAny(cellIndex: number, cells: readonly number[]): boolean {
  return (
    cells.includes(cellIndex) ||
    listNurikabeNeighbors(clueGrid.width, clueGrid.height, cellIndex).some(
      (neighbor) => cells.includes(neighbor),
    )
  );
}

/** 直前の手が当たっている違反を先に言う。古い違反が残っていても、今の手の結果を返すため。 */
function findDescribedViolation({
  session: { puzzleState: board },
  lastMove,
}: NurikabeTutorialBoardState): ShownViolation | null {
  const shown = listShownViolations(board);
  return (
    shown.find(
      ({ cells }) => lastMove !== null && touchesAny(lastMove.cellIndex, cells),
    ) ??
    shown[0] ??
    null
  );
}

export function findNurikabeTutorialViolationFixCell(
  state: NurikabeTutorialBoardState,
): number | null {
  const violation = findDescribedViolation(state);
  if (violation === null) {
    return null;
  }
  const mistaken = listMistakenCells(state.session.puzzleState);
  const nearby = mistaken.filter((cell) => touchesAny(cell, violation.cells));
  return (
    nearby.find((cell) => cell === state.lastMove?.cellIndex) ??
    nearby[0] ??
    mistaken[0] ??
    null
  );
}

function describeFix(
  { session: { puzzleState: board }, lastMove }: NurikabeTutorialBoardState,
  step: NurikabeTutorialStep | null,
  cellIndex: number,
): string {
  if (step?.targetCell === "island") {
    return "もう1回タップすると島の印の点が付きます\n次からは続けて2回タップします";
  }
  const press =
    cellIndex === lastMove?.cellIndex
      ? "このマスをもう1回タップすると"
      : "このマスをタップすると";
  return board.cells[cellIndex] === "sea"
    ? `${press}\n海が消えて島の印の点が付きます`
    : `${press}\n島の印の点が消えて空白に戻ります`;
}

function findClueIn(cells: readonly number[]): number | null {
  return (
    cells
      .map((cell) => clueGrid.clues[cell] ?? null)
      .find((clue) => clue !== null) ?? null
  );
}

function describeViolationKind({ kind, cells }: ShownViolation): string {
  switch (kind) {
    case "seaBlockCorners":
      return "海が2×2の四角になっています";
    case "crowdedIslandCells":
      return "1つの島に数字が\n2つ以上入っています";
    case "oversizedIslandCells":
      return `${findClueIn(cells)}の島のマスが多すぎます`;
    case "undersizedIslandCells":
      return `${findClueIn(cells)}の島のマスが足りません`;
    case "isolatedSeaCells":
      return "海が島にふさがれて\n切れています";
    case "numberlessIslandCells":
      return "数字の無い島ができています";
  }
}

function describeNurikabeTutorialViolation(
  { step }: NurikabeTutorialSituation,
  state: NurikabeTutorialBoardState,
): TutorialMessage {
  const violation = findDescribedViolation(state);
  const fixCell = findNurikabeTutorialViolationFixCell(state);
  return {
    headline:
      violation === null
        ? "ルールに合わない所があります"
        : describeViolationKind(violation),
    detail: fixCell === null ? null : describeFix(state, step, fixCell),
  };
}

export function describeNurikabeTutorialMiss(
  step: NurikabeTutorialStep,
  { session: { puzzleState: board } }: NurikabeTutorialBoardState,
  cellIndex: number,
): TutorialMessage {
  if (step.missMessage === null) {
    return step.message;
  }
  const [reachingClue] =
    step.tellsReachingClue && board.cells[cellIndex] === "blank"
      ? listNurikabeTutorialReachingClues(clueGrid, board, cellIndex)
      : [];
  return reachingClue === undefined
    ? step.missMessage
    : {
        ...step.missMessage,
        detail: `今タップしたマスには\n${reachingClue}の島を伸ばすと届きます`,
      };
}

export function findNurikabeTutorialNextTarget(
  { targets, targetCell }: NurikabeTutorialStep,
  { session: { puzzleState: board } }: NurikabeTutorialBoardState,
): number | null {
  return targets.find((cell) => board.cells[cell] !== targetCell) ?? null;
}

export type NurikabeTutorialHint = {
  cellIndex: number;
  reasonCellIndices: readonly number[];
  message: TutorialMessage;
};

const readingMessages = {
  size: {
    headline: "マスが数字と同じ数になった島は\n海で囲みます",
    detail: "マスの数がそろった島の隣なので\nこのマスを海に塗ります",
  },
  between: {
    headline: "どの島にも数字が\n1つだけ入るようにします",
    detail: "このマスを残すと2つの島がつながるので\n海に塗ります",
  },
  connected: {
    headline: "すべての海を縦か横につなげて\n1つにします",
    detail: "海を伸ばせるのはこのマスだけなので\nこのマスを海に塗ります",
  },
  reach: {
    headline: "どの島にも数字が\n1つだけ入るようにします",
    detail: "どの島を伸ばしてもここまで届かないので\nこのマスを海に塗ります",
  },
  block: {
    headline: "海が2×2の四角に\nならないように塗ります",
    detail:
      "このマスは塗ると四角になるので\n続けて2回タップして島の印の点を付けます",
  },
  growth: {
    headline: "マスが数字と同じ数になるまで\n島を伸ばします",
    detail:
      "島を伸ばせるのはこのマスだけなので\n続けて2回タップして島の印の点を付けます",
  },
} as const satisfies Record<NurikabeTutorialReading, TutorialMessage>;

function describeMistake(
  { cells }: NurikabeBoard,
  cellIndex: number,
): TutorialMessage {
  return cells[cellIndex] === "sea"
    ? {
        headline: "このマスは島に残します",
        detail: "このマスをタップすると\n海が消えて島の印の点が付きます",
      }
    : {
        headline: "このマスは海に塗ります",
        detail: "1回タップすると空白に戻り\nもう1回タップすると海になります",
      };
}

export function findNurikabeTutorialHint({
  session: { puzzleState: board },
}: NurikabeTutorialBoardState): NurikabeTutorialHint | null {
  const [mistakenCell] = listMistakenCells(board);
  if (mistakenCell !== undefined) {
    return {
      cellIndex: mistakenCell,
      reasonCellIndices: [],
      message: describeMistake(board, mistakenCell),
    };
  }
  const [deduction] = deduceNurikabeTutorialCells(clueGrid, board);
  return deduction === undefined
    ? null
    : {
        cellIndex: deduction.cellIndex,
        reasonCellIndices: deduction.reasonCellIndices,
        message: readingMessages[deduction.reading],
      };
}

export const NURIKABE_TUTORIAL_PROGRESS_STEP_COUNT = solution.cells.filter(
  (cell) => cell === "sea",
).length;

export function getNurikabeTutorialProgressRatio({
  session: { puzzleState: board },
}: NurikabeTutorialBoardState): number {
  const paintedCount = solution.cells.filter(
    (cell, cellIndex) => cell === "sea" && board.cells[cellIndex] === "sea",
  ).length;
  return paintedCount / NURIKABE_TUTORIAL_PROGRESS_STEP_COUNT;
}

function createState(session: NurikabeSession): NurikabeTutorialBoardState {
  return { session, moveCount: 0, lastMove: null };
}

function getGoalBoard(): NurikabeBoard {
  return {
    ...solution,
    cells: solution.cells.map((cell, cellIndex) =>
      cell === "sea" || clueGrid.clues[cellIndex] !== null ? cell : "blank",
    ),
  };
}

const completionHeadline = "完成です";

export const nurikabeTutorial: Tutorial<
  NurikabeTutorialRuleId,
  NurikabeTutorialStep,
  NurikabeTutorialBoardState,
  NurikabeTutorialAction
> = {
  intro: {
    purpose: "数字と同じ数のマスを島に残して\nほかのマスを海に塗るパズルです",
    goalCaption: "塗らずに残したマスが島になります",
  },
  rules: [
    { id: "size", label: "数字と同じ数のマスを島に残します" },
    { id: "connected", label: "すべての海を縦か横につなげて1つにします" },
    { id: "single", label: "どの島にも数字が1つだけ入るようにします" },
    { id: "block", label: "海が2×2の四角にならないように塗ります" },
  ],
  steps,
  freePlay: {
    headline: "残りの海も塗ってみましょう",
    detail: "島の印は付けなくても完成できます",
  },
  completion: {
    home: {
      headline: completionHeadline,
      detail:
        "塗った海を消さないほど高評価です\n続けて2回タップした島の印は減点しません",
    },
    play: {
      headline: completionHeadline,
      detail: "プレイ中の盤面と同じルールです",
    },
  },
  start: () => createState(start),
  goal: () => createState({ ...start, puzzleState: getGoalBoard() }),
  perform: performNurikabeTutorialAction,
  describeViolation: describeNurikabeTutorialViolation,
};

export const _private = { clueGrid, solution, readingMessages };
