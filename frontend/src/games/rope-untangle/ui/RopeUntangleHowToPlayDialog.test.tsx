import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { ropeUntangleLevelCombinations } from "@/games/rope-untangle/difficulty";
import { listRopeUntanglePoolEntries } from "@/games/rope-untangle/problem/problem-pool";
import {
  calculateRopeUntangleSpeedScoreRule,
  ROPE_UNTANGLE_SCORE_MAXIMUMS,
} from "@/games/rope-untangle/score";
import { RopeUntangleHowToPlayDialog } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog";

afterEach(cleanup);

function openTab(name: string): HTMLElement {
  const dialog = screen.getByRole("dialog", { name: "ロープほどきの遊び方" });
  fireEvent.mouseDown(within(dialog).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(dialog).getByRole("tabpanel", { name });
}

function listHeadings(panel: HTMLElement): (string | null)[] {
  return within(panel)
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
}

describe("RopeUntangleHowToPlayDialog", () => {
  beforeEach(() => {
    render(<RopeUntangleHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールを、動かせるロープ・上に乗ること・完成・色の変化・残るロープ・留めた端の順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      "上に何も乗っていないロープなら端を動かせます。",
      "端を動かしたロープはいちばん上に乗ります。",
      "どのロープもほかのロープと重ならないようにすると完成です。",
      "ほかのロープと重ならなくなったロープは色が変わります。",
      "色が変わったロープも消えずに残り端を動かせます。",
      "四角い板で留めた端",
    ]);
  });

  test("留めた端が出るレベルを、難易度の決まりのとおりに言うこと", () => {
    const levels = Object.entries(ropeUntangleLevelCombinations)
      .filter(([, { pinnedEndCount }]) => pinnedEndCount.maximum > 0)
      .map(([level]) => `レベル${level}`);

    const text = openTab("ルール").textContent;

    expect(text).toContain(`${levels.join("と")}の問題に出ます。`);
  });

  test("操作のタブに、動かし方・やり直し・キーボードを置くこと", () => {
    const headings = listHeadings(openTab("操作"));

    expect(headings).toEqual(["動かし方", "やり直し", "キーボード"]);
  });

  test("採点のタブに、満点と減点を score.ts の値で出すこと", () => {
    const panel = openTab("採点");

    const headings = listHeadings(panel);

    expect(headings).toEqual([
      `効率 ${ROPE_UNTANGLE_SCORE_MAXIMUMS.efficiency}点`,
      `速さ ${ROPE_UNTANGLE_SCORE_MAXIMUMS.speed}点`,
    ]);
    expect(panel.textContent).toContain(
      "最短より1手多いと73点・2手多いと67点・10手多いと40点と",
    );
  });

  test.each([
    ["1", "レベル1の問題は"],
    ["5", "レベル5の問題は"],
  ] as const)(
    "レベル%sの基準時間の幅を、問題集のとおりに言うこと",
    (level, lead) => {
      const seconds = listRopeUntanglePoolEntries(level).map(
        ([, minimumMoveCount, lookaheadMoveCount, setAsideMoveCount]) =>
          calculateRopeUntangleSpeedScoreRule({
            minimumMoveCount,
            lookaheadMoveCount,
            setAsideMoveCount,
          }).fullScoreMs / 1_000,
      );

      const text = openTab("採点").textContent;

      const [shortest, longest] = [
        Math.min(...seconds),
        Math.max(...seconds),
      ].map((value) => {
        const minutes = Math.floor(value / 60);
        return `${minutes > 0 ? `${minutes}分` : ""}${value % 60}秒`;
      });
      expect(text).toContain(`${lead}${shortest}から${longest}`);
    },
  );
});
