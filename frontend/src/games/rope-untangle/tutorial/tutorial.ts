import {
  listEmptyHoles,
  type RopeUntangleBoard,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { interpretHolePress } from "@/games/rope-untangle/puzzle/hole-press";
import {
  countRopeCrossings,
  isRopeUntangleCleared,
} from "@/games/rope-untangle/puzzle/rules";
import { moveRopeEnd } from "@/games/rope-untangle/puzzle/transitions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type RopeUntangleTutorialRuleId = "cover" | "move";

export type RopeUntangleTutorialAction =
  | { type: "press"; hole: number }
  | { type: "drop"; fromHole: number; toHole: number | null }
  | { type: "release" };

export type RopeUntangleTutorialMove = { fromHole: number; toHole: number };

export type RopeUntangleTutorialStep =
  TutorialStep<RopeUntangleTutorialRuleId> &
    (
      | { task: "press-covered"; hole: number }
      | { task: "move"; move: RopeUntangleTutorialMove }
    );

export type RopeUntangleTutorialBoardState = {
  ropes: RopeUntangleRopes;
  selectedHole: number | null;
};

export type RopeUntangleTutorialSituation = TutorialSituation<
  RopeUntangleTutorialRuleId,
  RopeUntangleTutorialStep
>;

type Performance = {
  state: RopeUntangleTutorialBoardState;
  outcome: TutorialMoveOutcome;
};

const start = parseRopeUntangleArrangement("10:15-02-37-69:");
const goal = parseRopeUntangleArrangement("10:15-34-67-89:");

export const ropeUntangleTutorialBoard: RopeUntangleBoard = start.board;

const steps: readonly RopeUntangleTutorialStep[] = [
  {
    message: {
      headline: "上にロープが乗っていると動かせません",
      detail: "このロープの端を押すと\n乗っているロープが赤くなります",
    },
    introducedRuleId: "cover",
    task: "press-covered",
    hole: 3,
  },
  {
    message: {
      headline: "赤くなったロープを先にどけます",
      detail: "端を空いた穴へ運びます",
    },
    introducedRuleId: "move",
    task: "move",
    move: { fromHole: 6, toHole: 8 },
  },
  {
    message: {
      headline: "下のロープを動かせるようになりました",
      detail: "どのロープとも重ならない穴へ運びます",
    },
    introducedRuleId: null,
    task: "move",
    move: { fromHole: 3, toHole: 6 },
  },
];

function applyMove(
  state: RopeUntangleTutorialBoardState,
  { fromHole, toHole }: RopeUntangleTutorialMove,
): RopeUntangleTutorialBoardState | null {
  const ropes = moveRopeEnd(
    ropeUntangleTutorialBoard,
    state.ropes,
    fromHole,
    toHole,
  );
  return ropes === null ? null : { ropes, selectedHole: null };
}

/** 押した穴か離した穴から、選びか手へ読み替える。何も変わらなければ `null`。 */
function readAction(
  { ropes, selectedHole }: RopeUntangleTutorialBoardState,
  action: RopeUntangleTutorialAction,
): RopeUntangleTutorialMove | { selectedHole: number | null } | null {
  if (action.type === "release") {
    return { selectedHole: null };
  }
  if (action.type === "drop") {
    return action.toHole === null
      ? { selectedHole: null }
      : { fromHole: action.fromHole, toHole: action.toHole };
  }
  const press = interpretHolePress(
    ropeUntangleTutorialBoard,
    ropes,
    selectedHole,
    action.hole,
  );
  switch (press.type) {
    case "ignored":
      return null;
    case "blocked":
      return selectedHole === null ? null : { selectedHole: null };
    case "selected":
      return { selectedHole: action.hole };
    case "deselected":
      return { selectedHole: null };
    case "move-requested":
      return { fromHole: press.fromHole, toHole: action.hole };
  }
}

function performStep(
  step: RopeUntangleTutorialStep,
  state: RopeUntangleTutorialBoardState,
  action: RopeUntangleTutorialAction,
): Performance {
  const ignored: Performance = { state, outcome: "ignored" };
  if (step.task === "press-covered") {
    return action.type === "press" && action.hole === step.hole
      ? { state, outcome: "stepped" }
      : ignored;
  }
  const reading = readAction(state, action);
  if (reading === null) {
    return ignored;
  }
  if ("selectedHole" in reading) {
    return reading.selectedHole === null ||
      reading.selectedHole === step.move.fromHole
      ? { state: { ...state, ...reading }, outcome: "continued" }
      : ignored;
  }
  const moved =
    reading.fromHole === step.move.fromHole &&
    reading.toHole === step.move.toHole
      ? applyMove(state, reading)
      : null;
  return moved === null ? ignored : { state: moved, outcome: "stepped" };
}

function performRopeUntangleTutorialAction(
  { step }: RopeUntangleTutorialSituation,
  state: RopeUntangleTutorialBoardState,
  action: RopeUntangleTutorialAction,
): Performance {
  if (step !== null) {
    return performStep(step, state, action);
  }
  const reading = readAction(state, action);
  if (reading === null) {
    return { state, outcome: "ignored" };
  }
  if ("selectedHole" in reading) {
    return { state: { ...state, ...reading }, outcome: "continued" };
  }
  const moved = applyMove(state, reading);
  if (moved === null) {
    return { state: { ...state, selectedHole: null }, outcome: "continued" };
  }
  return {
    state: moved,
    outcome: isRopeUntangleCleared(moved.ropes) ? "solved" : "continued",
  };
}

function listMoves({
  ropes,
}: RopeUntangleTutorialBoardState): (RopeUntangleTutorialMove & {
  next: RopeUntangleTutorialBoardState;
})[] {
  const emptyHoles = listEmptyHoles(ropeUntangleTutorialBoard, ropes);
  return ropes
    .flatMap(({ holes }) => holes)
    .flatMap((fromHole) =>
      emptyHoles.flatMap((toHole) => {
        const next = applyMove(
          { ropes, selectedHole: null },
          { fromHole, toHole },
        );
        return next === null ? [] : [{ fromHole, toHole, next }];
      }),
    );
}

const HINT_MAXIMUM_DEPTH = 3;

/** 手を離した後の盤で、重なりをいちばん早く減らせる道の最初の手。 */
export function findRopeUntangleTutorialHint(
  state: RopeUntangleTutorialBoardState,
): RopeUntangleTutorialMove | null {
  const crossingCount = countRopeCrossings(state.ropes);
  let frontier = listMoves(state).map(({ next, ...first }) => ({
    next,
    first,
  }));
  for (let depth = 1; depth <= HINT_MAXIMUM_DEPTH; depth += 1) {
    const found = frontier.find(
      ({ next }) => countRopeCrossings(next.ropes) < crossingCount,
    );
    if (found !== undefined) {
      return found.first;
    }
    frontier = frontier.flatMap(({ next, first }) =>
      listMoves(next).map((move) => ({ next: move.next, first })),
    );
  }
  return null;
}

export const ROPE_UNTANGLE_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

export const ropeUntangleTutorialHintMessage: TutorialMessage = {
  headline: "この端をここへ運びます",
  detail: null,
};

const freePlay: TutorialMessage = {
  headline: "残りのロープもほどきます",
  detail: "どのロープも重ならなければ完成です",
};

export const ropeUntangleTutorial: Tutorial<
  RopeUntangleTutorialRuleId,
  RopeUntangleTutorialStep,
  RopeUntangleTutorialBoardState,
  RopeUntangleTutorialAction
> = {
  intro: {
    purpose: "絡まったロープを\n全部ほどくパズルです",
    goalCaption: "どのロープも重ならなければ完成です",
  },
  rules: [
    { id: "cover", label: "上にロープが乗っていると動かせません" },
    { id: "move", label: "端を空いた穴へ運ぶと動かせます" },
  ],
  steps,
  freePlay,
  completion: {
    home: {
      headline: "全部ほどけて完成です",
      detail: "本番ではロープがもっと増えます",
    },
    play: {
      headline: "全部ほどけて完成です",
      detail: "プレイ中の盤面も同じようにほどきます",
    },
  },
  start: () => ({ ropes: start.ropes, selectedHole: null }),
  goal: () => ({ ropes: goal.ropes, selectedHole: null }),
  perform: performRopeUntangleTutorialAction,
  // 動かせない端を押したことは盤が赤で知らせ、違反として扱わないので、違反の一言は無い。
  describeViolation: () => freePlay,
};
