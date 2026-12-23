import {
  createEmptySkyscrapersCity,
  getSkyscrapersCellPosition,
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
  /** 選べる空き地。 */
  cellIndices: readonly number[];
  targetCellIndex: number;
  /** 建てる高さまで決めている手順の高さ。 */
  height: number | null;
  /** 手順の間、光らせておく外の数字。 */
  viewpoint: SkyscrapersViewpoint | null;
  /** 決まりに合わない所はまだ無いが、このままでは外の数字と合わないときの一言。 */
  describeMistake: ((wrongCellIndex: number) => string) | null;
};

export type SkyscrapersTutorialStep =
  TutorialStep<SkyscrapersTutorialRuleId> & {
    /** 手順を終えてから次の手順へ進むまでの、手の結果を伝える一言。 */
    resultMessage: TutorialMessage | null;
  } & (
      | SkyscrapersTutorialBuildStep
      | { kind: "view"; viewpoint: SkyscrapersViewpoint }
    );

export type SkyscrapersTutorialMove = {
  /** 外の数字を押したときは `null`。 */
  cellIndex: number | null;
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
 *    .  .  .  3
 * 2  1  4  3  2  .
 * .  2  3  4  1  2
 * 1  4  1  2  3  2
 * 2  3  2  1  4  .
 *    .  3  .  .
 * ```
 */
const board = parseSkyscrapersBoard("2002122000030030");
const solution: SkyscrapersHeights = [
  1, 4, 3, 2, 2, 3, 4, 1, 4, 1, 2, 3, 3, 2, 1, 4,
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
    resultMessage: null,
    cellIndices: [cellIndex],
    targetCellIndex: cellIndex,
    height,
    viewpoint: null,
    describeMistake: null,
  };
}

const steps: readonly SkyscrapersTutorialStep[] = [
  createOperationStep(cellAt(1, 1), 1, {
    headline: "空き地を選んで高さのボタンを押すと\nその高さのビルが建ちます",
    detail: "印の空き地を選んで高さ1のボタンを押します",
  }),
  createOperationStep(cellAt(1, 2), 4, {
    headline: "同じように印の空き地に\n高さ4のビルを建てます",
    detail: null,
  }),
  createOperationStep(cellAt(1, 4), 2, {
    headline: "続けて印の空き地に\n高さ2のビルを建てます",
    detail: null,
  }),
  {
    kind: "view",
    message: {
      headline: "外の数字を押すと\n今そこから見えるビルが光ります",
      detail: "左上の2を押します",
    },
    resultMessage: {
      headline: "左上の2からは\n高さ1と高さ4の2棟が見えます",
      detail: "高さ2のビルは高さ4のビルの後ろに隠れています",
    },
    introducedRuleId: null,
    viewpoint: { side: "left", index: 0 },
  },
  {
    kind: "build",
    message: {
      headline: "どの行もどの列も\nビルの高さが全部違うように建てます",
      detail: "この行にまだ無い高さのビルを印の空き地に建てます",
    },
    resultMessage: null,
    introducedRuleId: "unique",
    cellIndices: [cellAt(1, 3)],
    targetCellIndex: cellAt(1, 3),
    height: null,
    viewpoint: null,
    describeMistake: null,
  },
  {
    kind: "build",
    message: {
      headline:
        "右の2からどちらも2棟見えるように\n右の列に高さ4のビルを建てます",
      detail:
        "数字のすぐ隣にいちばん高いビルを建てると\nその数字からは1棟しか見えません",
    },
    resultMessage: {
      headline:
        "外の数字が1のときは反対に\nその隣にいちばん高いビルを建てます",
      detail: null,
    },
    introducedRuleId: "view",
    cellIndices: [cellAt(2, 4), cellAt(3, 4), cellAt(4, 4)],
    targetCellIndex: cellAt(4, 4),
    height: 4,
    viewpoint: null,
    describeMistake: (wrongCellIndex) =>
      `このままだと${describeClue({ side: "right", index: getSkyscrapersCellPosition(size, wrongCellIndex).row })}からは\n1棟しか見えません`,
  },
  {
    kind: "build",
    message: {
      headline: "左下の2から2棟だけ見えるように\n印の空き地にビルを建てます",
      detail:
        "いちばん高い高さ4のビルは必ず見えるので\nほかに1棟だけ見えるようにします",
    },
    resultMessage: {
      headline:
        "間の空き地に建てる高さ1と高さ2のビルは\n高さ3のビルの後ろに隠れます",
      detail: "左下の2からは高さ3と高さ4の2棟が見えます",
    },
    introducedRuleId: "hidden",
    cellIndices: [cellAt(4, 1)],
    targetCellIndex: cellAt(4, 1),
    height: null,
    viewpoint: { side: "left", index: 3 },
    describeMistake: () =>
      "このままだと間に建てる高さ3のビルも見えて\n左下の2からは3棟見えます",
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

/** 同じ向きに同じ数字が2つ以上あれば、どこの数字かまで言う。 */
function describeClue(viewpoint: SkyscrapersViewpoint): string {
  const { side, index } = viewpoint;
  const clue = getSkyscrapersClue(board, viewpoint);
  const name = `${sideNames[side]}の${clue}`;
  const unique =
    board.clues[side].filter((other) => other === clue).length === 1;
  if (unique) {
    return name;
  }
  if (!isRowViewpoint(viewpoint)) {
    return `${index + 1}列目の${name}`;
  }
  switch (index) {
    case 0:
      return `${sideNames[side]}上の${clue}`;
    case size - 1:
      return `${sideNames[side]}下の${clue}`;
    default:
      return `${index + 1}行目の${name}`;
  }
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
      headline: `${describeClue(viewpoint)}から\nビルが${listVisibleSkyscrapers(size, heights, viewpoint).length}棟見えています`,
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
    ? `${place}高さ${step.height}のボタンをもう一度押すとビルが消えます`
    : `${place}別の高さのボタンを押すと建て替えられます`;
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
      viewpoint: next?.kind === "build" ? next.viewpoint : null,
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
  { step }: SkyscrapersTutorialSituation,
  state: SkyscrapersTutorialBoardState,
  pressed: SkyscrapersViewpoint,
): SkyscrapersTutorialResult {
  const same = isSameSkyscrapersViewpoint(state.viewpoint, pressed);
  const viewpoint = same ? null : pressed;
  if (step === null) {
    return getOutcome({ ...state, viewpoint, lastMove: null });
  }
  return step.kind === "view" &&
    isSameSkyscrapersViewpoint(step.viewpoint, pressed)
    ? enterNextStep(step, {
        ...state,
        lastMove: { cellIndex: null, viewpoint: pressed },
      })
    : { state, outcome: "ignored" };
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
  const { heights } = city;
  // 建てる所を選び直す手順では、ビルを消したら、選べる空き地へ目を向けさせる。
  const choosesLotAgain =
    step !== null && step.height !== null && heights[cellIndex] === null;
  const next: SkyscrapersTutorialBoardState = {
    city,
    viewpoint,
    selectedCellIndex: choosesLotAgain ? null : cellIndex,
    lastMove: { cellIndex, viewpoint },
  };
  if (isSkyscrapersSolved(board, heights)) {
    return {
      state: { ...next, selectedCellIndex: null, viewpoint: null },
      outcome: "solved",
    };
  }
  const moved = getOutcome(next);
  return step !== null &&
    moved.outcome === "continued" &&
    isCorrect(heights, step.targetCellIndex)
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
  if (step?.kind !== "build" || step.describeMistake === null) {
    return null;
  }
  const wrongCellIndex = findWrongCellIndex(state, step.cellIndices);
  return wrongCellIndex === null
    ? null
    : {
        headline: step.describeMistake(wrongCellIndex),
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

/**
 * マスを選んだ後に押す高さ。高さまで決めている手順ではその1つ、選ばせる手順では建っている高さのほかの全部。
 * 別のマスのビルを先に直すときは空。
 */
export function listSkyscrapersTutorialCueHeights(
  { step }: SkyscrapersTutorialSituation,
  state: SkyscrapersTutorialBoardState,
  hintCellIndex: number | null,
): readonly number[] {
  const {
    city: { heights },
    selectedCellIndex,
  } = state;
  if (selectedCellIndex === null || step?.kind === "view") {
    return [];
  }
  const chosenHeights = allHeights.filter(
    (height) => height !== heights[selectedCellIndex],
  );
  if (step === null) {
    return selectedCellIndex === hintCellIndex ? chosenHeights : [];
  }
  const wrongCellIndex = findWrongCellIndex(state, step.cellIndices);
  if (wrongCellIndex !== null && wrongCellIndex !== selectedCellIndex) {
    return [];
  }
  return step.height === null ? chosenHeights : [step.height];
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
          headline: "印の空き地に建てられるビルの高さは\n1つだけです",
          detail: "同じ行と列にまだ無い高さのビルを建てます",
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
            detail: `ほかの空き地に建てると\n同じ${crossing}に高さ${height}のビルが2棟になります`,
          },
        };
      }
    }
  }
  return null;
}

/** `viewpoint` の行・列の空き地を、同じ高さが並ばず外の数字とも合うように埋める建て方を全部返す。 */
function listFittingHeights(
  heights: SkyscrapersHeights,
  viewpoint: SkyscrapersViewpoint,
): SkyscrapersHeights[] {
  const [cellIndex] = listEmptyCells(
    heights,
    listSkyscrapersSightline(size, viewpoint),
  );
  if (cellIndex === undefined) {
    return listVisibleSkyscrapers(size, heights, viewpoint).length ===
      getSkyscrapersClue(board, viewpoint)
      ? [heights]
      : [];
  }
  return listCandidates(heights, cellIndex).flatMap((height) =>
    listFittingHeights(heights.with(cellIndex, height), viewpoint),
  );
}

function isRowViewpoint({ side }: SkyscrapersViewpoint): boolean {
  return side === "left" || side === "right";
}

function describeVisibleBuildings(
  heights: SkyscrapersHeights,
  viewpoint: SkyscrapersViewpoint,
): string {
  const clue = getSkyscrapersClue(board, viewpoint) ?? 0;
  const sightline = listSkyscrapersSightline(size, viewpoint);
  if (clue === 1) {
    return `数字のすぐ隣にいちばん高い高さ${size}のビルを建てると\n後ろのビルは全部隠れます`;
  }
  const line = isRowViewpoint(viewpoint) ? "行" : "列";
  return sightline.some((cellIndex) => heights[cellIndex] === size)
    ? `いちばん高い高さ${size}のビルは必ず見えるので\nほかに${clue - 1}棟だけ見えるようにします`
    : `この${line}には\n高さ${listRemainingHeights(heights, sightline).join("と")}のビルがまだありません`;
}

/** 外の数字と合う建て方を比べると、高さが1つに決まる空き地を、空き地の少ない行・列から探す。 */
function findFittingHint(
  heights: SkyscrapersHeights,
): SkyscrapersTutorialHint | null {
  const viewpoints = listSkyscrapersViewpoints(size)
    .filter((viewpoint) => getSkyscrapersClue(board, viewpoint) !== null)
    .map((viewpoint) => ({
      viewpoint,
      cellIndices: listEmptyCells(
        heights,
        listSkyscrapersSightline(size, viewpoint),
      ),
    }))
    .toSorted(
      (left, right) => left.cellIndices.length - right.cellIndices.length,
    );
  for (const { viewpoint, cellIndices } of viewpoints) {
    const fitting = listFittingHeights(heights, viewpoint);
    const cellIndex = cellIndices.find(
      (candidate) =>
        new Set(fitting.map((filled) => filled[candidate])).size === 1,
    );
    if (cellIndex !== undefined) {
      return {
        cellIndex,
        viewpoint,
        message: {
          headline: `${describeClue(viewpoint)}から${getSkyscrapersClue(board, viewpoint)}棟だけ見えるように\n印の空き地にビルを建てます`,
          detail: describeVisibleBuildings(heights, viewpoint),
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
        headline: `${wrongCellIndex === state.selectedCellIndex ? "選んだ" : "印の"}ビルの高さが間違っています`,
        detail: describeFix(situation, state, wrongCellIndex),
      },
    };
  }
  return (
    findOnlyHeightHint(heights) ??
    findOnlyLotHint(heights) ??
    findFittingHint(heights) ??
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
    purpose:
      "空き地にビルを建てて\n街の外から見えるビルの数を外の数字に合わせるパズルです",
    goalCaption: "外の数字の所から\n数字と同じ数のビルが見えています",
  },
  rules: [
    {
      id: "view",
      label: "外の数字の所から数字と同じ数のビルが見えます",
    },
    { id: "hidden", label: "高いビルの後ろの低いビルは隠れて見えません" },
    {
      id: "unique",
      label: "どの行もどの列もビルの高さが全部違います",
    },
  ],
  steps,
  freePlay: {
    headline: "残りの空き地にもビルを建ててみましょう",
    detail:
      "外の数字と建っているビルを見て\n建てる高さが決まる空き地を探します",
  },
  completion: {
    home: {
      headline: "完成です",
      detail: "全てのレベルが同じルールです",
    },
    play: {
      headline: "完成です",
      detail: "プレイ中の街と同じルールです",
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
