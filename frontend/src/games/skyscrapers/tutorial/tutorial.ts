import {
  createEmptySkyscrapersCity,
  getSkyscrapersClue,
  isSameSkyscrapersViewpoint,
  listSkyscrapersSightline,
  listSkyscrapersViewpoints,
  parseSkyscrapersBoard,
  type SkyscrapersCity,
  type SkyscrapersHeights,
  type SkyscrapersSide,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import {
  getSkyscrapersClueState,
  isSkyscrapersSolved,
  listDuplicatedSkyscrapers,
  listVisibleSkyscrapers,
} from "@/games/skyscrapers/puzzle/rules";
import { toggleSkyscraper } from "@/games/skyscrapers/puzzle/transitions";
import {
  createSkyscrapersCityView,
  type SkyscrapersCityView,
} from "@/games/skyscrapers/session/city-view";
import { keepSkyscrapersViewpoint } from "@/games/skyscrapers/session/session";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type SkyscrapersTutorialRuleId = "unique" | "view" | "hidden";

export type SkyscrapersTutorialAction =
  | { type: "select"; cellIndex: number }
  | { type: "height"; height: number }
  | { type: "view"; viewpoint: SkyscrapersViewpoint };

type SkyscrapersTutorialBuildStep = {
  kind: "build";
  /** 選べるマス。 */
  cellIndices: readonly number[];
  /** 全部正しく建つと手順が終わるマス。 */
  targetCellIndices: readonly number[];
  /** 建てる高さまで決めている手順の高さ。 */
  height: number | null;
  /** 手順の始めに光らせておく外の数字。 */
  viewpoint: SkyscrapersViewpoint | null;
  /** 決まりに合わない所はまだ無いが、このままでは外の数字と合わないときの一言。 */
  mistakeHeadline: string | null;
};

export type SkyscrapersTutorialStep = TutorialStep<SkyscrapersTutorialRuleId> &
  (
    | SkyscrapersTutorialBuildStep
    | { kind: "view"; viewpoint: SkyscrapersViewpoint }
  );

export type SkyscrapersTutorialMove = {
  /** 外の数字を押したときは `null`。 */
  cellIndex: number | null;
  fitsStep: boolean;
  /** 次の手順の数字を光らせる前の、押した直後の見る所。 */
  viewpoint: SkyscrapersViewpoint | null;
};

export type SkyscrapersTutorialBoardState = {
  city: SkyscrapersCity;
  selectedCellIndex: number | null;
  viewpoint: SkyscrapersViewpoint | null;
  lastMove: SkyscrapersTutorialMove | null;
};

export type SkyscrapersTutorialSituation = TutorialSituation<
  SkyscrapersTutorialRuleId,
  SkyscrapersTutorialStep
>;

type SkyscrapersTutorialResult = {
  state: SkyscrapersTutorialBoardState;
  outcome: TutorialMoveOutcome;
};

/**
 * ```text
 *    .  .  .  .
 * 2  3  2  1  4  .
 * 1  4  1  3  2  .
 * .  1  4  2  3  .
 * 3  2  3  4  1  .
 *    2  .  .  3
 * ```
 */
const board = parseSkyscrapersBoard("2010003002000003");
const solution: SkyscrapersHeights = [
  3, 2, 1, 4, 4, 1, 3, 2, 1, 4, 2, 3, 2, 3, 4, 1,
];
const { size } = board;

export const SKYSCRAPERS_TUTORIAL_BOARD_SIZE = size;
export const SKYSCRAPERS_TUTORIAL_PROGRESS_STEP_COUNT = solution.length;

function cellAt(oneBasedRow: number, oneBasedColumn: number): number {
  return (oneBasedRow - 1) * size + (oneBasedColumn - 1);
}

function createOperationStep(
  cellIndex: number,
  height: number,
  message: TutorialMessage,
): SkyscrapersTutorialStep {
  return {
    kind: "build",
    message,
    introducedRuleId: null,
    cellIndices: [cellIndex],
    targetCellIndices: [cellIndex],
    height,
    viewpoint: null,
    mistakeHeadline: null,
  };
}

const steps: readonly SkyscrapersTutorialStep[] = [
  createOperationStep(cellAt(1, 1), 3, {
    headline: "空き地を押して選んで\n高さのボタンを押すとビルが建ちます",
    detail: "印の空き地に高さ3のビルを建てます",
  }),
  createOperationStep(cellAt(1, 3), 1, {
    headline: "同じように印の空き地に\n高さ1のビルを建てます",
    detail: null,
  }),
  createOperationStep(cellAt(1, 4), 4, {
    headline: "続けて印の空き地に\n高さ4のビルを建てます",
    detail: null,
  }),
  {
    kind: "build",
    message: {
      headline: "どの行もどの列も\nビルの高さが全部違うように建てます",
      detail: "この行にまだ無い高さを印の空き地に建てます",
    },
    introducedRuleId: "unique",
    cellIndices: [cellAt(1, 2)],
    targetCellIndices: [cellAt(1, 2)],
    height: null,
    viewpoint: null,
    mistakeHeadline: null,
  },
  {
    kind: "view",
    message: {
      headline: "外の数字を押すと\n今そこから見えるビルが光ります",
      detail: "左の2を押します",
    },
    introducedRuleId: "view",
    viewpoint: { side: "left", index: 0 },
  },
  {
    kind: "build",
    message: {
      headline: "3の後ろの2と1は隠れて\n3と4の2棟が見えます",
      detail: "左の1からは1棟だけ見えるように建てます",
    },
    introducedRuleId: "hidden",
    cellIndices: [cellAt(2, 1)],
    targetCellIndices: [cellAt(2, 1)],
    height: null,
    viewpoint: null,
    mistakeHeadline: "このままだと左の1から\n2棟以上見えます",
  },
  {
    kind: "build",
    message: {
      headline: "下の2から2棟だけ見えるように\n左の列の残りを建てます",
      detail: "残っている高さは1と2です",
    },
    introducedRuleId: null,
    cellIndices: [cellAt(3, 1), cellAt(4, 1)],
    targetCellIndices: [cellAt(3, 1), cellAt(4, 1)],
    height: null,
    viewpoint: { side: "bottom", index: 0 },
    mistakeHeadline: "このままだと下の2から\n3棟見えます",
  },
  {
    kind: "build",
    message: {
      headline: "左の3から3棟見える所に\n高さ4のビルを建てます",
      detail: "4より奥のビルは隠れて見えません",
    },
    introducedRuleId: null,
    cellIndices: [cellAt(4, 2), cellAt(4, 3), cellAt(4, 4)],
    targetCellIndices: [cellAt(4, 3)],
    height: 4,
    viewpoint: { side: "left", index: 3 },
    mistakeHeadline: "このままだと左の3から\n2棟しか見えません",
  },
];

const sideNames = {
  left: "左",
  right: "右",
  top: "上",
  bottom: "下",
} as const satisfies Record<SkyscrapersSide, string>;

type SkyscrapersLine = {
  kind: "row" | "column";
  cellIndices: readonly number[];
};

const lines: readonly SkyscrapersLine[] = Array.from(
  { length: size },
  (_, index) => index,
).flatMap((index): SkyscrapersLine[] => [
  {
    kind: "row",
    cellIndices: listSkyscrapersSightline(size, { side: "left", index }),
  },
  {
    kind: "column",
    cellIndices: listSkyscrapersSightline(size, { side: "top", index }),
  },
]);

const lineNames = { row: "行", column: "列" } as const satisfies Record<
  SkyscrapersLine["kind"],
  string
>;

const allHeights = Array.from({ length: size }, (_, index) => index + 1);

function isCorrect(heights: SkyscrapersHeights, cellIndex: number): boolean {
  return heights[cellIndex] === solution[cellIndex];
}

function isWrong(heights: SkyscrapersHeights, cellIndex: number): boolean {
  return heights[cellIndex] !== null && !isCorrect(heights, cellIndex);
}

function describeClue(viewpoint: SkyscrapersViewpoint): string {
  return `${sideNames[viewpoint.side]}の${getSkyscrapersClue(board, viewpoint)}`;
}

type SkyscrapersTutorialViolation = {
  cellIndices: readonly number[];
  headline: string;
};

function listViolations(
  heights: SkyscrapersHeights,
): SkyscrapersTutorialViolation[] {
  const duplicated = listDuplicatedSkyscrapers(size, heights);
  const duplicates = lines.flatMap(({ kind, cellIndices }) =>
    allHeights.flatMap((height): SkyscrapersTutorialViolation[] => {
      const same = cellIndices.filter(
        (cellIndex) =>
          heights[cellIndex] === height && duplicated.includes(cellIndex),
      );
      return same.length < 2
        ? []
        : [
            {
              cellIndices: same,
              headline: `同じ${lineNames[kind]}に\n高さ${height}のビルが${same.length}棟あります`,
            },
          ];
    }),
  );
  const unmatched = listSkyscrapersViewpoints(size)
    .filter(
      (viewpoint) =>
        getSkyscrapersClueState(board, heights, viewpoint) === "unmatched",
    )
    .map((viewpoint) => ({
      cellIndices: listSkyscrapersSightline(size, viewpoint),
      headline: `${describeClue(viewpoint)}から見えるビルが\n${listVisibleSkyscrapers(size, heights, viewpoint).length}棟になっています`,
    }));
  return [...duplicates, ...unmatched];
}

function findWrongCellIndex(
  { city: { heights }, selectedCellIndex }: SkyscrapersTutorialBoardState,
  cellIndices: readonly number[],
): number | null {
  const wrongCellIndices = cellIndices.filter((cellIndex) =>
    isWrong(heights, cellIndex),
  );
  return (
    wrongCellIndices.find((cellIndex) => cellIndex === selectedCellIndex) ??
    wrongCellIndices[0] ??
    null
  );
}

function describeFix(
  { step }: SkyscrapersTutorialSituation,
  { selectedCellIndex }: SkyscrapersTutorialBoardState,
  wrongCellIndex: number | null,
): string {
  const place =
    wrongCellIndex === selectedCellIndex ? "" : "印のビルを選んで\n";
  return step?.kind === "build" && step.height !== null
    ? `${place}${step.height}をもう一度押すとビルが消えます`
    : `${place}別の高さを押すと建て替えられます`;
}

function getOutcome(
  state: SkyscrapersTutorialBoardState,
): SkyscrapersTutorialResult {
  return {
    state,
    outcome:
      listViolations(state.city.heights).length > 0 ? "violated" : "continued",
  };
}

function enterNextStep(
  step: SkyscrapersTutorialStep,
  state: SkyscrapersTutorialBoardState,
): SkyscrapersTutorialResult {
  const next = steps[steps.indexOf(step) + 1];
  return {
    state: {
      ...state,
      selectedCellIndex: null,
      viewpoint:
        next?.kind === "build" && next.viewpoint !== null
          ? next.viewpoint
          : state.viewpoint,
    },
    outcome: "stepped",
  };
}

function selectCell(
  { step }: SkyscrapersTutorialSituation,
  state: SkyscrapersTutorialBoardState,
  cellIndex: number,
): SkyscrapersTutorialResult {
  if (
    cellIndex === state.selectedCellIndex ||
    (step !== null &&
      !(step.kind === "build" && step.cellIndices.includes(cellIndex)))
  ) {
    return { state, outcome: "ignored" };
  }
  return getOutcome({
    ...state,
    selectedCellIndex: cellIndex,
    viewpoint: keepSkyscrapersViewpoint(size, state.viewpoint, cellIndex),
    lastMove: null,
  });
}

function pressClue(
  { step, earnedRuleIds }: SkyscrapersTutorialSituation,
  state: SkyscrapersTutorialBoardState,
  pressed: SkyscrapersViewpoint,
): SkyscrapersTutorialResult {
  if (
    !earnedRuleIds.includes("view") ||
    (step?.kind === "view" &&
      !isSameSkyscrapersViewpoint(step.viewpoint, pressed))
  ) {
    return { state, outcome: "ignored" };
  }
  const viewpoint = isSameSkyscrapersViewpoint(state.viewpoint, pressed)
    ? null
    : pressed;
  const next = { ...state, viewpoint, lastMove: null };
  return step?.kind === "view" ? enterNextStep(step, next) : getOutcome(next);
}

function inputHeight(
  { step }: SkyscrapersTutorialSituation,
  state: SkyscrapersTutorialBoardState,
  height: number,
): SkyscrapersTutorialResult {
  const { selectedCellIndex: cellIndex, viewpoint } = state;
  if (
    cellIndex === null ||
    step?.kind === "view" ||
    (step !== null && step.height !== null && step.height !== height)
  ) {
    return { state, outcome: "ignored" };
  }
  const city = toggleSkyscraper(size, state.city, cellIndex, height);
  if (city === state.city) {
    return { state, outcome: "ignored" };
  }
  const fitsStep =
    step?.targetCellIndices.includes(cellIndex) === true &&
    isCorrect(city.heights, cellIndex);
  const next: SkyscrapersTutorialBoardState = {
    city,
    viewpoint,
    selectedCellIndex: fitsStep ? null : cellIndex,
    lastMove: { cellIndex, fitsStep, viewpoint },
  };
  if (isSkyscrapersSolved(board, city.heights)) {
    return {
      state: { ...next, selectedCellIndex: null, viewpoint: null },
      outcome: "solved",
    };
  }
  const moved = getOutcome(next);
  return step !== null &&
    moved.outcome === "continued" &&
    step.targetCellIndices.every((target) => isCorrect(city.heights, target))
    ? enterNextStep(step, next)
    : moved;
}

function describeViolation(
  situation: SkyscrapersTutorialSituation,
  state: SkyscrapersTutorialBoardState,
): TutorialMessage {
  const violation = listViolations(state.city.heights)[0];
  if (!violation) {
    return situation.step?.message ?? skyscrapersTutorial.freePlay;
  }
  return {
    headline: violation.headline,
    detail: describeFix(
      situation,
      state,
      findWrongCellIndex(state, violation.cellIndices),
    ),
  };
}

/** 決まりに合わない所は無いが、手順の数字と合わなくなるビルを建てているときの一言。 */
export function describeSkyscrapersTutorialMistake(
  situation: SkyscrapersTutorialSituation,
  state: SkyscrapersTutorialBoardState,
): TutorialMessage | null {
  const { step } = situation;
  if (step?.kind !== "build" || step.mistakeHeadline === null) {
    return null;
  }
  const wrongCellIndex = findWrongCellIndex(state, step.cellIndices);
  return wrongCellIndex === null
    ? null
    : {
        headline: step.mistakeHeadline,
        detail: describeFix(situation, state, wrongCellIndex),
      };
}

/** 次に押すマス。直すビルがあれば、それだけを返す。 */
export function listSkyscrapersTutorialCueCells(
  { step }: SkyscrapersTutorialSituation,
  state: SkyscrapersTutorialBoardState,
): readonly number[] {
  const { heights } = state.city;
  const violation = listViolations(heights)[0];
  const wrongCellIndex = findWrongCellIndex(
    state,
    violation?.cellIndices ?? (step?.kind === "build" ? step.cellIndices : []),
  );
  if (wrongCellIndex !== null) {
    return [wrongCellIndex];
  }
  return step?.kind === "build"
    ? step.cellIndices.filter((cellIndex) => heights[cellIndex] === null)
    : [];
}

/** 高さまで決めている手順で、マスを選んだ後に押す高さ。別のマスのビルを先に直すときは `null`。 */
export function getSkyscrapersTutorialCueHeight(
  { step }: SkyscrapersTutorialSituation,
  state: SkyscrapersTutorialBoardState,
): number | null {
  const { selectedCellIndex } = state;
  if (step?.kind !== "build" || selectedCellIndex === null) {
    return null;
  }
  const wrongCellIndex = findWrongCellIndex(state, step.cellIndices);
  return wrongCellIndex === null || wrongCellIndex === selectedCellIndex
    ? step.height
    : null;
}

export type SkyscrapersTutorialHint = {
  cellIndex: number;
  viewpoint: SkyscrapersViewpoint | null;
  message: TutorialMessage;
};

function listRemainingHeights(
  heights: SkyscrapersHeights,
  cellIndices: readonly number[],
): number[] {
  return allHeights.filter(
    (height) => !cellIndices.some((cellIndex) => heights[cellIndex] === height),
  );
}

function listCandidates(
  heights: SkyscrapersHeights,
  cellIndex: number,
): number[] {
  return listRemainingHeights(
    heights,
    lines
      .filter(({ cellIndices }) => cellIndices.includes(cellIndex))
      .flatMap(({ cellIndices }) => cellIndices),
  );
}

function listEmptyCells(
  heights: SkyscrapersHeights,
  cellIndices: readonly number[],
): number[] {
  return cellIndices.filter((cellIndex) => heights[cellIndex] === null);
}

function findOnlyHeightHint(
  heights: SkyscrapersHeights,
): SkyscrapersTutorialHint | null {
  const cellIndex = listEmptyCells(heights, [...heights.keys()]).find(
    (candidate) => listCandidates(heights, candidate).length === 1,
  );
  return cellIndex === undefined
    ? null
    : {
        cellIndex,
        viewpoint: null,
        message: {
          headline: "印の空き地に建てられる高さは\n1つだけです",
          detail: "同じ行と列にまだ無い高さを建てます",
        },
      };
}

function findOnlyLotHint(
  heights: SkyscrapersHeights,
): SkyscrapersTutorialHint | null {
  for (const { kind, cellIndices } of lines) {
    for (const height of listRemainingHeights(heights, cellIndices)) {
      const [cellIndex, ...others] = listEmptyCells(
        heights,
        cellIndices,
      ).filter((candidate) =>
        listCandidates(heights, candidate).includes(height),
      );
      if (cellIndex !== undefined && others.length === 0) {
        const crossing = kind === "row" ? "列" : "行";
        return {
          cellIndex,
          viewpoint: null,
          message: {
            headline: `この${lineNames[kind]}で高さ${height}のビルを\n建てられる空き地は1つだけです`,
            detail: `ほかの空き地は同じ${crossing}に高さ${height}があります`,
          },
        };
      }
    }
  }
  return null;
}

/** 残り2つの空き地の、数字と合う建て方が1通りの行・列を探す。 */
function findOnlyOrderHint(
  heights: SkyscrapersHeights,
): SkyscrapersTutorialHint | null {
  for (const viewpoint of listSkyscrapersViewpoints(size)) {
    const sightline = listSkyscrapersSightline(size, viewpoint);
    const [nearer, farther, ...others] = listEmptyCells(heights, sightline);
    const [lower, higher] = listRemainingHeights(heights, sightline);
    const clue = getSkyscrapersClue(board, viewpoint);
    if (
      clue === null ||
      nearer === undefined ||
      farther === undefined ||
      lower === undefined ||
      higher === undefined ||
      others.length > 0
    ) {
      continue;
    }
    const fitting = [
      heights.with(nearer, lower).with(farther, higher),
      heights.with(nearer, higher).with(farther, lower),
    ].filter(
      (filled) =>
        listVisibleSkyscrapers(size, filled, viewpoint).length === clue,
    );
    if (fitting.length === 1) {
      return {
        cellIndex: nearer,
        viewpoint,
        message: {
          headline: `${describeClue(viewpoint)}から${clue}棟見えるように\n残りを建てます`,
          detail: `残っている高さは${lower}と${higher}です`,
        },
      };
    }
  }
  return null;
}

/** 建てたビルを大きく取り払って、伝えた読みで決まる所が無いときも、次の1棟を示す。 */
function findGivenHeightHint(
  heights: SkyscrapersHeights,
): SkyscrapersTutorialHint | null {
  const cellIndex = heights.indexOf(null);
  return cellIndex < 0
    ? null
    : {
        cellIndex,
        viewpoint: null,
        message: {
          headline: `印の空き地には\n高さ${solution[cellIndex]}のビルを建てます`,
          detail: null,
        },
      };
}

export function findSkyscrapersTutorialHint(
  situation: SkyscrapersTutorialSituation,
  state: SkyscrapersTutorialBoardState,
): SkyscrapersTutorialHint | null {
  const { heights } = state.city;
  const wrongCellIndex = findWrongCellIndex(state, [...heights.keys()]);
  if (wrongCellIndex !== null) {
    return {
      cellIndex: wrongCellIndex,
      viewpoint: null,
      message: {
        headline: "印のビルの高さが違います",
        detail: describeFix(situation, state, wrongCellIndex),
      },
    };
  }
  return (
    findOnlyHeightHint(heights) ??
    findOnlyLotHint(heights) ??
    findOnlyOrderHint(heights) ??
    findGivenHeightHint(heights)
  );
}

export function getSkyscrapersTutorialCityView({
  city,
  viewpoint,
}: Pick<
  SkyscrapersTutorialBoardState,
  "city" | "viewpoint"
>): SkyscrapersCityView {
  return createSkyscrapersCityView(board, city, viewpoint);
}

export function getSkyscrapersTutorialProgressRatio({
  city,
}: SkyscrapersTutorialBoardState): number {
  return (
    solution.filter((_, cellIndex) => isCorrect(city.heights, cellIndex))
      .length / solution.length
  );
}

function createBoardState(
  heights?: SkyscrapersHeights,
): SkyscrapersTutorialBoardState {
  const empty = createEmptySkyscrapersCity(size);
  return {
    city: heights ? { ...empty, heights } : empty,
    selectedCellIndex: null,
    viewpoint: null,
    lastMove: null,
  };
}

export const skyscrapersTutorial: Tutorial<
  SkyscrapersTutorialRuleId,
  SkyscrapersTutorialStep,
  SkyscrapersTutorialBoardState,
  SkyscrapersTutorialAction
> = {
  intro: {
    purpose: "見えるビルの数を外の数字に合わせて\n街にビルを建てるパズルです",
    goalCaption: "外の数字と同じ数のビルが\nそこから見えています",
  },
  rules: [
    {
      id: "unique",
      label: "どの行もどの列もビルの高さが全部違います",
    },
    {
      id: "view",
      label: "外の数字と同じ数のビルがそこから見えます",
    },
    { id: "hidden", label: "高いビルの後ろの低いビルは隠れて見えません" },
  ],
  steps,
  freePlay: {
    headline: "残りの空き地にも建ててみましょう",
    detail: "建てる高さが1つに決まる空き地を探します",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "全てのレベルが同じルールです",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の街も同じルールです",
    },
  },
  start: () => createBoardState(),
  goal: () => createBoardState(solution),
  perform(situation, state, action) {
    switch (action.type) {
      case "select":
        return selectCell(situation, state, action.cellIndex);
      case "height":
        return inputHeight(situation, state, action.height);
      case "view":
        return pressClue(situation, state, action.viewpoint);
    }
  },
  describeViolation,
};

export const _private = { board, solution, steps };
