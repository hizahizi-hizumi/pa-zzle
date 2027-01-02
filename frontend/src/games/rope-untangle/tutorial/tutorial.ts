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
      /** そのロープの端を押す。どのロープかは、遊ぶ人が見つける。手が止まったら `hole` を指す。 */
      | { task: "press-covered"; ropeId: number; hole: number }
      /** そのロープを動かして、`uncoveredRopeId` のロープの上から、乗っているロープを無くす。 */
      | { task: "uncover"; ropeId: number; uncoveredRopeId: number }
      /** そのロープを動かして、どのロープとも重ならなくする。 */
      | { task: "untangle"; ropeId: number }
    );

/** 指した端を、指した穴へ動かす手順。 */
type GuidedStep = Extract<RopeUntangleTutorialStep, { task: "move" }>;

type PressingStep = Extract<
  RopeUntangleTutorialStep,
  { task: "press-covered" }
>;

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
  | "uncovered"
  | "other-hole"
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

const start = parseRopeUntangleArrangement("12:68-7a-19-02-3b:");
const goal = parseRopeUntangleArrangement("12:68-9a-01-23-45:");

export const ropeUntangleTutorialBoard: RopeUntangleBoard = start.board;

/** 最初に動かして、次のロープの上に乗せるロープ。 */
const UPPER_ROPE_ID = 3;
/** 上に乗られて動かせなくなるロープ。 */
const LOWER_ROPE_ID = 4;

