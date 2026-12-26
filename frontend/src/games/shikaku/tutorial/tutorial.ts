import {
  areSameShikakuRectangles,
  createShikakuRectangleBetweenCells,
  doShikakuRectanglesOverlap,
  getShikakuRectangleArea,
  listShikakuRectangleCellIndices,
  parseShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  isShikakuRectangleFitting,
  isShikakuSolved,
} from "@/games/shikaku/puzzle/rules";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import {
  drawShikakuRectangle,
  drawShikakuRectangles,
  removeShikakuRectangleAt,
} from "@/games/shikaku/puzzle/transitions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type ShikakuTutorialRuleId = "area" | "single-clue";

export type ShikakuTutorialAction =
  | { type: "draw"; rectangle: ShikakuRectangle }
  | { type: "remove"; cellIndex: number };

/**
 * - `traced`: なぞり始めるマスと離すマスの両方を示す。
 * - `sized`: なぞり始めるマスだけを示し、どこまで囲むかを選ばせる。
 * - `searched`: どの数字から引くかも選ばせる。
 */
export type ShikakuTutorialStep = TutorialStep<ShikakuTutorialRuleId> & {
  kind: "traced" | "sized" | "searched";
  target: ShikakuRectangle;
};

export type ShikakuTutorialBoardState = {
  rectangles: readonly ShikakuDrawnRectangle[];
};

export type ShikakuTutorialSituation = TutorialSituation<
  ShikakuTutorialRuleId,
  ShikakuTutorialStep
>;

/**
 * ```text
 * 始まり   解
 * ....3    AAABC
 * .6.3.    AAABC
 * ..2..    DDEBC
 * .4.4.    DDEFF
 * .3...    GGGFF
 * ```
 */
export const shikakuTutorialBoard = parseShikakuBoard([
  "....3",
  ".6.3.",
  "..2..",
  ".4.4.",
  ".3...",
]);

const steps: readonly ShikakuTutorialStep[] = [
  {
    kind: "traced",
    message: {
      headline:
        "引きたい四角の角のマスから反対の角のマスまで\nなぞって離すと四角が引けます",
      detail: "印のマスからもう1つの印のマスまでなぞります",
    },
    introducedRuleId: null,
    target: { top: 0, left: 0, height: 2, width: 3 },
  },
  {
    kind: "sized",
    message: {
      headline: "数字と同じ数のマスを四角で囲みます",
      detail: "6なら6マスを囲みます\n次は印の3から四角を引きます",
    },
    introducedRuleId: "area",
    target: { top: 0, left: 4, height: 3, width: 1 },
  },
  {
    kind: "sized",
    message: {
      headline: "全ての四角に数字が1つだけ\n入るように盤面を切り分けます",
      detail: "印の4から四角を引きます",
    },
    introducedRuleId: "single-clue",
    target: { top: 2, left: 0, height: 2, width: 2 },
  },
  {
    kind: "searched",
    message: {
      headline: "四角の引き方が1通りだけの\n数字を探して引きます",
      detail: "ほかの数字には引き方が2通りあります",
    },
    introducedRuleId: null,
    target: { top: 0, left: 3, height: 3, width: 1 },
  },
];

const solution: readonly ShikakuRectangle[] = [
  ...steps.map(({ target }) => target),
  { top: 2, left: 2, height: 2, width: 1 },
  { top: 3, left: 3, height: 2, width: 2 },
  { top: 4, left: 0, height: 1, width: 3 },
];

const misplacedCaution =
  "数字とマスの数が同じ四角でも\n場所が違うことがあります";

const boardCellIndices = [...shikakuTutorialBoard.clues.keys()];

function getClue(cellIndex: number): number | null {
  return shikakuTutorialBoard.clues[cellIndex] ?? null;
}

function listRectangleClues(rectangle: ShikakuRectangle): number[] {
  return listShikakuRectangleCellIndices(
    shikakuTutorialBoard,
    rectangle,
  ).flatMap((cellIndex) => getClue(cellIndex) ?? []);
}

function includesRectangle(
  rectangles: readonly ShikakuRectangle[],
  rectangle: ShikakuRectangle,
): boolean {
  return rectangles.some((other) => areSameShikakuRectangles(other, rectangle));
}

/** なぞり始めにも離すところにもなれる、四隅のマス。同じマスが重なることがある。 */
function listCornerCellIndices(rectangle: ShikakuRectangle): number[] {
  const { columns } = shikakuTutorialBoard;
  const { top, left, height, width } = rectangle;
  return [top, top + height - 1].flatMap((row) =>
    [left, left + width - 1].map((column) => row * columns + column),
  );
}

