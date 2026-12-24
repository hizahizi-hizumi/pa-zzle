import { cleanup, render } from "@testing-library/react";

import {
  TUTORIAL_CUE_HAND_ATTRIBUTE,
  TutorialCue,
} from "@/components/TutorialCue";

afterEach(cleanup);

function queryCues(kind: string): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>(`[data-tutorial-cue="${kind}"]`),
  );
}

describe("TutorialCue", () => {
  describe("印の無い所が押されていない印の場合", () => {
    beforeEach(() => {
      render(<TutorialCue kind="mark" recallId={null} />);
    });

    test("押す物に沿う印だけを描き、印を戻す線を描かないこと", () => {
      const marks = queryCues("mark");
      const recalls = queryCues("recall");
      const pointers = queryCues("pointer");

      expect(marks).toHaveLength(1);
      expect(marks[0]?.getAttribute("aria-hidden")).toBe("true");
      expect(recalls).toHaveLength(0);
      expect(pointers).toHaveLength(0);
    });
  });

  describe("印の無い所が押された印の場合", () => {
    let rerender: ReturnType<typeof render>["rerender"];
    let firstRecall: HTMLElement | undefined;

    beforeEach(() => {
      ({ rerender } = render(<TutorialCue kind="mark" recallId={1} />));
      firstRecall = queryCues("recall")[0];
    });

    test("印に重ねて、印を戻す線を描くこと", () => {
      const marks = queryCues("mark");

      expect(marks).toHaveLength(1);
      expect(firstRecall).toBeDefined();
    });

    test("もう一度押されると、印を戻す線を描き直すこと", () => {
      rerender(<TutorialCue kind="mark" recallId={2} />);

      const recalls = queryCues("recall");

      expect(recalls).toHaveLength(1);
      expect(recalls[0]).not.toBe(firstRecall);
    });

    test("同じ押し方のまま描き直しても、印を戻す線を作り直さないこと", () => {
      rerender(<TutorialCue kind="mark" recallId={1} />);

      const recalls = queryCues("recall");

      expect(recalls).toEqual([firstRecall]);
    });
  });

  describe("指さしの場合", () => {
    let rerender: ReturnType<typeof render>["rerender"];

    beforeEach(() => {
      ({ rerender } = render(<TutorialCue kind="pointer" recallId={null} />));
    });

    test("押す物に沿う印に加えて、読み上げない指を描くこと", () => {
      const marks = queryCues("mark");
      const pointers = queryCues("pointer");

      expect(marks).toHaveLength(1);
      expect(pointers).toHaveLength(1);
      expect(pointers[0]?.getAttribute("aria-hidden")).toBe("true");
    });

    test("印の無い所が押されると、指を残したまま印を戻す線を描くこと", () => {
      rerender(<TutorialCue kind="pointer" recallId={1} />);

      const pointers = queryCues("pointer");
      const recalls = queryCues("recall");

      expect(pointers).toHaveLength(1);
      expect(recalls).toHaveLength(1);
    });

    test("置き場所を指定しないと、押す物のすぐ下に指を置き、押すしぐさに波紋を添えること", () => {
      const pointer = queryCues("pointer")[0];
      const ripple = pointer?.querySelector(".animate-tutorial-tap-ripple");

      expect(pointer?.getAttribute("data-placement")).toBe("below");
      expect(ripple).not.toBeNull();
    });
  });

  describe("押す物の中央を指す指さしの場合", () => {
    beforeEach(() => {
      render(<TutorialCue kind="pointer" recallId={null} placement="center" />);
    });

    test("押す物の中央に指を置き、印も描くこと", () => {
      const marks = queryCues("mark");
      const pointer = queryCues("pointer")[0];

      expect(marks).toHaveLength(1);
      expect(pointer?.getAttribute("data-placement")).toBe("center");
    });

    test("押す物に重なって盤面の物に見えないよう、波紋を描かないこと", () => {
      const pointer = queryCues("pointer")[0];
      const ripple = pointer?.querySelector(".animate-tutorial-tap-ripple");

      expect(pointer).toBeDefined();
      expect(ripple).toBeNull();
    });
  });

  describe("スワイプの向きを渡した指さしの場合", () => {
    beforeEach(() => {
      render(<TutorialCue kind="pointer" recallId={null} swipe="left" />);
    });

    test("印を描き、指に滑る向きを持たせること", () => {
      const marks = queryCues("mark");
      const pointer = queryCues("pointer")[0];

      expect(marks).toHaveLength(1);
      expect(pointer?.getAttribute("data-swipe")).toBe("left");
    });

    test("押すしぐさと取り違えないよう、波紋を描かないこと", () => {
      const pointer = queryCues("pointer")[0];
      const ripple = pointer?.querySelector(".animate-tutorial-tap-ripple");

      expect(pointer).toBeDefined();
      expect(ripple).toBeNull();
    });
  });

  describe("滑る長さを渡した指さしの場合", () => {
    beforeEach(() => {
      render(
        <TutorialCue kind="pointer" recallId={null} swipe="up" swipeSpan={3} />,
      );
    });

    test("指に、その向きへ、印の枠その数分だけ滑る長さを持たせること", () => {
      const hand = document.querySelector<HTMLElement>(
        `[${TUTORIAL_CUE_HAND_ATTRIBUTE}]`,
      );

      expect(hand?.style.getPropertyValue("--tutorial-swipe-y")).toBe(
        "calc(3 * -100cqh)",
      );
    });
  });

  describe("なぞって着く所を渡した指さしの場合", () => {
    beforeEach(() => {
      render(
        <TutorialCue
          kind="pointer"
          recallId={null}
          placement="center"
          traceTo={{ x: "40px", y: "20px" }}
        />,
      );
    });

    test("指を、始めの所から着く所まで動かすこと", () => {
      const hand = document.querySelector<HTMLElement>(
        `[${TUTORIAL_CUE_HAND_ATTRIBUTE}]`,
      );

      expect(hand?.style.getPropertyValue("--tutorial-swipe-x")).toBe("40px");
      expect(hand?.style.getPropertyValue("--tutorial-swipe-y")).toBe("20px");
      expect(hand?.className).toContain("animate-tutorial-swipe");
    });

    test("動きを減らす設定では、指を始めの所からずらさないこと", () => {
      const hand = document.querySelector(`[${TUTORIAL_CUE_HAND_ATTRIBUTE}]`);

      expect(hand?.className).not.toMatch(/motion-reduce:-?translate/);
    });
  });

  describe("なぞる道を渡した指さしの場合", () => {
    const route = [
      { x: 0, y: 0 },
      { x: -1, y: 1 },
      { x: -1, y: 0 },
    ];
    const animate = vi.fn(() => ({ cancel: vi.fn() }));

    beforeEach(() => {
      animate.mockClear();
      Object.assign(HTMLElement.prototype, { animate });
    });

    afterEach(() => {
      Reflect.deleteProperty(HTMLElement.prototype, "animate");
      vi.restoreAllMocks();
    });

    function renderRoute() {
      return render(
        <TutorialCue
          kind="pointer"
          recallId={null}
          placement="center"
          outlined={false}
          route={route}
        />,
      );
    }

    function listMovedPlaces(): string[] {
      const [keyframes] = animate.mock.calls[0] as unknown as [Keyframe[]];
      const transforms = keyframes.map(({ transform }) => String(transform));
      return transforms.filter(
        (transform, index) => transform !== transforms[index - 1],
      );
    }

    test("押すしぐさをさせずに、道の順に指を動かすこと", () => {
      renderRoute();

      const pointer = queryCues("pointer")[0];
      const tapping = pointer?.querySelector(".animate-tutorial-tap");

      expect(tapping).toBeNull();
      expect(listMovedPlaces()).toEqual([
        "translate(0cqw, 0cqh)",
        "translate(-100cqw, 100cqh)",
        "translate(-100cqw, 0cqh)",
      ]);
    });

    test("動きを減らす設定では、滑らせずに道の所へ1つずつ置き直すこと", () => {
      vi.stubGlobal("matchMedia", () => ({ matches: true }));

      renderRoute();
      const [keyframes] = animate.mock.calls[0] as unknown as [Keyframe[]];
      vi.unstubAllGlobals();

      expect(listMovedPlaces()).toHaveLength(route.length);
      expect(keyframes.every(({ easing }) => easing === "step-end")).toBe(true);
    });

    test("同じ道のまま描き直しても、動きを始めからやり直させないこと", () => {
      const { rerender } = renderRoute();

      rerender(
        <TutorialCue
          kind="pointer"
          recallId={null}
          placement="center"
          outlined={false}
          route={route}
        />,
      );

      expect(animate).toHaveBeenCalledOnce();
    });
  });

  describe("輪郭を描かない指さしの場合", () => {
    beforeEach(() => {
      render(
        <TutorialCue kind="pointer" recallId={1} swipe="up" outlined={false} />,
      );
    });

    test("着く所の印と並んでも印が1つに見えるよう、指だけを描くこと", () => {
      const pointers = queryCues("pointer");
      const marks = queryCues("mark");
      const recalls = queryCues("recall");

      expect(pointers).toHaveLength(1);
      expect(marks).toHaveLength(0);
      expect(recalls).toHaveLength(0);
    });
  });

  describe("暗い地の上の印の場合", () => {
    beforeEach(() => {
      render(<TutorialCue kind="mark" recallId={1} ground="dark" />);
    });

    test("同じ印と印を戻す線を、線の色を明るくする包みの中に描くこと", () => {
      const marks = queryCues("mark");
      const recalls = queryCues("recall");

      expect(marks).toHaveLength(1);
      expect(recalls).toHaveLength(1);
      expect(marks[0]?.parentElement?.className).toContain("[--foreground:");
    });
  });

  describe("明るい地の上の印の場合", () => {
    beforeEach(() => {
      render(<TutorialCue kind="mark" recallId={null} ground="light" />);
    });

    test("同じ印を、配色によらず線を暗く縁を明るくする包みの中に描くこと", () => {
      const marks = queryCues("mark");

      const wrapper = marks[0]?.parentElement?.className ?? "";

      expect(marks).toHaveLength(1);
      expect(wrapper).toContain("[--foreground:oklch(0.145_0_0)]");
      expect(wrapper).toContain("[--background:oklch(1_0_0)]");
    });
  });

  describe("仕上げたことへの応えの場合", () => {
    beforeEach(() => {
      render(<TutorialCue kind="achievement" />);
    });

    test("次に押す所の印を描かず、読み上げない仕上げた印を描くこと", () => {
      const achievements = queryCues("achievement");
      const marks = queryCues("mark");

      expect(achievements).toHaveLength(1);
      expect(achievements[0]?.getAttribute("aria-hidden")).toBe("true");
      expect(marks).toHaveLength(0);
    });
  });

  describe("仕上げたことへの応えを角に置く場合", () => {
    beforeEach(() => {
      render(<TutorialCue kind="achievement" placement="corner" />);
    });

    test("仕上げた印を角に描くこと", () => {
      const achievement = queryCues("achievement")[0];

      expect(achievement?.getAttribute("data-placement")).toBe("corner");
    });
  });

  describe("手が成立した瞬間の合図の場合", () => {
    let rerender: ReturnType<typeof render>["rerender"];
    let firstAcknowledgement: HTMLElement | undefined;

    beforeEach(() => {
      ({ rerender } = render(<TutorialCue kind="acknowledgement" id={1} />));
      firstAcknowledgement = queryCues("acknowledgement")[0];
    });

    test("印を描かず、合図だけを描くこと", () => {
      const marks = queryCues("mark");

      expect(marks).toHaveLength(0);
      expect(firstAcknowledgement).toBeDefined();
    });

    test("次の手が成立すると、合図を描き直すこと", () => {
      rerender(<TutorialCue kind="acknowledgement" id={2} />);

      const acknowledgements = queryCues("acknowledgement");

      expect(acknowledgements).toHaveLength(1);
      expect(acknowledgements[0]).not.toBe(firstAcknowledgement);
    });
  });
});
