import {
  type ShikakuPlayState,
  shikakuPlayStateCodec,
} from "@/games/shikaku/play/shikaku-play-state";
import { toShikakuPooledProblem } from "@/games/shikaku/problem/problem-pool";
import {
  createShikakuSession,
  drawShikakuSessionRectangle,
} from "@/games/shikaku/session/session";

const pooled = toShikakuPooledProblem([1000001, "m", "4.2/.../.3.", 0, 0, 0]);
const fitting = { top: 0, left: 0, height: 2, width: 2 };
const unfitting = { top: 2, left: 0, height: 1, width: 2 };

const initial: ShikakuPlayState = {
  problemIdentity: pooled.identity,
  workload: pooled.workload,
  session: createShikakuSession(pooled.problem, 1_000),
  progress: "playing",
  operation: null,
};
const played: ShikakuPlayState = {
  ...initial,
  session: [fitting, unfitting].reduce(
    (session, rectangle) =>
      drawShikakuSessionRectangle(session, rectangle, 2_000),
    initial.session,
  ),
  operation: {
    id: 2,
    type: "drawn",
    rectangle: { ...unfitting, isFitting: false },
  },
};

function store(session: object) {
  return JSON.parse(
    JSON.stringify({ ...played, session: { ...played.session, ...session } }),
  );
}

describe("shikakuPlayStateCodec", () => {
  const storedShapes: [string, object, object][] = [
    ["決まりに合うかを添えた", { isFitting: true }, { isFitting: false }],
    ["部屋の種類を添えた", { roomKind: "kitchen" }, { roomKind: null }],
  ];

  test.each(storedShapes)(
    "%s形で保存した四角と待ったの履歴を、操作の知らせを除いて戻すこと",
    (_, fittingItems, unfittingItems) => {
      const stored = store({
        puzzleState: [
          { ...fitting, ...fittingItems },
          { ...unfitting, ...unfittingItems },
        ],
        history: [[], [{ ...fitting, ...fittingItems }]],
      });

      const restored = shikakuPlayStateCodec.deserialize(stored, initial);

      expect(restored).toEqual({ ...played, operation: null });
    },
  );

  const brokenCases: [string, unknown][] = [
    ["挑戦が無い", {}],
    ["盤面が配列でない", store({ puzzleState: null })],
    ["四角の大きさが無い", store({ puzzleState: [{ top: 0, left: 0 }] })],
    ["待ったの履歴が無い", store({ history: undefined })],
    ["待ったの履歴に壊れた盤面がある", store({ history: [null] })],
  ];

  test.each(brokenCases)("%s値は、例外を投げずに戻さないこと", (_, stored) => {
    const restored = shikakuPlayStateCodec.deserialize(stored, initial);

    expect(restored).toBeNull();
  });
});
