import {
  countKotobaAteCarefulGuesses,
  type KotobaAteNarrowingAim,
} from "@/games/kotoba-ate/problem/generation/careful-narrowing";
import { createKotobaAteMarkTable } from "@/games/kotoba-ate/problem/generation/mark-table";

describe("countKotobaAteCarefulGuesses", () => {
  // 似た言葉を入れても、外した言葉しか除けない。始めの文字を集めた最後の言葉を入れると、色の違いで1つに絞れる。
  const lookalikes = ["あいいい", "かいいい", "さいいい", "たいいい"];
  const table = createKotobaAteMarkTable([...lookalikes, "かかさた"]);
  const candidates = [...lookalikes.keys()];

  test("残る言葉が2つまでなら、並びの先の言葉から入れること", () => {
    const guessCounts = countKotobaAteCarefulGuesses(table, [1, 3], {
      aim: "expected",
      probesOtherWords: true,
    });

    expect(guessCounts).toEqual([1, 2]);
  });

  test("答えではない言葉を使わなければ、似た言葉を並びの順に1つずつ入れること", () => {
    const guessCounts = countKotobaAteCarefulGuesses(table, candidates, {
      aim: "expected",
      probesOtherWords: false,
    });

    expect(guessCounts).toEqual([1, 2, 3, 4]);
  });

  test.each<KotobaAteNarrowingAim>(["expected", "worst"])(
    "%s では、似た言葉を見分ける言葉があれば、答えではない言葉でも入れること",
    (aim) => {
      const guessCounts = countKotobaAteCarefulGuesses(table, candidates, {
        aim,
        probesOtherWords: true,
      });

      expect(guessCounts).toEqual([2, 2, 2, 2]);
    },
  );
});