export type ShikakuTutorialTraceCells = {
  startCellIndex: number;
  endCellIndex: number;
};

/** 数字が角にあれば、数字のマスからなぞり始める。 */
function getTraceCells(rectangle: ShikakuRectangle): ShikakuTutorialTraceCells {
  const corners = listCornerCellIndices(rectangle);
  const [topLeft = 0] = corners;
  const startCellIndex =
    corners.find((cellIndex) => getClue(cellIndex) !== null) ?? topLeft;
  const opposite =
    corners[corners.length - 1 - corners.indexOf(startCellIndex)];
  return { startCellIndex, endCellIndex: opposite ?? startCellIndex };
}

export function getShikakuTutorialStepTraceCells({
  target,
}: ShikakuTutorialStep): ShikakuTutorialTraceCells {
  return getTraceCells(target);
}

function listFinishedTargets(step: ShikakuTutorialStep): ShikakuRectangle[] {
  return steps.slice(0, steps.indexOf(step)).map(({ target }) => target);
}

function applyAction(
  { rectangles }: ShikakuTutorialBoardState,
  action: ShikakuTutorialAction,
): readonly ShikakuDrawnRectangle[] {
  return action.type === "draw"
    ? drawShikakuRectangle(shikakuTutorialBoard, rectangles, action.rectangle)
    : removeShikakuRectangleAt(
        shikakuTutorialBoard,
        rectangles,
        action.cellIndex,
      );
}

/** 手順で引いた四角を消す手か。消えると、伝えたルールだけでは次の手が決まらなくなる。 */
function breaksFinishedTarget(
  step: ShikakuTutorialStep,
  action: ShikakuTutorialAction,
): boolean {
  return listFinishedTargets(step).some((target) =>
    action.type === "draw"
      ? doShikakuRectanglesOverlap(target, action.rectangle)
      : listShikakuRectangleCellIndices(shikakuTutorialBoard, target).includes(
          action.cellIndex,
        ),
  );
}

/** 今の盤面で、囲んだ数字が合う四角になる引き方。合わない四角には `null` を返す。 */
function listPlacementsLike(
  state: ShikakuTutorialBoardState,
  rectangle: ShikakuRectangle,
): readonly ShikakuRectangle[] | null {
  if (!isShikakuRectangleFitting(shikakuTutorialBoard, rectangle)) {
    return null;
  }
  const clueCellIndex = listShikakuRectangleCellIndices(
    shikakuTutorialBoard,
    rectangle,
  ).find((cellIndex) => getClue(cellIndex) !== null);
  return clueCellIndex === undefined
    ? null
    : listPlacements(listFittingRectangles(state), clueCellIndex);
}

function followsStep(
  step: ShikakuTutorialStep,
  state: ShikakuTutorialBoardState,
  action: ShikakuTutorialAction,
): boolean {
  if (breaksFinishedTarget(step, action)) {
    return false;
  }
  switch (step.kind) {
    case "traced":
      return (
        action.type === "draw" &&
        areSameShikakuRectangles(action.rectangle, step.target)
      );
    case "sized":
      return (
        action.type === "draw" &&
        listCornerCellIndices(action.rectangle).includes(
          getTraceCells(step.target).startCellIndex,
        )
      );
    case "searched":
      return (
        action.type === "remove" ||
        (listPlacementsLike(state, action.rectangle)?.length ?? 1) === 1
      );
  }
}

function listFittingRectangles({
  rectangles,
}: ShikakuTutorialBoardState): ShikakuDrawnRectangle[] {
  return rectangles.filter(({ isFitting }) => isFitting);
}

/** 引く数字を探す手順は、引き方が1通りだった数字ならどれを引いても終える。 */
function isStepDone(
  step: ShikakuTutorialStep,
  state: ShikakuTutorialBoardState,
): boolean {
  return step.kind === "searched"
    ? listFittingRectangles(state).length > listFinishedTargets(step).length
    : includesRectangle(state.rectangles, step.target);
}

export function hasShikakuTutorialViolation({
  rectangles,
}: ShikakuTutorialBoardState): boolean {
  return rectangles.some(({ isFitting }) => !isFitting);
}

function getOutcome(
  { step }: ShikakuTutorialSituation,
  state: ShikakuTutorialBoardState,
): TutorialMoveOutcome {
  if (isShikakuSolved(shikakuTutorialBoard, state.rectangles)) {
    return "solved";
  }
  if (step !== null && isStepDone(step, state)) {
    return "stepped";
  }
  return hasShikakuTutorialViolation(state) ? "violated" : "continued";
}

