import {
  isLightUpWhiteCell,
  type LightUpPlacement,
} from "@/games/light-up/puzzle/board";
import {
  findLightUpRuleViolations,
  getLightUpClueState,
  listLightUpLitCells,
} from "@/games/light-up/puzzle/rules";
import {
  getNextLightUpPlacement,
  type LightUpCycleDirection,
  placeLightUpPlacement,
} from "@/games/light-up/puzzle/transitions";
import {
  createLightUpCellViews,
  type LightUpCellView,
} from "@/games/light-up/session/session";
import {
  type LightUpFigureState,
  type LightUpHowToPlayBoard,
  parseLightUpFigure,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";

/**
 * 遊び方の触れる例の盤面。遷移と判定は本番の `puzzle/` と `session/` の関数をそのままかけ、遊び方の中で作り直さない。
 */
export type LightUpExampleBoard = LightUpFigureState;

export function createLightUpExampleBoard({
  rows,
}: LightUpHowToPlayBoard): LightUpExampleBoard {
  return parseLightUpFigure(rows);
}

function listLightUpExampleCellViews({
  board,
  placements,
}: LightUpExampleBoard): LightUpCellView[] {
  return createLightUpCellViews(board, placements);
}

export type LightUpExampleChange = {
  example: LightUpExampleBoard;
  /** 変えた後のマスの中身。 */
  placement: LightUpPlacement;
  /** 何かが変わったか。柱を押したときと、同じ物を置いたときは変わらない。 */
  changed: boolean;
};

/** 本番と同じく、床に置く物を変える。柱と、同じ物を置くときは変わらない。 */
export function placeLightUpExampleCell(
  example: LightUpExampleBoard,
  cellIndex: number,
  placement: LightUpPlacement,
): LightUpExampleChange {
  const placements = placeLightUpPlacement(
    example.board,
    example.placements,
    cellIndex,
    placement,
  );
  const changed = placements !== example.placements;
  return {
    example: changed ? { ...example, placements } : example,
    placement: placements[cellIndex] ?? null,
    changed,
  };
}

/** 本番と同じく、押した床を巡る順に1つ進める。柱は変わらない。 */
export function tapLightUpExampleCell(
  example: LightUpExampleBoard,
  cellIndex: number,
  direction: LightUpCycleDirection,
): LightUpExampleChange {
  return placeLightUpExampleCell(
    example,
    cellIndex,
    getNextLightUpPlacement(example.placements[cellIndex] ?? null, direction),
  );
}

/**
 * 例が教える形のルール。
 * - `coverage`: 床を全部照らす。暗い床は違反ではなく照らし終えていない途中の姿なので、✕ にせず途中とする。
 * - `conflict`: 電球どうしが照らし合わない。
 * - `clue`: 数字の柱に接する電球が数字と同じ数。
 */
export type LightUpExampleRule = "coverage" | "conflict" | "clue";

/** 例の今の姿の判定。`incomplete` は、暗い床が残る・数字に接する電球がまだ足りない途中の姿。 */
export type LightUpExampleVerdict = "allowed" | "disallowed" | "incomplete";

function hasDarkFloor({ board, placements }: LightUpExampleBoard): boolean {
  const lit = listLightUpLitCells(board, placements);
  return board.squares.some(
    (square, cellIndex) => square.kind === "white" && !lit[cellIndex],
  );
}

function listClueStates({ board, placements }: LightUpExampleBoard) {
  return board.squares.flatMap((_, cellIndex) => {
    const state = getLightUpClueState(board, placements, cellIndex);
    return state === null ? [] : [state];
  });
}

/** 本番の判定で、例の今の姿がそのルールに合うかを決める。 */
export function judgeLightUpExample(
  example: LightUpExampleBoard,
  rule: LightUpExampleRule,
): LightUpExampleVerdict {
  switch (rule) {
    case "coverage":
      return hasDarkFloor(example) ? "incomplete" : "allowed";
    case "conflict":
      return findLightUpRuleViolations(example.board, example.placements)
        .conflictingBulbIndices.length > 0
        ? "disallowed"
        : "allowed";
    case "clue": {
      const states = listClueStates(example);
      if (states.includes("over")) {
        return "disallowed";
      }
      return states.every((state) => state === "exact")
        ? "allowed"
        : "incomplete";
    }
  }
}

/**
 * 例が教えるルールとは別に、例の今の姿が反しているルール。盤面が赤くなる違反だけを数える。
 * ルールを渡さない例（光の届き方）では、赤くなる違反をすべて挙げる。
 */
export function listLightUpExampleOtherViolations(
  example: LightUpExampleBoard,
  rule?: LightUpExampleRule,
): ("conflict" | "clue")[] {
  const { conflictingBulbIndices, overfilledClueIndices } =
    findLightUpRuleViolations(example.board, example.placements);
  return [
    ...(rule !== "conflict" && conflictingBulbIndices.length > 0
      ? (["conflict"] as const)
      : []),
    ...(rule !== "clue" && overfilledClueIndices.length > 0
      ? (["clue"] as const)
      : []),
  ];
}

function readMarks(view: LightUpCellView | undefined) {
  return {
    violated: view?.conflicting === true || view?.clueState === "over",
    exact: view?.clueState === "exact",
  };
}

/**
 * 盤面で、違反の赤・ちょうどの数字の薄さが、前の姿に無かったのに新しく出るまで待つか。
 * 盤面はあったマスに出る印を待ってから出すが、新しく置いた電球はその場で赤く描くので、そのときは待たない。
 * 判定の言葉も、盤面に最初の印が出るのと同時に替える。
 */
export function hasLightUpExampleDelayedMarkAppeared(
  previous: LightUpExampleBoard,
  next: LightUpExampleBoard,
): boolean {
  const previousViews = listLightUpExampleCellViews(previous);
  const appeared = listLightUpExampleCellViews(next).flatMap(
    (view, cellIndex) => {
      const before = previousViews[cellIndex];
      const now = readMarks(view);
      const was = readMarks(before);
      return (now.violated && !was.violated) || (now.exact && !was.exact)
        ? [
            {
              cellIndex,
              placedBulb:
                view.placement === "bulb" && before?.placement !== "bulb",
            },
          ]
        : [];
    },
  );
  return appeared.length > 0 && appeared.every(({ placedBulb }) => !placedBulb);
}

/** 例が最初の姿から変わったか。 */
export function differsFromInitialLightUpExample(
  figure: LightUpHowToPlayBoard,
  example: LightUpExampleBoard,
): boolean {
  const initial = createLightUpExampleBoard(figure);
  return initial.placements.some(
    (placement, cellIndex) => placement !== example.placements[cellIndex],
  );
}

/** 押す所の手がかりを付けるマス。例が最初の姿のままのときだけ付け、押して最初の姿に戻ればまた付ける。 */
export function findLightUpExampleHintCell(
  figure: LightUpHowToPlayBoard,
  example: LightUpExampleBoard,
): number | null {
  if (
    figure.pressedCell === undefined ||
    !isLightUpWhiteCell(example.board, figure.pressedCell) ||
    differsFromInitialLightUpExample(figure, example)
  ) {
    return null;
  }
  return figure.pressedCell;
}

/** 巡る順の図の1つの姿（床1つ）に置いた物。 */
export function parseCycleStep(rows: readonly string[]): LightUpPlacement {
  return parseLightUpFigure(rows).placements[0] ?? null;
}
