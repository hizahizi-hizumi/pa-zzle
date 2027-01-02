import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { PIPE_PUZZLE_SCORE_MAXIMUMS } from "@/games/pipe-puzzle/score";
import { PipePuzzleHowToPlayDialog } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog";

afterEach(cleanup);

function getDialog(): HTMLElement {
  return screen.getByRole("dialog", { name: "パイプパズルの遊び方" });
}

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return within(getDialog()).getByRole("tabpanel", { name });
}

function listHeadings(panel: HTMLElement): (string | null)[] {
  return within(panel)
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
}

function getRule(panel: HTMLElement, text: string): HTMLElement {
  const heading = within(panel).getByRole("heading", { name: text });
  return heading.closest<HTMLElement>("li, section")!;
}

function getHintedButton(rule: HTMLElement): HTMLElement {
  return rule
    .querySelector("[data-how-to-play-press-hint]")!
    .closest<HTMLElement>("button")!;
}

function getHintPointer(rule: HTMLElement): string | null | undefined {
  return rule
    .querySelector("[data-how-to-play-press-hint-pointer]")
    ?.getAttribute("data-how-to-play-press-hint-pointer");
}

function readVerdict(rule: HTMLElement): string | null | undefined {
  return rule.querySelector(
    "[data-how-to-play-caption-layer][aria-hidden='false']",
  )?.textContent;
}

describe("PipePuzzleHowToPlayDialog", () => {
  beforeEach(() => {
    render(<PipePuzzleHowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールを、水の流れ・完成・解き方のコツの順に並べること", () => {
    const headings = listHeadings(openTab("ルール"));

    expect(headings).toEqual([
      "隣どうしのパイプの口が向き合うと水が流れます。",
      "しずくのマスから流れる水が全部のパイプに届いたら完成です。",
      "解き方のコツ",
    ]);
  });

  test("操作のタブに、回し方・固定・やり直し・キーボードを置き、待ったを置かないこと", () => {
    const panel = openTab("操作");

    const headings = listHeadings(panel);
    const undo = within(panel).queryByText(/待った/);

    expect(headings).toEqual(["回し方", "固定", "やり直し", "キーボード"]);
    expect(undo).toBeNull();
  });

  test("採点のタブに、速さの満点だけを score.ts の値で出すこと", () => {
    const headings = listHeadings(openTab("採点"));

    expect(headings).toEqual([`速さ ${PIPE_PUZZLE_SCORE_MAXIMUMS.speed}点`]);
  });

  describe("ルールのタブの例", () => {
    const judgedCases = [
      [
        "しずくのマスから流れる水が全部のパイプに届いたら完成です。",
        ["途中", "途中", "完成"],
      ],
      [
        "まず盤面の端のパイプから向きを決めます。",
        ["外を向いている", "外を向いている", "完成"],
      ],
      [
        "次に向きが決まったパイプを見て隣のパイプの向きを決めます。",
        ["決まったパイプと合っていない", "完成"],
      ],
      [
        "口が盤面の外を向いているパイプは水が届いていてもまだ回します。",
        ["外を向いている", "完成"],
      ],
      [
        "口が1つだけの行き止まりのパイプどうしを向き合わせるとその2本はほかのパイプとつながらなくなります。",
        ["ほかとつながらない", "途中", "完成"],
      ],
      [
        "パイプを輪につなげるとほかのパイプへつなぐ口が足りなくなり水の届かないパイプが残ります。",
        ["輪になっている", "途中", "途中", "完成"],
      ],
    ] as const;

    test.each(judgedCases)(
      "「%s」の例で、手がかりのとおりに押すごとに、今の形を言い、最後に完成と言うこと",
      (text, expected) => {
        const rule = getRule(openTab("ルール"), text);
        const verdicts = [readVerdict(rule)];
        for (let press = 1; press < expected.length; press += 1) {
          fireEvent.click(getHintedButton(rule));
          verdicts.push(readVerdict(rule));
        }

        expect(verdicts).toEqual(expected);
      },
    );
  });

  describe("固定の例", () => {
    const lockText =
      "盤面の下の「固定」に切り替えてパイプを押すと固定されて回らなくなります。もう一度押すと固定が外れます。";
    const secondaryClickText =
      "「固定」に切り替えなくてもパイプを右クリックすると固定できます。もう一度右クリックすると固定が外れます。";

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("手がかりのとおりに、切り替えて固定し、「回す」で押すと、留め具を光らせて回らないことを見せること", () => {
      const animated: Element[] = [];
      Element.prototype.animate = function animate() {
        animated.push(this);
        return {
          cancel: vi.fn(),
          finished: new Promise(() => {}),
        } as unknown as Animation;
      };
      const rule = getRule(openTab("操作"), lockText);
      const pressed = Array.from({ length: 4 }, () => {
        const button = getHintedButton(rule);
        const name = button.getAttribute("aria-label") ?? button.textContent;
        fireEvent.click(button);
        return name;
      });

      const lock = rule.querySelector("[data-lock]");

      expect(pressed).toEqual([
        "固定",
        "1行1列 口右 水あり",
        "回す",
        "1行1列 口右 水あり 固定",
      ]);
      expect(lock).not.toBeNull();
      expect(animated).toContain(lock);
    });

    test("固定したパイプの手がかりを、四隅の留め具に重ねないこと", () => {
      const rule = getRule(openTab("操作"), lockText);
      const pointerBefore = (() => {
        fireEvent.click(getHintedButton(rule));
        return getHintPointer(rule);
      })();
      fireEvent.click(getHintedButton(rule));
      fireEvent.click(getHintedButton(rule));

      const pointerOnLocked = getHintPointer(rule);

      expect(pointerBefore).toBe("inside-corner");
      expect(pointerOnLocked).toBe("bottom-edge");
    });

    test("右クリックの例で、右クリックの手がかりを出し、付けて外した後も出し直すこと", () => {
      const rule = getRule(openTab("操作"), secondaryClickText);
      const cell = getHintedButton(rule);
      const isSecondaryHint = () =>
        cell.querySelector(".lucide-mouse-right") !== null;
      const hinted = [isSecondaryHint()];
      fireEvent.contextMenu(cell);
      hinted.push(isSecondaryHint());
      fireEvent.contextMenu(cell);
      hinted.push(isSecondaryHint());

      const name = cell.getAttribute("aria-label");

      expect(hinted).toEqual([true, true, true]);
      expect(name).not.toMatch(/固定$/);
    });
  });
});
