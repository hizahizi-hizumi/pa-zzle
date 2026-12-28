import {
  createEmptyLightsOffCellFlags,
  type LightsOffBoard,
  type LightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import {
  applyLightsOffPresses,
  areAllLightsOff,
  listLightsOffAffectedCells,
} from "@/games/lights-off/puzzle/rules";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type LightsOffTutorialRuleId = "toggle" | "overlap";

export type LightsOffTutorialAction = { cellIndex: number };

export type LightsOffTutorialStep = TutorialStep<LightsOffTutorialRuleId> & {
  /** この手順で押すマス。2つ以上なら、どれを押してもよい。 */
  cellIndices: readonly number[];
  /** 押すマスを始めから指すか。指さない手順では、形を読んで探す。 */
  pointed: boolean;
  /** 押すマスを決める明かりの形。 */
  shapeCellIndices: readonly number[];
  /** 手順に無いマスを押したときに、戻した後にすることを言う。 */
  strayDetail: string | null;
};

export type LightsOffTutorialBoardState = {
  /** 1回ずつ押すと全部消えるマス。 */
  remainingPresses: LightsOffCellFlags;
  /** 手を引いている間に押した、手順に無いマス。もう一度押して戻すまで、ほかのマスは押せない。 */
  strayCellIndex: number | null;
};

export type LightsOffTutorialSituation = TutorialSituation<
  LightsOffTutorialRuleId,
  LightsOffTutorialStep
>;

export type LightsOffTutorialHint = {
  cellIndices: readonly number[];
  /** 押すマスを決める明かりの形。 */
  shapeCellIndices: readonly number[];
  message: TutorialMessage;
};

const solution = parseLightsOffGrid([
  "------",
  "-#----",
  "----#-",
  "----#-",
  "------",
  "-##---",
]);

const crossCenter = 7;
const adjacentPair = [16, 22] as const;
const edgePair = [31, 32] as const;

export const lightsOffTutorialBoard: LightsOffBoard = solution.board;

const noFlags = createEmptyLightsOffCellFlags(lightsOffTutorialBoard);

function listChangedCells(pressedCells: readonly number[]): number[] {
  return [
    ...new Set(
      pressedCells.flatMap((cellIndex) =>
        listLightsOffAffectedCells(lightsOffTutorialBoard, cellIndex),
      ),
    ),
  ];
}

const steps: readonly LightsOffTutorialStep[] = [
  {
    message: {
      headline: "明かりの十字の真ん中を押します",
      detail: "押したマスと上下左右の明かりが変わります",
    },
    introducedRuleId: "toggle",
    cellIndices: [crossCenter],
    pointed: true,
    shapeCellIndices: listChangedCells([crossCenter]),
    strayDetail: null,
  },
  {
    message: {
      headline: "輪は中の2マスを両方押すと消えます",
      detail: "その2マスは2回変わって元に戻ります\nまずどちらかを押します",
    },
    introducedRuleId: "overlap",
    cellIndices: adjacentPair,
    pointed: false,
    shapeCellIndices: listChangedCells(adjacentPair),
    strayDetail: "戻したら輪の中の2マスのどちらかを押します",
  },
  {
    message: {
      headline: "十字が残りました",
      detail: "真ん中のマスを押します",
    },
    introducedRuleId: null,
    cellIndices: adjacentPair,
    pointed: false,
    shapeCellIndices: listChangedCells(adjacentPair),
    strayDetail: "戻したら残った十字の真ん中を押します",
  },
];

export function getLightsOffTutorialLights({
  remainingPresses,
}: LightsOffTutorialBoardState): LightsOffCellFlags {
  return applyLightsOffPresses(
    lightsOffTutorialBoard,
    noFlags,
    remainingPresses,
  );
}

/** 手順で押すマスのうち、まだ押していないマス。 */
export function listLightsOffTutorialStepCells(
  { cellIndices }: LightsOffTutorialStep,
  { remainingPresses }: LightsOffTutorialBoardState,
): number[] {
  return cellIndices.filter((cellIndex) => remainingPresses[cellIndex]);
}

function pressCell(
  { remainingPresses }: LightsOffTutorialBoardState,
  pressedCellIndex: number,
): LightsOffCellFlags {
  return remainingPresses.map((remaining, cellIndex) =>
    cellIndex === pressedCellIndex ? !remaining : remaining,
  );
}

function performGuidedPress(
  step: LightsOffTutorialStep,
  state: LightsOffTutorialBoardState,
  cellIndex: number,
): { state: LightsOffTutorialBoardState; outcome: TutorialMoveOutcome } {
  if (state.strayCellIndex !== null) {
    return cellIndex === state.strayCellIndex
      ? {
          state: {
            remainingPresses: pressCell(state, cellIndex),
            strayCellIndex: null,
          },
          outcome: "continued",
        }
      : { state, outcome: "ignored" };
  }
  if (listLightsOffTutorialStepCells(step, state).includes(cellIndex)) {
    return {
      state: { ...state, remainingPresses: pressCell(state, cellIndex) },
      outcome: "stepped",
    };
  }
  return step.pointed
    ? { state, outcome: "ignored" }
    : {
        state: {
          remainingPresses: pressCell(state, cellIndex),
          strayCellIndex: cellIndex,
        },
        outcome: "violated",
      };
}

function performLightsOffTutorialAction(
  { step }: LightsOffTutorialSituation,
  state: LightsOffTutorialBoardState,
  { cellIndex }: LightsOffTutorialAction,
): { state: LightsOffTutorialBoardState; outcome: TutorialMoveOutcome } {
  if (step !== null) {
    return performGuidedPress(step, state, cellIndex);
  }
  const next = { ...state, remainingPresses: pressCell(state, cellIndex) };
  return {
    state: next,
    outcome: areAllLightsOff(getLightsOffTutorialLights(next))
      ? "solved"
      : "continued",
  };
}

/** 手順に無いマスを押すこと自体は決まりに反しないので、押した結果を盤面に残したまま、戻し方と今の手順ですることを言う。 */
function describeStrayPress({
  step,
}: LightsOffTutorialSituation): TutorialMessage {
  return {
    headline: "いま押したマスをもう一度押すと\n押す前に戻ります",
    detail: step?.strayDetail ?? null,
  };
}

/** 手を離した後の盤面で、次に押すマスと、そのマスを決める形。端の輪は最後に回す。 */
export function findLightsOffTutorialHint({
  remainingPresses,
}: LightsOffTutorialBoardState): LightsOffTutorialHint {
  const remaining = listFlaggedLightsOffCells(remainingPresses);
  const beforeEdge = remaining.filter(
    (cellIndex) => !edgePair.some((edgeCell) => edgeCell === cellIndex),
  );
  if (beforeEdge.length === 0 && remaining.length === edgePair.length) {
    return {
      cellIndices: edgePair,
      shapeCellIndices: listChangedCells(edgePair),
      message: {
        headline: "下の輪も中の2マスを両方押すと消えます",
        detail: "盤面の端なので輪の下が切れています\nまずどちらかを押します",
      },
    };
  }
  const cellIndices = (beforeEdge.length > 0 ? beforeEdge : remaining).slice(
    0,
    1,
  );
  return {
    cellIndices,
    shapeCellIndices: listChangedCells(cellIndices),
    message: {
      headline: "十字の真ん中を押します",
      detail: "盤面の端では十字が途中で切れます",
    },
  };
}

export const LIGHTS_OFF_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

const howToPlayGuide = "迷ったら「遊び方」の解き方のコツを見ます";

export const lightsOffTutorial: Tutorial<
  LightsOffTutorialRuleId,
  LightsOffTutorialStep,
  LightsOffTutorialBoardState,
  LightsOffTutorialAction
> = {
  intro: {
    purpose: "マスを押して\n明かりを全部消すパズルです",
    goalCaption: "もう一度押すと元に戻ります",
  },
  rules: [
    { id: "toggle", label: "押したマスと上下左右の明かりが変わります" },
    { id: "overlap", label: "2回変わった明かりは元に戻ります" },
  ],
  steps,
  freePlay: {
    headline: "残りの明かりも全部消します",
    detail: "盤面の端では十字や輪が途中で切れます",
  },
  completion: {
    home: {
      headline: "明かりが全部消えて完成です",
      detail: `本番では十字の真ん中を押すとは限りません\n${howToPlayGuide}`,
    },
    play: {
      headline: "明かりが全部消えて完成です",
      detail: `プレイ中の盤面では十字の真ん中を押すとは限りません\n${howToPlayGuide}`,
    },
  },
  start: () => ({ remainingPresses: solution.flags, strayCellIndex: null }),
  goal: () => ({ remainingPresses: noFlags, strayCellIndex: null }),
  perform: performLightsOffTutorialAction,
  describeViolation: describeStrayPress,
};

export const _private = {
  crossCenter,
  adjacentPair,
  edgePair,
};
