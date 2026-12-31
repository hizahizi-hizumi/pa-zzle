import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  decodeHakoiriMusumePoolEntry,
  listHakoiriMusumePoolEntries,
} from "@/games/hakoiri-musume/problem/problem-pool";
import {
  calculateHakoiriMusumePlayScore,
  calculateHakoiriMusumeSpeedScoreRule,
  HAKOIRI_MUSUME_SCORE_MAXIMUMS,
} from "@/games/hakoiri-musume/score";
import { HakoiriMusumeHowToPlayDialog } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(cleanup);

const { undo, restart } = PLAY_OPERATION_LABELS;

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "箱入り娘の遊び方" });
}

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(getDialog()).getByRole("tabpanel", { name });
}

/** 文節ごとに分けた DOM でも文全体を探すために使う。 */
function hasWholeText(text: string) {
  return function matchesWholeText(
    _content: string,
    element: Element | null,
  ): boolean {
    return (
      element !== null &&
      element.textContent === text &&
      Array.from(element.children).every((child) => child.textContent !== text)
    );
  };
}

function listHeadings(panel: HTMLElement, level = 3): (string | null)[] {
  return within(panel)
    .getAllByRole("heading", { level })
    .map((heading) => heading.textContent);
}

describe("HakoiriMusumeHowToPlayDialog", () => {
  let onOpenTutorial: () => void;

  beforeEach(() => {
    onOpenTutorial = vi.fn();
    render(
      <HakoiriMusumeHowToPlayDialog
        open
        onClose={vi.fn()}
        onOpenTutorial={onOpenTutorial}
      />,
    );
  });

  test("入口に、ゴールの盤面を見せること", () => {
    const goals = within(getDialog()).queryAllByRole("img", {
      name: "ゴールの盤面",
    });

    expect(goals).toHaveLength(1);
  });

  test("チュートリアルを始める操作を知らせること", () => {
    fireEvent.click(screen.getByRole("button", { name: /チュートリアル/ }));

    expect(onOpenTutorial).toHaveBeenCalledOnce();
  });

  test("ルールのタブに、どの問題にも要るルールを先に、一部の問題に出るものを後にまとめて並べること", () => {
    const panel = within(getDialog()).getByRole("tabpanel", { name: "ルール" });

    const common = listHeadings(panel);
    const partial = listHeadings(panel, 4);

    expect(common).toEqual([
      "駒を縦にも横にも空いたマスへ動かせます。ほかの駒があるマスへは動かせません。",
      "大きな駒は動かす先のマスがすべて空いていれば動かせます。",
      "娘を出口の前まで運ぶと娘が外へ出て完成です。ほかの駒は外へ出られません。",
      "一部の問題に出るもの",
    ]);
    expect(partial).toEqual([
      "箱の中に濃い色の壁がある問題もあります。壁のマスへは駒を動かせません。",
      "L字の駒のへこんだ所が空いていればそこへほかの駒を動かせます。",
      "出口の場所と娘の形は問題によって変わります。",
      "娘が2人いるときは姉も妹も自分と同じ字の出口の前まで運びます。2人とも出口の前に着くと完成です。",
    ]);
  });

  test("操作のタブを、動かし方・やり直し・キーボードのまとまりに分けること", () => {
    const panel = openTab("操作");

    const titles = listHeadings(panel);

    expect(titles).toEqual(["動かし方", "やり直し", "キーボード"]);
  });

  describe("採点のタブを開いた場合", () => {
    const workload = { optimalMoveCount: 10, preparationLength: 0 };
    const { fullScoreMs } = calculateHakoiriMusumeSpeedScoreRule(workload);
    const score = calculateHakoiriMusumePlayScore({
      ...workload,
      elapsedMs: fullScoreMs * 3,
      moveCount: 20,
    }).breakdown;
    const leads = [
      `手数が最短なら満点です。増えるほど点が下がります。最短10手で解ける問題を20手で解くと${score.efficiency}点です。`,
      `問題ごとの基準時間以内なら満点です。超えるとだんだん点が下がります。基準時間の3倍で${score.speed}点です。`,
    ];
    const easiestSpeedSeconds = listHakoiriMusumePoolEntries("1").map(
      (entry) =>
        calculateHakoiriMusumeSpeedScoreRule(
          decodeHakoiriMusumePoolEntry(entry).workload,
        ).fullScoreMs / 1000,
    );
    let panel: HTMLElement;

    beforeEach(() => {
      panel = openTab("採点");
    });

    test("結果画面と同じ順と満点の見出しを並べること", () => {
      const titles = listHeadings(panel);

      expect(titles).toEqual([
        `効率 ${HAKOIRI_MUSUME_SCORE_MAXIMUMS.efficiency}点`,
        `速さ ${HAKOIRI_MUSUME_SCORE_MAXIMUMS.speed}点`,
      ]);
    });

    test("点の決まり方を、score.ts の点と同じ数で言うこと", () => {
      const shown = leads.map(
        (lead) => within(panel).queryByText(hasWholeText(lead)) !== null,
      );

      expect(shown).toEqual(leads.map(() => true));
    });

    test("基準時間を、問題集のレベル1のいちばん短い秒数と長い秒数で言うこと", () => {
      const shown = within(panel).queryByText(
        hasWholeText(
          `解くまでの手数が多い問題ほど長くなります。レベル1の問題では${Math.min(...easiestSpeedSeconds)}秒から${Math.max(...easiestSpeedSeconds)}秒です。`,
        ),
      );

      expect(shown).not.toBeNull();
    });

    test("数えるものを、手数・やり直しの操作・基準時間の順に並べること", () => {
      const measures = within(panel)
        .getAllByRole("listitem")
        .map((item) => item.firstElementChild?.textContent);

      expect(measures).toEqual([
        "手数",
        `「${undo}」・「${restart}」`,
        "基準時間",
      ]);
    });

    test("手数の数え方の図に、流れごとの手数を添えること", () => {
      const captions = within(panel)
        .getAllByRole("figure")
        .map(
          (figure) => figure.querySelector("figcaption")?.textContent ?? null,
        );

      expect(captions).toEqual([
        "同じ駒を続けて動かす → 手数 1手",
        "別の駒を動かす → 手数 2手",
        "同じ駒を続けて動かして元の所へ戻す → 手数 0手",
        "駒を動かしてから「待った」で取り消す → 手数 1手",
      ]);
    });
  });
});
