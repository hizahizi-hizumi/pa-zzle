import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { getBoxExtent } from "@/games/hakoiri-musume/ui/board/board-geometry";
import {
  bendRuleExample,
  exitRuleExamples,
  goalRuleExamples,
  slideRuleExample,
  turnOperationExample,
  twoTargetsRuleExample,
  widthRuleExamples,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-boards";
import { TouchableExample } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/TouchableExample";
import { playLayeredSound, playSound } from "@/lib/audio/sound-effects";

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
  vi.mocked(playLayeredSound).mockClear();
});

function renderInPanel(example: ReactElement): void {
  render(<HowToPlayExamplePanel resettable>{example}</HowToPlayExamplePanel>);
}

function getPiece(name: string): HTMLElement {
  return within(screen.getByRole("group")).getByRole("button", { name });
}

function hasPiece(name: string): boolean {
  return (
    within(screen.getByRole("group")).queryByRole("button", { name }) !== null
  );
}

function pressArrow(name: string, key: string): void {
  fireEvent.keyDown(getPiece(name), { key });
}

function hasCaption(name: string): boolean {
  return screen.queryByRole("figure", { name }) !== null;
}

function readHint(): { piece: string; directions: string } | null {
  const hint = screen.queryByTestId("move-hint");
  return (
    hint && {
      piece: hint.dataset.hintedPiece!,
      directions: hint.dataset.hintDirections!,
    }
  );
}

function readMarks(): Record<string, string> {
  return Object.fromEntries(
    screen
      .queryAllByTestId("direction-mark")
      .map((mark) => [mark.dataset.markDirection, mark.dataset.allowed]),
  );
}

function isResettable(): boolean {
  return !screen.getByRole<HTMLButtonElement>("button", {
    name: "例を元に戻す",
  }).disabled;
}

/** 1マス 100 px の箱を (0, 0) に置いた大きさ。 */
function getBoxPixelRect(layout: Parameters<typeof getBoxExtent>[0]): DOMRect {
  const { width, height } = getBoxExtent(layout);
  return new DOMRect(0, 0, width * 100, height * 100);
}

