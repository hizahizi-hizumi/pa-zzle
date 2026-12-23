import {
  createEmptySkyscrapersCity,
  type SkyscrapersClue,
  type SkyscrapersLotHeight,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import { listVisibleSkyscrapers } from "@/games/skyscrapers/puzzle/rules";
import { createSkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import {
  createSkyscrapersSession,
  type SkyscrapersSession,
} from "@/games/skyscrapers/session/session";

export const SKYSCRAPERS_EXAMPLE_SIZE = 4;

/** 例の左の数字の所。 */
export const exampleViewpoint: SkyscrapersViewpoint = {
  side: "left",
  index: 0,
};

/** いちばん上の1行だけを見せる街。ほかの行は空き地のままにする。 */
export type SkyscrapersExampleRow = {
  heights: readonly SkyscrapersLotHeight[];
  leftClue: SkyscrapersClue;
  /** 左の数字を押して、見えるビルを光らせた姿から始める。 */
  viewed?: boolean;
};

export function createSkyscrapersExampleSession({
  heights,
  leftClue,
  viewed = false,
}: SkyscrapersExampleRow): SkyscrapersSession {
  const size = SKYSCRAPERS_EXAMPLE_SIZE;
  const noClues = Array.from({ length: size }, () => null);
  const empty = createEmptySkyscrapersCity(size);
  const session = createSkyscrapersSession(
    {
      board: {
        size,
        clues: {
          left: [leftClue, ...noClues.slice(1)],
          right: noClues,
          top: noClues,
          bottom: noClues,
        },
      },
    },
    0,
  );
  return {
    ...session,
    viewpoint: viewed ? exampleViewpoint : null,
    puzzleState: {
      ...empty,
      heights: empty.heights.map(
        (height, cellIndex) => heights[cellIndex] ?? height,
      ),
    },
  };
}

export type SkyscrapersExampleVerdict = {
  verdict: "allowed" | "disallowed" | "incomplete";
  /** 例が教えるルールのわけ。 */
  ruleReason?: string;
  /** 例が教えるルールとは別のルールに当たったわけ。 */
  reason?: string;
};

function listExampleLots({ problem, puzzleState }: SkyscrapersSession) {
  return createSkyscrapersCityView(problem.board, puzzleState).lots.slice(
    0,
    SKYSCRAPERS_EXAMPLE_SIZE,
  );
}

/** 左の数字が、見えるビルの数と合うか。本番と同じく、全部建つまでは決めない。 */
export function judgeSkyscrapersExampleView(
  session: SkyscrapersSession,
): SkyscrapersExampleVerdict {
  const { problem, puzzleState } = session;
  const lots = listExampleLots(session);
  if (lots.some(({ height }) => height === null)) {
    return { verdict: "incomplete" };
  }
  const visibleCount = listVisibleSkyscrapers(
    SKYSCRAPERS_EXAMPLE_SIZE,
    puzzleState.heights,
    exampleViewpoint,
  ).length;
  if (visibleCount !== problem.board.clues.left[exampleViewpoint.index]) {
    return { verdict: "disallowed", ruleReason: `${visibleCount}棟見える` };
  }
  return lots.some(({ duplicated }) => duplicated)
    ? { verdict: "disallowed", reason: "同じ高さが並んでいる" }
    : { verdict: "allowed", ruleReason: `${visibleCount}棟見える` };
}

export function judgeSkyscrapersExampleHeights(
  session: SkyscrapersSession,
): SkyscrapersExampleVerdict {
  const lots = listExampleLots(session);
  if (lots.some(({ duplicated }) => duplicated)) {
    return { verdict: "disallowed" };
  }
  return {
    verdict: lots.some(({ height }) => height === null)
      ? "incomplete"
      : "allowed",
  };
}
