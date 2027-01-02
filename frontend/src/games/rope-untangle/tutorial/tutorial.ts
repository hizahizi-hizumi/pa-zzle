import {
  findRopeAtHole,
  listEmptyHoles,
  type RopeUntangleBoard,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { interpretHolePress } from "@/games/rope-untangle/puzzle/hole-press";
import {
  doRopesCross,
  isRopeUntangleCleared,
  listCoveringRopeIds,
  listNewlyUntangledRopeIds,
  listUntangledRopeIds,
  type RopeUntangleEndBlock,
} from "@/games/rope-untangle/puzzle/rules";
import { moveRopeEnd } from "@/games/rope-untangle/puzzle/transitions";
import type {
  Tutorial,
  TutorialMessage,
  TutorialMoveOutcome,
  TutorialSituation,
  TutorialStep,
} from "@/games/tutorial";

export type RopeUntangleTutorialRuleId = "cover" | "top";

export type RopeUntangleTutorialAction =
  | { type: "press"; hole: number }
  | { type: "drop"; fromHole: number; toHole: number | null }
  | { type: "release" };

export type RopeUntangleTutorialMove = { fromHole: number; toHole: number };

export type RopeUntangleTutorialStep =
  TutorialStep<RopeUntangleTutorialRuleId> &
    (
      | { task: "move"; move: RopeUntangleTutorialMove }
      | { task: "press-covered"; hole: number }
      /** そのロープを動かして、`uncoveredRopeId` のロープの上から、乗っているロープを無くす。 */
      | { task: "uncover"; ropeId: number; uncoveredRopeId: number }
      /** そのロープを動かして、どのロープとも重ならなくする。 */
      | { task: "untangle"; ropeId: number }
    );

/** どの端をどの穴へ動かすかを、遊ぶ人が決める手順。 */
type ChoosingStep = Extract<
  RopeUntangleTutorialStep,
  { task: "uncover" | "untangle" }
>;

/** 操作への、本番と同じ盤と音の反応。 */
export type RopeUntangleTutorialReaction =
  | {
      type: "moved";
      toHole: number;
      carried: boolean;
      untangled: boolean;
    }
  | { type: "blocked"; hole: number; block: RopeUntangleEndBlock }
  | { type: "refused" };

/** 進まなかった手の、一言で返すわけ。 */
type Deviation =
  | "covered"
  | "other-rope"
  | "still-covering"
  | "still-crossing"
  | "not-empty-hole"
  | "no-end-selected";

export type RopeUntangleTutorialBoardState = {
  ropes: RopeUntangleRopes;
  selectedHole: number | null;
  reaction: RopeUntangleTutorialReaction | null;
  deviation: Deviation | null;
};

export type RopeUntangleTutorialSituation = TutorialSituation<
  RopeUntangleTutorialRuleId,
  RopeUntangleTutorialStep
>;

type Performance = {
  state: RopeUntangleTutorialBoardState;
  outcome: TutorialMoveOutcome;
};

type Reading =
  | { type: "select"; hole: number | null }
  | { type: "move"; move: RopeUntangleTutorialMove; carried: boolean }
  | { type: "blocked"; hole: number; block: RopeUntangleEndBlock }
  | { type: "refused" }
  | { type: "dropped-outside" }
  | { type: "no-end-selected" };

const start = parseRopeUntangleArrangement("12:8a-29-04-1b-36:");
const goal = parseRopeUntangleArrangement("12:8a-34-56-0b-12:");

export const ropeUntangleTutorialBoard: RopeUntangleBoard = start.board;

const steps: readonly RopeUntangleTutorialStep[] = [
  {
    message: {
      headline: "ロープの端を押したまま\n空いた穴まで運びます",
      detail: "端を押してから空いた穴を押しても動かせます",
    },
    introducedRuleId: null,
    task: "move",
    move: { fromHole: 3, toHole: 5 },
  },
  {
    message: {
      headline:
        "上にロープが乗っている端を押すと\n乗っているロープが赤くなります",
      detail: null,
    },
    introducedRuleId: "cover",
    task: "press-covered",
    hole: 4,
  },
  {
    message: {
      headline: "上に何も乗っていないロープなら端を動かせます",
      detail: "赤くなったロープを先にどけます",
    },
    introducedRuleId: null,
    task: "uncover",
    ropeId: 3,
    uncoveredRopeId: 2,
  },
  {
    message: {
      headline: "端を動かしたロープは\nいちばん上に乗ります",
      detail: "印の付いたロープの端を\nほかのロープと重ならない穴へ動かします",
    },
    introducedRuleId: "top",
    task: "untangle",
    ropeId: 2,
  },
];

function createBoardState(
  ropes: RopeUntangleRopes,
): RopeUntangleTutorialBoardState {
  return { ropes, selectedHole: null, reaction: null, deviation: null };
}

function readAction(
  { ropes, selectedHole }: RopeUntangleTutorialBoardState,
  action: RopeUntangleTutorialAction,
): Reading {
  if (action.type === "release") {
    return { type: "select", hole: null };
  }
  if (action.type === "drop") {
    const { fromHole, toHole } = action;
    if (toHole === null) {
      return { type: "dropped-outside" };
    }
    if (toHole === fromHole) {
      return { type: "select", hole: null };
    }
    return findRopeAtHole(ropes, toHole) === null
      ? { type: "move", move: { fromHole, toHole }, carried: true }
      : { type: "refused" };
  }
  const { hole } = action;
  const press = interpretHolePress(
    ropeUntangleTutorialBoard,
    ropes,
    selectedHole,
    hole,
  );
  switch (press.type) {
    case "ignored":
      return { type: "no-end-selected" };
    case "selected":
      return { type: "select", hole };
    case "deselected":
      return { type: "select", hole: null };
    case "blocked":
      return { type: "blocked", hole, block: press.block };
    case "move-requested":
      return {
        type: "move",
        move: { fromHole: press.fromHole, toHole: hole },
        carried: false,
      };
  }
}

/** 動かせない手なら `null`。 */
function applyMove(
  { ropes }: RopeUntangleTutorialBoardState,
  { fromHole, toHole }: RopeUntangleTutorialMove,
  carried: boolean,
): RopeUntangleTutorialBoardState | null {
  const moved = moveRopeEnd(ropeUntangleTutorialBoard, ropes, fromHole, toHole);
  return moved === null
    ? null
    : {
        ...createBoardState(moved),
        reaction: {
          type: "moved",
          toHole,
          carried,
          untangled: listNewlyUntangledRopeIds(ropes, moved).length > 0,
        },
      };
}

/** 印の所の操作だけを受ける手順。 */
function performGuidedStep(
  step: Exclude<RopeUntangleTutorialStep, ChoosingStep>,
  state: RopeUntangleTutorialBoardState,
  reading: Reading,
): Performance {
  const ignored: Performance = { state, outcome: "ignored" };
  if (step.task === "press-covered") {
    return reading.type === "blocked" && reading.hole === step.hole
      ? {
          state: { ...createBoardState(state.ropes), reaction: reading },
          outcome: "stepped",
        }
      : ignored;
  }
  const { fromHole, toHole } = step.move;
  if (reading.type === "select") {
    const { hole } = reading;
    return hole !== state.selectedHole && (hole === null || hole === fromHole)
      ? {
          state: { ...createBoardState(state.ropes), selectedHole: hole },
          outcome: "continued",
        }
      : ignored;
  }
  const moved =
    reading.type === "move" &&
    reading.move.fromHole === fromHole &&
    reading.move.toHole === toHole
      ? applyMove(state, step.move, reading.carried)
      : null;
  return moved === null ? ignored : { state: moved, outcome: "stepped" };
}

function isStepAchieved(step: ChoosingStep, ropes: RopeUntangleRopes): boolean {
  switch (step.task) {
    case "uncover": {
      const uncovered = ropes.find(({ id }) => id === step.uncoveredRopeId);
      return (
        uncovered !== undefined &&
        listCoveringRopeIds(ropes, uncovered).length === 0
      );
    }
    case "untangle":
      return listUntangledRopeIds(ropes).includes(step.ropeId);
  }
}

/** 手順が頼んだロープのほかは動かさせない。`step` が `null` なら、どのロープも動かせる。 */
function performChoice(
  step: ChoosingStep | null,
  state: RopeUntangleTutorialBoardState,
  reading: Reading,
): Performance {
  const settled = createBoardState(state.ropes);
  function deviate(
    deviation: Deviation,
    reaction: RopeUntangleTutorialReaction | null = null,
  ): Performance {
    return { state: { ...settled, deviation, reaction }, outcome: "violated" };
  }
  function isOtherRope(hole: number): boolean {
    return (
      step !== null && findRopeAtHole(state.ropes, hole)?.id !== step.ropeId
    );
  }
  switch (reading.type) {
    case "select":
      return reading.hole !== null && isOtherRope(reading.hole)
        ? deviate("other-rope")
        : {
            state: { ...settled, selectedHole: reading.hole },
            outcome: "continued",
          };
    case "blocked":
      return deviate("covered", reading);
    case "refused":
      return deviate("not-empty-hole", reading);
    case "dropped-outside":
      return deviate("not-empty-hole");
    case "no-end-selected":
      return deviate("no-end-selected");
    case "move": {
      if (isOtherRope(reading.move.fromHole)) {
        return deviate("other-rope");
      }
      const moved = applyMove(state, reading.move, reading.carried);
      if (moved === null) {
        return { state, outcome: "ignored" };
      }
      if (step === null) {
        return {
          state: moved,
          outcome: isRopeUntangleCleared(moved.ropes) ? "solved" : "continued",
        };
      }
      return isStepAchieved(step, moved.ropes)
        ? { state: moved, outcome: "stepped" }
        : {
            state: {
              ...moved,
              deviation:
                step.task === "uncover" ? "still-covering" : "still-crossing",
            },
            outcome: "violated",
          };
    }
  }
}

function performRopeUntangleTutorialAction(
  { step }: RopeUntangleTutorialSituation,
  state: RopeUntangleTutorialBoardState,
  action: RopeUntangleTutorialAction,
): Performance {
  const reading = readAction(state, action);
  return step?.task === "move" || step?.task === "press-covered"
    ? performGuidedStep(step, state, reading)
    : performChoice(step, state, reading);
}

const askedRopeMessage = "今は印の付いたロープの端を動かします";

function describeRopeUntangleTutorialDeviation(
  { step }: RopeUntangleTutorialSituation,
  { deviation }: RopeUntangleTutorialBoardState,
): TutorialMessage {
  switch (deviation) {
    case "covered":
      return {
        headline: "この端のロープの上には\nほかのロープが乗っています",
        detail:
          step === null ? "赤くなったロープを先にどけます" : askedRopeMessage,
      };
    case "other-rope":
      return { headline: askedRopeMessage, detail: null };
    case "still-covering":
      return {
        headline: "動かしたロープが\nまだ上に乗っています",
        detail: "ほかの空いた穴へ動かします",
      };
    case "still-crossing":
      return {
        headline: "動かしたロープが\nほかのロープの上に乗りました",
        detail: "どのロープとも重ならない穴へ動かします",
      };
    case "not-empty-hole":
      return { headline: "空いた穴まで運ぶと動かせます", detail: null };
    case "no-end-selected":
      return { headline: "先にロープの端を押します", detail: null };
    case null:
      return step?.message ?? freePlay;
  }
}

function listMoves(
  state: RopeUntangleTutorialBoardState,
): (RopeUntangleTutorialMove & { next: RopeUntangleTutorialBoardState })[] {
  const emptyHoles = listEmptyHoles(ropeUntangleTutorialBoard, state.ropes);
  return state.ropes
    .flatMap(({ holes }) => holes)
    .flatMap((fromHole) =>
      emptyHoles.flatMap((toHole) => {
        const next = applyMove(state, { fromHole, toHole }, false);
        return next === null ? [] : [{ fromHole, toHole, next }];
      }),
    );
}

/** 遊ぶ人に手を決めさせる手順で、印を付ける端。 */
export function listRopeUntangleTutorialCandidateHoles(
  { step }: RopeUntangleTutorialSituation,
  { ropes, selectedHole, deviation }: RopeUntangleTutorialBoardState,
): readonly number[] {
  if (
    (step?.task !== "uncover" && step?.task !== "untangle") ||
    selectedHole !== null ||
    // 赤くなったロープは、遊ぶ人に見つけさせる。
    (step.task === "uncover" && deviation === null)
  ) {
    return [];
  }
  return ropes.find(({ id }) => id === step.ropeId)?.holes ?? [];
}

/** 遊ぶ人に手を決めさせる手順で、手が止まったときに指す穴。 */
export function findRopeUntangleTutorialStuckHole(
  { step }: RopeUntangleTutorialSituation,
  state: RopeUntangleTutorialBoardState,
): number | null {
  if (step?.task !== "uncover" && step?.task !== "untangle") {
    return null;
  }
  const { selectedHole } = state;
  const move = listMoves(state).find(
    ({ fromHole, next }) =>
      (selectedHole === null || fromHole === selectedHole) &&
      findRopeAtHole(state.ropes, fromHole)?.id === step.ropeId &&
      isStepAchieved(step, next.ropes),
  );
  if (move === undefined) {
    return null;
  }
  return selectedHole === null ? move.fromHole : move.toHole;
}

/** 重なりを無くすのに、少なくとも動かすロープの本数。どの重なりも、片方のロープは動かさないと無くならない。 */
function countRopesToMove(ropes: RopeUntangleRopes): number {
  const crossing = ropes.flatMap((rope, index) =>
    ropes
      .slice(index + 1)
      .filter((upper) => doRopesCross(rope, upper))
      .map((upper) => [rope.id, upper.id] as const),
  );
  function countCover(pairs: readonly (readonly [number, number])[]): number {
    const [first] = pairs;
    return first === undefined
      ? 0
      : 1 +
          Math.min(
            ...first.map((ropeId) =>
              countCover(pairs.filter((pair) => !pair.includes(ropeId))),
            ),
          );
  }
  return countCover(crossing);
}

type HintRoute = {
  state: RopeUntangleTutorialBoardState;
  moveCount: number;
  first: RopeUntangleTutorialMove | null;
};

/** 手を離した後の盤で、最短の手数で全部ほどく道の最初の手。 */
export function findRopeUntangleTutorialHint(
  state: RopeUntangleTutorialBoardState,
): RopeUntangleTutorialMove | null {
  const visitedKeys = new Set<string>();
  // 見込みの手数ごとに分けて、少ないほうから調べる（A*）。
  const routesByCost: HintRoute[][] = [];
  function add(route: HintRoute): void {
    const cost = route.moveCount + countRopesToMove(route.state.ropes);
    routesByCost[cost] ??= [];
    routesByCost[cost].push(route);
  }
  add({ state, moveCount: 0, first: null });
  for (let cost = 0; cost < routesByCost.length; cost += 1) {
    const routes = routesByCost[cost] ?? [];
    for (let route = routes.pop(); route !== undefined; route = routes.pop()) {
      const { ropes } = route.state;
      const key = `${route.moveCount}:${JSON.stringify(ropes)}`;
      if (visitedKeys.has(key)) {
        continue;
      }
      visitedKeys.add(key);
      if (isRopeUntangleCleared(ropes)) {
        return route.first;
      }
      for (const { next, ...move } of listMoves(route.state)) {
        add({
          state: next,
          moveCount: route.moveCount + 1,
          first: route.first ?? move,
        });
      }
    }
  }
  return null;
}

export const ROPE_UNTANGLE_TUTORIAL_PROGRESS_STEP_COUNT = steps.length + 1;

export const ropeUntangleTutorialHintMessage: TutorialMessage = {
  headline: "この端をここへ動かします",
  detail: null,
};

const freePlay: TutorialMessage = {
  headline: "残りのロープもほどきます",
  detail: "どのロープも重ならなければ完成です",
};

const pinnedEndGuide = "四角い板で留めた端が出たら\n「遊び方」で確かめられます";

export const ropeUntangleTutorial: Tutorial<
  RopeUntangleTutorialRuleId,
  RopeUntangleTutorialStep,
  RopeUntangleTutorialBoardState,
  RopeUntangleTutorialAction
> = {
  intro: {
    purpose:
      "ロープの端を空いた穴へ動かして\n絡まったロープを全部ほどくパズルです",
    goalCaption: "どのロープも重ならなければ完成です",
  },
  rules: [
    { id: "cover", label: "上に何も乗っていないロープなら端を動かせます" },
    { id: "top", label: "端を動かしたロープはいちばん上に乗ります" },
  ],
  steps,
  freePlay,
  completion: {
    home: {
      headline: "完成です\n本番も同じようにほどきます",
      detail: pinnedEndGuide,
    },
    play: {
      headline: "完成です\nプレイ中の盤面も同じようにほどきます",
      detail: pinnedEndGuide,
    },
  },
  start: () => createBoardState(start.ropes),
  goal: () => createBoardState(goal.ropes),
  perform: performRopeUntangleTutorialAction,
  describeViolation: describeRopeUntangleTutorialDeviation,
};
