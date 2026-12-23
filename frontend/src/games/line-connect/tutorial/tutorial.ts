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
  | "narrow"
  | "cross";

export type LineConnectTutorialAction =
  | { type: "begin"; cell: number }
  | { type: "trace"; steps: readonly BoardTraceStep[] }
  | { type: "end" }
  | { type: "cancel" }
  | { type: "move"; direction: LineConnectDirection }
  | { type: "release" };

export type LineConnectTutorialStep =
  TutorialStep<LineConnectTutorialRuleId> & {
    /** この手順でつなぐ線。 */
    line: number;
    /** 通り方の決め手になるマス。印をここだけに付け、つなぐ道筋は選ばせる。 */
    narrowCell: number | null;
    /** 丸から引く向き。引き方を教える手順だけで示す。 */
    swipe: LineConnectDirection | null;
  };

export type LineConnectTutorialNotice = { id: number } & LineConnectNotice;

export type LineConnectTutorialViolation =
  /** 線を引くと、つなぎ終えた線が切れる。 */
  | { kind: "crossing"; line: number }
  /** どの線も通れなくなったマスが残る。 */
  | { kind: "leftover"; cells: readonly number[] }
  /** まだつないでいない丸どうしが、線で隔てられる。 */
  | { kind: "separated"; line: number };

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
  "AD...",
  ".C.C.",
  "A..D.",
  "BB...",
  "..EE.",
]);

const solution: readonly (readonly number[])[] = [
  [0, 5, 10],
  [15, 20, 21, 16],
  [6, 11, 12, 7, 8],
  [1, 2, 3, 4, 9, 14, 13],
  [22, 17, 18, 19, 24, 23],
];

const coverMessage: TutorialMessage = {
  headline: "マスを残さないように\n2の丸どうしをつなぎます",
  detail: "すべてのマスを線が通ると完成です",
};

