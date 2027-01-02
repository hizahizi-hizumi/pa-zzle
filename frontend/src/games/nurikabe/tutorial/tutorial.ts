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
import {
  getNextNurikabeCell,
  type NurikabeInputMode,
} from "@/games/nurikabe/puzzle/transitions";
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
import type { PressButton } from "@/games/press-button";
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
      button: PressButton;
      operatedAt: number;
    }
  | { type: "extend"; cellIndex: number; operatedAt: number }
  | { type: "end"; operatedAt: number }
  | { type: "cancel" }
  | { type: "toggle-island-input" };

/**
 * - `pointed`: 操作を覚えさせるため、切り替えと押すマスを順に指す。
 * - `choosing`: マスだけを示し、壁を塗るか庭の印を付けるかを自分で決めさせる。
 * - `searching`: 決まるマスを自分で探させ、手が止まるまで示さない。
 */
type NurikabeTutorialGuidance = "pointed" | "choosing" | "searching";

export type NurikabeTutorialStep = TutorialStep<NurikabeTutorialRuleId> & {
  targets: readonly number[];
  targetCell: Exclude<NurikabeCell, "blank">;
  guidance: NurikabeTutorialGuidance;
  spotlitCells: readonly number[];
  /** 手順に無いマスを押したときに返す一言。押したマスに印が付いている手順では返さない。 */
  missMessage: TutorialMessage | null;
  /** 届かないマスを探させる手順では、外した一言に、押したマスへ届く庭の数字を添える。 */
  tellsReachingClue: boolean;
  /** 手が止まるか決め間違えて、次に押す所を指すときに、手順の一言から替える一言。 */
  idleMessage: TutorialMessage | null;
};

export type NurikabeTutorialMove = { cellIndex: number; fitsStep: boolean };

