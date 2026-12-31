import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { LINE_CONNECT_BLOCKED_MARK_MS } from "@/games/line-connect/ui/board/animate-notice";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import {
  bastingExamples,
  connectRuleExample,
  coverageRuleExamples,
  crossingRuleExample,
  drawOperationExample,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/TouchableExample";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
});

function renderInPanel(example: ReactElement): void {
  render(<HowToPlayExamplePanel resettable>{example}</HowToPlayExamplePanel>);
}

// 見えない判定は読み上げから外れるので、図のアクセシブル名で取得できる。
function readCaption(): string {
  let caption = "";
  screen.getByRole("figure", {
    name: (name) => {
      caption = name;
      return true;
    },
  });
  return caption;
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: /盤面 3行3列$/ });
}

function atCell(cell: number) {
  return {
    pointerId: 1,
    pointerType: "mouse",
    isPrimary: true,
    button: 0,
    clientX: ((cell % 3) + 0.5) * 100,
    clientY: (Math.floor(cell / 3) + 0.5) * 100,
  };
}

function trace(cells: readonly number[]): void {
  const board = getBoard();
  vi.spyOn(board, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 300, 300),
  );
  fireEvent.pointerDown(board, atCell(cells[0]!));
  for (const cell of cells.slice(1)) {
    fireEvent.pointerMove(board, atCell(cell));
  }
  fireEvent.pointerUp(board, atCell(cells.at(-1)!));
}

function getCell(name: RegExp): HTMLElement {
  return within(getBoard()).getByRole("button", { name });
}

function getResetButton(): HTMLButtonElement {
  return screen.getByRole("button", { name: "例を元に戻す" });
}

function countParts(part: keyof typeof lineConnectFigureParts): number {
  return getBoard().querySelectorAll(`[${lineConnectFigureParts[part]}]`)
    .length;
}

function listCandidateMarks(): string[] {
  return Array.from(
    screen.getByRole("figure").querySelectorAll("[data-candidate-cell]"),
    (mark) =>
      `${mark.getAttribute("data-candidate-cell")}:${mark.getAttribute("data-candidate-verdict")}`,
  );
}

function getHint(kind: "press" | "trace"): string | null {
  return (
    screen
      .getByRole("figure")
      .querySelector(`[data-how-to-play-${kind}-hint]`)
      ?.closest("[data-hinted-cell]")
      ?.getAttribute("data-hinted-cell") ?? null
  );
}

function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) =>
      (sound as SoundEffect & { url: string }).url
        .split("/")
        .at(-1)
        ?.replace(/\..*$/, ""),
    );
}

