import { createWadoKaichinPlayAttemptProgress } from "@/games/wado-kaichin/play-attempt";
import { createWadoKaichinSession } from "@/games/wado-kaichin/session/session";

const session = {
  ...createWadoKaichinSession(
    { surroundings: { left: "決", top: "限", right: "住", bottom: "着" } },
    1_000,
  ),
  mismatchedKanji: ["断", "石"],
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createWadoKaichinPlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({ elapsedMs: 40_000, mismatchedKanjiCount: 2 });
});
