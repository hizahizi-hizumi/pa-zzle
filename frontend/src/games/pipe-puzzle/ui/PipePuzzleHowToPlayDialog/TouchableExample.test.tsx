import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  lockOperationExample,
  type PipePuzzleHowToPlayExample,
  solvedRuleExample,
} from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/TouchableExample";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => sound.url.match(/([\w-]+)\.flac/)?.[1]);
}

function getCell(position: string): HTMLElement {
  return screen.getByRole("button", { name: new RegExp(`^${position} `) });
}

function listHintedCells(): (string | undefined)[] {
  return screen
    .getAllByRole("button")
    .filter((button) => button.querySelector("[data-how-to-play-press-hint]"))
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

function renderExample(example: PipePuzzleHowToPlayExample) {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableExample example={example} judged />
    </HowToPlayExamplePanel>,
  );
}

/** 同じ所を続けて押したとみなす範囲より離れている。 */
const apartPx = 40;

describe("TouchableExample", () => {
  describe("回す例の場合", () => {
    beforeEach(() => {
      renderExample(solvedRuleExample);
    });

    test("手がかりのマスを押すと次のマスを指し、最後まで押すと消えること", () => {
      const hints = [listHintedCells()];
      fireEvent.click(getCell("1行3列"));
      hints.push(listHintedCells());
      fireEvent.click(getCell("2行1列"));
      hints.push(listHintedCells());

      expect(hints).toEqual([["1行3列"], ["2行1列"], []]);
    });

    test("全部に水が届いても、回す音だけを鳴らし、クリア音を鳴らさないこと", () => {
      fireEvent.click(getCell("1行3列"));
      fireEvent.click(getCell("2行1列"));

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["pipe-turned", "pipe-turned"]);
    });

    test("前の指を離す前に次のマスへ触れても、2つとも回すこと", () => {
      const touch = { pointerType: "touch" };
      const first = getCell("1行3列");
      const second = getCell("2行1列");
      fireEvent.pointerDown(first, { ...touch, pointerId: 1 });
      fireEvent.pointerDown(second, {
        ...touch,
        pointerId: 2,
        clientX: apartPx,
      });
      fireEvent.pointerUp(first, { ...touch, pointerId: 1 });
      second.getBoundingClientRect = () => new DOMRect(0, 0, apartPx, apartPx);
      fireEvent.pointerUp(second, { ...touch, pointerId: 2, clientX: apartPx });

      const dryCells = screen.queryAllByRole("button", { name: /水なし/ });

      expect(dryCells).toEqual([]);
    });

    test("触った後だけ元に戻すボタンを使え、押すと始めの向きにして手がかりを出し直すこと", () => {
      const reset = screen.getByLabelText("例を元に戻す");
      const disabledBefore = reset.hasAttribute("disabled");
      fireEvent.click(getCell("1行3列"));
      fireEvent.click(reset);

      const hints = listHintedCells();

      expect(disabledBefore).toBe(true);
      expect(getCell("1行3列").getAttribute("aria-label")).toMatch(/口下/);
      expect(hints).toEqual(["1行3列"]);
    });
  });

  describe("固定の例の場合", () => {
    function getModeButton(name: string): HTMLElement {
      return screen.getByRole("button", { name });
    }

    function isHinted(button: HTMLElement): boolean {
      return button.querySelector("[data-how-to-play-press-hint]") !== null;
    }

    describe("切り替えを添えたとき", () => {
      beforeEach(() => {
        render(
          <HowToPlayExamplePanel resettable>
            <TouchableExample
              example={lockOperationExample}
              showsInputModeToggle
            />
          </HowToPlayExamplePanel>,
        );
      });

      test("先に「固定」を指し、切り替えるとパイプを指すこと", () => {
        const hintedBefore = [
          isHinted(getModeButton("固定")),
          isHinted(getCell("1行1列")),
        ];
        fireEvent.click(getModeButton("固定"));
        const hintedAfter = [
          isHinted(getModeButton("固定")),
          isHinted(getCell("1行1列")),
        ];

        expect(hintedBefore).toEqual([true, false]);
        expect(hintedAfter).toEqual([false, true]);
      });

      test("付けたとき・外したとき・固定したパイプを回そうとしたときに、別の音を鳴らすこと", () => {
        fireEvent.click(getModeButton("固定"));
        fireEvent.click(getCell("1行1列"));
        fireEvent.click(getModeButton("回す"));
        fireEvent.click(getCell("1行1列"));
        fireEvent.click(getModeButton("固定"));
        fireEvent.click(getCell("1行1列"));

        const sounds = listPlayedSounds();

        expect(sounds).toEqual([
          "pipe-locked",
          "pipe-blocked",
          "pipe-unlocked",
        ]);
      });

      test("固定したパイプを「回す」で押しても、向きと固定を変えないこと", () => {
        fireEvent.click(getModeButton("固定"));
        fireEvent.click(getCell("1行1列"));
        const locked = getCell("1行1列").getAttribute("aria-label");
        fireEvent.click(getModeButton("回す"));
        fireEvent.click(getCell("1行1列"));

        const pressed = getCell("1行1列").getAttribute("aria-label");

        expect(locked).toMatch(/固定$/);
        expect(pressed).toBe(locked);
      });

      test("切り替えただけでも、元に戻すボタンで「回す」に戻せること", () => {
        fireEvent.click(getModeButton("固定"));
        fireEvent.click(screen.getByLabelText("例を元に戻す"));

        const pressed = getModeButton("回す").getAttribute("aria-pressed");

        expect(pressed).toBe("true");
      });
    });

    test("右クリックでも、固定を付け外しすること", () => {
      renderExample(lockOperationExample);
      fireEvent.contextMenu(getCell("1行1列"));
      const locked = getCell("1行1列").getAttribute("aria-label");
      fireEvent.contextMenu(getCell("1行1列"));

      const unlocked = getCell("1行1列").getAttribute("aria-label");

      expect(locked).toMatch(/固定$/);
      expect(unlocked).not.toMatch(/固定$/);
    });
  });
});
