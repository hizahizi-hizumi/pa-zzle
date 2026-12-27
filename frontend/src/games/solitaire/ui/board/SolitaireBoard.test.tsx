import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { ComponentProps } from "react";

import { _private as cardPrivate } from "@/games/solitaire/puzzle/card";
import type { SolitaireSource } from "@/games/solitaire/puzzle/rules";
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

function installAnimations(
  finished: Promise<void> = new Promise<void>(() => undefined),
) {
  const animated: { element: HTMLElement; keyframes: Keyframe[] }[] = [];
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value(this: HTMLElement, keyframes: Keyframe[]) {
      animated.push({ element: this, keyframes });
      return {
        finished,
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

type Animated = ReturnType<typeof installAnimations>;

function listStartTransforms(animated: Animated) {
  return animated
    .map(({ keyframes }) => keyframes[0]?.transform)
    .filter((transform) => transform !== undefined);
}

function listElementsTurned(
  animated: Animated,
  visibility: "visible" | "hidden",
): Element[] {
  return animated
    .filter(({ keyframes }) => keyframes[0]?.visibility === visibility)
    .map(({ element }) => element);
}

function listMarks(elements: readonly Element[]): (string | null)[] {
  return elements.map(
    (element) =>
      element
        .querySelector("[data-suit-mark]")
        ?.getAttribute("data-suit-mark") ?? null,
  );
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

  describe("列から列へ並びを動かした場合", () => {
    const after: SolitaireState = {
      ...state,
      columns: [
        parseCards("5D"),
        parseCards("10H 9C 8H"),
        ...state.columns.slice(2),
      ],
    };
    let animated: ReturnType<typeof installAnimations>;
    let onCardMotionActivityChange: (active: boolean) => void;

    beforeEach(() => {
      installBoardSize();
      animated = installAnimations();
      onCardMotionActivityChange = vi.fn();
    });

    const operation = {
      id: 1,
      type: "moved",
      move: {
        kind: "transfer",
        source: { pile: "column", columnIndex: 0 },
        destination: { pile: "column", columnIndex: 1 },
        cardCount: 2,
      },
      stateBefore: state,
      isClearingMove: false,
    } as const;

    function renderMove(selectedSource: SolitaireSource | null = null) {
      const { rerender } = render(
        <SolitaireBoard {...createProps()} selectedSource={selectedSource} />,
      );
      rerender(
        <SolitaireBoard
          {...createProps()}
          state={after}
          operation={operation}
          onCardMotionActivityChange={onCardMotionActivityChange}
        />,
      );
    }

    describe("動きを減らす設定でない場合", () => {
      beforeEach(() => {
        stubReducedMotion(false);
        renderMove();
      });

      test("動かした2枚を、置き元の列の位置から置き先の列へ移すこと", () => {
        const starts = listStartTransforms(animated);

        expect(starts).toEqual([
          `translate(-${47 + 3}px, 0px)`,
          `translate(-${47 + 3}px, 0px)`,
        ]);
      });

      test("覆われる♥10の小さな印を隠し、大きな印だけを見せること", () => {
        const hidden = listElementsTurned(animated, "hidden");
        const shown = listElementsTurned(animated, "visible");

        expect(listMarks(hidden)).toEqual(["hearts"]);
        expect(listMarks(shown)).toContain("hearts");
      });

      test("札が動いている間は、動いていることを知らせ続けること", () => {
        expect(onCardMotionActivityChange).toHaveBeenLastCalledWith(true);
      });
    });

    describe("選んで持ち上げた並びを動かした場合", () => {
      beforeEach(() => {
        stubReducedMotion(false);
        renderMove({ pile: "column", columnIndex: 0 });
      });

      test("持ち上げて見せていた位置から動かし始めること", () => {
        const starts = listStartTransforms(animated);

        expect(starts).toEqual([
          `translate(-${47 + 3}px, -5px)`,
          `translate(-${47 + 3}px, -5px)`,
        ]);
      });
    });

    describe("札が置き先に着いた場合", () => {
      beforeEach(async () => {
        stubReducedMotion(false);
        installAnimations(Promise.resolve());
        renderMove();
        await act(() => Promise.resolve());
      });

      test("動き終えたことを知らせること", () => {
        expect(onCardMotionActivityChange).toHaveBeenLastCalledWith(false);
      });
    });

    describe("動きを減らす設定の場合", () => {
      beforeEach(() => {
        stubReducedMotion(true);
        renderMove();
      });

      test("札を動かさず、動いていると知らせないこと", () => {
        expect(animated).toEqual([]);
        expect(onCardMotionActivityChange).not.toHaveBeenCalled();
      });
    });
  });

  describe("山札の中身を見ながら、最後の捨て札を列へ運んだ場合", () => {
    const longColumn = parseCards("KS QH JS 10D 9S 8D 7S 6D 5S 4H 3S");
    const before: SolitaireState = {
      ...state,
      columns: [longColumn, parseCards("3C"), ...state.columns.slice(2)],
      stock: [],
    };
    let animated: ReturnType<typeof installAnimations>;

    beforeEach(() => {
      installBoardSize(420);
      stubReducedMotion(false);
      animated = installAnimations();
      const stockPreview = { visible: true, onToggle: vi.fn() };
      const { rerender } = render(
        <SolitaireBoard
          {...createProps()}
          state={before}
          stockPreview={stockPreview}
        />,
      );
      rerender(
        <SolitaireBoard
          {...createProps()}
          state={{
            ...before,
            columns: [
              longColumn,
              parseCards("3C 2H"),
              ...before.columns.slice(2),
            ],
            waste: [],
          }}
          operation={{
            id: 1,
            type: "moved",
            move: {
              kind: "transfer",
              source: { pile: "waste" },
              destination: { pile: "column", columnIndex: 1 },
              cardCount: 1,
            },
            stateBefore: before,
            isClearingMove: false,
          }}
          stockPreview={stockPreview}
        />,
      );
    });

    test("詰めていた列の、奥の1枚を除く札を、見えていた位置から広げること", () => {
      const spreading = listStartTransforms(animated).filter((transform) =>
        /^translate\(0, -[\d.]+px\)$/.test(String(transform)),
      );

      expect(spreading).toHaveLength(longColumn.length - 1);
    });
  });

  describe("札が山の一番上へ動く場合", () => {
    const arrivalCases = [
      [
        "札のある組札へ運ぶと、下になる札",
        {
          kind: "transfer",
          source: { pile: "waste" },
          destination: { pile: "foundation" },
          cardCount: 1,
        },
        { waste: [], foundations: { ...state.foundations, hearts: 2 } },
        "♥の組札、♥2",
        "A",
      ],
      [
        "山札をめくると、下になる捨て札",
        { kind: "draw" },
        { stock: parseCards("KS"), waste: parseCards("2H QS") },
        "捨て札、♠Q",
        "2",
      ],
      [
        "捨て札を山札に戻すと、空の山札の枠",
        { kind: "recycle" },
        { stock: parseCards("2H"), waste: [] },
        "山札、残り1枚",
        "",
      ],
    ] as const;

    test.each(arrivalCases)(
      "%sを、着くまで見せること",
      (_, move, after, name, rank) => {
        installBoardSize();
        stubReducedMotion(false);
        const animated = installAnimations();
        const stateBefore =
          move.kind === "recycle" ? { ...state, stock: [] } : state;

        const { rerender } = render(
          <SolitaireBoard {...createProps()} state={stateBefore} />,
        );
        rerender(
          <SolitaireBoard
            {...createProps()}
            state={{ ...stateBefore, ...after }}
            operation={{
              id: 1,
              type: "moved",
              move,
              stateBefore,
              isClearingMove: false,
            }}
          />,
        );

        const shown = listElementsTurned(animated, "visible");
        expect(
          shown.map((element) => [
            element.closest("button")?.getAttribute("aria-label"),
            element.textContent,
          ]),
        ).toEqual([[name, rank]]);
      },
    );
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

      test("選んだ並びの札とその影を置けない列へ向けて戻し、置けない列を当たった向きへ押すこと", () => {
        const targets = animated
          .filter(({ keyframes }) => keyframes[0]?.transform !== undefined)
          .map(({ element }) =>
            element.closest("button")?.getAttribute("aria-label"),
          );

        expect(targets).toEqual([
          "列1、♦5 ♣9 ♥8",
          "列1、♦5 ♣9 ♥8",
          "列1、♦5 ♣9 ♥8",
          "列4、♣3",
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

      test("押した山を横に揺らすこと", () => {
        const targets = animated.map(({ element }) =>
          element.getAttribute("aria-label"),
        );

        expect(targets).toEqual(["列3、空"]);
      });
    });
  });

  describe("クリアの手を打った場合", () => {
    let props: ComponentProps<typeof SolitaireBoard>;

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      props = {
        ...createProps(),
        operation: {
          id: 1,
          type: "moved",
          move: {
            kind: "transfer",
            source: { pile: "column", columnIndex: 1 },
            destination: { pile: "foundation" },
            cardCount: 1,
          },
          stateBefore: state,
          isClearingMove: true,
        },
        onClearAnimationComplete: vi.fn(),
      };
      render(<SolitaireBoard {...props} />);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("組札を照らし終えたらクリア演出の完了を知らせること", async () => {
      await vi.runAllTimersAsync();

      expect(props.onClearAnimationComplete).toHaveBeenCalledOnce();
    });
  });
});
