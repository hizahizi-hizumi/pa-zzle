import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeState,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import { createLoopPuzzleEnclosingLines } from "@/games/loop-puzzle/puzzle/loop";
import {
  inspectLoopPuzzleBoard,
  type LoopPuzzleBoardStatus,
} from "@/games/loop-puzzle/puzzle/rules";
import type { LoopPuzzleCycleDirection } from "@/games/loop-puzzle/puzzle/transitions";
import {
  followLoopPuzzleOperations,
  type LoopPuzzleOperation,
} from "@/games/loop-puzzle/session/operation";
import {
  beginLoopPuzzleSessionStroke,
  createLoopPuzzleSession,
  cycleLoopPuzzleSessionEdge,
  endLoopPuzzleSessionStroke,
  type LoopPuzzleSession,
  moveLoopPuzzleSessionStroke,
} from "@/games/loop-puzzle/session/session";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type LoopPuzzleTutorialRuleId = "clue" | "path" | "loop";

export type LoopPuzzleTutorialAction =
  | { type: "cycle"; edge: number; direction: LoopPuzzleCycleDirection }
  | { type: "begin-stroke"; dot: number }
  | { type: "move-stroke"; dot: number }
  | { type: "end-stroke" };

type LoopPuzzleTutorialTarget = {
  edge: number;
  state: Exclude<LoopPuzzleEdgeState, null>;
};

export type LoopPuzzleTutorialStep = TutorialStep<LoopPuzzleTutorialRuleId> & {
  targets: readonly LoopPuzzleTutorialTarget[];
};

export type LoopPuzzleTutorialBoardState = {
  session: LoopPuzzleSession;
  /** 直前の入力で変わった辺の知らせ。 */
  operations: readonly LoopPuzzleOperation[];
};

export type LoopPuzzleTutorialSituation = TutorialSituation<
  LoopPuzzleTutorialRuleId,
  LoopPuzzleTutorialStep
>;

export type LoopPuzzleTutorialHint = { edge: number; message: TutorialMessage };

/** 答えの輪は、左の上2マス・中央・下の右2マスを囲む。 */
export const loopPuzzleTutorialBoard = parseLoopPuzzleBoard([
  "320",
  "2.2",
  ".2.",
]);

const solution = createLoopPuzzleEnclosingLines(
  loopPuzzleTutorialBoard,
  [0, 3, 4, 7, 8],
);

/** 答えの線を引き切るまでの進み具合の段の数。 */
export const LOOP_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT = solution.filter(
  (state) => state === "line",
).length;

/**
 * - 数字: 上の段の 2 は、右隣が 0 なので右には引けない。上に引くと右上の点で行き止まるので、左と下の2本に決まる。
 * - つながり: 引いた線の上の端は、右へは延ばせないので左へ延び、左上の角を回って 3 のまわりが3本になる。
 * - ×: 0 のまわりに引かないことを、2回押して書き留める。
 */
const steps: readonly LoopPuzzleTutorialStep[] = [
  {
    message: {
      headline: "数字は、まわりに引く線の本数です",
      detail: "点と点の間を押して\n2のまわりに2本引きます",
    },
    introducedRuleId: "clue",
    targets: [
      { edge: 13, state: "line" },
      { edge: 4, state: "line" },
    ],
  },
  {
    message: {
      headline: "線は枝分かれも行き止まりもしません",
      detail: "線の先をつなげて\n3のまわりを3本にします",
    },
    introducedRuleId: "path",
    targets: [
      { edge: 0, state: "line" },
      { edge: 12, state: "line" },
    ],
  },
  {
    message: {
      headline: "0のまわりには線を引けません",
      detail: "2回押すと、引かない印の×を付けておけます",
    },
    introducedRuleId: null,
    targets: [{ edge: 14, state: "cross" }],
  },
];

function isStepDone(
  { targets }: LoopPuzzleTutorialStep,
  edgeStates: LoopPuzzleEdgeStates,
): boolean {
  return targets.every(({ edge, state }) => edgeStates[edge] === state);
}

export function listLoopPuzzleTutorialCueEdges(
  { step }: LoopPuzzleTutorialSituation,
  { session }: LoopPuzzleTutorialBoardState,
): number[] {
  return (step?.targets ?? []).flatMap(({ edge, state }) =>
    session.puzzleState[edge] === state ? [] : [edge],
  );
}

export function getLoopPuzzleTutorialBoardStatus(
  { earnedRuleIds }: Pick<LoopPuzzleTutorialSituation, "earnedRuleIds">,
  { session }: LoopPuzzleTutorialBoardState,
): LoopPuzzleBoardStatus {
  const status = inspectLoopPuzzleBoard(
    loopPuzzleTutorialBoard,
    session.puzzleState,
  );
  return {
    ...status,
    branchingDots: earnedRuleIds.includes("path") ? status.branchingDots : [],
  };
}

export function getLoopPuzzleTutorialProgressRatio({
  session,
}: LoopPuzzleTutorialBoardState): number {
  const drawnCount = session.puzzleState.filter(
    (state, edge) => state === "line" && solution[edge] === "line",
  ).length;
  return drawnCount / LOOP_PUZZLE_TUTORIAL_PROGRESS_STEP_COUNT;
}

