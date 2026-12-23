import {
  getSkyscrapersClue,
  isSameSkyscrapersViewpoint,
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
  /** 今見ている外の数字の所から見える。 */
  seen: boolean;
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
  const seen = new Set(
    viewpoint === null ? [] : listVisibleSkyscrapers(size, heights, viewpoint),
  );
  return {
    size,
    lots: heights.map((height, cellIndex) => ({
      height,
      memo: height === null ? (memos[cellIndex] ?? []) : [],
      duplicated: duplicated.has(cellIndex),
      seen: seen.has(cellIndex),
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
