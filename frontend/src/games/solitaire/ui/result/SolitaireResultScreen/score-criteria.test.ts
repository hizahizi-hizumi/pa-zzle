import { createSolitaireResult } from "@/games/solitaire/play/use-solitaire-play";
import { getSolitaireScoreCriteria } from "@/games/solitaire/ui/result/SolitaireResultScreen/score-criteria";

// 組札へ運ぶほかの手が20手の配り方は、基準時間が 15 + 52 × 2 + 24 × 2 + 20 × 5 = 267秒で、その3倍で速さが0点になる。
const result = createSolitaireResult(
  {
    elapsedMs: 400_500,
    moveCount: 150,
    undoCount: 5,
    restartCount: 1,
    retractedMoveCount: 3,
  },
  { extraMoveCount: 20 },
);

describe("getSolitaireScoreCriteria", () => {
  test("安定性は取り消した手1手ごとの減点で、速さは配り方の基準時間からの直線と基準時間の決まり方で説明すること", () => {
    const criteria = getSolitaireScoreCriteria(result);

    expect(criteria).toEqual([
      {
        label: "安定性",
        description:
          "60点から、取り消した手1手につき3点を減らす。取り消した手は、「待った」で取り消した手と、「盤面を戻す」でなくなった手。山札を押した手は数えない。",
      },
      {
        label: "速さ",
        description:
          "基準時間04:27以内で40点、13:21以上で0点、その間は時間に応じて減らす。基準時間は、どの配り方にも要る組札への52手と山札の24枚に、この配り方で組札へ運ぶほかに打つ手の多さを足して決まる。",
      },
    ]);
  });
});
