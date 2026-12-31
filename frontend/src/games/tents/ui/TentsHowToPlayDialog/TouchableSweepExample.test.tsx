import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TouchableSweepExample } from "@/games/tents/ui/TentsHowToPlayDialog/TouchableSweepExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const CELL_PX = 100;
const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "テントと木盤面" });
}

function getCenter(row: number, column: number) {
  return { clientX: (column - 0.5) * CELL_PX, clientY: (row - 0.5) * CELL_PX };
}

function readRow(row: number): (string | undefined)[] {
  return screen
    .getAllByRole("button", { name: new RegExp(`^${row}行`) })
    .map((cell) => cell.getAttribute("aria-label")?.split(" ")[1]);
}

function countHints(): number {
  return document.querySelectorAll("[data-hint-cells]").length;
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  });
}

beforeEach(() => {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableSweepExample />
    </HowToPlayExamplePanel>,
  );
  vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, CELL_PX * 4, CELL_PX * 4),
  );
  fireEvent.pointerDown(getBoard(), { ...touch, ...getCenter(2, 1) });
});

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

describe("TouchableSweepExample", () => {
  test("手がかりどおりになぞると、テントを残して空き地だけを張らない印にし、手がかりを消して元に戻せるようにすること", () => {
    const hintsBefore = countHints();
    fireEvent.pointerMove(getBoard(), { ...touch, ...getCenter(2, 4) });
    fireEvent.pointerUp(getBoard(), { ...touch, ...getCenter(2, 4) });

    const row = readRow(2);

    expect(row).toEqual(["張らない印", "張らない印", "テント", "張らない印"]);
    expect([hintsBefore, countHints()]).toEqual([1, 0]);
    expect(getResetButton().disabled).toBe(false);
    expect(
      vi
        .mocked(playSound)
        .mock.calls.map(([sound]) => (sound as SoundEffect).url),
    ).toEqual([expect.stringContaining("grass-grown")]);
  });

  test("なぞる例の盤面だけが、触れた指で画面を送らせないこと", () => {
    const locked = getBoard().classList.contains("touch-none");

    expect(locked).toBe(true);
  });

  test("なぞった後に元に戻すと、最初の姿と手がかりに戻ること", () => {
    fireEvent.pointerMove(getBoard(), { ...touch, ...getCenter(2, 4) });
    fireEvent.pointerUp(getBoard(), { ...touch, ...getCenter(2, 4) });
    fireEvent.click(getResetButton());

    const row = readRow(2);

    expect(row).toEqual(["空き地", "空き地", "テント", "空き地"]);
    expect(countHints()).toBe(1);
  });

  test("途中で縦へそれても、最初に動いた向きの行だけに生えること", () => {
    fireEvent.pointerMove(getBoard(), { ...touch, ...getCenter(2, 2) });
    fireEvent.pointerMove(getBoard(), { ...touch, ...getCenter(4, 2) });
    fireEvent.pointerUp(getBoard(), { ...touch, ...getCenter(4, 2) });

    const rows = [2, 3, 4].map(readRow);

    expect(rows).toEqual([
      ["張らない印", "張らない印", "テント", "空き地"],
      ["空き地", "空き地", "木", "空き地"],
      ["空き地", "空き地", "空き地", "空き地"],
    ]);
  });

  test("指を戻すと、離れたマスの張らない印が空き地に戻ること", () => {
    fireEvent.pointerMove(getBoard(), { ...touch, ...getCenter(2, 4) });
    fireEvent.pointerMove(getBoard(), { ...touch, ...getCenter(2, 2) });
    fireEvent.pointerUp(getBoard(), { ...touch, ...getCenter(2, 2) });

    const row = readRow(2);

    expect(row).toEqual(["張らない印", "張らない印", "テント", "空き地"]);
  });

  test("なぞりが打ち切られると、なぞり始める前の姿と手がかりに戻すこと", () => {
    fireEvent.pointerMove(getBoard(), { ...touch, ...getCenter(2, 4) });
    fireEvent.pointerCancel(getBoard(), touch);

    const row = readRow(2);

    expect(row).toEqual(["空き地", "空き地", "テント", "空き地"]);
    expect(countHints()).toBe(1);
    expect(getResetButton().disabled).toBe(true);
  });

  test("なぞらずに押しただけでは、本番と同じくテントを張り、手がかりを次へ進めないこと", () => {
    fireEvent.pointerUp(getBoard(), { ...touch, ...getCenter(2, 1) });

    const row = readRow(2);

    expect(row).toEqual(["テント", "空き地", "テント", "空き地"]);
    expect(countHints()).toBe(0);
  });
});
