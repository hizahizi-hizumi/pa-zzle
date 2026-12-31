import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";

import { _private as cardPrivate } from "@/games/solitaire/puzzle/card";
import {
  emptySolitaireFoundations,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import { SolitaireBoard } from "@/games/solitaire/ui/board/SolitaireBoard";

const { parseSolitaireCard } = cardPrivate;

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
  Reflect.deleteProperty(window, "ResizeObserver");
  vi.unstubAllGlobals();
});

function installBoardSize(height = 900) {
  window.ResizeObserver = vi.fn(function ResizeObserver(
    callback: ResizeObserverCallback,
  ) {
    return {
      observe() {
        callback(
          [{ contentRect: { width: 372, height } } as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      },
      unobserve() {},
      disconnect() {},
    };
  }) as unknown as typeof ResizeObserver;
}

function installAnimations() {
  const animated: { element: HTMLElement; keyframes: Keyframe[] }[] = [];
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value(this: HTMLElement, keyframes: Keyframe[]) {
      animated.push({ element: this, keyframes });
      return {
        finished: new Promise<void>(() => undefined),
        finish() {},
        cancel() {},
      } as unknown as Animation;
    },
  });
  return animated;
}

function stubReducedMotion(reduced: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduced })),
  );
}

function parseCards(text: string) {
  return text === ""
    ? []
    : text.split(" ").map((card) => parseSolitaireCard(card)!);
}

const state: SolitaireState = {
  columns: [
    parseCards("5D 9C 8H"),
    parseCards("10H"),
    [],
    parseCards("3C"),
    parseCards("4D"),
    parseCards("6S"),
    parseCards("JD"),
  ],
  stock: parseCards("QS KS"),
  waste: parseCards("2H"),
  foundations: { ...emptySolitaireFoundations, hearts: 1 },
};

function createProps(): ComponentProps<typeof SolitaireBoard> {
  return {
    state,
    selectedSource: null,
    operation: null,
    interactionDisabled: false,
    onSelectPile: vi.fn(),
  };
}

