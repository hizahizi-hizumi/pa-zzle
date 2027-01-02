import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  connectedExample,
  jumpRuleExample,
  type PegSolitaireHowToPlayExample,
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

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

function renderExample(
  example: PegSolitaireHowToPlayExample,
  judges: "target" | "ending",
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
      expect(after).toEqual([]);
      expect(hints).toEqual(["3行1列", "1行1列", undefined]);
      expect(listPegHoles()).toEqual(["1行1列", "2行2列"]);
    });

    test("ほかのペグを選ぶと、そのペグの跳べる穴に印を付け替えること", () => {
      press("2行1列");

      const marks = listTargetMarks();

      expect(marks).toEqual([["2行3列", "allowed"]]);
    });

    test("跳ぶと本番と同じ音を鳴らし、最後の姿になっても完成の音は鳴らさないこと", () => {
      press("3行1列");
      press("1行1列");

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["landed", "removed"]);
    });

    test("触った後だけ元に戻すボタンを使え、押すと始めの並びに戻すこと", () => {
      const reset = screen.getByLabelText("例を元に戻す");
      const disabledBefore = reset.hasAttribute("disabled");
      press("3行1列");
      press("1行1列");
      fireEvent.click(reset);

      const pegHoles = listPegHoles();

      expect(disabledBefore).toBe(true);
      expect(pegHoles).toEqual(["2行1列", "2行2列", "3行1列"]);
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
      ["まだ跳べる", "まだ跳べる", "完成"],
    ],
    [
      "離れて残る手",
      strandedExample,
      [["1行3列", "1行1列"]],
      ["どのペグも跳べない", "どのペグも跳べない"],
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

  describe("隣に並ぶ手の例で、違うペグを跳ばした場合", () => {
    beforeEach(() => {
      renderExample(connectedExample, "ending");
    });

    test("どのペグも跳べないと言い、手がかりを消すこと", () => {
      press("1行3列");
      press("1行1列");

      const verdict = getShownVerdict();

      expect(verdict).toBe("どのペグも跳べない");
      expect(getHintedHole()).toBeUndefined();
    });
  });
});
