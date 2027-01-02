import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { JUMP_END_MS } from "@/games/peg-solitaire/ui/board/jump-timing";
import {
  connectedExample,
  dragExample,
  jumpRuleExample,
  type PegSolitaireHowToPlayExample,
  pressExample,
  strandedExample,
} from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/TouchableExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

function listPlayedSounds(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) =>
        (sound as SoundEffect).url.match(/([a-z-]+)\.flac/)?.[1] ?? "",
    );
}

function press(position: string) {
  fireEvent.click(
    screen.getByRole("button", { name: new RegExp(`^${position} `) }),
  );
}

function getHintedHole(): string | undefined {
  return screen
    .getAllByRole("button")
    .find((button) => button.querySelector("[data-how-to-play-press-hint]"))
    ?.getAttribute("aria-label")
    ?.split(" ")[0];
}

function listTargetMarks(): [string | undefined, string | null][] {
  return screen.getAllByRole("button").flatMap((button) => {
    const mark = button.querySelector("[data-how-to-play-verdict-mark]");
    return mark === null
      ? []
      : [
          [
            button.getAttribute("aria-label")?.split(" ")[0],
            mark.getAttribute("data-how-to-play-verdict-mark"),
          ],
        ];
  });
}

function getShownVerdict(): string | null | undefined {
  return screen
    .getByRole("figure")
    .querySelector(
      '[data-how-to-play-verdict] [data-how-to-play-caption-layer][aria-hidden="false"]',
    )?.textContent;
}