describe("SolitaireBoard", () => {
  describe("プレイ中の場合", () => {
    let props: ComponentProps<typeof SolitaireBoard>;

    beforeEach(() => {
      props = { ...createProps(), selectedSource: { pile: "waste" } };
      render(<SolitaireBoard {...props} />);
    });

    const pileCases = [
      ["山札、残り2枚", { pile: "stock" }],
      ["捨て札、♥2", { pile: "waste" }],
      ["♥の組札、♥A", { pile: "foundation", suit: "hearts" }],
      ["♠の組札、なし", { pile: "foundation", suit: "spades" }],
      ["列1、♦5 ♣9 ♥8", { pile: "column", columnIndex: 0 }],
      ["列3、空", { pile: "column", columnIndex: 2 }],
    ] as const;

    test.each(pileCases)(
      "「%s」の山を押すと、その山を知らせること",
      (name, pile) => {
        fireEvent.click(screen.getByRole("button", { name }));

        expect(props.onSelectPile).toHaveBeenCalledWith(pile);
      },
    );

    test("置き元に選んだ山だけを押された状態にすること", () => {
      const pressed = screen
        .getAllByRole("button", { pressed: true })
        .map((button) => button.getAttribute("aria-label"));

      expect(pressed).toEqual(["捨て札、♥2"]);
    });
  });

  describe("山札の中身を見ている場合", () => {
    let onToggle: () => void;

    beforeEach(() => {
      installBoardSize();
      onToggle = vi.fn();
      render(
        <SolitaireBoard
          {...createProps()}
          stockPreview={{ visible: true, onToggle }}
        />,
      );
    });

    test("盤面の下に山札の中身を出すこと", () => {
      const list = screen.queryByRole("list", { name: "山札の中身" });

      expect(list).not.toBeNull();
    });

    test("ボタンを押すと、閉じるよう知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "山札の中身を見る" }));

      expect(onToggle).toHaveBeenCalledOnce();
    });
  });

  describe("山札と捨て札が無くなった場合", () => {
    beforeEach(() => {
      installBoardSize();
      render(
        <SolitaireBoard
          {...createProps()}
          state={{ ...state, stock: [], waste: [] }}
          stockPreview={{ visible: true, onToggle: vi.fn() }}
        />,
      );
    });

    test("山札の中身を出さず、ボタンを押せなくすること", () => {
      const list = screen.queryByRole("list", { name: "山札の中身" });
      const button = screen.getByRole("button", { name: "山札の中身を見る" });

      expect(list).toBeNull();
      expect(button.hasAttribute("disabled")).toBe(true);
      expect(button.getAttribute("aria-pressed")).toBe("false");
    });
  });

  describe("操作を受け付けない場合", () => {
    let props: ComponentProps<typeof SolitaireBoard>;

    beforeEach(() => {
      props = { ...createProps(), interactionDisabled: true };
      render(<SolitaireBoard {...props} />);
    });

    test("山を押しても知らせないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "山札、残り2枚" }));

      expect(props.onSelectPile).not.toHaveBeenCalled();
    });
  });

  describe("動きを減らす設定で、置けない山を押した場合", () => {
    const refusalCases = [
      ["札のある列では、一番手前の札", 0, "列1、♦5 ♣9 ♥8", "8"],
      ["空の列では、枠", 2, "列3、空", ""],
    ] as const;

    test.each(refusalCases)(
      "%sの縁だけを太くすること",
      (_, columnIndex, name, rank) => {
        installBoardSize();
        stubReducedMotion(true);
        const animated = installAnimations();

        render(
          <SolitaireBoard
            {...createProps()}
            selectedSource={{ pile: "column", columnIndex: 1 }}
            operation={{
              id: 1,
              type: "invalid",
              pile: { pile: "column", columnIndex },
            }}
          />,
        );

        expect(
          animated.map(({ element, keyframes }) => [
            element.closest("button")?.getAttribute("aria-label"),
            element.textContent,
            "outline" in keyframes[0]!,
          ]),
        ).toEqual([[name, rank, true]]);
      },
    );
  });

  describe("選びが替わった場合", () => {
    test("新しく選んだ並びとその影を下から持ち上げ、前に選んでいた札を上から下ろすこと", () => {
      installBoardSize();
      stubReducedMotion(false);
      const animated = installAnimations();
      const { rerender } = render(
        <SolitaireBoard
          {...createProps()}
          selectedSource={{ pile: "column", columnIndex: 1 }}
        />,
      );
      rerender(
        <SolitaireBoard
          {...createProps()}
          selectedSource={{ pile: "column", columnIndex: 0 }}
        />,
      );

      const moves = animated.map(({ element, keyframes }) => [
        element.closest("button")?.getAttribute("aria-label"),
        String(keyframes[0]?.translate).includes("-") ? "下ろす" : "持ち上げる",
      ]);

      expect(moves).toEqual([
        ["列2、♥10", "下ろす"],
        ["列1、♦5 ♣9 ♥8", "持ち上げる"],
        ["列1、♦5 ♣9 ♥8", "持ち上げる"],
        ["列1、♦5 ♣9 ♥8", "持ち上げる"],
      ]);
    });
  });

  describe("置けない山を選んだ場合", () => {
    let animated: ReturnType<typeof installAnimations>;

    beforeEach(() => {
      installBoardSize();
      stubReducedMotion(false);
      animated = installAnimations();
    });

    describe("置き元を選んでいる場合", () => {
      beforeEach(() => {
        const { rerender } = render(
          <SolitaireBoard
            {...createProps()}
            selectedSource={{ pile: "column", columnIndex: 0 }}
          />,
        );
        rerender(
          <SolitaireBoard
            {...createProps()}
            selectedSource={{ pile: "column", columnIndex: 0 }}
            operation={{
              id: 1,
              type: "invalid",
              pile: { pile: "column", columnIndex: 3 },
            }}
          />,
        );
      });

      test("選んだ並びの札とその影だけを、置けない列へ向けて寄せて戻すこと", () => {
        const targets = animated
          .filter(({ keyframes }) => keyframes[0]?.translate !== undefined)
          .map(({ element }) =>
            element.closest("button")?.getAttribute("aria-label"),
          );

        expect(targets).toEqual([
          "列1、♦5 ♣9 ♥8",
          "列1、♦5 ♣9 ♥8",
          "列1、♦5 ♣9 ♥8",
        ]);
      });
    });

    describe("置き元を選んでいない場合", () => {
      beforeEach(() => {
        render(
          <SolitaireBoard
            {...createProps()}
            operation={{
              id: 1,
              type: "invalid",
              pile: { pile: "column", columnIndex: 2 },
            }}
          />,
        );
      });

      test("押した山を横に寄せること", () => {
        const targets = animated.map(({ element }) =>
          element.getAttribute("aria-label"),
        );

        expect(targets).toEqual(["列3、空"]);
      });
    });
  });
});