describe("TouchableExample", () => {
  describe("駒の周りに動かせる向きの札を付ける例の場合", () => {
    beforeEach(() => {
      renderInPanel(
        <TouchableExample caption="marks" example={slideRuleExample} />,
      );
    });

    test("最初は、ほかの駒の向きに ✕、空いた向きに ✓ を付け、通る向きの手がかりを出すこと", () => {
      const marks = readMarks();
      const hint = readHint();

      expect(marks).toEqual({
        up: "false",
        right: "false",
        down: "true",
        left: "true",
      });
      expect(hint).toEqual({ piece: "2", directions: "left" });
      expect(hasCaption("動かせる、動かせない")).toBe(true);
      expect(isResettable()).toBe(false);
    });

    test("空いたマスへ動かすと、札を今の盤面から付け直し、手がかりを消し、本番と同じ音を鳴らすこと", () => {
      pressArrow("小駒 2行2列", "ArrowLeft");

      const marks = readMarks();
      const hint = readHint();

      expect(hasPiece("小駒 2行1列")).toBe(true);
      expect(marks).toEqual({ up: "false", right: "true", down: "true" });
      expect(hint).toBeNull();
      expect(isResettable()).toBe(true);
      expect(playSound).toHaveBeenCalledOnce();
    });

    test("ほかの駒の向きへ動かそうとしても、何も変えず、音も鳴らさないこと", () => {
      pressArrow("小駒 2行2列", "ArrowRight");

      const hint = readHint();

      expect(hasPiece("小駒 2行2列")).toBe(true);
      expect(hint).not.toBeNull();
      expect(isResettable()).toBe(false);
      expect(playSound).not.toHaveBeenCalled();
    });
  });

  describe("駒を動かした後の場合", () => {
    beforeEach(() => {
      renderInPanel(
        <TouchableExample caption="marks" example={slideRuleExample} />,
      );
      pressArrow("小駒 2行2列", "ArrowLeft");
      vi.mocked(playSound).mockClear();
    });

    test("元に戻すボタンで、音を鳴らさずに始めの盤面と手がかりに戻すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "例を元に戻す" }));

      const hint = readHint();

      expect(hasPiece("小駒 2行2列")).toBe(true);
      expect(hint).not.toBeNull();
      expect(playSound).not.toHaveBeenCalled();
    });
  });

  describe("進む先がすべて空いた大きな駒の例の場合", () => {
    const labels = {
      allowed: "下へ動かせる",
      done: "下へ動かせた",
      disallowed: "下へ動かせない",
    };

    beforeEach(() => {
      renderInPanel(
        <TouchableExample
          caption="verdict"
          example={widthRuleExamples[0]}
          labels={labels}
        />,
      );
    });

    test("動かすと、動かせると言っていた判定を、動かせた結果に替えること", () => {
      const before = hasCaption(labels.allowed);
      pressArrow("娘 1行1列", "ArrowDown");

      const after = hasCaption(labels.done);

      expect(before).toBe(true);
      expect(after).toBe(true);
    });
  });

  describe("進む先の片方がふさがった大きな駒の例の場合", () => {
    const labels = {
      allowed: "下へ動かせる",
      done: "下へ動かせた",
      disallowed: "下へ動かせない",
    };

    beforeEach(() => {
      renderInPanel(
        <TouchableExample
          caption="verdict"
          example={widthRuleExamples[1]}
          labels={labels}
        />,
      );
    });

    test("最初は動かせないと判定し、通らない手の手がかりを出さないこと", () => {
      const hint = readHint();

      expect(hasCaption(labels.disallowed)).toBe(true);
      expect(hint).toBeNull();
    });

    test("ふさいでいる駒を横へずらしても、もう片方がふさがるので動かせない判定のままにすること", () => {
      pressArrow("小駒 3行1列", "ArrowRight");

      const disallowed = hasCaption(labels.disallowed);

      expect(disallowed).toBe(true);
    });
  });

  describe("小駒がL字のへこみに入った例を指でなぞる場合", () => {
    const { layout, hints, markedPieceIndex } = bendRuleExample;
    const pieces = bendRuleExample.pieces.map((piece, index) =>
      index === markedPieceIndex ? { ...piece, cell: 3 } : piece,
    );

    beforeEach(() => {
      renderInPanel(
        <TouchableExample
          caption="marks"
          example={{ layout, pieces, hints, markedPieceIndex }}
        />,
      );
      vi.spyOn(
        screen.getByRole("group"),
        "getBoundingClientRect",
      ).mockReturnValue(getBoxPixelRect(layout));
    });

    test("へこみの駒をL字より手前に置いてスクロールを止め、上へなぞると戻ること", () => {
      const small = getPiece("小駒 2行2列");
      const bend = getPiece("L字 2行1列");
      const smallClasses = [...small.classList];
      const bendClasses = [...bend.classList];
      const pointer = { pointerId: 1, pointerType: "touch", isPrimary: true };
      fireEvent.pointerDown(small, { ...pointer, clientX: 170, clientY: 170 });
      fireEvent.pointerMove(small, { ...pointer, clientX: 170, clientY: 70 });
      fireEvent.pointerUp(small, { ...pointer, clientX: 170, clientY: 70 });

      expect(smallClasses).toEqual(
        expect.arrayContaining(["z-1", "touch-none"]),
      );
      expect(bendClasses).not.toContain("z-1");
      expect(hasPiece("小駒 1行2列")).toBe(true);
    });
  });

  describe("起きることを言う例の場合", () => {
    const labels = { allowed: "右へ出る", done: "右へ出た" };

    beforeEach(() => {
      renderInPanel(
        <TouchableExample
          caption="event"
          example={exitRuleExamples[0]}
          labels={labels}
        />,
      );
    });

    test("動かすと、これから起きることを、起きたことに替えること", () => {
      const before = hasCaption(labels.allowed);
      pressArrow("娘 1行1列", "ArrowRight");

      const after = hasCaption(labels.done);

      expect(before).toBe(true);
      expect(after).toBe(true);
    });
  });

  describe("例を指でなぞる場合", () => {
    const boxRect = getBoxPixelRect(slideRuleExample.layout);

    beforeEach(() => {
      renderInPanel(
        <TouchableExample caption="marks" example={slideRuleExample} />,
      );
      vi.spyOn(
        screen.getByRole("group"),
        "getBoundingClientRect",
      ).mockReturnValue(boxRect);
    });

    test("空いたマスへなぞると、駒がついて行くこと", () => {
      const pointer = { pointerId: 1, pointerType: "touch", isPrimary: true };
      const board = screen.getByRole("group");
      fireEvent.pointerDown(board, { ...pointer, clientX: 170, clientY: 170 });
      fireEvent.pointerMove(board, { ...pointer, clientX: 70, clientY: 170 });
      fireEvent.pointerUp(board, { ...pointer, clientX: 70, clientY: 170 });

      expect(hasPiece("小駒 2行1列")).toBe(true);
    });

    test("駒を押している間は、手がかりと札を隠すこと", () => {
      fireEvent.pointerDown(screen.getByRole("group"), {
        pointerId: 1,
        pointerType: "touch",
        clientX: 170,
        clientY: 170,
      });

      const marks = readMarks();
      const hint = readHint();

      expect(marks).toEqual({});
      expect(hint).toBeNull();
    });

    test("右ボタンで駒を押しても、手がかりと札を残すこと", () => {
      fireEvent.pointerDown(getPiece("小駒 2行2列"), {
        pointerId: 1,
        pointerType: "mouse",
        button: 2,
        clientX: 170,
        clientY: 170,
      });

      const marks = readMarks();
      const hint = readHint();

      expect(Object.keys(marks)).toHaveLength(4);
      expect(hint).not.toBeNull();
    });

    test("手がかりの付いた駒と縦に動かせる駒の上でだけ、指のスクロールを止めること", () => {
      const locked = Array.from(
        screen
          .getByRole("group")
          .querySelectorAll<HTMLElement>("[data-touch-scroll-lock]"),
        (lock) => lock.dataset.touchScrollLock,
      );

      expect(locked).toEqual(["1", "2"]);
    });
  });

  describe("娘が出口の前に着く例の場合", () => {
    const labels = {
      allowed: "出られる",
      done: "完成",
      disallowed: "出られない",
    };

    beforeEach(() => {
      renderInPanel(
        <TouchableExample
          caption="verdict"
          example={goalRuleExamples[0]}
          labels={labels}
        />,
      );
    });

    test("着くと、完成と言って手を受け付けなくし、すべる音だけを鳴らしてクリア音は鳴らさないこと", () => {
      pressArrow("娘 1行1列", "ArrowDown");

      const daughter = getPiece("娘 2行1列");

      expect(daughter.hasAttribute("disabled")).toBe(true);
      expect(hasCaption(labels.done)).toBe(true);
      expect(playSound).toHaveBeenCalledOnce();
      expect(playLayeredSound).not.toHaveBeenCalled();
    });
  });

  describe("娘が2人の例の場合", () => {
    beforeEach(() => {
      renderInPanel(
        <TouchableExample caption="arrivals" example={twoTargetsRuleExample} />,
      );
    });

    test("妹を先に着かせると、着いたのは妹だけと言い、手がかりを姉に残すこと", () => {
      pressArrow("妹 2行1列", "ArrowUp");

      const arrived = hasCaption("途中・着いたのは妹だけ");
      const hint = readHint();

      expect(arrived).toBe(true);

      expect(hint).toEqual({ piece: "1", directions: "down" });
    });

    test("最初はまだ着いていないこと、1人が着くと誰が着いたかを、途中の言葉に添え、手がかりをもう1人へ移すこと", () => {
      const before = hasCaption("途中・2人とも着いていない");
      pressArrow("姉 3行1列", "ArrowDown");

      const after = hasCaption("途中・着いたのは姉だけ");
      const hint = readHint();

      expect(before).toBe(true);
      expect(after).toBe(true);
      expect(hint).toEqual({ piece: "0", directions: "up" });
    });
  });

  describe("娘が1人だけ着いた例の場合", () => {
    const { layout, hints } = twoTargetsRuleExample;
    const pieces = twoTargetsRuleExample.pieces.map((piece) =>
      piece.target === 0
        ? { ...piece, cell: layout.goals[0]!.placements[0]! }
        : piece,
    );

    beforeEach(() => {
      renderInPanel(
        <TouchableExample
          caption="arrivals"
          example={{ layout, pieces, hints: hints.slice(1) }}
        />,
      );
    });

    test("もう1人も着くと完成と言うこと", () => {
      pressArrow("妹 2行1列", "ArrowUp");

      const completed = hasCaption("完成");

      expect(completed).toBe(true);
    });
  });

  describe("角を曲がる例の場合", () => {
    beforeEach(() => {
      renderInPanel(<TouchableExample example={turnOperationExample} />);
    });

    test("途中まで動かすと、残りの道の手がかりを出すこと", () => {
      const before = readHint();
      pressArrow("小駒 1行1列", "ArrowDown");

      const after = readHint();

      expect(before?.directions).toBe("down down right right");
      expect(after?.directions).toBe("down right right");
    });
  });
});
