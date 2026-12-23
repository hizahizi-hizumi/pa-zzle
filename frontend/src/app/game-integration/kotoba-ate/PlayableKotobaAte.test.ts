import { _private } from "@/app/game-integration/kotoba-ate/PlayableKotobaAte";
import { createKotobaAteResult } from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import { createKotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const completed = {
    difficulty: "4",
    problemIdentity: createKotobaAteProblemIdentity({
      opener: "けんしゅう",
      answer: "かいじゅう",
    }),
    startedAt: 1_000,
    completedAt: 241_000,
    result: createKotobaAteResult({ elapsedMs: 240_000, guessCount: 3 }, 4),
  } as const;

  test("結果の目安の回数を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.targetGuessCount).toBe(4);
  });
});