const steps: readonly LineConnectTutorialStep[] = [
  {
    message: {
      headline: "1の丸から\nもう1つの1の丸までなぞります",
      detail: null,
    },
    introducedRuleId: "connect",
    line: 0,
    narrowCell: null,
    swipe: "down",
  },
  {
    message: coverMessage,
    introducedRuleId: "cover",
    line: 1,
    narrowCell: null,
    swipe: null,
  },
  {
    message: {
      headline: "このマスを通る線は\n上と右の2マスにつながります",
      detail: "このマスも通って3の丸どうしをつなぎます",
    },
    introducedRuleId: "narrow",
    line: 2,
    narrowCell: 11,
    swipe: null,
  },
  {
    message: {
      headline: "線どうしが交わらないように\n4の丸どうしをつなぎます",
      detail: null,
    },
    introducedRuleId: "cross",
    line: 3,
    narrowCell: null,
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
      lines: solution.map(createConnectedLineConnectLine),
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

function listRegions(openCells: ReadonlySet<number>): Set<number>[] {
  const rest = new Set(openCells);
  const regions: Set<number>[] = [];
  for (const first of openCells) {
    if (!rest.delete(first)) {
      continue;
    }
    const region = new Set([first]);
    for (const cell of region) {
      for (const neighbor of listOpenNeighbors(cell, rest)) {
        rest.delete(neighbor);
        region.add(neighbor);
      }
    }
    regions.push(region);
  }
  return regions;
}

/** つないだ線を動かさないとき、残りの線がどれも通れないマスと、つなげなくなった線。 */
function findObstruction(lines: LineConnectLines): {
  cells: number[];
  separatedLine: number | null;
} {
  const connectedCells = new Set(
    lines.flatMap((_, line) => findLineConnectRoute(board, lines, line) ?? []),
  );
  const openCells = new Set(
    listLineConnectCells(board).filter((cell) => !connectedCells.has(cell)),
  );
  const strandedCells: number[] = [];
  function strand(cells: readonly number[]): void {
    for (const cell of cells) {
      openCells.delete(cell);
      strandedCells.push(cell);
    }
  }
  // 線は、丸の無いマスへ入ったら別のマスへ抜ける。行き止まりのマスを除くと、その隣も行き止まりになることがある。
  for (;;) {
    const deadEnds = [...openCells].filter(
      (cell) =>
        findLineConnectTerminalLine(board, cell) === null &&
        listOpenNeighbors(cell, openCells).length < 2,
    );
    if (deadEnds.length === 0) {
      break;
    }
    strand(deadEnds);
  }
  const regions = listRegions(openCells);
  function isJoinable(line: number): boolean {
    return regions.some((region) =>
      board.pairs[line]!.every((cell) => region.has(cell)),
    );
  }
  const openLines = lines.flatMap((_, line) =>
    isConnected(lines, line) ? [] : [line],
  );
  for (const region of regions) {
    if (
      !openLines.some((line) =>
        board.pairs[line]!.every((cell) => region.has(cell)),
      )
    ) {
      strand(
        [...region].filter(
          (cell) => findLineConnectTerminalLine(board, cell) === null,
        ),
      );
    }
  }
  return {
    cells: strandedCells.toSorted((left, right) => left - right),
    separatedLine: openLines.find((line) => !isJoinable(line)) ?? null,
  };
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
  if (step === null) {
    const cells = listLineConnectLeftoverCells(board, lines);
    return cells.length === 0 ? null : { kind: "leftover", cells };
  }
  if (!isConnected(lines, step.line)) {
    return null;
  }
  const { cells, separatedLine } = findObstruction(lines);
  if (cells.length > 0) {
    return { kind: "leftover", cells };
  }
  return separatedLine === null
    ? null
    : { kind: "separated", line: separatedLine };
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
  before: LineConnectDrawing,
  after: LineConnectDrawing,
): boolean {
  const held = findLineConnectHeldHead(board, after);
  return (
    (held === null || held.line === null || held.line === step.line) &&
    (step.introducedRuleId === "cross" ||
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
  { step }: LineConnectTutorialSituation,
  drawing: LineConnectDrawing,
  stroke: LineConnectTutorialStroke,
): OperatedDrawing | null {
  const change = operate(drawing, stroke);
  const { drawing: after } = change;
  if (
    !isDrawable(drawing, after) ||
    (step !== null && !followsStep(step, drawing, after))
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

function describeViolation(
  { step }: LineConnectTutorialSituation,
  { violation }: LineConnectTutorialBoardState,
): TutorialMessage {
  switch (violation?.kind) {
    case "crossing":
      return step === null
        ? {
            headline: `${violation.line + 1}の線が切れました`,
            detail: "線どうしが交わらないようにつなぎ直します",
          }
        : {
            headline: `${violation.line + 1}の線と交わります`,
            detail: `${violation.line + 1}の線をよけてなぞります`,
          };
    case "separated":
      return {
        headline: `${violation.line + 1}の丸どうしが\n線でさえぎられました`,
        detail: "丸どうしの間を空けて引き直します",
      };
    default:
      return {
        headline: `空いたマスが${violation?.cells.length ?? 0}つ残ります`,
        detail: "空いたマスも通るように引き直します",
      };
  }
}

/** 残ったマス。盤面が本番と同じ印を出す、全部つないだ後には付けない。 */
export function getLineConnectTutorialLeftoverMarks(
  { step }: LineConnectTutorialSituation,
  { violation }: LineConnectTutorialBoardState,
): readonly number[] {
  return step !== null && violation?.kind === "leftover" ? violation.cells : [];
}

export type LineConnectTutorialMark = {
  cell: number;
  /** 引き始める丸を指す指の、なぞる向き。指を出さない印は `null`。 */
  swipe: LineConnectDirection | null;
};

/** 手順の線の、これからつなぐ丸か、決め手のマス。 */
export function getLineConnectTutorialStepMarks(
  { step }: LineConnectTutorialSituation,
  { drawing }: LineConnectTutorialBoardState,
): LineConnectTutorialMark[] {
  if (step === null) {
    return [];
  }
  const line = getLineConnectShownLines(board, drawing)[step.line]!;
  const drawnCells = line.flat();
  const held = findLineConnectHeldHead(board, drawing);
  const cells =
    step.narrowCell === null ? board.pairs[step.line]! : [step.narrowCell];
  return cells
    .filter((cell) => !drawnCells.includes(cell) && cell !== held?.cell)
    .map((cell, index) => ({
      cell,
      swipe:
        index === 0 && drawnCells.length === 0 && held === null
          ? step.swipe
          : null,
    }));
}

/** 決め手のマスと、その隣と、つなぐ丸。線を引き始めたら、盤面全体を見せる。 */
export function getLineConnectTutorialReasonCells(
  { step }: LineConnectTutorialSituation,
  { drawing }: LineConnectTutorialBoardState,
): number[] {
  if (step === null || step.narrowCell === null) {
    return [];
  }
  const { narrowCell, line } = step;
  return getLineConnectShownLines(board, drawing)[line]!.flat().length > 0
    ? []
    : listNarrowReasonCells(narrowCell, line);
}

function listNarrowReasonCells(cell: number, line: number): number[] {
  return [
    ...new Set([
      cell,
      ...listOpenNeighbors(cell, new Set(listLineConnectCells(board))),
      ...board.pairs[line]!,
    ]),
  ];
}

const directionNames = {
  up: "上",
  right: "右",
  down: "下",
  left: "左",
} as const satisfies Record<LineConnectDirection, string>;

export type LineConnectTutorialHint = {
  cell: number;
  message: TutorialMessage;
  reasonCells: readonly number[];
};

function listOpenDirections(
  lines: LineConnectLines,
  cell: number,
  line: number,
): LineConnectDirection[] {
  const occupied = new Set(
    lines.flatMap((paths, index) => (index === line ? [] : paths.flat())),
  );
  return lineConnectDirections.filter((direction) => {
    const neighbor = getLineConnectNeighborCell(board, cell, direction);
    if (neighbor === null || occupied.has(neighbor)) {
      return false;
    }
    const terminalLine = findLineConnectTerminalLine(board, neighbor);
    return terminalLine === null || terminalLine === line;
  });
}

/** まだ正しくつないでいない最初の線の、2マスにしかつながらないマス。無ければ、次に通すマス。 */
export function findLineConnectTutorialHint({
  drawing,
}: LineConnectTutorialBoardState): LineConnectTutorialHint | null {
  const { lines } = drawing;
  const line = solution.findIndex((_, index) => !isLineSolved(lines, index));
  if (line < 0) {
    return null;
  }
  const remainingCells = solution[line]!.slice(1, -1).filter(
    (cell) => !lines[line]!.flat().includes(cell),
  );
  const narrowCell = remainingCells.find(
    (cell) => listOpenDirections(lines, cell, line).length === 2,
  );
  if (narrowCell !== undefined) {
    const names = listOpenDirections(lines, narrowCell, line).map(
      (direction) => directionNames[direction],
    );
    return {
      cell: narrowCell,
      message: {
        headline: `このマスを通る線は\n${names.join("と")}の2マスにつながります`,
        detail: `このマスも通って${line + 1}の丸どうしをつなぎます`,
      },
      reasonCells: listNarrowReasonCells(narrowCell, line),
    };
  }
  return {
    cell: remainingCells[0] ?? board.pairs[line]![1],
    message: {
      headline: `このマスも通って\n${line + 1}の丸どうしをつなぎます`,
      detail: null,
    },
    reasonCells: [],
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

export const LINE_CONNECT_TUTORIAL_RECAP: readonly string[] = [
  "同じ数字の丸どうしを線でつなぎます",
  "すべてのマスを線で埋めます",
  "通り方が1つのマスから線を決めます",
  "線どうしが交わらないように引きます",
];

export const lineConnectTutorial: Tutorial<
  LineConnectTutorialRuleId,
  LineConnectTutorialStep,
  LineConnectTutorialBoardState,
  LineConnectTutorialAction
> = {
  intro: {
    purpose: "同じ数字の丸どうしを線でつないで\nすべてのマスを埋めるパズルです",
    goalCaption: "すべてのマスを線が通ると完成です",
  },
  rules: [
    { id: "connect", label: "同じ数字の丸どうしを線でつなぎます" },
    { id: "cover", label: "すべてのマスを線で埋めます" },
    { id: "narrow", label: "通り方が1つのマスから線を決めます" },
    { id: "cross", label: "線どうしが交わらないように引きます" },
  ],
  steps,
  freePlay: {
    headline: "残りの丸もつないでみましょう",
    detail: null,
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "角のマスのまわりから考えると解きやすくなります",
    },
    play: { headline: "完成です", detail: "プレイ中の盤面と同じルールです" },
  },
  start,
  goal,
  perform,
  describeViolation,
};

export const _private = { solution, findObstruction };