export type NurikabeTutorialBoardState = {
  session: NurikabeSession;
  inputMode: NurikabeInputMode;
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
    message: { headline: "このマスを押して\n壁を塗ります", detail: null },
    introducedRuleId: null,
    targets: [cellAt(5, 2)],
    targetCell: "sea",
    guidance: "pointed",
    spotlitCells: [],
    missMessage: null,
    tellsReachingClue: false,
    idleMessage: null,
  },
  {
    message: {
      headline: "数字と同じ数のマスを\n庭として残します",
      detail: "1の庭は1マスだけなので\n1の上下左右に壁を塗ります",
    },
    introducedRuleId: "size",
    targets: [cellAt(4, 1), cellAt(6, 1)],
    targetCell: "sea",
    guidance: "searching",
    spotlitCells: [
      cellAt(4, 1),
      cellAt(4, 2),
      cellAt(5, 1),
      cellAt(5, 2),
      cellAt(6, 1),
      cellAt(6, 2),
    ],
    missMessage: {
      headline: "今は左下の1の\n上下左右に壁を塗ります",
      detail: null,
    },
    tellsReachingClue: false,
    idleMessage: null,
  },
  {
    message: {
      headline: "すべての壁を縦か横につなげて\n1つにします",
      detail: "伸ばせるマスが1つしかない壁は\nそのマスを塗って伸ばします",
    },
    introducedRuleId: "connected",
    targets: [cellAt(4, 2), cellAt(6, 2)],
    targetCell: "sea",
    guidance: "searching",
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
      headline: "今は伸ばせるマスが1つしかない\n壁を伸ばします",
      detail: null,
    },
    tellsReachingClue: false,
    idleMessage: null,
  },
  {
    message: {
      headline: "どの庭にも数字が\n1つだけ入るようにします",
      detail: "3の庭どうしがつながってしまうマスに\n壁を塗ります",
    },
    introducedRuleId: "single",
    targets: [cellAt(4, 4), cellAt(5, 3)],
    targetCell: "sea",
    guidance: "searching",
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
      headline: "今は2つの3の両方の隣にある\nマスに壁を塗ります",
      detail: null,
    },
    tellsReachingClue: false,
    idleMessage: null,
  },
  {
    message: {
      headline: "マスが数字と同じ数になるまで\n庭を広げます",
      detail:
        "3の庭を広げられるのはこのマスだけです\n盤面の下のボタンをオンにして庭の印を付けます",
    },
    introducedRuleId: null,
    targets: [cellAt(3, 3)],
    targetCell: "island",
    guidance: "pointed",
    spotlitCells: [
      cellAt(3, 3),
      cellAt(4, 2),
      cellAt(4, 3),
      cellAt(4, 4),
      cellAt(5, 3),
    ],
    missMessage: null,
    tellsReachingClue: false,
    idleMessage: null,
  },
  {
    message: {
      headline: "壁を塗るときは\nボタンをオフに戻します",
      detail: "このマスを残すと2の庭と3の庭がつながるので\n壁を塗ります",
    },
    introducedRuleId: null,
    targets: [cellAt(3, 2)],
    targetCell: "sea",
    guidance: "pointed",
    spotlitCells: [cellAt(3, 1), cellAt(3, 2), cellAt(3, 3), cellAt(4, 3)],
    missMessage: null,
    tellsReachingClue: false,
    idleMessage: null,
  },
  {
    message: {
      headline: "壁が2×2の四角に\nならないように塗ります",
      detail: "このマスに壁を塗るか庭の印を付けるかを\n考えて押します",
    },
    introducedRuleId: "block",
    targets: [cellAt(6, 3)],
    targetCell: "island",
    guidance: "choosing",
    spotlitCells: [cellAt(5, 2), cellAt(5, 3), cellAt(6, 2), cellAt(6, 3)],
    missMessage: {
      headline: "今はこのマスに壁を塗るか\n庭の印を付けるかを決めます",
      detail: null,
    },
    tellsReachingClue: false,
    idleMessage: {
      headline: "このマスは庭として残します",
      detail: "壁を塗ると2×2の四角になるので\n庭の印を付けます",
    },
  },
  {
    message: {
      headline: "どの庭にも数字が\n1つだけ入るようにします",
      detail:
        "どの庭を広げても届かないマスは\n残すと数字の無い庭になるので壁を塗ります",
    },
    introducedRuleId: null,
    targets: [cellAt(2, 2), cellAt(1, 1)],
    targetCell: "sea",
    guidance: "searching",
    spotlitCells: [
      cellAt(1, 1),
      cellAt(1, 2),
      cellAt(1, 3),
      cellAt(1, 4),
      cellAt(2, 1),
      cellAt(2, 2),
      cellAt(2, 3),
      cellAt(3, 1),
      cellAt(3, 2),
      cellAt(3, 3),
      cellAt(4, 3),
    ],
    missMessage: {
      headline: "今はどの庭を広げても\n届かないマスに壁を塗ります",
      detail: null,
    },
    tellsReachingClue: true,
    idleMessage: {
      headline: "どの庭を広げても\nこのマスには届きません",
      detail: "庭の印のマスも庭のマスに数えて\nあと何マス広げられるかを見ます",
    },
  },
];

const islandInputStepIndex = steps.findIndex(
  ({ targetCell }) => targetCell === "island",
);

export function showsNurikabeTutorialIslandInput(stepIndex: number): boolean {
  return stepIndex >= islandInputStepIndex;
}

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

function isStepPress(
  { targets, targetCell, guidance }: NurikabeTutorialStep,
  { session: { puzzleState }, inputMode }: NurikabeTutorialBoardState,
  cellIndex: number,
  button: PressButton,
): boolean {
  const cell = puzzleState.cells[cellIndex];
  if (cell === undefined || !targets.includes(cellIndex)) {
    return false;
  }
  return (
    guidance === "choosing" ||
    // 切り替えを飛ばして進まないよう、右クリックだけで庭の印を付ける手は受け付けない。
    (inputMode === targetCell &&
      getNextNurikabeCell(cell, button, inputMode) === targetCell)
  );
}

