import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TouchableTraceExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/TouchableTraceExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const SPACING_PX = 100;

function getInput(): Element {
  const input = screen
    .getByRole("group", { name: "ループパズル盤面 2行2列" })
    .querySelector("[data-board-input]");
  if (input === null) {
    throw new Error("盤面の入力の範囲が無い");
  }
  return input;
}

/** 点の間隔を 1 とした座標を順にたどる。押せる範囲は端の点から 0.5 だけ外側まである。 */
function trace(
  points: readonly (readonly [number, number])[],
  { release = true }: { release?: boolean } = {},
) {
  const input = getInput();
  const events = points.map(([x, y]) => ({
    pointerId: 1,
    pointerType: "touch",
    isPrimary: true,
    clientX: (x + 0.5) * SPACING_PX,
    clientY: (y + 0.5) * SPACING_PX,
  }));
  const [first, last] = [events[0], events.at(-1)];
  fireEvent.pointerDown(input, first);
  for (const event of events.slice(1)) {
    fireEvent.pointerMove(input, event);
  }
  if (release) {
    fireEvent.pointerUp(input, last);
  }
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(
      ([sound]) => (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    );
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", { name: /元に戻す/ });
}

function countDotsWithLine(): number {
  return screen.getAllByRole("button", { name: /に線/ }).length;
}

function countHints(): number {
  return document.querySelectorAll("[data-how-to-play-press-hint]").length;
}

function listTouchLocks(): (string | null)[] {
  return Array.from(
    getInput().querySelectorAll("[data-touch-lock-dot]"),
    (lock) => lock.getAttribute("data-touch-lock-dot"),
  );
}

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

describe("TouchableTraceExample", () => {
  beforeEach(() => {
    render(
      <HowToPlayExamplePanel resettable>
        <TouchableTraceExample />
      </HowToPlayExamplePanel>,
    );
    vi.spyOn(getInput(), "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, SPACING_PX * 3, SPACING_PX * 3),
    );
  });

  test("始めの点と終わりの点に手がかりを付け、始めの点のまわりだけで画面を送るのを止めること", () => {
    const hints = countHints();
    const locks = listTouchLocks();

    expect(hints).toBe(2);
    expect(locks).toEqual(["0"]);
  });

  test("最後までなぞると、通った点をつないで手がかりを消すこと", () => {
    trace([
      [0, 0],
      [2, 0],
      [2, 2],
    ]);

    const dots = countDotsWithLine();
    const hints = countHints();

    expect(dots).toBe(5);
    expect(hints).toBe(0);
  });

  test("離さずに来た道を戻ると、今引いた線が消えること", () => {
    trace([
      [0, 0],
      [2, 0],
      [1, 0],
    ]);

    const dots = countDotsWithLine();

    expect(dots).toBe(2);
  });

  test("最後まで来て離さずにいると、来た道を戻る手がかりを見せること", () => {
    trace(
      [
        [0, 0],
        [2, 0],
        [2, 2],
      ],
      { release: false },
    );

    const hints = countHints();

    expect(hints).toBe(2);
  });

  test("最後まで来てから始めの点まで戻って離すと、始めの手がかりをまた見せること", () => {
    trace([
      [0, 0],
      [2, 0],
      [2, 2],
      [2, 0],
      [0, 0],
    ]);

    const lines = screen.queryAllByRole("button", { name: /に線/ });
    const hints = countHints();

    expect(lines).toHaveLength(0);
    expect(hints).toBe(2);
  });

  test("通った線の数だけ、本番の線の音を鳴らすこと", () => {
    trace([
      [0, 0],
      [2, 0],
    ]);

    const sounds = listPlayedSounds();

    expect(sounds).toEqual(["line-drawn", "line-drawn"]);
  });

  test("元に戻すと、線を消して手がかりをまた見せること", () => {
    trace([
      [0, 0],
      [2, 0],
      [2, 2],
    ]);
    fireEvent.click(getResetButton());

    const lines = screen.queryAllByRole("button", { name: /に線/ });
    const hints = countHints();

    expect(lines).toHaveLength(0);
    expect(hints).toBe(2);
  });

  test("押して引いた線では、なぞる手がかりを進めないこと", () => {
    trace([[0.5, 0]]);

    const dots = countDotsWithLine();
    const hints = countHints();

    expect(dots).toBe(2);
    expect(hints).toBe(0);
  });
});