const steps: readonly RopeUntangleTutorialStep[] = [
  {
    message: {
      headline: "ロープの端を押したまま動かして\n印の付いた穴の上で離します",
      detail: "端を動かすとそのロープがいちばん上に乗ります",
    },
    introducedRuleId: "top",
    task: "move",
    move: { fromHole: 0, toHole: 4 },
  },
  {
    message: {
      headline: "上に何も乗っていないロープなら端を動かせます",
      detail:
        "動かしたロープの下になったロープの端を押して\n上に乗っているロープを確かめます",
    },
    introducedRuleId: "cover",
    task: "press-covered",
    ropeId: LOWER_ROPE_ID,
    hole: 11,
  },
  {
    message: {
      headline:
        "赤くなったロープの端を先に動かして\n下のロープの上からどけます",
      detail: null,
    },
    introducedRuleId: null,
    task: "uncover",
    ropeId: UPPER_ROPE_ID,
    uncoveredRopeId: LOWER_ROPE_ID,
  },
  {
    message: {
      headline:
        "印の付いたロープの端を動かして\nほかのロープとの重なりをなくします",
      detail: "重なりがなくなったロープは色が変わります",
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

function deviate(
  { ropes }: RopeUntangleTutorialBoardState,
  deviation: Deviation,
  reaction: RopeUntangleTutorialReaction | null = null,
): Performance {
  return {
    state: { ...createBoardState(ropes), deviation, reaction },
    outcome: "violated",
  };
}

/** 印の所のほかの操作は、印を見直させるだけにする。ほかの空いた穴にも輪が付くので、そこへ動かしたときだけわけを返す。 */
function performGuidedStep(
  { move: { fromHole, toHole } }: GuidedStep,
  state: RopeUntangleTutorialBoardState,
  reading: Reading,
): Performance {
  const ignored: Performance = { state, outcome: "ignored" };
  if (reading.type === "select") {
    const { hole } = reading;
    return hole !== state.selectedHole && (hole === null || hole === fromHole)
      ? {
          state: { ...createBoardState(state.ropes), selectedHole: hole },
          outcome: "continued",
        }
      : ignored;
  }
  if (reading.type !== "move" || reading.move.fromHole !== fromHole) {
    return ignored;
  }
  if (reading.move.toHole !== toHole) {
    return deviate(state, "other-hole");
  }
  const moved = applyMove(state, reading.move, reading.carried);
  return moved === null ? ignored : { state: moved, outcome: "stepped" };
}

function performPressingStep(
  { ropeId }: PressingStep,
  state: RopeUntangleTutorialBoardState,
  reading: Reading,
): Performance {
  switch (reading.type) {
    case "blocked":
      return findRopeAtHole(state.ropes, reading.hole)?.id === ropeId
        ? {
            state: { ...createBoardState(state.ropes), reaction: reading },
            outcome: "stepped",
          }
        : deviate(state, "covered", reading);
    case "no-end-selected":
      return deviate(state, "no-end-selected");
    case "select":
      return reading.hole === null
        ? { state: createBoardState(state.ropes), outcome: "continued" }
        : deviate(state, "uncovered");
    case "dropped":
    case "move":
      return deviate(state, "uncovered");
  }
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

/** 端を選ぶか、選ぶのをやめる。 */
function selectEnd(
  step: ChoosingStep | null,
  state: RopeUntangleTutorialBoardState,
  selectedHole: number | null,
): Performance {
  if (step?.task !== "uncover") {
    return {
      state: { ...createBoardState(state.ropes), selectedHole },
      outcome: "continued",
    };
  }
  // 手順の一言は赤いロープを、外れた手への一言は印を指すので、選んでもやめても、指す物を盤に残す。
  const { deviation } = state;
  return {
    state: {
      ...state,
      selectedHole,
      ...(deviation === "covered" && {
        deviation: "other-rope",
        reaction: null,
      }),
    },
    outcome: deviation === null ? "continued" : "violated",
  };
}

/** 手順が頼んだロープのほかは動かさせない。`step` が `null` なら、どのロープも動かせる。 */
function performChoice(
  step: ChoosingStep | null,
  state: RopeUntangleTutorialBoardState,
  reading: Reading,
): Performance {
  function isOtherRope(hole: number): boolean {
    return (
      step !== null && findRopeAtHole(state.ropes, hole)?.id !== step.ropeId
    );
  }
  switch (reading.type) {
    case "select":
      return reading.hole !== null && isOtherRope(reading.hole)
        ? deviate(state, "other-rope")
        : selectEnd(step, state, reading.hole);
    case "blocked":
      return deviate(state, "covered", reading);
    case "dropped":
      return deviate(
        state,
        isOtherRope(reading.fromHole) ? "other-rope" : "not-empty-hole",
        reading.occupied ? { type: "refused" } : null,
      );
    case "no-end-selected":
      return deviate(state, "no-end-selected");
    case "move": {
      if (isOtherRope(reading.move.fromHole)) {
        return deviate(state, "other-rope");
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
  switch (step?.task) {
    case "move":
      return performGuidedStep(step, state, reading);
    case "press-covered":
      return performPressingStep(step, state, reading);
    default:
      return performChoice(step ?? null, state, reading);
  }
}

const askedRopeMessage = "印の付いたロープの端を先に動かします";
const askedPressMessage =
  "動かしたロープの下になった\n印の付いたロープの端を押します";

function describeRopeUntangleTutorialDeviation(
  { step }: RopeUntangleTutorialSituation,
  { deviation }: RopeUntangleTutorialBoardState,
): TutorialMessage {
  switch (deviation) {
    case "covered":
      return {
        headline: "今押したロープの上に\n赤くなったロープが乗っています",
        detail:
          step === null
            ? "赤くなったロープの端を先に動かして\n押したロープの上からどけます"
            : step.task === "press-covered"
              ? askedPressMessage
              : askedRopeMessage,
      };
    case "uncovered":
      return {
        headline: "このロープの上には\n何も乗っていません",
        detail: askedPressMessage,
      };
    case "other-hole":
      return {
        headline: "ここでは印の付いた穴へ動かします",
        detail: "ほかの空いた穴も使う手順は\nこの後に出てきます",
      };
    case "other-rope":
      return { headline: askedRopeMessage, detail: null };
    case "still-covering":
      return {
        headline: "このロープはまだ\n下のロープの上に乗っています",
        detail: "下のロープと重ならないように\n別の空いた穴へ端を動かします",
      };
    case "still-crossing":
      return {
        headline: "動かしたロープが\nほかのロープの上に乗りました",
        detail: "ほかのロープと重ならないように\n別の空いた穴へ端を動かします",
      };
    case "not-empty-hole":
      return {
        headline: "ロープの端を押したまま動かして\n空いた穴の上で離します",
        detail: null,
      };
    case "no-end-selected":
      return step?.task === "press-covered"
        ? { headline: askedPressMessage, detail: null }
        : {
            headline: "先にロープの端を押して選びます",
            detail: "続けて空いた穴を押すと\n選んだ端がその穴へ動きます",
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
    step === null ||
    step.task === "move" ||
    selectedHole !== null ||
    // 下になったロープと赤くなったロープは、外れた手を打つまで、遊ぶ人に見つけさせる。
    (step.task !== "untangle" && deviation === null)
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
  if (step?.task === "press-covered") {
    return step.hole;
  }
  if (step?.task !== "uncover" && step?.task !== "untangle") {
    return null;
  }
  const { selectedHole } = state;
  const moves = listMoves(state).filter(
    ({ fromHole, next }) =>
      findRopeAtHole(state.ropes, fromHole)?.id === step.ropeId &&
      isStepAchieved(step, next.ropes),
  );
  const selectedMove = moves.find(({ fromHole }) => fromHole === selectedHole);
  // 選んだ端からは手順を終えられなければ、終えられる端を指す。押せば選び替わる。
  return selectedMove?.toHole ?? moves[0]?.fromHole ?? null;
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
  detail: "重ならない穴が無いときは\nいったんほかのロープに重ねて穴を空けます",
};

const pinnedEndGuide =
  "レベル4から四角い板で留めた端が出ます\nその端のルールは「遊び方」で見られます";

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
      headline: "完成です\n本番の問題でも同じようにロープをほどきます",
      detail: pinnedEndGuide,
    },
    play: {
      headline: "完成です\nプレイ中の問題でも同じようにロープをほどきます",
      detail: pinnedEndGuide,
    },
  },
  start: () => createBoardState(start.ropes),
  goal: () => createBoardState(goal.ropes),
  perform: performRopeUntangleTutorialAction,
  describeViolation: describeRopeUntangleTutorialDeviation,
};