function performShikakuTutorialAction(
  situation: ShikakuTutorialSituation,
  state: ShikakuTutorialBoardState,
  action: ShikakuTutorialAction,
): { state: ShikakuTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { step } = situation;
  const rectangles = applyAction(state, action);
  if (
    rectangles === state.rectangles ||
    (step !== null && !followsStep(step, state, action))
  ) {
    return { state, outcome: "ignored" };
  }
  const next = { rectangles };
  return { state: next, outcome: getOutcome(situation, next) };
}

/** 手順に無い手への返し。`placements` は、盤面の上で見比べる引き方で、今引いた形から並べる。 */
export type ShikakuTutorialOffStepReply = {
  message: TutorialMessage;
  placements: readonly ShikakuRectangle[];
};

/** 手順どおりの手と、違反として伝える手と、四角を消した手には `null` を返す。 */
export function getShikakuTutorialOffStepReply(
  { step }: ShikakuTutorialSituation,
  state: ShikakuTutorialBoardState,
  action: ShikakuTutorialAction,
): ShikakuTutorialOffStepReply | null {
  if (step === null) {
    return null;
  }
  if (breaksFinishedTarget(step, action)) {
    return replyWith({
      headline: "先に引いた四角はそのままにします",
      detail:
        step.kind === "searched"
          ? "引き方が1通りだけの数字を探します"
          : "印のマスから次の四角を引きます",
    });
  }
  if (!followsStep(step, state, action)) {
    switch (step.kind) {
      case "traced":
        return replyWith({
          headline: "印のマスを押したまま\nもう1つの印のマスまでなぞります",
          detail: null,
        });
      case "sized":
        return replyWith({
          headline:
            "印のマスを押したまま\n引きたい四角の反対の角のマスまでなぞります",
          detail: null,
        });
      case "searched":
        return action.type === "draw"
          ? comparePlacements(state, action.rectangle)
          : null;
    }
  }
  return step.kind === "searched" &&
    action.type === "remove" &&
    applyAction(state, action) === state.rectangles
    ? replyWith({
        headline:
          "引きたい四角の角のマスを押したまま\n反対の角のマスまでなぞります",
        detail: null,
      })
    : null;
}

function replyWith(message: TutorialMessage): ShikakuTutorialOffStepReply {
  return { message, placements: [] };
}

function comparePlacements(
  state: ShikakuTutorialBoardState,
  rectangle: ShikakuRectangle,
): ShikakuTutorialOffStepReply {
  const [clue] = listRectangleClues(rectangle);
  const others = (listPlacementsLike(state, rectangle) ?? []).filter(
    (placement) => !areSameShikakuRectangles(placement, rectangle),
  );
  const placements = [rectangle, ...others];
  return {
    message: {
      headline: `今引いた${clue}には\n引き方が${placements.length}通りあります`,
      detail: `順に出る枠が${clue}の引き方です\n${misplacedCaution}`,
    },
    placements,
  };
}

function describeBrokenRule(
  rectangle: ShikakuRectangle,
  earnedRuleIds: readonly ShikakuTutorialRuleId[],
): string {
  const clues = listRectangleClues(rectangle);
  const [clue] = clues;
  if (clue === undefined) {
    return "四角に数字が入っていません";
  }
  return clues.length > 1 && earnedRuleIds.includes("single-clue")
    ? `四角に数字が${clues.length}つ入っています`
    : `${clue}の四角が${getShikakuRectangleArea(rectangle)}マスになっています`;
}

function findLastBrokenRectangle({
  rectangles,
}: ShikakuTutorialBoardState): ShikakuDrawnRectangle | undefined {
  return rectangles.findLast(({ isFitting }) => !isFitting);
}

function describeShikakuTutorialViolation(
  { step, earnedRuleIds }: ShikakuTutorialSituation,
  state: ShikakuTutorialBoardState,
): TutorialMessage {
  const broken = findLastBrokenRectangle(state);
  return {
    headline: broken
      ? describeBrokenRule(broken, earnedRuleIds)
      : "赤い四角があります",
    detail:
      step?.kind === "sized"
        ? "印のマスから引き直します"
        : "印のマスを押すと四角が消えます",
  };
}

/** 数字を隠さないよう、押すと四角が消えるマスのうち、数字の無いマスを選ぶ。 */
function getRemovalCellIndex(rectangle: ShikakuRectangle): number {
  const cellIndices = listShikakuRectangleCellIndices(
    shikakuTutorialBoard,
    rectangle,
  );
  return (
    cellIndices.find((cellIndex) => getClue(cellIndex) === null) ??
    cellIndices[0] ??
    0
  );
}

