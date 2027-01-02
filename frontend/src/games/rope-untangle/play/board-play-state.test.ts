import {
  dropPlayEnd,
  pressPlayHole,
  type RopeUntangleBoardPlayState,
} from "@/games/rope-untangle/play/board-play-state";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import {
  createRopeUntangleSession,
  moveRopeUntangleSessionEnd,
} from "@/games/rope-untangle/session/session";

// 下から 0-4・2-6。2-6 の端を 2 から 5 へ動かすとほどける。6 は留めてある。
const { board, ropes } = parseRopeUntangleArrangement("8:04-26:6");
const initialSession = createRopeUntangleSession(
  { board, initialRopes: ropes },
  1_000,
);
const movedSession = moveRopeUntangleSessionEnd(initialSession, 2, 1, 2_000);
const clearedSession = moveRopeUntangleSessionEnd(initialSession, 2, 5, 3_000);

type PlayState = RopeUntangleBoardPlayState;

const initialPlay: PlayState = {
  session: initialSession,
  progress: "playing",
  selectedHole: null,
  notice: null,
};
const selectedPlay: PlayState = { ...initialPlay, selectedHole: 2 };

describe("pressPlayHole", () => {
  test("動かせる端を押すと、その端を選ぶこと", () => {
    const { selectedHole } = pressPlayHole(initialPlay, 2, 2_000, 0);

    expect(selectedHole).toBe(2);
  });

  test("端を選んで空いた穴を押すと、そこへ動かして選びを外すこと", () => {
    const { session, selectedHole } = pressPlayHole(selectedPlay, 1, 2_000, 0);

    expect(session.puzzleState).toEqual(movedSession.puzzleState);
    expect(selectedHole).toBeNull();
  });

  const blockedCases = [
    [
      "上にロープが乗っている端",
      0,
      { reason: "covered", coveringRopeIds: [1] },
    ],
    ["留めてある端", 6, { reason: "pinned" }],
  ] as const;

  test.each(blockedCases)(
    "%sを押すと、理由を知らせて選びを外し、盤と手数は変えないこと",
    (_, hole, block) => {
      const pressed = pressPlayHole(selectedPlay, hole, 2_000, 7);

      expect(pressed).toEqual({
        ...initialPlay,
        notice: { type: "blocked", id: 7, hole, block },
      });
    },
  );

  test("クリアした後は何も変えないこと", () => {
    const clearedPlay: PlayState = { ...initialPlay, session: clearedSession };

    const pressed = pressPlayHole(clearedPlay, 5, 4_000, 0);

    expect(pressed).toBe(clearedPlay);
  });
});

describe("dropPlayEnd", () => {
  test("空いた穴で離すと、1手として動かすこと", () => {
    const { session } = dropPlayEnd(initialPlay, 2, 1, 2_000, 0);

    expect(session).toMatchObject({
      puzzleState: movedSession.puzzleState,
      moveCount: 1,
    });
  });

  test.each([
    ["どの穴からも離れた所", null],
    ["元の穴", 2],
    ["ふさがった穴", 4],
  ])("%sで離すと、手数を増やさず元のままにすること", (_, toHole) => {
    const dropped = dropPlayEnd(selectedPlay, 2, toHole, 2_000, 0);

    expect(dropped.session).toBe(selectedPlay.session);
    expect(dropped.selectedHole).toBeNull();
  });

  test("クリアした後は、何も変えないこと", () => {
    const clearedPlay: PlayState = { ...initialPlay, session: clearedSession };

    const dropped = dropPlayEnd(clearedPlay, 5, 1, 4_000, 0);

    expect(dropped).toBe(clearedPlay);
  });
});

describe("操作の知らせ", () => {
  const cases = [
    [
      "穴を押して動かし、どれもほどけなかった",
      () => pressPlayHole(selectedPlay, 1, 2_000, 7),
      { type: "moved", id: 7, carried: false, untangled: false },
    ],
    [
      "運んで差し、ほどけた",
      () => dropPlayEnd(initialPlay, 2, 5, 2_000, 7),
      { type: "moved", id: 7, carried: true, untangled: true },
    ],
    [
      "ふさがった穴で離した",
      () => dropPlayEnd(initialPlay, 2, 4, 2_000, 7),
      { type: "refused", id: 7 },
    ],
    ["元の穴で離した", () => dropPlayEnd(initialPlay, 2, 2, 2_000, 7), null],
    [
      "どの穴からも離れた所で離した",
      () => dropPlayEnd(initialPlay, 2, null, 2_000, 7),
      null,
    ],
    ["端を選んだ", () => pressPlayHole(initialPlay, 2, 2_000, 7), null],
  ] as const;

  test.each(cases)("%sことを知らせること", (_, operate, expected) => {
    const { notice } = operate();

    expect(notice).toEqual(expected);
  });
});
