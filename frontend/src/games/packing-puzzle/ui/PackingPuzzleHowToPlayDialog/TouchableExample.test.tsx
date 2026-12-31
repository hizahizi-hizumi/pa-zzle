import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  createHowToPlayExampleSelections,
  HowToPlayExampleSelectionsContext,
} from "@/components/how-to-play-example-selection";
import {
  completionRuleExample,
  type PackingPuzzleHowToPlayExample,
  placementRuleExamples,
  returnOperationExample,
  turnRuleExamples,
} from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog/TouchableExample";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const selections = createHowToPlayExampleSelections();

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

function renderExample(
  example: PackingPuzzleHowToPlayExample,
  caption?: "completion" | "placement" | "turn",
): void {
  render(
    <HowToPlayExampleSelectionsContext value={selections}>
      <HowToPlayExamplePanel resettable>
        <TouchableExample example={example} caption={caption} />
      </HowToPlayExamplePanel>
    </HowToPlayExampleSelectionsContext>,
  );
}

function getPiece(name: RegExp): HTMLElement {
  return within(
    screen.getByRole("group", { name: "詰め込みパズル盤面" }),
  ).getByRole("button", { name });
}

function countHints(): number {
  return document.querySelectorAll("[data-move-hint]").length;
}

function readSoundUrls(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([{ url }]) => url.replace(/^.*\/|\.flac.*$/g, ""));
}

function isResetShown(): boolean {
  return !screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
    hidden: true,
  }).disabled;
}

/** キーで持ち上げ、矢印で動かして置く。 */
function placeByKeys(piece: HTMLElement, keys: readonly string[]): void {
  piece.focus();
  for (const key of ["Enter", ...keys, "Enter"]) {
    fireEvent.keyDown(piece, { key });
  }
}

describe("TouchableExample", () => {
  describe("回すと入る例の場合", () => {
    beforeEach(() => {
      renderExample(turnRuleExamples[0], "turn");
    });

    test("触る前は、判定と手がかりを出し、元に戻すボタンは出さないこと", () => {
      const figure = screen.getByRole("figure", { name: /^回すと入る/ });

      expect(figure).toBeTruthy();
      expect(countHints()).toBe(1);
      expect(isResetShown()).toBe(false);
    });

    test("押すと、本番と同じ音で回り、元に戻すボタンを出すこと", () => {
      fireEvent.click(getPiece(/手元$/));

      const sounds = readSoundUrls();

      expect(sounds).toEqual(["piece-turned"]);
      expect(isResetShown()).toBe(true);
    });

    test("元に戻すと、始めの判定と手がかりに戻ること", () => {
      fireEvent.click(getPiece(/手元$/));

      fireEvent.click(screen.getByRole("button", { name: "例を元に戻す" }));

      expect(countHints()).toBe(1);
      expect(isResetShown()).toBe(false);
    });
  });

  describe("完成の例の場合", () => {
    beforeEach(() => {
      renderExample(completionRuleExample, "completion");
    });

    test("最後のピースを入れると、完成と言い、クリア音は鳴らさないこと", () => {
      placeByKeys(getPiece(/手元$/), ["ArrowDown", "ArrowRight"]);

      const figure = screen.getByRole("figure", { name: /^完成/ });

      expect(figure).toBeTruthy();
      expect(readSoundUrls()).toEqual(["piece-placed"]);
    });

    test("ピースを持ち上げている間は、手がかりを隠すこと", () => {
      const piece = getPiece(/手元$/);
      piece.focus();

      fireEvent.keyDown(piece, { key: "Enter" });

      expect(countHints()).toBe(0);
    });

    test("持ち上げたピースを、遊び方の層の取り消しで離すこと", () => {
      const piece = getPiece(/手元$/);
      piece.focus();
      fireEvent.keyDown(piece, { key: "Enter" });

      act(() => {
        selections.cancelAll();
      });

      expect(countHints()).toBe(1);
    });

    test("画面のどこにもフォーカスが無いときのキーは受けないこと", () => {
      fireEvent.keyDown(document.body, { key: "ArrowRight" });

      const focused = document.activeElement;

      expect(focused).toBe(document.body);
    });
  });

  test("置けない所で離すと、本番と同じ印と音を返し、元に戻すボタンは出さないこと", () => {
    renderExample(placementRuleExamples[1], "placement");

    placeByKeys(getPiece(/手元$/), ["ArrowUp"]);

    const blocked = document.querySelectorAll("[data-blocked-cell]");

    expect(blocked).toHaveLength(1);
    expect(readSoundUrls()).toEqual(["placement-rejected"]);
    expect(isResetShown()).toBe(false);
  });

  const captionCases = [
    [
      "置ける所の例の始め",
      placementRuleExamples[0],
      "placement",
      [],
      /^置ける/,
    ],
    [
      "置ける所の例で置いた後",
      placementRuleExamples[0],
      "placement",
      ["ArrowUp"],
      /^置けた/,
    ],
    [
      "どこにも入らない例の始め",
      placementRuleExamples[1],
      "placement",
      [],
      /^置けない.*マスの無い所に重なる/,
    ],
    [
      "裏返さないと合わない例の始め",
      turnRuleExamples[1],
      "turn",
      [],
      /^回しても入らない/,
    ],
    ["回すと入る例の始め", turnRuleExamples[0], "turn", [], /^回すと入る/],
    [
      "回すと入る例を、回さずに枠からはみ出して離した後",
      turnRuleExamples[0],
      "turn",
      ["ArrowUp"],
      /^そこには入らない.*枠からはみ出す/,
    ],
    [
      "回すと入る例で、回して入れた後",
      turnRuleExamples[0],
      "turn",
      ["r", "ArrowUp"],
      /^入った/,
    ],
    ["完成の例の始め", completionRuleExample, "completion", [], /^途中/],
    [
      "完成の例でピースに重ねた後",
      completionRuleExample,
      "completion",
      ["ArrowUp"],
      /^途中.*ピースに重なる/,
    ],
  ] as const;

  test.each(captionCases)(
    "%sの言葉を例の下に出すこと",
    (_, example, caption, keys, expected) => {
      renderExample(example, caption);
      if (keys.length > 0) {
        placeByKeys(getPiece(/手元$/), keys);
      }

      const figure = screen.getByRole("figure", { name: expected });

      expect(figure).toBeTruthy();
    },
  );

  describe("手元に戻す例の場合", () => {
    beforeEach(() => {
      renderExample(returnOperationExample);
    });

    test("置いたピースを押すと、本番と同じ音で手元に戻ること", () => {
      fireEvent.click(getPiece(/枠の2行1列から$/));

      expect(getPiece(/手元$/)).toBeTruthy();
      expect(readSoundUrls()).toEqual(["piece-removed"]);
    });

    test("置いたピースを持ち上げて R を押すと、手元へ戻して回すこと", () => {
      const piece = getPiece(/枠の2行1列から$/);
      const width = piece.style.width;
      piece.focus();
      fireEvent.keyDown(piece, { key: "Enter" });

      fireEvent.keyDown(piece, { key: "r" });

      expect(getPiece(/手元$/).style.width).not.toBe(width);
      expect(readSoundUrls()).toEqual(["piece-turned"]);
    });
  });
});