function listPegHoles(): (string | undefined)[] {
  return screen
    .getAllByRole("button", { name: /ペグ$/ })
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

function finishJump() {
  act(() => {
    vi.advanceTimersByTime(JUMP_END_MS);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(playSound).mockClear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderExample(
  example: PegSolitaireHowToPlayExample,
  judges?: "target" | "ending",
) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample example={example} judges={judges} />
    </HowToPlayExamplePanel>,
  );
}

describe("TouchableExample", () => {
  describe("跳び方の例の場合", () => {
    beforeEach(() => {
      renderExample(jumpRuleExample, "target");
    });

    test("指したペグが跳べる穴と跳べない穴に印を付け、跳んだら手がかりと一緒に消すこと", () => {
      const before = listTargetMarks();
      const legend = screen
        .getByRole("figure")
        .querySelector(
          '[data-how-to-play-caption-layer][aria-hidden="false"]',
        )?.textContent;
      const hints = [getHintedHole()];
      press("3行1列");
      hints.push(getHintedHole());
      press("1行1列");
      hints.push(getHintedHole());

      const after = listTargetMarks();

      expect(before).toEqual([
        ["1行1列", "allowed"],
        ["1行3列", "disallowed"],
        ["3行3列", "disallowed"],
      ]);
      expect(legend).toBe("跳べる、跳べない");
      expect(after).toEqual([]);
      expect(hints).toEqual(["3行1列", "1行1列", undefined]);
      expect(listPegHoles()).toEqual(["1行1列", "1行2列", "2行2列"]);
    });

    test("ほかのペグを選ぶと、そのペグの跳べる穴に印を付け替えること", () => {
      press("2行1列");

      const marks = listTargetMarks();

      expect(marks).toEqual([["2行3列", "allowed"]]);
    });

    test("跳ぶと本番と同じ音を鳴らすこと", () => {
      press("3行1列");
      press("1行1列");

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["landed", "removed"]);
    });

    test("跳べない穴を押すと、選んだまま音で断り、選び直すまで手がかりを出さないこと", () => {
      press("3行1列");
      press("3行3列");
      const hintAfterRefusal = getHintedHole();
      const pegHoles = listPegHoles();
      const sounds = listPlayedSounds();
      press("3行1列");
      press("3行1列");

      const hintAfterReselecting = getHintedHole();

      expect(hintAfterRefusal).toBeUndefined();
      expect(pegHoles).toEqual(["1行2列", "2行1列", "2行2列", "3行1列"]);
      expect(sounds).toEqual(["refused"]);
      expect(hintAfterReselecting).toBe("1行1列");
    });

    test("触った後だけ元に戻すボタンを使え、押すと始めの並びと手がかりと印に戻すこと", () => {
      const reset = screen.getByLabelText("例を元に戻す");
      const before = [listPegHoles(), getHintedHole(), listTargetMarks()];
      const disabledStates = [reset.hasAttribute("disabled")];
      press("3行1列");
      press("1行1列");
      disabledStates.push(reset.hasAttribute("disabled"));
      fireEvent.click(reset);
      disabledStates.push(
        screen.getByLabelText("例を元に戻す").hasAttribute("disabled"),
      );

      const after = [listPegHoles(), getHintedHole(), listTargetMarks()];

      expect(after).toEqual(before);
      expect(disabledStates).toEqual([true, false, true]);
    });
  });

  describe("動きを減らす設定で、跳び方の例の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      renderExample(jumpRuleExample, "target");
    });

    test("跳べない穴を押すと、本番の跳べなかった印が出ている穴から、跳べない印を外すこと", () => {
      press("3行1列");
      press("3行3列");

      const marks = listTargetMarks();

      const refusedHole = screen.getByRole("button", { name: /^3行3列 / });

      expect(marks).toEqual([
        ["1行1列", "allowed"],
        ["1行3列", "disallowed"],
      ]);
      expect(refusedHole.querySelector("[data-refusing]")).not.toBeNull();
    });
  });

  describe("押す操作の例の場合", () => {
    beforeEach(() => {
      renderExample(pressExample);
    });

    test("ペグ、跳ぶ先の穴の順に指し、跳んだら手がかりを消すこと", () => {
      const hints = [getHintedHole()];
      press("1行1列");
      hints.push(getHintedHole());
      press("1行3列");
      hints.push(getHintedHole());

      expect(hints).toEqual(["1行1列", "1行3列", undefined]);
      expect(listPegHoles()).toEqual(["1行3列"]);
    });
  });

  describe("引く操作の例の場合", () => {
    const intervalPx = 100;

    beforeEach(() => {
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 4 * intervalPx, intervalPx),
      );
      renderExample(dragExample);
    });

    function drag(fromColumn: number, toColumn: number) {
      const board = screen.getByRole("group", { name: "ペグソリティア盤面" });
      const at = (column: number) => ({
        pointerId: 1,
        pointerType: "mouse",
        buttons: 1,
        clientX: (column - 0.5) * intervalPx,
        clientY: intervalPx / 2,
      });
      fireEvent.pointerDown(board, at(fromColumn));
      fireEvent.pointerMove(board, at(toColumn));
      fireEvent.pointerUp(board, at(toColumn));
    }

    test("2つ先の穴で離すと跳んで、手がかりを消すこと", () => {
      const hintBefore = getHintedHole();
      drag(1, 3);

      const pegHoles = listPegHoles();

      expect(hintBefore).toBe("1行1列");
      expect(pegHoles).toEqual(["1行3列"]);
      expect(getHintedHole()).toBeUndefined();
    });

    test("跳べない穴で離すと、ペグを戻して音で断ること", () => {
      drag(1, 4);

      const pegHoles = listPegHoles();

      expect(pegHoles).toEqual(["1行1列", "1行2列"]);
      expect(listPlayedSounds()).toEqual(["refused"]);
    });
  });

  const endingCases = [
    [
      "隣に並ぶ手",
      connectedExample,
      [
        ["1行2列", "1行4列"],
        ["1行5列", "1行3列"],
      ],
      ["跳ばした後も跳べる", "まだ跳べる", "完成"],
    ],
    [
      "離れて残る手",
      strandedExample,
      [["1行3列", "1行1列"]],
      ["跳ばした後は跳べない", "どのペグも跳べない"],
    ],
  ] as const;

  describe.each(endingCases)("%sの例の場合", (_, example, jumps, verdicts) => {
    beforeEach(() => {
      renderExample(example, "ending");
    });

    test("触る前は指した手の結果を、跳ばした後は今の盤でまだ跳べるかを言うこと", () => {
      const shownVerdicts = [getShownVerdict()];
      for (const [from, to] of jumps) {
        press(from);
        press(to);
        finishJump();
        shownVerdicts.push(getShownVerdict());
      }

      expect(shownVerdicts).toEqual(verdicts);
    });

    test("引く手がかりのペグを押して選ぶと、跳ぶ先の穴を指すこと", () => {
      const [[from, to]] = jumps;
      press(from);

      const hintedHole = getHintedHole();

      expect(hintedHole).toBe(to);
    });
  });

  describe("隣に並ぶ手の例を、手がかりのとおりに跳ばした場合", () => {
    beforeEach(() => {
      renderExample(connectedExample, "ending");
    });

    test("跳べないペグを選ぶと、跳べるとも跳べないとも言わないこと", () => {
      press("1行5列");

      const verdict = getShownVerdict();

      expect(verdict).toBe("途中");
    });

    test("完成しても、完成の音は鳴らさないこと", () => {
      press("1行2列");
      press("1行4列");
      press("1行5列");
      press("1行3列");

      const sounds = listPlayedSounds();

      expect(getShownVerdict()).toBe("完成");
      expect(sounds).toEqual(["landed", "removed", "landed", "removed"]);
    });

    test("次に跳ばすペグを指し、完成したら手がかりを消すこと", () => {
      const hints = [getHintedHole()];
      press("1行2列");
      press("1行4列");
      hints.push(getHintedHole());
      press("1行5列");
      press("1行3列");
      hints.push(getHintedHole());

      expect(hints).toEqual(["1行2列", "1行5列", undefined]);
    });
  });

  describe("隣に並ぶ手の例で、違うペグを跳ばした場合", () => {
    beforeEach(() => {
      renderExample(connectedExample, "ending");
    });

    test("選んだペグの手の結果を言い、ペグが着いたらどのペグも跳べないと言って手がかりを消すこと", () => {
      press("1行3列");
      const verdictBeforeJump = getShownVerdict();
      press("1行1列");
      const verdictWhileJumping = getShownVerdict();
      finishJump();

      const verdict = getShownVerdict();

      expect(verdictBeforeJump).toBe("跳ばした後は跳べない");
      expect(verdictWhileJumping).toBe("跳ばした後は跳べない");
      expect(verdict).toBe("どのペグも跳べない");
      expect(getHintedHole()).toBeUndefined();
    });
  });
});
