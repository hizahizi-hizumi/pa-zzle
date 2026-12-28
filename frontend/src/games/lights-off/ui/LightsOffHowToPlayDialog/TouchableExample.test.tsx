import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import {
  type LightsOffHowToPlayExample,
  solvedRuleExample,
  toggleRuleExample,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/TouchableExample";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

function getCell(position: string): HTMLElement {
  return screen.getByRole("button", { name: new RegExp(`^${position} `) });
}

function listMarkedCells(): (string | undefined)[] {
  return screen
    .getAllByRole("button", { name: /灯 印$/ })
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

function renderExample(example: LightsOffHowToPlayExample) {
  render(
    <HowToPlayExamplePanel>
      <TouchableExample example={example} />
    </HowToPlayExamplePanel>,
  );
}

describe("TouchableExample", () => {
  test("前の指を離す前に次のマスへ触れても、2つとも押したことにすること", () => {
    renderExample(toggleRuleExample);
    const touch = { pointerType: "touch", clientX: 0, clientY: 0 };
    const first = getCell("1行1列");
    const second = getCell("3行3列");
    fireEvent.pointerDown(first, { ...touch, pointerId: 1 });
    fireEvent.pointerDown(second, { ...touch, pointerId: 2 });
    fireEvent.pointerUp(first, { ...touch, pointerId: 1 });
    fireEvent.pointerUp(second, { ...touch, pointerId: 2 });

    const markedCells = listMarkedCells();

    expect(markedCells).toEqual(["1行1列", "3行3列"]);
  });

  test("例の明かりが全部消えても、押した音だけを鳴らし、クリア音を鳴らさないこと", () => {
    renderExample(solvedRuleExample);
    fireEvent.click(getCell("2行1列"));

    const sounds = vi
      .mocked(playSound)
      .mock.calls.map(([sound]) => sound.url.match(/([\w-]+)\.flac/)?.[1]);

    expect(sounds).toEqual(["mark-placed"]);
  });
});
