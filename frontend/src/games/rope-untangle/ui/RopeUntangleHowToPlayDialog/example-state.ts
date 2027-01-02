import {
  dropPlayEnd,
  pressPlayHole,
  type RopeUntangleBoardPlayState,
  releasePlaySelection,
} from "@/games/rope-untangle/play/board-play-state";
import {
  findRopeAtHole,
  listRopeUntangleHoles,
} from "@/games/rope-untangle/puzzle/board";
import {
  findRopeEndBlock,
  isSameRopeArrangement,
} from "@/games/rope-untangle/puzzle/rules";
import { createRopeUntangleSession } from "@/games/rope-untangle/session/session";
import type {
  RopeUntangleFigureMove,
  RopeUntangleHowToPlayExample,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";

export type RopeUntangleExampleState = {
  play: RopeUntangleBoardPlayState;
  /** 手がかりのとおりに押した数。手がかりから外れたら `null`。 */
  followedHintCount: number | null;
  /** 手がかりに無い手を弾かれた。盤か選びが変わるまで、手がかりを出さない。 */
  rebuffed: boolean;
};

export type RopeUntangleExampleHint =
  | { type: "press"; hole: number }
  /** 端を、右隣の穴へ運ぶ手。 */
  | { type: "carry"; move: RopeUntangleFigureMove };

export function createExampleState({
  figure: { board, ropes },
}: RopeUntangleHowToPlayExample): RopeUntangleExampleState {
  return {
    play: {
      // 例は時間を数えないので、始めた時刻を使わない。
      session: createRopeUntangleSession({ board, initialRopes: ropes }, 0),
      progress: "playing",
      selectedHole: null,
      notice: null,
    },
    followedHintCount: 0,
    rebuffed: false,
  };
}

function isStartArrangement({
  session,
  selectedHole,
}: RopeUntangleBoardPlayState): boolean {
  return (
    selectedHole === null &&
    isSameRopeArrangement(session.puzzleState, session.problem.initialRopes)
  );
}

export function isExampleChanged({
  play,
  followedHintCount,
}: RopeUntangleExampleState): boolean {
  return followedHintCount !== 0 || !isStartArrangement(play);
}

function followHint(
  { hint }: RopeUntangleHowToPlayExample,
  count: number | null,
  holes: readonly number[],
): number | null {
  return hint.gesture === "press" &&
    count !== null &&
    holes.every((hole, index) => hint.holes[count + index] === hole)
    ? count + holes.length
    : null;
}

/** 手がかりのとおりに選んだ端の選びを外したら、手がかりをその端へ戻す。 */
export function releaseExampleSelection(
  { hint }: RopeUntangleHowToPlayExample,
  state: RopeUntangleExampleState,
): RopeUntangleExampleState {
  const { play, followedHintCount } = state;
  if (play.selectedHole === null) {
    return state;
  }
  const released = releasePlaySelection(play);
  const isHinted =
    hint.gesture === "press" &&
    followedHintCount !== null &&
    hint.holes[followedHintCount - 1] === play.selectedHole;
  const keptCount = isStartArrangement(released) ? 0 : followedHintCount;
  return {
    play: released,
    followedHintCount: isHinted ? followedHintCount - 1 : keptCount,
    rebuffed: false,
  };
}

/** 手がかりが、すぐ前に押させた端か。赤を見直そうとしてもう一度押しても、次の手がかりを残す。 */
function isPressedHint(
  { hint }: RopeUntangleHowToPlayExample,
  { followedHintCount, rebuffed }: RopeUntangleExampleState,
  hole: number,
): boolean {
  return (
    hint.gesture === "press" &&
    followedHintCount !== null &&
    !rebuffed &&
    hint.holes[followedHintCount - 1] === hole
  );
}

export function pressExampleHole(
  example: RopeUntangleHowToPlayExample,
  state: RopeUntangleExampleState,
  hole: number,
  noticeId: number,
): RopeUntangleExampleState {
  if (hole === state.play.selectedHole) {
    return releaseExampleSelection(example, state);
  }
  const play = pressPlayHole(state.play, hole, 0, noticeId);
  if (play === state.play) {
    return state;
  }
  const followed = followHint(example, state.followedHintCount, [hole]);
  if (followed === null && play.notice?.type === "blocked") {
    if (isPressedHint(example, state, hole)) {
      return { ...state, play };
    }
    return {
      ...releaseExampleSelection(example, state),
      play,
      rebuffed: true,
    };
  }
  return {
    play,
    // 手がかりから外れても、始めの盤に戻ったら、また始めから出す。
    followedHintCount: followed ?? (isStartArrangement(play) ? 0 : null),
    rebuffed: false,
  };
}

export function dropExampleEnd(
  example: RopeUntangleHowToPlayExample,
  state: RopeUntangleExampleState,
  fromHole: number,
  toHole: number | null,
  noticeId: number,
): RopeUntangleExampleState {
  const play = dropPlayEnd(state.play, fromHole, toHole, 0, noticeId);
  if (toHole === null || play.session === state.play.session) {
    return {
      ...releaseExampleSelection(example, state),
      play,
      // 前の操作で弾かれた知らせが残っていても、穴の無い所で離したときは弾かれていない。
      rebuffed: toHole !== null && toHole !== fromHole,
    };
  }
  const isSelected = state.play.selectedHole === fromHole;
  const followed = followHint(
    example,
    state.followedHintCount,
    isSelected ? [toHole] : [fromHole, toHole],
  );
  return {
    play,
    followedHintCount: followed ?? (isStartArrangement(play) ? 0 : null),
    rebuffed: false,
  };
}

export function findExampleHint(
  { hint }: RopeUntangleHowToPlayExample,
  { play, followedHintCount, rebuffed }: RopeUntangleExampleState,
): RopeUntangleExampleHint | null {
  if (followedHintCount === null || rebuffed || play.progress !== "playing") {
    return null;
  }
  if (hint.gesture === "carry") {
    return { type: "carry", move: hint.move };
  }
  const hole = hint.holes[followedHintCount];
  return hole === undefined ? null : { type: "press", hole };
}

/** キーは、端の差してある穴。 */
export type RopeUntangleEndVerdicts = ReadonlyMap<
  number,
  "allowed" | "disallowed"
>;

export function judgeExampleEnds({
  play: {
    progress,
    session: { problem, puzzleState },
  },
}: RopeUntangleExampleState): RopeUntangleEndVerdicts {
  return new Map(
    // 全部ほどけた盤は、どの端ももう動かせない。
    (progress === "playing" ? listRopeUntangleHoles(problem.board) : [])
      .filter((hole) => findRopeAtHole(puzzleState, hole) !== null)
      .map((hole) => [
        hole,
        findRopeEndBlock(problem.board, puzzleState, hole) === null
          ? "allowed"
          : "disallowed",
      ]),
  );
}