describe("TouchableExample", () => {
  describe("つなぐルールの例の場合", () => {
    beforeEach(() => {
      renderInPanel(
        <TouchableExample example={connectRuleExample} caption="connect" />,
      );
    });

    test("触る前は、印の凡例だけを出し、音も元に戻すボタンも出さないこと", () => {
      expect(readCaption()).toBe("つなげる、通れない");
      expect(listCandidateMarks()).toEqual(["5:allowed", "7:disallowed"]);
      expect(getHint("press")).toBe("5");
      expect(getResetButton().disabled).toBe(true);
      expect(playSound).not.toHaveBeenCalled();
    });

    test("違う数字の丸へなぞると、本番と同じ音で弾き、輪が消えてから印を戻すこと", () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      trace([4, 7]);
      const marksDuringRing = listCandidateMarks();
      act(() => {
        vi.advanceTimersByTime(LINE_CONNECT_BLOCKED_MARK_MS);
      });
      vi.useRealTimers();

      expect(readCaption()).toBe("通れない・違う数字の丸");
      expect(marksDuringRing).toEqual(["5:allowed"]);
      expect(listCandidateMarks()).toEqual(["5:allowed", "7:disallowed"]);
      expect(countParts("refusedTerminal")).toBe(2);
      expect(listPlayedSounds()).toEqual(["blocked"]);
    });

    test.each([
      ["通れない丸", 7],
      ["線の始まりの丸", 0],
    ])("%sを押しても、印と凡例を出し続けること", (_, cell) => {
      trace([cell]);

      expect(readCaption()).toBe("つなげる、通れない");
      expect(listCandidateMarks()).toEqual(["5:allowed", "7:disallowed"]);
    });

    test("隣に丸の無い所まで線を縮めると、途中と言うこと", () => {
      trace([4, 3]);

      expect(readCaption()).toBe("途中");
      expect(listCandidateMarks()).toEqual([]);
    });

    test("同じ数字の丸へなぞると、つながったことを出し、元に戻せること", () => {
      trace([4, 5]);
      const connected = readCaption();
      const played = listPlayedSounds();
      const marksAfterConnected = listCandidateMarks();
      fireEvent.click(getResetButton());

      expect(connected).toBe("つながった");
      expect(played).toEqual(["thread-tied"]);
      expect(marksAfterConnected).toEqual([]);
      expect(readCaption()).toBe("つなげる、通れない");
    });
  });

  describe("全部埋めるルールの例の場合", () => {
    beforeEach(() => {
      renderInPanel(
        <TouchableExample
          example={coverageRuleExamples.uncovered}
          caption="coverage"
        />,
      );
    });

    test("埋めると、クリア音を鳴らさずに完成へ変わること", () => {
      const before = readCaption();
      const leftoverCount = countParts("leftoverCell");
      trace([0, 3, 4]);
      const midway = readCaption();
      trace([4, 1, 2, 5]);
      const after = readCaption();

      expect([before, midway, after]).toEqual([
        "未完成・空きマスが2個ある",
        "途中",
        "完成",
      ]);
      expect(leftoverCount).toBe(2);
      expect(listPlayedSounds().at(-1)).toBe("thread-tied");
    });
  });

  describe("交わらないルールの例の場合", () => {
    beforeEach(() => {
      renderInPanel(
        <TouchableExample example={crossingRuleExample} caption="crossing" />,
      );
    });

    test("触る前は、つながっている線を言い、横切らない向きへの手がかりを出すこと", () => {
      const caption = readCaption();
      const hint = getHint("trace");

      expect(caption).toBe("2の線はつながっている");
      expect(hint).toBe("8");
    });

    test("横切ると、切れた線を言うこと", () => {
      trace([5, 4]);
      const caption = readCaption();

      expect(caption).toBe("2の線が切れた");
      expect(listPlayedSounds()).toEqual(["thread-cut"]);
    });

    test("横切らずにつなぐと、両方つながったと言うこと", () => {
      trace([5, 8, 7, 6]);
      const caption = readCaption();

      expect(caption).toBe("両方つながった");
    });
  });

  describe("下書きの線の例の場合", () => {
    beforeEach(() => {
      renderInPanel(<TouchableExample example={bastingExamples.draw} />);
    });

    test("引く音と消す音を鳴らすこと", () => {
      trace([1, 4]);
      trace([4]);

      expect(listPlayedSounds()).toEqual(["thread-drawn", "thread-pulled"]);
    });
  });

  describe("キーボードで操作する場合", () => {
    beforeEach(() => {
      renderInPanel(<TouchableExample example={drawOperationExample} />);
    });

    test("選んだ丸から、矢印キーの向きへ線を延ばすこと", () => {
      const terminal = getCell(/^1行1列/);
      terminal.focus();
      fireEvent.keyDown(terminal, { key: "ArrowRight" });

      expect(getCell(/^1行2列/).getAttribute("aria-label")).toBe(
        "1行2列 線1 選択中",
      );
    });

    test("選びを外すと、矢印キーでマスを移ること", () => {
      const terminal = getCell(/^1行1列/);
      terminal.focus();
      fireEvent.click(terminal);
      fireEvent.keyDown(terminal, { key: "ArrowRight" });

      expect(document.activeElement?.getAttribute("aria-label")).toBe(
        "1行2列 空きマス",
      );
    });
  });
});
