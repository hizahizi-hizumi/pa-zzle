import {
  createEmptyLightsOffCellFlags,
  isLightsOffPressableCell,
  type LightsOffBoard,
  type LightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import {
  applyLightsOffPresses,
  areAllLightsOff,
  toggleLightsOffPress,
} from "@/games/lights-off/puzzle/rules";
import type {
  Tutorial,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type LightsOffTutorialRuleId = "toggle" | "overlap";

export type LightsOffTutorialAction = { cellIndex: number };

export type LightsOffTutorialStep = TutorialStep<LightsOffTutorialRuleId> & {
  pressedCellIndex: number;
};

export type LightsOffTutorialBoardState = {
  presses: LightsOffCellFlags;
  lastPressedCellIndex: number | null;
};

export type LightsOffTutorialSituation = TutorialSituation<
  LightsOffTutorialRuleId,
  LightsOffTutorialStep
>;

const solution = parseLightsOffGrid([
  "-----",
  "-#---",
  "-----",
  "---#-",
  "---#-",
]);

export const lightsOffTutorialBoard: LightsOffBoard = solution.board;

const noPresses = createEmptyLightsOffCellFlags(lightsOffTutorialBoard);

const initialLights = applyLightsOffPresses(
  lightsOffTutorialBoard,
  noPresses,
  solution.flags,
);

const steps: readonly LightsOffTutorialStep[] = [
  {
    message: {
      headline: "十字に点いた明かりの\n真ん中をタップします",
      detail: "押したマスと上下左右の明かりが入れ替わります",
    },
    introducedRuleId: "toggle",
    pressedCellIndex: 6,
  },
  {
    message: {
      headline: "十字が2つ重なると\n重なった明かりは消えて見えます",
      detail: "重なった2マスのうち上をタップします",
    },
    introducedRuleId: "overlap",
    pressedCellIndex: 18,
  },
];

export function getLightsOffTutorialLights({
  presses,
}: LightsOffTutorialBoardState): LightsOffCellFlags {
  return applyLightsOffPresses(lightsOffTutorialBoard, initialLights, presses);
}

function performLightsOffTutorialAction(
  { step }: LightsOffTutorialSituation,
  state: LightsOffTutorialBoardState,
  { cellIndex }: LightsOffTutorialAction,
): { state: LightsOffTutorialBoardState; outcome: TutorialMoveOutcome } {
  if (
    !isLightsOffPressableCell(lightsOffTutorialBoard, cellIndex) ||
    (step !== null && cellIndex !== step.pressedCellIndex)
  ) {
    return { state, outcome: "ignored" };
  }
  const next: LightsOffTutorialBoardState = {
    presses: toggleLightsOffPress(
      lightsOffTutorialBoard,
      state.presses,
      cellIndex,
    ),
    lastPressedCellIndex: cellIndex,
  };
  if (areAllLightsOff(getLightsOffTutorialLights(next))) {
    return { state: next, outcome: "solved" };
  }
  return { state: next, outcome: step === null ? "continued" : "stepped" };
}

/** 答えのマスでまだ点の無い所か、答えに無いマスで点の付いている所を1つ返す。 */
export function findLightsOffTutorialHintCell({
  presses,
}: LightsOffTutorialBoardState): number | null {
  const cellIndex = presses.findIndex(
    (pressed, index) => pressed !== solution.flags[index],
  );
  return cellIndex === -1 ? null : cellIndex;
}

export const LIGHTS_OFF_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

const freePlay = {
  headline: "残りの明かりも全部消しましょう",
  detail: "明かりの形から押すマスを探します",
};

export const lightsOffTutorial: Tutorial<
  LightsOffTutorialRuleId,
  LightsOffTutorialStep,
  LightsOffTutorialBoardState,
  LightsOffTutorialAction
> = {
  intro: {
    purpose: "マスを押して\n明かりを消すパズルです",
    goalCaption: "明かりが全部消えたら完成です",
  },
  rules: [
    { id: "toggle", label: "押したマスと上下左右の明かりが入れ替わります" },
    { id: "overlap", label: "十字が重なった明かりは消えて見えます" },
  ],
  steps,
  freePlay,
  completion: {
    home: {
      headline: "完成です",
      detail: "本番も明かりの形から押すマスを探します",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の盤面と同じルールです",
    },
  },
  start: () => ({ presses: noPresses, lastPressedCellIndex: null }),
  goal: () => ({ presses: solution.flags, lastPressedCellIndex: null }),
  perform: performLightsOffTutorialAction,
  // どのマスを押しても決まりに反しないので、違反の一言は無い。
  describeViolation: () => freePlay,
};

export const _private = {
  solutionCells: listFlaggedLightsOffCells(solution.flags),
};