/** 答えに無い線があればそれを消す所、無ければまだ引いていない答えの線を示す。 */
export function findLoopPuzzleTutorialHint({
  session,
}: LoopPuzzleTutorialBoardState): LoopPuzzleTutorialHint | null {
  const { puzzleState } = session;
  const extraEdge = puzzleState.findIndex(
    (state, edge) => state === "line" && solution[edge] !== "line",
  );
  if (extraEdge !== -1) {
    return {
      edge: extraEdge,
      message: {
        headline: "ここには線を引きません",
        detail: "押して×に変えます",
      },
    };
  }
  const missingEdge = puzzleState.findIndex(
    (state, edge) => state !== "line" && solution[edge] === "line",
  );
  return missingEdge === -1
    ? null
    : {
        edge: missingEdge,
        message: {
          headline: "次はここに線を引けます",
          detail: "まわりの数字と、線の先のつながりから決まります",
        },
      };
}

function operateSession(
  session: LoopPuzzleSession,
  action: LoopPuzzleTutorialAction,
): LoopPuzzleSession {
  switch (action.type) {
    case "cycle":
      return cycleLoopPuzzleSessionEdge(
        session,
        action.edge,
        action.direction,
        session.startedAt,
      );
    case "begin-stroke":
      return beginLoopPuzzleSessionStroke(session, action.dot);
    case "move-stroke":
      return moveLoopPuzzleSessionStroke(
        session,
        action.dot,
        session.startedAt,
      );
    case "end-stroke":
      return endLoopPuzzleSessionStroke(session);
  }
}

function hasVisibleViolation(
  situation: LoopPuzzleTutorialSituation,
  state: LoopPuzzleTutorialBoardState,
): boolean {
  const { clueStates, branchingDots } = getLoopPuzzleTutorialBoardStatus(
    situation,
    state,
  );
  return clueStates.includes("over") || branchingDots.length > 0;
}

function performLoopPuzzleTutorialAction(
  situation: LoopPuzzleTutorialSituation,
  state: LoopPuzzleTutorialBoardState,
  action: LoopPuzzleTutorialAction,
): { state: LoopPuzzleTutorialBoardState; outcome: TutorialMoveOutcome } {
  const { step } = situation;
  const before = state.session.puzzleState;
  const session = operateSession(state.session, action);
  const touchesOffStepEdge = session.puzzleState.some(
    (edgeState, edge) =>
      edgeState !== before[edge] &&
      step !== null &&
      !step.targets.some((target) => target.edge === edge),
  );
  if (session === state.session || touchesOffStepEdge) {
    return { state, outcome: "ignored" };
  }

  const next = {
    session,
    operations: followLoopPuzzleOperations(
      state.operations,
      state.session,
      session,
    ),
  };
  if (session.status === "cleared") {
    return { state: next, outcome: "solved" };
  }
  if (hasVisibleViolation(situation, next)) {
    return { state: next, outcome: "violated" };
  }
  return {
    state: next,
    outcome:
      step !== null && isStepDone(step, session.puzzleState)
        ? "stepped"
        : "continued",
  };
}

function describeLoopPuzzleTutorialViolation(
  situation: LoopPuzzleTutorialSituation,
  state: LoopPuzzleTutorialBoardState,
): TutorialMessage {
  const { branchingDots } = getLoopPuzzleTutorialBoardStatus(situation, state);
  return branchingDots.length > 0
    ? {
        headline: "線が枝分かれしています",
        detail: "1つの点に集まる線を2本までにします",
      }
    : {
        headline: "数字より線が多くなっています",
        detail: "赤い数字のまわりの線を減らします",
      };
}

function createBoardState(
  edgeStates: LoopPuzzleEdgeStates,
): LoopPuzzleTutorialBoardState {
  return {
    session: {
      ...createLoopPuzzleSession({ board: loopPuzzleTutorialBoard }, 0),
      puzzleState: edgeStates,
    },
    operations: [],
  };
}

export const loopPuzzleTutorial: Tutorial<
  LoopPuzzleTutorialRuleId,
  LoopPuzzleTutorialStep,
  LoopPuzzleTutorialBoardState,
  LoopPuzzleTutorialAction
> = {
  intro: {
    purpose: "点をつないで1つの輪を作るパズルです",
    goalCaption: "数字を手がかりに、輪の形を見つけます",
  },
  rules: [
    { id: "clue", label: "数字は、まわりに引く線の本数" },
    { id: "path", label: "線は枝分かれも行き止まりもしない" },
    { id: "loop", label: "全部の線で1つの輪を作る" },
  ],
  steps,
  freePlay: {
    headline: "残りの線を引いて1つの輪にします",
    detail: "点から点へなぞると続けて引けます",
  },
  completion: {
    home: {
      headline: "1つの輪ができました",
      detail: "本番では盤面が広くなります",
    },
    play: {
      headline: "1つの輪ができました",
      detail: "同じ読み方で、プレイ中の盤面も進められます",
    },
  },
  start: () =>
    createBoardState(createEmptyLoopPuzzleEdgeStates(loopPuzzleTutorialBoard)),
  goal: () => createBoardState(solution),
  perform: performLoopPuzzleTutorialAction,
  describeViolation: describeLoopPuzzleTutorialViolation,
};
