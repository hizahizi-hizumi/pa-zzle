import { markKotobaAteWord } from "@/games/kotoba-ate/puzzle/rules";
import { VACATED_SETTLE_MS } from "@/games/kotoba-ate/ui/board/kana-change-motion";
import { planKotobaAteReply } from "@/games/kotoba-ate/ui/board/reply-timing";

const answer = "きんにく";
const nothingOpened = [null, null, null, null];

function listIntervals(...words: readonly string[]): number[] {
  const { revealAtMs } = planKotobaAteReply(
    words.map((word) => ({ word, marks: markKotobaAteWord(word, answer) })),
    nothingOpened,
  );
  return revealAtMs.slice(1).map((ms, index) => ms - revealAtMs[index]!);
}

describe("planKotobaAteReply", () => {
  test("まだ分かっていない文字の返事を、同じ間隔で1文字ずつ出すこと", () => {
    const [first, ...rest] = listIntervals("こうさつ", "あいさつ");

    expect(rest).toEqual([first, first]);
  });

  test("前から分かっていた文字の返事は、待たせずに次へ進むこと", () => {
    const [, afterKnown, afterUnknown] = listIntervals("にんめい", "はんいん");

    expect(afterKnown).toBeLessThan(afterUnknown!);
  });

  test.each([
    ["当たる言葉", "きんにく"],
    ["最後の1文字だけ外れる言葉", "きんにん"],
  ])("%sでは、当たりかが決まる最後の文字を溜めること", (_, word) => {
    const [first, second, last] = listIntervals("こうさつ", word);

    expect(first).toBe(second);
    expect(last).toBeGreaterThan(first! * 2);
  });

  test("途中で外れると分かる言葉では、最後の文字を溜めないこと", () => {
    const [, second, last] = listIntervals("こうさつ", "きんぞく");

    expect(last).toBe(second);
  });

  test("外れた文字の跡に印が現れ終わってから、返事を見せ終えること", () => {
    const { revealAtMs, settledMs } = planKotobaAteReply(
      [{ word: "こうさつ", marks: markKotobaAteWord("こうさつ", answer) }],
      nothingOpened,
    );

    expect(settledMs).toBeGreaterThanOrEqual(
      revealAtMs.at(-1)! + VACATED_SETTLE_MS,
    );
  });

  test("最後の文字の返事の後に、返事を見せ終えること", () => {
    const { revealAtMs, settledMs } = planKotobaAteReply(
      [{ word: answer, marks: markKotobaAteWord(answer, answer) }],
      nothingOpened,
    );

    expect(settledMs).toBeGreaterThan(revealAtMs.at(-1)!);
  });

  test("7文字の当たりでも、4文字のときから1割ほどしか長く待たせないこと", () => {
    const [short, long] = ["きんにく", "せんこうはなび"].map((word) =>
      planKotobaAteReply(
        [{ word, marks: markKotobaAteWord(word, word) }],
        Array.from(word, () => null),
      ),
    );

    expect(long!.settledMs).toBeLessThan(short!.settledMs * 1.15);
  });
});