function isActionAccepted(
  step: NurikabeTutorialStep | null,
  state: NurikabeTutorialBoardState,
  action: NurikabeTutorialAction,
): boolean {
  if (step === null) {
    return true;
  }
  switch (action.type) {
    case "start":
      return isStepPress(step, state, action.cellIndex, action.button);
    case "extend":
      return (
        step.targets.includes(action.cellIndex) &&
        state.session.stroke?.paint === step.targetCell
      );
    case "end":
    case "cancel":
    case "toggle-island-input":
      return true;
  }
}

function applyAction(
  { session, inputMode }: NurikabeTutorialBoardState,
  action: NurikabeTutorialAction,
): NurikabeSession {
  switch (action.type) {
    case "start":
      return startNurikabeSessionStroke(
        session,
        action.cellIndex,
        action.button,
        action.operatedAt,
        inputMode,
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
    case "toggle-island-input":
      return cancelNurikabeSessionStroke(session);
  }
}

function getNextInputMode(
  inputMode: NurikabeInputMode,
  action: NurikabeTutorialAction,
): NurikabeInputMode {
  if (action.type !== "toggle-island-input") {
    return inputMode;
  }
  return inputMode === "island" ? "sea" : "island";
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
  if (!isActionAccepted(step, state, action)) {
    return { state, outcome: "ignored" };
  }
  const session = applyAction(state, action);
  const inputMode = getNextInputMode(state.inputMode, action);
  if (session === state.session && inputMode === state.inputMode) {
    return { state, outcome: "ignored" };
  }
  const { puzzleState: after } = session;
  const changedCell = findChangedCell(before, after);
  const next: NurikabeTutorialBoardState =
    changedCell === null
      ? { ...state, session, inputMode }
      : {
          session,
          inputMode,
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

/** 同じルールに反した庭が2つあっても、それぞれの数字と直し方を言えるよう、離れた所ごとに分ける。 */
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
  { session: { puzzleState }, inputMode }: NurikabeTutorialBoardState,
  cellIndex: number,
): string {
  if (puzzleState.cells[cellIndex] === "island") {
    return "このマスを押すと\n庭の印が消えます";
  }
  return inputMode === "island"
    ? "このマスを押すと\n壁が庭の印に変わります"
    : "このマスを押すと\n壁が消えます";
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
      return "壁が2×2の四角になっています";
    case "crowdedIslandCells":
      return "1つの庭に数字が\n2つ以上入っています";
    case "oversizedIslandCells":
      return `${findClueIn(cells)}の庭のマスが多すぎます`;
    case "undersizedIslandCells":
      return `${findClueIn(cells)}の庭のマスが足りません`;
    case "isolatedSeaCells":
      return "壁が庭にふさがれて\n切れています";
    case "numberlessIslandCells":
      return "数字の無い庭ができています";
  }
}

function describeNurikabeTutorialViolation(
  _: NurikabeTutorialSituation,
  state: NurikabeTutorialBoardState,
): TutorialMessage {
  const violation = findDescribedViolation(state);
  const fixCell = findNurikabeTutorialViolationFixCell(state);
  return {
    headline:
      violation === null
        ? "ルールに合わない所があります"
        : describeViolationKind(violation),
    detail: fixCell === null ? null : describeFix(state, fixCell),
  };
}

const turnOffIslandInputMessage: TutorialMessage = {
  headline: "壁を塗るときは\nボタンをオフに戻します",
  detail: null,
};

export function describeNurikabeTutorialMiss(
  step: NurikabeTutorialStep,
  { session: { puzzleState: board }, inputMode }: NurikabeTutorialBoardState,
  cellIndex: number,
): TutorialMessage {
  if (step.missMessage === null) {
    return step.message;
  }
  // 押したマスが正しくても断るので、マスが違うと受け取られないよう、切り替えのことを言う。
  if (step.guidance === "searching" && inputMode !== step.targetCell) {
    return turnOffIslandInputMessage;
  }
  const [reachingClue] =
    step.tellsReachingClue && board.cells[cellIndex] === "blank"
      ? listNurikabeTutorialReachingClues(clueGrid, board, cellIndex)
      : [];
  return reachingClue === undefined
    ? step.missMessage
    : {
        ...step.missMessage,
        detail: `今押したマスには\n${reachingClue}の庭を広げると届きます`,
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
  /** そのマスを押すときに要る切り替え。どちらでも直せる間違いでは `null`。 */
  requiredInputMode: NurikabeInputMode | null;
  reasonCellIndices: readonly number[];
  message: TutorialMessage;
};

const readingMessages = {
  size: {
    headline: "マスが数字と同じ数になった庭は\n壁で囲みます",
    detail: "マスの数がそろった庭の隣なので\nこのマスに壁を塗ります",
  },
  between: {
    headline: "どの庭にも数字が\n1つだけ入るようにします",
    detail: "このマスを残すと2つの庭がつながるので\n壁を塗ります",
  },
  connected: {
    headline: "すべての壁を縦か横につなげて\n1つにします",
    detail: "壁を伸ばせるのはこのマスだけなので\nこのマスに壁を塗ります",
  },
  reach: {
    headline: "どの庭にも数字が\n1つだけ入るようにします",
    detail: "どの庭を広げてもここまで届かないので\nこのマスに壁を塗ります",
  },
  block: {
    headline: "壁が2×2の四角に\nならないように塗ります",
    detail: "このマスは塗ると四角になるので\n庭の印を付けます",
  },
  growth: {
    headline: "マスが数字と同じ数になるまで\n庭を広げます",
    detail: "庭を広げられるのはこのマスだけなので\n庭の印を付けます",
  },
} as const satisfies Record<NurikabeTutorialReading, TutorialMessage>;

function describeMistake(
  state: NurikabeTutorialBoardState,
  cellIndex: number,
): TutorialMessage {
  return {
    headline:
      state.session.puzzleState.cells[cellIndex] === "sea"
        ? "このマスは庭として残します"
        : "このマスには壁を塗ります",
    detail: describeFix(state, cellIndex),
  };
}

export function findNurikabeTutorialHint(
  state: NurikabeTutorialBoardState,
): NurikabeTutorialHint | null {
  const { puzzleState: board } = state.session;
  const [mistakenCell] = listMistakenCells(board);
  if (mistakenCell !== undefined) {
    return {
      cellIndex: mistakenCell,
      requiredInputMode: null,
      reasonCellIndices: [],
      message: describeMistake(state, mistakenCell),
    };
  }
  const [deduction] = deduceNurikabeTutorialCells(clueGrid, board);
  return deduction === undefined
    ? null
    : {
        cellIndex: deduction.cellIndex,
        requiredInputMode: deduction.cell,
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
  return { session, inputMode: "sea", moveCount: 0, lastMove: null };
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
    purpose:
      "数字と同じ数のマスを庭として残して\nほかのマスに壁を塗るパズルです",
    goalCaption: "塗らずに残したマスが庭になります",
  },
  rules: [
    { id: "size", label: "数字と同じ数のマスを庭として残します" },
    { id: "connected", label: "すべての壁を縦か横につなげて1つにします" },
    { id: "single", label: "どの庭にも数字が1つだけ入るようにします" },
    { id: "block", label: "壁が2×2の四角にならないように塗ります" },
  ],
  steps,
  freePlay: {
    headline: "残りの壁も塗ってみましょう",
    detail: "庭の印は付けなくても完成できます",
  },
  completion: {
    home: {
      headline: completionHeadline,
      detail: "塗った壁を消さないほど高評価です",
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
