import {
  createEmptySkyscrapersCity,
  type SkyscrapersClue,
  type SkyscrapersLotHeight,
  type SkyscrapersMemo,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import {
  getSkyscrapersClueState,
  listVisibleSkyscrapers,
  type SkyscrapersClueState,
} from "@/games/skyscrapers/puzzle/rules";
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

/** 上の行から見せる街。渡さない行は空き地のままにする。 */
export type SkyscrapersExampleCity = {
  rows: readonly (readonly SkyscrapersLotHeight[])[];
  leftClue: SkyscrapersClue;
  /** 左の数字を押して、見えるビルを光らせた姿から始める。 */
  viewed?: boolean;
  memos?: readonly { cellIndex: number; memo: SkyscrapersMemo }[];
};

export function createSkyscrapersExampleSession({
  rows,
  leftClue,
  viewed = false,
  memos = [],
}: SkyscrapersExampleCity): SkyscrapersSession {
  const size = SKYSCRAPERS_EXAMPLE_SIZE;
  const noClues = Array.from({ length: size }, () => null);
  const empty = createEmptySkyscrapersCity(size);
  const heights = rows.flat();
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
      heights: empty.heights.map(
        (height, cellIndex) => heights[cellIndex] ?? height,
      ),
      memos: empty.memos.map(
        (memo, cellIndex) =>
          memos.find((written) => written.cellIndex === cellIndex)?.memo ??
          memo,
      ),
    },
  };
}

export type SkyscrapersExampleVerdict = {
  verdict: "allowed" | "disallowed" | "incomplete";
  /** 例が教えるルールのわけ。 */
  ruleReason?: string;
};

function listFirstRow({ problem, puzzleState }: SkyscrapersSession) {
  return createSkyscrapersCityView(problem.board, puzzleState).lots.slice(
    0,
    SKYSCRAPERS_EXAMPLE_SIZE,
  );
}

const clueVerdicts = {
  open: "incomplete",
  matched: "allowed",
  unmatched: "disallowed",
} as const satisfies Record<
  SkyscrapersClueState,
  SkyscrapersExampleVerdict["verdict"]
>;

function getExampleClueState({
  problem,
  puzzleState,
}: SkyscrapersSession): SkyscrapersClueState {
  return (
    getSkyscrapersClueState(
      problem.board,
      puzzleState.heights,
      exampleViewpoint,
    ) ?? "open"
  );
}

/** 左の数字の札が示す、見えるビルの数と合うか。 */
export function judgeSkyscrapersExampleView(
  session: SkyscrapersSession,
): SkyscrapersExampleVerdict {
  const verdict = clueVerdicts[getExampleClueState(session)];
  if (verdict === "incomplete") {
    return { verdict };
  }
  const visibleCount = listVisibleSkyscrapers(
    SKYSCRAPERS_EXAMPLE_SIZE,
    session.puzzleState.heights,
    exampleViewpoint,
  ).length;
  return {
    verdict,
    ruleReason:
      session.viewpoint === null
        ? `${visibleCount}棟見える`
        : `光っている${visibleCount}棟が見える`,
  };
}

/** 同じ高さがあるせいで、札が合ったとも合わないとも示さない。 */
export function isExampleViewBlockedBySameHeight(
  session: SkyscrapersSession,
): boolean {
  return (
    getExampleClueState(session) === "open" &&
    listFirstRow(session).some(({ duplicated }) => duplicated)
  );
}

export function judgeSkyscrapersExampleHeights(
  session: SkyscrapersSession,
): SkyscrapersExampleVerdict {
  const lots = listFirstRow(session);
  if (lots.some(({ duplicated }) => duplicated)) {
    return { verdict: "disallowed" };
  }
  return {
    verdict: lots.some(({ height }) => height === null)
      ? "incomplete"
      : "allowed",
  };
}