/** 赤い四角を直すために押すマス。なぞり始めるマスを示す手順では、そこから引き直せるので `null`。 */
export function findShikakuTutorialViolationFixCellIndex(
  { step }: ShikakuTutorialSituation,
  state: ShikakuTutorialBoardState,
): number | null {
  const broken = findLastBrokenRectangle(state);
  return broken && step?.kind !== "sized" ? getRemovalCellIndex(broken) : null;
}

/** 今ある四角に重ならず、その数字だけを数どおりに囲む引き方。 */
function listPlacements(
  rectangles: readonly ShikakuRectangle[],
  clueCellIndex: number,
): ShikakuRectangle[] {
  const candidates = boardCellIndices.flatMap((startCellIndex) =>
    boardCellIndices
      .filter((endCellIndex) => endCellIndex > startCellIndex)
      .map((endCellIndex) =>
        createShikakuRectangleBetweenCells(
          shikakuTutorialBoard,
          startCellIndex,
          endCellIndex,
        ),
      ),
  );
  return candidates.filter(
    (candidate, index) =>
      candidates.findIndex((other) =>
        areSameShikakuRectangles(candidate, other),
      ) === index &&
      isShikakuRectangleFitting(shikakuTutorialBoard, candidate) &&
      listShikakuRectangleCellIndices(shikakuTutorialBoard, candidate).includes(
        clueCellIndex,
      ) &&
      !rectangles.some((rectangle) =>
        doShikakuRectanglesOverlap(rectangle, candidate),
      ),
  );
}

export type ShikakuTutorialHint = {
  kind: "remove" | "draw";
  cellIndex: number;
  message: TutorialMessage;
};

/** 「ヒント」で見せる手がかり。違う場所の四角があれば、先に消すことを勧める。 */
export function findShikakuTutorialHint({
  rectangles,
}: ShikakuTutorialBoardState): ShikakuTutorialHint | null {
  const misplaced = rectangles.findLast(
    (rectangle) => !includesRectangle(solution, rectangle),
  );
  if (misplaced) {
    return {
      kind: "remove",
      cellIndex: getRemovalCellIndex(misplaced),
      message: {
        headline: "この四角は場所が違います\n印のマスを押すと四角が消えます",
        detail: misplacedCaution,
      },
    };
  }
  for (const clueCellIndex of boardCellIndices) {
    const clue = getClue(clueCellIndex);
    const [placement, ...others] =
      clue === null ? [] : listPlacements(rectangles, clueCellIndex);
    if (placement && others.length === 0) {
      return {
        kind: "draw",
        cellIndex: getTraceCells(placement).startCellIndex,
        message: {
          headline: `印のマスから${clue}の四角を引きます`,
          detail: "今は引き方が1通りだけです",
        },
      };
    }
  }
  return null;
}

export const SHIKAKU_TUTORIAL_PROGRESS_STEP_COUNT = solution.length;

export function getShikakuTutorialProgressRatio({
  rectangles,
}: ShikakuTutorialBoardState): number {
  const placed = solution.filter((target) =>
    includesRectangle(rectangles, target),
  );
  return placed.length / solution.length;
}

export const shikakuTutorial: Tutorial<
  ShikakuTutorialRuleId,
  ShikakuTutorialStep,
  ShikakuTutorialBoardState,
  ShikakuTutorialAction
> = {
  intro: {
    purpose: "数字を手がかりに\n盤面を四角に切り分けるパズルです",
    goalCaption: "余りなく切り分けると完成です",
  },
  rules: [
    { id: "area", label: "数字と同じ数のマスを四角で囲みます" },
    {
      id: "single-clue",
      label: "数字が1つだけ入る四角に切り分けます",
    },
  ],
  steps,
  freePlay: {
    headline: "残りのマスも四角に切り分けます\n引いた四角は押すと消えます",
    detail: "引くたびにほかの数字の引き方が減ります",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番でも引き方が1通りだけの\n数字を探して引いていきます",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の盤面も同じルールで切り分けます",
    },
  },
  start() {
    return { rectangles: [] };
  },
  goal() {
    return {
      rectangles: drawShikakuRectangles(shikakuTutorialBoard, solution),
    };
  },
  perform: performShikakuTutorialAction,
  describeViolation: describeShikakuTutorialViolation,
};

/** 解き終えた後に振り返る、覚えたこと。 */
export const shikakuTutorialRecap: readonly string[] = [
  ...shikakuTutorial.rules.map(({ label }) => label),
  "盤面を余りなく四角に切り分けます",
];

export const _private = { listPlacements };
