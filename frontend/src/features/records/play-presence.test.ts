import {
  isPlayPresence,
  measureNotThinkingTimes,
  movePlayPresence,
  type PlayPresence,
  resumePlayPresence,
  startPlayPresence,
} from "@/features/records/play-presence";

const started = startPlayPresence(1_000, "playing");

type Move = readonly [
  place: Parameters<typeof movePlayPresence>[1],
  at: number,
];

function follow(moves: readonly Move[]): PlayPresence | null {
  return moves.reduce<PlayPresence | null>(
    (presence, [place, at]) =>
      presence && movePlayPresence(presence, place, at),
    started,
  );
}

describe("measureNotThinkingTimes", () => {
  const cases: readonly (readonly [
    name: string,
    moves: readonly Move[],
    endedAt: number,
    expected: { awayMs: number; howToPlayMs: number } | null,
  ])[] = [
    ["離れないプレイ", [], 9_000, { awayMs: 0, howToPlayMs: 0 }],
    [
      "2回離れて戻ったプレイ",
      [
        ["away", 2_000],
        ["playing", 3_000],
        ["away", 5_000],
        ["playing", 7_000],
      ],
      9_000,
      { awayMs: 3_000, howToPlayMs: 0 },
    ],
    [
      "遊び方を開いたまま離れて戻ったプレイ",
      [
        ["how-to-play", 2_000],
        ["away", 3_000],
        ["how-to-play", 7_000],
        ["playing", 7_500],
      ],
      9_000,
      { awayMs: 4_000, howToPlayMs: 1_500 },
    ],
    [
      "離れたことを続けて2度知らされたプレイ",
      [
        ["away", 2_000],
        ["away", 4_000],
        ["playing", 5_000],
      ],
      9_000,
      { awayMs: 3_000, howToPlayMs: 0 },
    ],
    [
      "離れたまま終えたプレイ",
      [["away", 2_000]],
      9_000,
      { awayMs: 7_000, howToPlayMs: 0 },
    ],
    [
      "解き終えた後に離れたプレイ",
      [
        ["away", 2_000],
        ["playing", 3_000],
        ["away", 9_001],
      ],
      9_000,
      { awayMs: 1_000, howToPlayMs: 0 },
    ],
    [
      "遊んでいる間に時計が戻ったプレイ",
      [
        ["away", 5_000],
        ["playing", 6_000],
        ["away", 4_000],
        ["playing", 4_500],
      ],
      9_000,
      { awayMs: 1_500, howToPlayMs: 0 },
    ],
    [
      "離れている間に時計が戻ったプレイ",
      [
        ["away", 5_000],
        ["playing", 4_999],
      ],
      9_000,
      null,
    ],
    [
      "遊び方を開いている間に時計が戻ったプレイ",
      [
        ["how-to-play", 5_000],
        ["playing", 4_999],
      ],
      9_000,
      null,
    ],
    [
      "数えた時間より、開始から終わりまでが短くなったプレイ",
      [
        ["how-to-play", 2_000],
        ["away", 4_000],
        ["playing", 7_000],
      ],
      5_999,
      null,
    ],
  ];

  test.each(cases)(
    "%sの時間を重ねずに測り、時計が戻って分からなければ値を返さないこと",
    (_, moves, endedAt, expected) => {
      const presence = follow(moves);
      const times = presence && measureNotThinkingTimes(presence, endedAt);

      expect(times).toEqual(expected);
    },
  );
});

describe("resumePlayPresence", () => {
  const left: PlayPresence = {
    ...started,
    current: { place: "away", since: 2_000 },
  };

  test("離れた状態で残したプレイへ戻ると、その間を離れていた時間に数えること", () => {
    const resumed = resumePlayPresence(left, "playing", 6_000);

    expect(resumed).toMatchObject({
      awayMs: 4_000,
      current: { place: "playing", since: 6_000 },
    });
  });

  test("遊んでいる状態のまま残ったプレイは、いつまで遊んだか分からないので数えるのをやめること", () => {
    const resumed = resumePlayPresence(started, "playing", 6_000);

    expect(resumed).toBeNull();
  });
});

describe("isPlayPresence", () => {
  const cases = [
    ["数えている途中の値", started, true],
    ["負の時間を持つ値", { ...started, awayMs: -1 }, false],
    [
      "知らない居場所の値",
      { ...started, current: { place: "result", since: 1_000 } },
      false,
    ],
    ["オブジェクトではない値", "broken", false],
  ] as const;

  test.each(cases)("%sを見分けること", (_, value, expected) => {
    const actual = isPlayPresence(value);

    expect(actual).toBe(expected);
  });
});
