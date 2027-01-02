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
      /** そのロープの端を押す。指すのは `hole`。 */
      | { task: "press-covered"; ropeId: number; hole: number }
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
  /** 空いた穴のほかで離した。`occupied` は、ほかの端がある穴で離したとき。 */
  | { type: "dropped"; fromHole: number; occupied: boolean }
  | { type: "no-end-selected" };

const start = parseRopeUntangleArrangement("12:04-1a-28-37-9b:");
const goal = parseRopeUntangleArrangement("12:04-23-56-79-ab:");

export const ropeUntangleTutorialBoard: RopeUntangleBoard = start.board;

/** 最初に動かして、次のロープの上に乗せるロープ。 */
const UPPER_ROPE_ID = 2;
/** 上に乗られて動かせなくなるロープ。 */
const LOWER_ROPE_ID = 3;

const steps: readonly RopeUntangleTutorialStep[] = [
  {
    message: {
      headline: "ロープの端を押したまま\n印の付いた空いた穴まで動かします",
      detail: "端を押してから空いた穴を押しても動かせます",
    },
    introducedRuleId: null,
    task: "move",
    move: { fromHole: 2, toHole: 5 },
  },
  {
    // 前の手順で動かしたロープが、次に押すロープの上に乗った所を見せながら伝える。
    message: {
      headline: "端を動かすと\nそのロープがいちばん上に乗ります",
      detail:
        "下になったロープの端を押すと\n上に乗っているロープが赤くなります",
    },
    introducedRuleId: "top",
    task: "press-covered",
    ropeId: LOWER_ROPE_ID,
    hole: 3,
  },
  {
    message: {
      headline: "上に何も乗っていないロープなら端を動かせます",
      detail: "赤くなったロープの端を動かして先にどけます",
    },
    introducedRuleId: "cover",
    task: "uncover",
    ropeId: UPPER_ROPE_ID,
    uncoveredRopeId: LOWER_ROPE_ID,
  },
  {
    message: {
      headline: "ほかのロープと重ならなくなると\nロープの色が変わります",
      detail:
        "印の付いたロープの端を\nほかのロープと重ならないように動かします",
    },
    introducedRuleId: null,
    task: "untangle",
    ropeId: LOWER_ROPE_ID,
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
      return { type: "dropped", fromHole, occupied: false };
    }
    if (toHole === fromHole) {
      return { type: "select", hole: null };
    }
    return findRopeAtHole(ropes, toHole) === null
      ? { type: "move", move: { fromHole, toHole }, carried: true }
      : { type: "dropped", fromHole, occupied: true };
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
    // 上に乗られた端なら、どれを押しても、一言のとおりに乗っているロープを赤くする。
    return reading.type === "blocked"
      ? {
          state: { ...createBoardState(state.ropes), reaction: reading },
          outcome:
            findRopeAtHole(state.ropes, reading.hole)?.id === step.ropeId
              ? "stepped"
              : "continued",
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
    case "dropped":
      return deviate(
        isOtherRope(reading.fromHole) ? "other-rope" : "not-empty-hole",
        reading.occupied ? { type: "refused" } : null,
      );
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

const askedRopeMessage = "先に印の付いたロープの端を動かします";

function describeRopeUntangleTutorialDeviation(
  { step }: RopeUntangleTutorialSituation,
  { deviation }: RopeUntangleTutorialBoardState,
): TutorialMessage {
  switch (deviation) {
    case "covered":
      return {
        headline: "今押したロープの上には\nほかのロープが乗っています",
        detail:
          step === null
            ? "赤くなったロープの端を動かして先にどけます"
            : askedRopeMessage,
      };
    case "other-rope":
      return { headline: askedRopeMessage, detail: null };
    case "still-covering":
      return {
        headline: "このロープはまだ\nさっき押したロープの上に乗っています",
        detail: "端をほかの空いた穴へ動かします",
      };
    case "still-crossing":
      return {
        headline: "動かしたロープが\nほかのロープの上に乗りました",
        detail: "ほかのロープと重ならないように\n別の空いた穴へ端を動かします",
      };
    case "not-empty-hole":
      return {
        headline: "空いた穴の上で離すと\nロープの端をその穴へ動かせます",
        detail: null,
      };
    case "no-end-selected":
      return {
        headline: "先にロープの端を押して選びます",
        detail: "次に空いた穴を押すと端が動きます",
      };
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
  detail: "いったんほかのロープに重ねて\n空いた穴を作ってもほどけます",
};

const pinnedEndGuide = "四角い板で留めた端のことは\n「遊び方」で確かめられます";

export const ropeUntangleTutorial: Tutorial<
  RopeUntangleTutorialRuleId,
  RopeUntangleTutorialStep,
  RopeUntangleTutorialBoardState,
  RopeUntangleTutorialAction
> = {
  intro: {
    purpose:
      "ロープの端を空いた穴へ動かして\n絡まったロープを全部ほどくパズルです",
    goalCaption: "ロープの重なりを全部なくすと完成です",
  },
  rules: [
    { id: "top", label: "端を動かすとそのロープがいちばん上に乗ります" },
    { id: "cover", label: "上に何も乗っていないロープなら端を動かせます" },
  ],
  steps,
  freePlay,
  completion: {
    home: {
      headline: "完成です\n本番のロープも同じようにほどきます",
      detail: pinnedEndGuide,
    },
    play: {
      headline: "完成です\nプレイ中のロープも同じようにほどきます",
      detail: pinnedEndGuide,
    },
  },
  start: () => createBoardState(start.ropes),
  goal: () => createBoardState(goal.ropes),
  perform: performRopeUntangleTutorialAction,
  describeViolation: describeRopeUntangleTutorialDeviation,
};
