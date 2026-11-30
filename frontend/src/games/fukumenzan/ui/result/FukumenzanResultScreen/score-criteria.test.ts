import {
  createFukumenzanResult,
  type FukumenzanResult,
} from "@/games/fukumenzan/play/use-fukumenzan-play";
import { getFukumenzanScoreCriteria } from "@/games/fukumenzan/ui/result/FukumenzanResultScreen/score-criteria";

const performance = {
  elapsedMs: 150_000,
  undoCount: 0,
  restartCount: 0,
  placeCount: 7,
  returnCount: 0,
  crossToggleCount: 0,
};

function createResult(splitCount: number): FukumenzanResult {
  return createFukumenzanResult(performance, {
    letterCount: 7,
    letterCellCount: 21,
    splitCount,
  });
}

describe("getFukumenzanScoreCriteria", () => {
  test("場合分けのある問題では、基準時間にその回数分の確かめる時間が加わると示すこと", () => {
    const [speed] = getFukumenzanScoreCriteria(createResult(2));

    expect(speed?.description).toContain(
      "基準時間は、この問題の文字の種類と、式に書かれた文字の数で決まる。数字を仮に置いて確かめる2回分の時間も加わる。",
    );
  });

  test("場合分けの無い問題では、確かめる時間に触れないこと", () => {
    const [speed] = getFukumenzanScoreCriteria(createResult(0));

    expect(speed?.description).toContain(
      "基準時間は、この問題の文字の種類と、式に書かれた文字の数で決まる。",
    );
    expect(speed?.description).not.toContain("仮に置いて");
  });
});
