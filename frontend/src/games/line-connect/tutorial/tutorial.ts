import type { BoardTraceStep } from "@/games/board-finger-trace";
import {
  findLineConnectTerminalLine,
  getLineConnectNeighborCell,
  type LineConnectBoard,
  type LineConnectDirection,
  lineConnectDirections,
  listLineConnectCells,
  parseLineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  beginLineConnectStroke,
  cancelLineConnectStroke,
  canLineConnectSelectionReach,
  createLineConnectDrawing,
  endLineConnectStroke,
  findLineConnectHeldHead,
  getLineConnectShownLines,
  type LineConnectDrawing,
  type LineConnectDrawingChange,
  moveLineConnectSelection,
  releaseLineConnectSelection,
  traceLineConnectStroke,
} from "@/games/line-connect/puzzle/drawing";
import {
  findLineConnectDrawingNotice,
  type LineConnectNotice,
} from "@/games/line-connect/puzzle/drawing-notice";
import {
  isLineConnectSolved,
  listLineConnectLeftoverCells,
} from "@/games/line-connect/puzzle/rules";
import {
  createConnectedLineConnectLine,
  findLineConnectRoute,
  haveSameLineConnectCells,
  haveSameLineConnectLines,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type LineConnectTutorialRuleId =
  | "connect"
  | "cover"
  | "cross"
  | "narrow";

export type LineConnectTutorialAction =
  | { type: "begin"; cell: number }
  | { type: "trace"; steps: readonly BoardTraceStep[] }
  | { type: "end" }
  | { type: "cancel" }
  | { type: "move"; direction: LineConnectDirection }
  | { type: "release" };

/** 線を引ける向きが少なく、通り方が決まる丸かマス。`place` は、盤面での呼び方。 */
type NarrowSpot = { cell: number; place: string };

export type LineConnectTutorialStep =
  TutorialStep<LineConnectTutorialRuleId> & {
    /** この手順でつなぐ線。 */
    line: number;
    /** この手順の決め手。覆いから抜いて見せる。 */
    narrowSpot: NarrowSpot | null;
    /** 1つ目の丸から引く向き。引き方を教える手順だけで示す。 */
    swipe: LineConnectDirection | null;
  };

export type LineConnectTutorialNotice = { id: number } & LineConnectNotice;

export type LineConnectTutorialViolation =
  /** 線を引くと、つなぎ終えた線が切れる。 */
  | { kind: "crossing"; line: number }
  /** どの線も通れなくなったマスが残る。 */
  | { kind: "leftover"; cells: readonly number[] };

export type LineConnectTutorialBoardState = {
  drawing: LineConnectDrawing;
  notice: LineConnectTutorialNotice | null;
  violation: LineConnectTutorialViolation | null;
};

export type LineConnectTutorialSituation = TutorialSituation<
  LineConnectTutorialRuleId,
  LineConnectTutorialStep
>;

const board: LineConnectBoard = parseLineConnectBoard([
  "..A.A",
  "..EB.",
  ".EC..",
  "DD.BC",
  ".....",
]);

const solution: readonly (readonly number[])[] = [
  [2, 3, 4],
  [8, 9, 14, 13, 18],
  [12, 17, 22, 23, 24, 19],
  [15, 20, 21, 16],
  [7, 6, 1, 0, 5, 10, 11],
];

/** 線の番号の順の、通り方が決まる丸とマス。前の番号の線をつないだ盤面で、考える順に並ぶ。 */
const narrowSpots: readonly (readonly NarrowSpot[])[] = [
  [],
  [{ cell: 9, place: "上の2の丸の右のマス" }],
  [{ cell: 12, place: "上の3の丸" }],
  [{ cell: 21, place: "右の4の丸の下のマス" }],
  [
    { cell: 7, place: "上の5の丸" },
    { cell: 0, place: "左上の角のマス" },
  ],
];

const directionNames = {
  up: "上",
  right: "右",
  down: "下",
  left: "左",
} as const satisfies Record<LineConnectDirection, string>;

function joinDirections(directions: readonly LineConnectDirection[]): string {
  return directions.map((direction) => directionNames[direction]).join("と");
}

/** `line` の線が、そのマスから進める向き。ほかの線と、ほかの数字の丸と、盤面の外には進めない。 */
function listOpenDirections(
  lines: LineConnectLines,
  line: number,
  cell: number,
): LineConnectDirection[] {
  const otherCells = new Set(
    lines.flatMap((paths, index) =>
      index === line ? [] : [...paths.flat(), ...board.pairs[index]!],
    ),
  );
  return lineConnectDirections.filter((direction) => {
    const neighbor = getLineConnectNeighborCell(board, cell, direction);
    return neighbor !== null && !otherCells.has(neighbor);
  });
}

function describeNarrowSpot(
  lines: LineConnectLines,
  line: number,
  { cell, place }: NarrowSpot,
): TutorialMessage {
  const open = listOpenDirections(lines, line, cell);
  const blocked = lineConnectDirections.filter(
    (direction) => !open.includes(direction),
  );
  return {
    headline: `${place}は\n${joinDirections(blocked)}がふさがっています`,
    detail:
      findLineConnectTerminalLine(board, cell) === null
        ? `${joinDirections(open)}に線を通して${line + 1}の丸どうしをつなぎます`
        : `${joinDirections(open)}へ線を引いて${line + 1}の丸どうしをつなぎます`,
  };
}

function connectSolution(count: number): LineConnectLines {
  return solution.map((route, line) =>
    line < count ? createConnectedLineConnectLine(route) : [[], []],
  );
}

const READING_LINE = 3;
const readingSpot = narrowSpots[READING_LINE]![0]!;

const steps: readonly LineConnectTutorialStep[] = [
  {
    message: {
      headline: "左の1の丸から右の1の丸まで\nなぞって線を引きます",
      detail: null,
    },
    introducedRuleId: "connect",
    line: 0,
    narrowSpot: null,
    swipe: "right",
  },
  {
    message: {
      headline: "空いたマスを残さないように\n2の丸どうしをつなぎます",
      detail: "すべてのマスを線で埋めると完成です",
    },
    introducedRuleId: "cover",
    line: 1,
    narrowSpot: null,
    swipe: null,
  },
  {
    message: {
      headline: "2の線と交わらないように\n3の丸どうしをつなぎます",
      detail: null,
    },
    introducedRuleId: "cross",
    line: 2,
    narrowSpot: null,
    swipe: null,
  },
  {
    message: describeNarrowSpot(
      connectSolution(READING_LINE),
      READING_LINE,
      readingSpot,
    ),
    introducedRuleId: "narrow",
    line: READING_LINE,
    narrowSpot: readingSpot,
    swipe: null,
  },
];

function start(): LineConnectTutorialBoardState {
  return {
    drawing: createLineConnectDrawing(board),
    notice: null,
    violation: null,
  };
}

function goal(): LineConnectTutorialBoardState {
  return {
    drawing: {
      lines: connectSolution(solution.length),
      bastings: [],
      stroke: null,
      selectedCell: null,
    },
    notice: null,
    violation: null,
  };
}

type LineConnectTutorialStroke =
  | Exclude<LineConnectTutorialAction, { type: "trace" }>
  | { type: "trace"; step: BoardTraceStep };

function operate(
  drawing: LineConnectDrawing,
  stroke: LineConnectTutorialStroke,
): LineConnectDrawingChange {
  switch (stroke.type) {
    case "begin":
      return {
        drawing: beginLineConnectStroke(drawing, stroke.cell),
        blockedStep: null,
      };
    case "trace":
      return traceLineConnectStroke(board, drawing, stroke.step);
    case "end":
      return endLineConnectStroke(board, drawing);
    case "cancel":
      return { drawing: cancelLineConnectStroke(drawing), blockedStep: null };
    case "move":
      return moveLineConnectSelection(board, drawing, stroke.direction);
    case "release":
      return {
        drawing: releaseLineConnectSelection(drawing),
        blockedStep: null,
      };
  }
}

function isConnected(lines: LineConnectLines, line: number): boolean {
  return findLineConnectRoute(board, lines, line) !== null;
}

function isLineSolved(lines: LineConnectLines, line: number): boolean {
  const route = findLineConnectRoute(board, lines, line);
  return route !== null && haveSameLineConnectCells(route, solution[line]!);
}

function listOpenNeighbors(
  cell: number,
  openCells: ReadonlySet<number>,
): number[] {
  return lineConnectDirections.flatMap((direction) => {
    const neighbor = getLineConnectNeighborCell(board, cell, direction);
    return neighbor !== null && openCells.has(neighbor) ? [neighbor] : [];
  });
}

/** つないだ線を動かさないとき、残りの線がどれも通れないマス。 */
function listStrandedCells(lines: LineConnectLines): number[] {
  const connectedCells = new Set(
    lines.flatMap((_, line) => findLineConnectRoute(board, lines, line) ?? []),
  );
  const openCells = new Set(
    listLineConnectCells(board).filter((cell) => !connectedCells.has(cell)),
  );
  const strandedCells: number[] = [];
  // 線は、丸の無いマスへ入ったら別のマスへ抜ける。行き止まりのマスを除くと、その隣も行き止まりになることがある。
  for (;;) {
    const deadEnds = [...openCells].filter(
      (cell) =>
        findLineConnectTerminalLine(board, cell) === null &&
        listOpenNeighbors(cell, openCells).length < 2,
    );
    if (deadEnds.length === 0) {
      return strandedCells.toSorted((left, right) => left - right);
    }
    for (const cell of deadEnds) {
      openCells.delete(cell);
      strandedCells.push(cell);
    }
  }
}

function findCutLine(
  before: LineConnectLines,
  after: LineConnectLines,
  heldLine: number | null,
): number | null {
  const line = before.findIndex(
    (_, index) =>
      index !== heldLine &&
      isConnected(before, index) &&
      !isConnected(after, index),
  );
  return line < 0 ? null : line;
}

function findRouteViolation(
  { step }: LineConnectTutorialSituation,
  lines: LineConnectLines,
): LineConnectTutorialViolation | null {
  const cells =
    step === null
      ? listLineConnectLeftoverCells(board, lines)
      : isConnected(lines, step.line)
        ? listStrandedCells(lines)
        : [];
  return cells.length === 0 ? null : { kind: "leftover", cells };
}

/**
 * しつけ糸は遊び方に任せるので、空いたマスからは引き始めない。空いたマスを押すのは、選んだ先端を延ばすときだけ受ける。
 */
function isDrawable(
  before: LineConnectDrawing,
  after: LineConnectDrawing,
): boolean {
  const held = findLineConnectHeldHead(board, after);
  return (
    after.bastings.length === 0 &&
    (held === null ||
      held.line !== null ||
      (after.stroke?.moved === null &&
        canLineConnectSelectionReach(board, before, held.cell)))
  );
}

/** 手順の間は、手順の線だけを引かせる。ほかの線を横切るのは、交わらないルールを伝えた手順からだけ受ける。 */
function followsStep(
  step: LineConnectTutorialStep,
  earnedRuleIds: readonly LineConnectTutorialRuleId[],
  before: LineConnectDrawing,
  after: LineConnectDrawing,
): boolean {
  const held = findLineConnectHeldHead(board, after);
  return (
    (held === null || held.line === null || held.line === step.line) &&
    (earnedRuleIds.includes("cross") ||
      findCutLine(
        before.lines,
        getLineConnectShownLines(board, after),
        step.line,
      ) === null)
  );
}

type OperatedDrawing = LineConnectDrawingChange & {
  /** 手順の間に離して切れるはずだった線。線は元のまま残す。 */
  keptLine: number | null;
};

/** 受けない変化なら `null` を返す。離すのを受けないときは、なぞりだけを取り消す。 */
function operateInSituation(
  { step, earnedRuleIds }: LineConnectTutorialSituation,
  drawing: LineConnectDrawing,
  stroke: LineConnectTutorialStroke,
): OperatedDrawing | null {
  const change = operate(drawing, stroke);
  const { drawing: after } = change;
  if (
    !isDrawable(drawing, after) ||
    (step !== null && !followsStep(step, earnedRuleIds, drawing, after))
  ) {
    return stroke.type === "end"
      ? {
          drawing: cancelLineConnectStroke(drawing),
          blockedStep: null,
          keptLine: null,
        }
      : null;
  }
  const keptLine =
    step === null || after.stroke !== null
      ? null
      : findCutLine(drawing.lines, after.lines, step.line);
  return keptLine === null
    ? { ...change, keptLine }
    : {
        drawing: cancelLineConnectStroke(drawing),
        blockedStep: null,
        keptLine,
      };
}

function findViolation(
  situation: LineConnectTutorialSituation,
  before: LineConnectTutorialBoardState,
  { drawing, keptLine }: OperatedDrawing,
): LineConnectTutorialViolation | null {
  if (keptLine !== null) {
    return { kind: "crossing", line: keptLine };
  }
  const shownBefore = getLineConnectShownLines(board, before.drawing);
  const shownAfter = getLineConnectShownLines(board, drawing);
  if (haveSameLineConnectLines(shownBefore, shownAfter)) {
    return before.violation;
  }
  const cutLine = findCutLine(
    before.drawing.lines,
    shownAfter,
    findLineConnectHeldHead(board, drawing)?.line ??
      findLineConnectHeldHead(board, before.drawing)?.line ??
      null,
  );
  return cutLine === null
    ? findRouteViolation(situation, shownAfter)
    : { kind: "crossing", line: cutLine };
}

function judge(
  { step }: LineConnectTutorialSituation,
  { drawing, violation }: LineConnectTutorialBoardState,
): TutorialMoveOutcome {
  const { lines, stroke } = drawing;
  if (violation !== null) {
    return "violated";
  }
  if (step === null) {
    return isLineConnectSolved(board, lines) ? "solved" : "continued";
  }
  return stroke === null && isLineSolved(lines, step.line)
    ? "stepped"
    : "continued";
}

function perform(
  situation: LineConnectTutorialSituation,
  state: LineConnectTutorialBoardState,
  action: LineConnectTutorialAction,
): { state: LineConnectTutorialBoardState; outcome: TutorialMoveOutcome } {
  const strokes: readonly LineConnectTutorialStroke[] =
    action.type === "trace"
      ? action.steps.map((step) => ({ type: "trace", step }))
      : [action];
  const change = strokes.reduce(
    function operateNext(current: OperatedDrawing, stroke): OperatedDrawing {
      const next = operateInSituation(situation, current.drawing, stroke);
      return next === null
        ? current
        : {
            drawing: next.drawing,
            blockedStep: next.blockedStep ?? current.blockedStep,
            keptLine: next.keptLine ?? current.keptLine,
          };
    },
    { drawing: state.drawing, blockedStep: null, keptLine: null },
  );
  if (change.drawing === state.drawing && change.blockedStep === null) {
    return { state, outcome: "ignored" };
  }
  const violation = findViolation(situation, state, change);
  const notice =
    change.keptLine === null
      ? findLineConnectDrawingNotice(board, state.drawing, change)
      : null;
  const next: LineConnectTutorialBoardState = {
    drawing: change.drawing,
    notice:
      notice === null
        ? state.notice
        : { id: (state.notice?.id ?? 0) + 1, ...notice },
    violation,
  };
  return { state: next, outcome: judge(situation, next) };
}

function findUnsolvedLine(lines: LineConnectLines): number | null {
  const line = solution.findIndex((_, index) => !isLineSolved(lines, index));
  return line < 0 ? null : line;
}

/** 違反を直すときに、引き直す線。 */
function findLineToRedraw(
  { step }: LineConnectTutorialSituation,
  { drawing, violation }: LineConnectTutorialBoardState,
): number | null {
  if (step !== null) {
    return step.line;
  }
  return violation?.kind === "crossing"
    ? violation.line
    : findUnsolvedLine(drawing.lines);
}

function describeViolation(
  situation: LineConnectTutorialSituation,
  state: LineConnectTutorialBoardState,
): TutorialMessage {
  const { violation } = state;
  if (violation?.kind === "crossing") {
    const crossed = violation.line + 1;
    return situation.step === null
      ? {
          headline: `線が交わって\n${crossed}の線が切れました`,
          detail: `交わらないように${crossed}の丸から線を引き直します`,
        }
      : {
          headline: `${crossed}の線と交わります`,
          detail: `${crossed}の線をよけて${situation.step.line + 1}の丸からなぞります`,
        };
  }
  const line = findLineToRedraw(situation, state);
  return {
    headline: `このままだと\n${violation?.cells.length ?? 0}マスが空いたまま残ります`,
    detail:
      line === null
        ? null
        : `${line + 1}の丸からなぞり直して空いたマスも通ります`,
  };
}

/** しつけ糸を引き始める空いたマスを押したときの答え。 */
export const lineConnectTutorialEmptyCellMessage: TutorialMessage = {
  headline: "丸か線の先端から線を引きます",
  detail: null,
};

export function isLineConnectTutorialEmptyCell(
  { drawing }: LineConnectTutorialBoardState,
  cell: number,
): boolean {
  return (
    findLineConnectTerminalLine(board, cell) === null &&
    !drawing.lines.flat(2).includes(cell)
  );
}

/** 残ったマス。全部つないだ後は、盤面が本番と同じに求める。 */
export function getLineConnectTutorialLeftoverCells({
  violation,
}: LineConnectTutorialBoardState): readonly number[] {
  return violation?.kind === "leftover" ? violation.cells : [];
}

export type LineConnectTutorialMark = {
  cell: number;
  /** 引き始める丸を指す指の、なぞる向き。指を出さない印は `null`。 */
  swipe: LineConnectDirection | null;
};

/** `line` の線を次に引き始める所と、着く所。つながっていれば、引き直す丸。 */
function listEndCells(drawing: LineConnectDrawing, line: number): number[] {
  const lines = getLineConnectShownLines(board, drawing);
  const held = findLineConnectHeldHead(board, drawing);
  return board.pairs[line]!.map((terminal, side) =>
    isConnected(lines, line)
      ? terminal
      : (lines[line]![side]!.at(-1) ?? terminal),
  ).filter((cell) => drawing.stroke === null || cell !== held?.cell);
}

/** 手順の線か、違反を直す線の、触る所。 */
export function getLineConnectTutorialMarks(
  situation: LineConnectTutorialSituation,
  state: LineConnectTutorialBoardState,
): LineConnectTutorialMark[] {
  const { step } = situation;
  const { drawing, violation } = state;
  const line =
    step === null && violation === null
      ? null
      : findLineToRedraw(situation, state);
  if (line === null) {
    return [];
  }
  const isUntouched =
    drawing.selectedCell === null &&
    drawing.stroke === null &&
    drawing.lines[line]!.flat().length === 0;
  return listEndCells(drawing, line).map((cell, index) => ({
    cell,
    swipe: index === 0 && isUntouched ? (step?.swipe ?? null) : null,
  }));
}

function listNeighbors(cell: number): number[] {
  return listOpenNeighbors(cell, new Set(listLineConnectCells(board)));
}

/** 決め手のマスと、そのまわりと、つなぐ丸。線を引き始めたら、盤面全体を見せる。 */
export function getLineConnectTutorialReasonCells(
  { step }: LineConnectTutorialSituation,
  { drawing }: LineConnectTutorialBoardState,
): number[] {
  if (step === null || step.narrowSpot === null) {
    return [];
  }
  const { narrowSpot, line } = step;
  return getLineConnectShownLines(board, drawing)[line]!.flat().length > 0
    ? []
    : [
        ...new Set([
          narrowSpot.cell,
          ...listNeighbors(narrowSpot.cell),
          ...board.pairs[line]!,
        ]),
      ];
}

export type LineConnectTutorialHint = {
  /** 引き始める所と、着く所。 */
  cells: readonly number[];
  message: TutorialMessage;
  reasonCells: readonly number[];
};

/** まだ正しくつないでいない最初の線の、通り方が決まる所。 */
export function findLineConnectTutorialHint({
  drawing,
}: LineConnectTutorialBoardState): LineConnectTutorialHint | null {
  const { lines } = drawing;
  const line = findUnsolvedLine(lines);
  if (line === null) {
    return null;
  }
  const cells = listEndCells(drawing, line);
  const drawnCells = new Set(lines[line]!.flat());
  const spot = narrowSpots[line]!.find(({ cell }) => !drawnCells.has(cell));
  if (spot === undefined) {
    return {
      cells,
      message: {
        headline: `空いたマスを残さないように\n${line + 1}の丸どうしをつなぎます`,
        detail: null,
      },
      reasonCells: [],
    };
  }
  // 通る途中のマスだけが覆われないよう、空いたマスもすべて見せる。
  const emptyCells = listLineConnectCells(board).filter((cell) =>
    isLineConnectTutorialEmptyCell(
      { drawing, notice: null, violation: null },
      cell,
    ),
  );
  return {
    cells,
    message: describeNarrowSpot(lines, line, spot),
    reasonCells: [
      ...new Set([
        spot.cell,
        ...listNeighbors(spot.cell),
        ...cells,
        ...drawnCells,
        ...emptyCells,
      ]),
    ],
  };
}

export function countLineConnectTutorialSolvedLines({
  drawing: { lines },
}: LineConnectTutorialBoardState): number {
  return lines.filter((_, line) => isLineSolved(lines, line)).length;
}

export function getLineConnectTutorialStepRoute({
  line,
}: LineConnectTutorialStep): readonly number[] {
  return solution[line]!;
}

export const lineConnectTutorialBoard = board;

export const lineConnectTutorial: Tutorial<
  LineConnectTutorialRuleId,
  LineConnectTutorialStep,
  LineConnectTutorialBoardState,
  LineConnectTutorialAction
> = {
  intro: {
    purpose: "同じ数字の丸どうしを線でつないで\nすべてのマスを埋めるパズルです",
    goalCaption: "すべてのマスを線で埋めると完成です",
  },
  rules: [
    { id: "connect", label: "同じ数字の丸どうしを線でつなぎます" },
    { id: "cover", label: "すべてのマスを線で埋めます" },
    { id: "cross", label: "線どうしが交わらないように引きます" },
    { id: "narrow", label: "線を引ける向きが少ない丸とマスから考えます" },
  ],
  steps,
  freePlay: {
    headline: "残った5の丸もつないで\nすべてのマスを埋めてみましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "全てのレベルが同じルールです",
    },
    play: {
      headline: "完成です",
      detail: "今遊んでいるパズルも同じルールで解けます",
    },
  },
  start,
  goal,
  perform,
  describeViolation,
};

export const _private = { solution, listOpenDirections, listStrandedCells };
