import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  edgeFirstExample,
  facingEndsExample,
  lockOperationExample,
  loopExample,
  type PipePuzzleHowToPlayExample,
  secondaryLockExample,
  settledNeighborExample,
  solvedRuleExample,
  wateredEdgeExample,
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
      <TouchableExample example={example} judgement="completion" />
    </HowToPlayExamplePanel>,
  );
}

function getShownVerdict(): string | null | undefined {
  return document.querySelector(
    "[data-how-to-play-caption-layer][aria-hidden='false']",
  )?.textContent;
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

    test("手がかりと違うマスを押すと手がかりを消し、元の向きに戻ると出し直すこと", () => {
      const strayCell = getCell("2行3列");
      fireEvent.click(strayCell);
      const hintsAfterStray = listHintedCells();
      for (let press = 0; press < 3; press += 1) {
        fireEvent.click(strayCell);
      }

      const hintsAfterReturn = listHintedCells();

      expect(hintsAfterStray).toEqual([]);
      expect(hintsAfterReturn).toEqual(["1行3列"]);
    });

    test("最後のマスを押すと、回し終えるのを待たずに、全部のパイプを水の届いた色にすること", () => {
      fireEvent.click(getCell("1行3列"));
      const dryBefore = document.querySelectorAll(".text-play-touch").length;
      fireEvent.click(getCell("2行1列"));

      const dryAfter = document.querySelectorAll(".text-play-touch").length;

      expect(dryBefore).toBeGreaterThan(0);
      expect(dryAfter).toBe(0);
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

  describe("当てはまらない形から始まる例の場合", () => {
    const flawCases = [
      [
        "端から決める例",
        edgeFirstExample,
        "outside",
        ["外を向いている", "外を向いている", "完成"],
      ],
      [
        "決まったパイプの隣の例",
        settledNeighborExample,
        "unanswered",
        ["口の無い隣を向いている", "完成"],
      ],
      [
        "水の届いた端の例",
        wateredEdgeExample,
        "outside",
        ["外を向いている", "完成"],
      ],
      [
        "行き止まりの例",
        facingEndsExample,
        "facing-ends",
        ["ほかとつながらない", "途中", "途中", "途中", "完成"],
      ],
      [
        "輪の例",
        loopExample,
        "loop",
        ["輪になっている", "途中", "途中", "途中", "完成"],
      ],
    ] as const;

    test.each(flawCases)(
      "%sで、その形の間だけ形の名前を言い、手がかりのとおりに押し終えると完成にすること",
      (_, example, judgement, expected) => {
        render(
          <HowToPlayExamplePanel resettable>
            <TouchableExample example={example} judgement={judgement} />
          </HowToPlayExamplePanel>,
        );
        const verdicts = [getShownVerdict()];
        for (const _press of example.hintedPresses) {
          fireEvent.click(getCell(listHintedCells()[0]!));
          verdicts.push(getShownVerdict());
        }

        expect(verdicts).toEqual(expected);
      },
    );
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

      test("固定した後に、「回す」で押すことと、固定を外すことを、順に指すこと", () => {
        fireEvent.click(getModeButton("固定"));
        fireEvent.click(getCell("1行1列"));
        const turnHinted = isHinted(getModeButton("回す"));
        fireEvent.click(getModeButton("回す"));
        const pressHinted = isHinted(getCell("1行1列"));
        fireEvent.click(getCell("1行1列"));
        const lockHinted = isHinted(getModeButton("固定"));
        fireEvent.click(getModeButton("固定"));
        fireEvent.click(getCell("1行1列"));

        const hintsAtEnd = listHintedCells();

        expect([turnHinted, pressHinted, lockHinted]).toEqual([
          true,
          true,
          true,
        ]);
        expect(hintsAtEnd).toEqual([]);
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
      renderExample(secondaryLockExample);
      fireEvent.contextMenu(getCell("1行1列"));
      const locked = getCell("1行1列").getAttribute("aria-label");
      fireEvent.contextMenu(getCell("1行1列"));

      const unlocked = getCell("1行1列").getAttribute("aria-label");

      expect(locked).toMatch(/固定$/);
      expect(unlocked).not.toMatch(/固定$/);
    });
  });
});
