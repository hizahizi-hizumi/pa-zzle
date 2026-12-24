import {
  getSkyscrapersClue,
  isSameSkyscrapersViewpoint,
  listSkyscrapersSightline,
  listSkyscrapersViewpoints,
  type SkyscrapersBoard,
  type SkyscrapersCity,
  type SkyscrapersLotHeight,
  type SkyscrapersMemo,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import {
  getSkyscrapersClueState,
  listDuplicatedSkyscrapers,
  listVisibleSkyscrapers,
  type SkyscrapersClueState,
} from "@/games/skyscrapers/puzzle/rules";

export type SkyscrapersLotView = {
  height: SkyscrapersLotHeight;
  memo: SkyscrapersMemo;
  duplicated: boolean;
  visibleFromViewpoint: boolean;
};

export type SkyscrapersClueView = {
  viewpoint: SkyscrapersViewpoint;
  clue: number;
  state: SkyscrapersClueState;
  viewed: boolean;
};

export type SkyscrapersCityView = {
  size: number;
  lots: readonly SkyscrapersLotView[];
  clues: readonly SkyscrapersClueView[];
};

export function createSkyscrapersCityView(
  board: SkyscrapersBoard,
  { heights, memos }: SkyscrapersCity,
  viewpoint: SkyscrapersViewpoint | null = null,
): SkyscrapersCityView {
  const { size } = board;
  const duplicated = new Set(listDuplicatedSkyscrapers(size, heights));
  const visible = new Set(
    viewpoint === null ? [] : listVisibleSkyscrapers(size, heights, viewpoint),
  );
  return {
    size,
    lots: heights.map((height, cellIndex) => ({
      height,
      memo: height === null ? (memos[cellIndex] ?? []) : [],
      duplicated: duplicated.has(cellIndex),
      visibleFromViewpoint: visible.has(cellIndex),
    })),
    clues: listSkyscrapersViewpoints(size).flatMap(
      function createClueView(candidate): SkyscrapersClueView[] {
        const clue = getSkyscrapersClue(board, candidate);
        const state = getSkyscrapersClueState(board, heights, candidate);
        return clue === null || state === null
          ? []
          : [
              {
                viewpoint: candidate,
                clue,
                state,
                viewed: isSameSkyscrapersViewpoint(viewpoint, candidate),
              },
            ];
      },
    ),
  };
}

export function listNewlyMatchedViewpoints(
  before: SkyscrapersCityView,
  after: SkyscrapersCityView,
): SkyscrapersViewpoint[] {
  return after.clues.flatMap(({ viewpoint, state }) =>
    state === "matched" &&
    before.clues.find((clue) =>
      isSameSkyscrapersViewpoint(clue.viewpoint, viewpoint),
    )?.state !== "matched"
      ? [viewpoint]
      : [],
  );
}

export type VisibleBuilding = {
  cellIndex: number;
  /** 数字のすぐ前のマスを 0 とする。 */
  distance: number;
};

export function listVisibleBuildings(
  { size, lots }: SkyscrapersCityView,
  viewpoint: SkyscrapersViewpoint,
): VisibleBuilding[] {
  const sightline = listSkyscrapersSightline(size, viewpoint);
  return listVisibleSkyscrapers(
    size,
    lots.map(({ height }) => height),
    viewpoint,
  ).map((cellIndex) => ({
    cellIndex,
    distance: sightline.indexOf(cellIndex),
  }));
}
