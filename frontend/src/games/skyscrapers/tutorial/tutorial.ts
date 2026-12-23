import {
  createEmptySkyscrapersCity,
  getSkyscrapersCellPosition,
  parseSkyscrapersBoard,
  type SkyscrapersCity,
  type SkyscrapersHeights,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import {
  getSkyscrapersClueState,
  isSkyscrapersSolved,
  listDuplicatedSkyscrapers,
} from "@/games/skyscrapers/puzzle/rules";
import { toggleSkyscraper } from "@/games/skyscrapers/puzzle/transitions";
import {
  createSkyscrapersCityView,
  type SkyscrapersCityView,
} from "@/games/skyscrapers/session/city-view";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type SkyscrapersTutorialRuleId = "view" | "unique";

export type SkyscrapersTutorialAction =
  | { type: "select"; cellIndex: number }
  | { type: "height"; height: number };

export type SkyscrapersTutorialStep =
  TutorialStep<SkyscrapersTutorialRuleId> & {
    targetCellIndices: readonly number[];
    viewpoint: SkyscrapersViewpoint | null;
  };

export type SkyscrapersTutorialBoardState = {
  city: SkyscrapersCity;
  selectedCellIndex: number | null;
};

export type SkyscrapersTutorialSituation = TutorialSituation<
  SkyscrapersTutorialRuleId,
  SkyscrapersTutorialStep
>;

/**
 * ```text
 * 1  3 1 2  .
 * 3  1 2 3  .
 * .  2 3 1  2
 * ```
 */
const board = parseSkyscrapersBoard("103002000000");
const solution: SkyscrapersHeights = [3, 1, 2, 1, 2, 3, 2, 3, 1];

export const SKYSCRAPERS_TUTORIAL_BOARD_SIZE = board.size;
export const SKYSCRAPERS_TUTORIAL_PROGRESS_STEP_COUNT = solution.length;

const steps: readonly SkyscrapersTutorialStep[] = [
  {
    message: {
      headline: "左の1からはビルが1棟だけ見えます",
      detail:
        "手前にいちばん高い3が建つと奥のビルは隠れます\n印の空き地を選んで3を押します",
    },
    introducedRuleId: "view",
    targetCellIndices: [0],
    viewpoint: { side: "left", index: 0 },
  },
  {
    message: {
      headline: "左の3からは3棟とも見えます",
      detail: "手前から低い順に1・2・3と建てます",
    },
    introducedRuleId: null,
    targetCellIndices: [3, 4, 5],
    viewpoint: { side: "left", index: 1 },
  },
  {
    message: {
      headline: "どの行にもどの列にも\n同じ高さのビルは1つずつです",
      detail: "左の列にまだ無い高さを印の空き地に建てます",
    },
    introducedRuleId: "unique",
    targetCellIndices: [6],
    viewpoint: null,
  },
];

function isCorrect(heights: SkyscrapersHeights, cellIndex: number): boolean {
  return heights[cellIndex] === solution[cellIndex];
}

function hasRuleViolation({ heights }: SkyscrapersCity): boolean {
  return (
    listDuplicatedSkyscrapers(board.size, heights).length > 0 ||
    listTutorialClueViewpoints().some(
      (viewpoint) =>
        getSkyscrapersClueState(board, heights, viewpoint) === "unmatched",
    )
  );
}

function listTutorialClueViewpoints(): SkyscrapersViewpoint[] {
  return createSkyscrapersCityView(
    board,
    createEmptySkyscrapersCity(board.size),
  ).clues.map(({ viewpoint }) => viewpoint);
}

export function listSkyscrapersTutorialCueCells(
  { step }: SkyscrapersTutorialSituation,
  { city }: SkyscrapersTutorialBoardState,
): number[] {
  return (
    step?.targetCellIndices.filter(
      (cellIndex) => !isCorrect(city.heights, cellIndex),
    ) ?? []
  );
}

function selectCell(
  situation: SkyscrapersTutorialSituation,
  state: SkyscrapersTutorialBoardState,
  cellIndex: number,
): { state: SkyscrapersTutorialBoardState; outcome: TutorialMoveOutcome } {
  if (
    cellIndex === state.selectedCellIndex ||
    (situation.step !== null &&
      !situation.step.targetCellIndices.includes(cellIndex))
  ) {
    return { state, outcome: "ignored" };
  }
  return {
    state: { ...state, selectedCellIndex: cellIndex },
    outcome: hasRuleViolation(state.city) ? "violated" : "continued",
  };
}

function inputHeight(
  { step }: SkyscrapersTutorialSituation,
  state: SkyscrapersTutorialBoardState,
  height: number,
): { state: SkyscrapersTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { selectedCellIndex: cellIndex } = state;
  if (cellIndex === null) {
    return { state, outcome: "ignored" };
  }
  const city = toggleSkyscraper(board.size, state.city, cellIndex, height);
  if (city === state.city) {
    return { state, outcome: "ignored" };
  }
  const next = { ...state, city };
  if (isSkyscrapersSolved(board, city.heights)) {
    return { state: { ...next, selectedCellIndex: null }, outcome: "solved" };
  }
  if (hasRuleViolation(city)) {
    return { state: next, outcome: "violated" };
  }
  const stepped =
    step?.targetCellIndices.every((target) =>
      isCorrect(city.heights, target),
    ) ?? false;
  return stepped
    ? { state: { ...next, selectedCellIndex: null }, outcome: "stepped" }
    : { state: next, outcome: "continued" };
}

function describeViolation(
  _: SkyscrapersTutorialSituation,
  { city }: SkyscrapersTutorialBoardState,
): TutorialMessage {
  const duplicated =
    listDuplicatedSkyscrapers(board.size, city.heights).length > 0;
  return {
    headline: duplicated
      ? "同じ高さのビルが行か列に並んでいます"
      : "赤い数字と見えるビルの数が違います",
    detail: "マスを選んで別の高さを押すと建て直せます",
  };
}

export type SkyscrapersTutorialHint = {
  cellIndex: number;
  message: TutorialMessage;
};

function listRemainingHeights(
  heights: SkyscrapersHeights,
  cellIndex: number,
): number[] {
  const { size } = board;
  const { row, column } = getSkyscrapersCellPosition(size, cellIndex);
  const used = new Set(
    heights.filter((_, other) => {
      const position = getSkyscrapersCellPosition(size, other);
      return position.row === row || position.column === column;
    }),
  );
  return Array.from({ length: size }, (_, index) => index + 1).filter(
    (height) => !used.has(height),
  );
}

export function findSkyscrapersTutorialHint({
  city: { heights },
}: SkyscrapersTutorialBoardState): SkyscrapersTutorialHint | null {
  const wrongCellIndex = heights.findIndex(
    (height, cellIndex) => height !== null && !isCorrect(heights, cellIndex),
  );
  if (wrongCellIndex >= 0) {
    return {
      cellIndex: wrongCellIndex,
      message: {
        headline: "印のビルの高さが違います",
        detail: "マスを選んで別の高さを押すと建て直せます",
      },
    };
  }
  const cellIndex = heights.findIndex(
    (height, index) =>
      height === null && listRemainingHeights(heights, index).length === 1,
  );
  return cellIndex < 0
    ? null
    : {
        cellIndex,
        message: {
          headline: "印の空き地に建てられる高さは1つだけです",
          detail: "同じ行と列にまだ無い高さを建てます",
        },
      };
}

export function getSkyscrapersTutorialCityView(
  { step }: SkyscrapersTutorialSituation,
  { city }: SkyscrapersTutorialBoardState,
): SkyscrapersCityView {
  return createSkyscrapersCityView(board, city, step?.viewpoint ?? null);
}

export function getSkyscrapersTutorialGoalCityView(): SkyscrapersCityView {
  return createSkyscrapersCityView(board, {
    ...createEmptySkyscrapersCity(board.size),
    heights: solution,
  });
}

export function getSkyscrapersTutorialProgressRatio({
  city,
}: SkyscrapersTutorialBoardState): number {
  return (
    solution.filter((_, cellIndex) => isCorrect(city.heights, cellIndex))
      .length / solution.length
  );
}

export const skyscrapersTutorial: Tutorial<
  SkyscrapersTutorialRuleId,
  SkyscrapersTutorialStep,
  SkyscrapersTutorialBoardState,
  SkyscrapersTutorialAction
> = {
  intro: {
    purpose: "外の数字を手がかりに\n街にビルを建てるパズルです",
    goalCaption: "外の数字はそこから見えるビルの数です\n全部合うと完成です",
  },
  rules: [
    {
      id: "view",
      label:
        "外の数字はそこから見えるビルの数で\n高いビルの後ろの低いビルは見えません",
    },
    {
      id: "unique",
      label: "どの行にもどの列にも同じ高さのビルは1つずつです",
    },
  ],
  steps,
  freePlay: {
    headline: "残りの空き地にも建ててみましょう",
    detail: "同じ行と列にまだ無い高さを探します",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "本番はもっと大きな街です",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の街も同じルールです",
    },
  },
  start() {
    return {
      city: createEmptySkyscrapersCity(board.size),
      selectedCellIndex: null,
    };
  },
  goal() {
    return {
      city: { ...createEmptySkyscrapersCity(board.size), heights: solution },
      selectedCellIndex: null,
    };
  },
  perform(situation, state, action) {
    return action.type === "select"
      ? selectCell(situation, state, action.cellIndex)
      : inputHeight(situation, state, action.height);
  },
  describeViolation,
};

export const _private = { board, solution };
