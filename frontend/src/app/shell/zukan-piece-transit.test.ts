import type { Mock } from "vitest";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  subscribeZukanPieceFramed,
  zukanPieceEnterCarrier,
  zukanPieceHomeCarrier,
  zukanPieceReturnCarrier,
  zukanPieceSettleCarrier,
  zukanPieceStowCarrier,
} from "@/app/shell/zukan-piece-transit";
import { playPieceFramedSound } from "@/components/app-decision-sound";
import {
  isZukanPieceHeldOver,
  takeHeldZukanPiece,
} from "@/features/zukan/ui/zukan-held-piece";
import { rememberZukanPlayPiece } from "@/features/zukan/ui/zukan-play-piece";
import { registerZukanResultPieceFrontAligner } from "@/features/zukan/ui/zukan-result-piece-pose";

vi.mock("@/components/app-decision-sound", () => ({
  playPieceFramedSound: vi.fn(),
}));

const RESULT_HTML = `
  <span data-result-emblem="">
    <svg data-zukan-result-piece="" viewBox="-0.5 -0.5 2 2"><path d="M0,0 Z" /></svg>
  </span>
`;

function stubAnimate() {
  const animate = vi.fn((_keyframes: Keyframe[]) => ({
    finished: Promise.resolve(),
    cancel: vi.fn(),
  }));
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: animate,
  });
  Object.defineProperty(Element.prototype, "getAnimations", {
    configurable: true,
    value: () => [],
  });
  return animate;
}

function carriedPiece(): Element | null {
  return document.querySelector("[data-zukan-carried-piece]");
}

function resultEmblem(): HTMLElement {
  return document.querySelector("[data-result-emblem]") as HTMLElement;
}

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "animate");
  Reflect.deleteProperty(Element.prototype, "getAnimations");
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("style");
});

describe("zukanPieceSettleCarrier", () => {
  describe("結果にピースが添えられている場合", () => {
    beforeEach(() => {
      document.body.innerHTML = RESULT_HTML;
    });

    test("解いた画面を絞る先として、ピースの形を渡すこと", () => {
      zukanPieceSettleCarrier.after?.(Promise.resolve());
      const mask = document.documentElement.style.getPropertyValue(
        "--screen-piece-mask",
      );

      expect(mask.startsWith('url("data:image/svg+xml,')).toBe(true);
    });
  });

  describe("結果にピースが添えられていない場合", () => {
    beforeEach(() => {
      document.documentElement.style.setProperty(
        "--screen-piece-mask",
        'url("data:,")',
      );
      document.documentElement.style.setProperty("--screen-piece-scale", "0.1");
    });

    test("前に渡したピースの形を残さないこと", () => {
      zukanPieceSettleCarrier.after?.(Promise.resolve());
      const mask = document.documentElement.style.getPropertyValue(
        "--screen-piece-mask",
      );

      expect(mask).toBe("");
    });

    test("前に渡したピースの大きさを残さないこと", () => {
      zukanPieceSettleCarrier.after?.(Promise.resolve());
      const scale = document.documentElement.style.getPropertyValue(
        "--screen-piece-scale",
      );

      expect(scale).toBe("");
    });
  });
});

describe("zukanPieceEnterCarrier", () => {
  describe("台紙に入るピースの印がある場合", () => {
    beforeEach(() => {
      document.body.innerHTML =
        '<button data-zukan-play-entry-emerge=""></button>';
      const piece = document.querySelector("button") as HTMLElement;
      piece.getBoundingClientRect = () => new DOMRect(100, 200, 40, 40);
      vi.stubGlobal("innerWidth", 400);
      vi.stubGlobal("innerHeight", 800);
      rememberZukanPlayPiece("problem-1", "M0,0 Z");
    });

    test("画面になって広がるピースの形を渡すこと", () => {
      zukanPieceEnterCarrier.before?.();
      const mask = document.documentElement.style.getPropertyValue(
        "--screen-piece-mask",
      );

      expect(mask.startsWith('url("data:image/svg+xml,')).toBe(true);
    });

    test("持ち上がる元として、台紙のピースの位置と大きさを渡すこと", () => {
      zukanPieceEnterCarrier.before?.();
      const style = document.documentElement.style;

      expect([
        style.getPropertyValue("--screen-piece-dx"),
        style.getPropertyValue("--screen-piece-dy"),
        style.getPropertyValue("--screen-piece-scale"),
      ]).toEqual(["-80px", "-180px", "0.1"]);
    });

    test("入る動きを見せること", () => {
      zukanPieceEnterCarrier.before?.();
      const entering = document.documentElement.style.getPropertyValue(
        "--screen-piece-entering",
      );

      expect(entering).toBe("1");
    });
  });

  describe("台紙に入るピースの印が無い場合", () => {
    beforeEach(() => {
      document.documentElement.style.setProperty(
        "--screen-piece-mask",
        'url("data:,")',
      );
    });

    test("動かさずに入ること", () => {
      zukanPieceEnterCarrier.before?.();
      const entering = document.documentElement.style.getPropertyValue(
        "--screen-piece-entering",
      );

      expect(entering).toBe("0");
    });

    test("前に渡したピースの形を残さないこと", () => {
      zukanPieceEnterCarrier.before?.();
      const mask = document.documentElement.style.getPropertyValue(
        "--screen-piece-mask",
      );

      expect(mask).toBe("");
    });
  });
});

describe("zukanPieceReturnCarrier", () => {
  describe("ピースを動かせる場合", () => {
    beforeEach(() => {
      stubAnimate();
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: false })),
      );
      document.body.innerHTML = RESULT_HTML;
    });

    test("行き来の前に、結果のピースを運べる層へ写して、結果のピースを隠すこと", () => {
      zukanPieceReturnCarrier.before?.();
      const emblemVisibility = resultEmblem().style.visibility;

      expect(carriedPiece()).not.toBeNull();
      expect(emblemVisibility).toBe("hidden");
    });

    describe("戻った先に元のマスが無い場合", () => {
      beforeEach(() => {
        zukanPieceReturnCarrier.before?.();
        document.querySelector("[data-result-emblem]")?.remove();
      });

      test("運んだピースを消すこと", async () => {
        await zukanPieceReturnCarrier.after?.(Promise.resolve());

        expect(carriedPiece()).toBeNull();
      });
    });

    describe("戻った先の元のマスがまだ描かれていない場合", () => {
      const squareDrawWaitMs = 900;
      let landing: Promise<"landed" | "waiting">;

      beforeEach(() => {
        zukanPieceReturnCarrier.before?.();
        landing = Promise.resolve(
          zukanPieceReturnCarrier.after?.(Promise.resolve()),
        ).then(() => "landed" as const);
      });

      test("飛ばされたら、マスが描かれるのを待たずに運ぶ動きを終えること", async () => {
        zukanPieceReturnCarrier.skip?.();
        const outcome = await Promise.race([
          landing,
          new Promise<"waiting">((resolve) =>
            setTimeout(() => resolve("waiting"), squareDrawWaitMs / 3),
          ),
        ]);

        expect(outcome).toBe("landed");
        expect(carriedPiece()).toBeNull();
      });
    });

    describe("元のマスが、前回からの変化で押されるのを待っている場合", () => {
      beforeEach(() => {
        zukanPieceReturnCarrier.before?.();
        document.body.insertAdjacentHTML(
          "beforeend",
          '<button type="button" data-piece-shape="0,1,-1,0" aria-current="true" data-change-stage="waiting" data-change-lift="2.8"><svg></svg></button>',
        );
      });

      test("運んだピースをマスに着けず、上に浮かせたまま押す演出へ渡すこと", async () => {
        await zukanPieceReturnCarrier.after?.(Promise.resolve());
        const square = document.querySelector("[data-piece-shape]") as Element;
        const isHeld = isZukanPieceHeldOver(square);

        expect(isHeld).toBe(true);
        expect(carriedPiece()).not.toBeNull();
      });

      test("押す演出が手放すと、運んだピースと影を残さないこと", async () => {
        await zukanPieceReturnCarrier.after?.(Promise.resolve());
        const square = document.querySelector("[data-piece-shape]") as Element;
        takeHeldZukanPiece(square)?.letGo();
        const remaining = document.querySelectorAll("body > svg");

        expect(remaining).toHaveLength(0);
      });

      test("飛ばされたら、運んだピースを取り除くこと", async () => {
        await zukanPieceReturnCarrier.after?.(Promise.resolve());
        zukanPieceReturnCarrier.skip?.();

        expect(carriedPiece()).toBeNull();
      });
    });

    describe("元のマスの色が変わらない場合", () => {
      beforeEach(() => {
        zukanPieceReturnCarrier.before?.();
        document.body.insertAdjacentHTML(
          "beforeend",
          '<button type="button" data-piece-shape="0,1,-1,0" aria-current="true"><svg></svg></button>',
        );
      });

      test("はめたピースをすぐマスへ替えること", async () => {
        await zukanPieceReturnCarrier.after?.(Promise.resolve());
        await vi.waitFor(() => expect(carriedPiece()).toBeNull());

        expect(carriedPiece()).toBeNull();
      });
    });
  });

  describe("結果のピースを立体で回している場合", () => {
    const order: string[] = [];
    let unregister: () => void;

    beforeEach(() => {
      stubAnimate();
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: false })),
      );
      document.body.innerHTML = RESULT_HTML;
      order.length = 0;
      unregister = registerZukanResultPieceFrontAligner(async () => {
        order.push(carriedPiece() === null ? "aligned" : "aligned-after-lift");
      });
    });

    afterEach(() => {
      unregister();
      zukanPieceReturnCarrier.skip?.();
    });

    test("正面を向いた姿へ揃えてから、ピースを写すこと", async () => {
      await zukanPieceReturnCarrier.before?.();

      expect(order).toEqual(["aligned"]);
      expect(carriedPiece()).not.toBeNull();
    });

    describe("正面へ揃えている間に飛ばされた場合", () => {
      let finishAligning: () => void;
      let lifting: Promise<void> | void;

      beforeEach(() => {
        unregister();
        unregister = registerZukanResultPieceFrontAligner(
          () =>
            new Promise<void>((resolve) => {
              finishAligning = resolve;
            }),
        );
        lifting = zukanPieceReturnCarrier.before?.();
      });

      test("揃え終えても、ピースを写さずに終えること", async () => {
        zukanPieceReturnCarrier.skip?.();
        finishAligning();
        await lifting;
        const emblemVisibility = resultEmblem().style.visibility;

        expect(carriedPiece()).toBeNull();
        expect(emblemVisibility).toBe("");
      });
    });
  });

  describe("ピースを動かせない場合", () => {
    beforeEach(() => {
      document.body.innerHTML = RESULT_HTML;
    });

    test("結果のピースをそのままにすること", () => {
      zukanPieceReturnCarrier.before?.();
      const emblemVisibility = resultEmblem().style.visibility;

      expect(carriedPiece()).toBeNull();
      expect(emblemVisibility).toBe("");
    });
  });
});

describe("zukanPieceStowCarrier", () => {
  const iconRect = { left: 100, top: 200, width: 20, height: 20 };
  let animate: ReturnType<typeof stubAnimate>;

  beforeEach(() => {
    animate = stubAnimate();
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false })),
    );
    document.body.innerHTML = `${RESULT_HTML}<button type="button" data-result-collection=""><svg data-collection-icon=""></svg>問題選択</button>`;
    const icon = document.querySelector("[data-collection-icon]") as Element;
    vi.spyOn(icon, "getBoundingClientRect").mockReturnValue(
      iconRect as DOMRect,
    );
  });

  test("次のプレイへ進む前に、結果のピースを「問題選択」へしまい終えて、運んだ層を残さないこと", async () => {
    await zukanPieceStowCarrier.before?.();
    const emblemVisibility = resultEmblem().style.visibility;

    expect(animate).toHaveBeenCalledOnce();
    expect(carriedPiece()).toBeNull();
    expect(emblemVisibility).toBe("hidden");
  });

  test("ピースを「問題選択」のアイコンの中心へ動かすこと", async () => {
    await zukanPieceStowCarrier.before?.();
    const keyframes = animate.mock.calls[0]?.[0];

    expect(keyframes?.at(-1)?.transform).toBe(
      "translate(110px, 210px) scale(0.3)",
    );
  });

  test("次に解く画面がピースになって出てくる元として、「問題選択」のアイコンの位置と大きさを渡すこと", async () => {
    vi.stubGlobal("innerWidth", 400);
    vi.stubGlobal("innerHeight", 800);

    await zukanPieceStowCarrier.before?.();
    const style = document.documentElement.style;

    expect([
      style.getPropertyValue("--screen-piece-dx"),
      style.getPropertyValue("--screen-piece-dy"),
      style.getPropertyValue("--screen-piece-scale"),
    ]).toEqual(["-90px", "-190px", "0.05"]);
  });

  test("次の画面になったら、解く画面になるピースの形を渡すこと", async () => {
    await zukanPieceStowCarrier.before?.();
    document.documentElement.style.removeProperty("--screen-piece-mask");

    zukanPieceStowCarrier.after?.(Promise.resolve());
    const mask = document.documentElement.style.getPropertyValue(
      "--screen-piece-mask",
    );

    expect(mask.startsWith('url("data:image/svg+xml,')).toBe(true);
  });

  describe("結果に「問題選択」が無い場合", () => {
    beforeEach(() => {
      document.body.innerHTML = RESULT_HTML;
    });

    test("動かさずに次のプレイへ進むこと", async () => {
      await zukanPieceStowCarrier.before?.();
      const entering = document.documentElement.style.getPropertyValue(
        "--screen-piece-entering",
      );

      expect(entering).toBe("0");
    });
  });
});

describe("zukanPieceHomeCarrier", () => {
  const HOMEBOUND_RESULT_HTML = `
      <span data-result-emblem="">
        <svg data-zukan-result-piece="" data-sheet-game-id="nanpure" data-sheet-difficulty="3"
          data-sheet-index="25" viewBox="-0.5 -0.5 2 2"><path d="M0,0 Z" /></svg>
      </span>`;

  let showsChange: boolean;
  let animate: ReturnType<typeof stubAnimate>;
  let framed: Mock<(place: object) => void>;
  let unsubscribe: () => void;

  function subscribeFrame() {
    unsubscribe = subscribeZukanPieceFramed((place) => ({
      showsChange,
      markFramed: () => framed(place),
    }));
  }

  function findOutlineSpreads() {
    return animate.mock.contexts.filter(
      (element) =>
        element instanceof SVGElement &&
        element.dataset.zukanPieceRipple !== undefined,
    );
  }

  /** 10列・3行の台紙を額に入れる。結果のピース（index 25）は、一番下の行にはまる。 */
  function openFrame(shownBottom: number) {
    document.querySelector("[data-result-emblem]")?.remove();
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div data-paper=""><div data-screen-shared="surface" data-sheet-columns="10"
        data-sheet-problem-count="30" data-sheet-game-id="nanpure" data-sheet-difficulty="3"></div></div>`,
    );
    const paper = document.querySelector("[data-paper]") as HTMLElement;
    const sheet = paper.firstElementChild as HTMLElement;
    paper.getBoundingClientRect = () => new DOMRect(0, 0, 200, shownBottom);
    sheet.getBoundingClientRect = () => new DOMRect(0, 0, 200, 60);
  }

  beforeEach(() => {
    animate = stubAnimate();
    showsChange = true;
    framed = vi.fn();
    subscribeFrame();
    vi.mocked(playPieceFramedSound).mockClear();
    SVGElement.prototype.getBoundingClientRect = () =>
      new DOMRect(0, 0, 40, 40);
    document.body.innerHTML = HOMEBOUND_RESULT_HTML;
    zukanPieceHomeCarrier.before?.();
  });

  afterEach(() => {
    unsubscribe();
    zukanPieceHomeCarrier.skip?.();
    Reflect.deleteProperty(SVGElement.prototype, "getBoundingClientRect");
  });

  describe("はまるマスが、画素の丸めの分だけ額の端からはみ出している場合", () => {
    beforeEach(() => {
      openFrame(59.5);
    });

    test("額の台紙の元の場所へ運ぶこと", async () => {
      await zukanPieceHomeCarrier.after?.(Promise.resolve());

      expect(framed).toHaveBeenCalledWith({
        gameId: "nanpure",
        difficulty: "3",
        index: 25,
      });
    });
  });

  describe("はまった1問が、前回からの変化の場合", () => {
    beforeEach(() => {
      openFrame(60);
    });

    test("はまったピースの輪郭を広げ、音を鳴らすこと", async () => {
      await zukanPieceHomeCarrier.after?.(Promise.resolve());

      expect(findOutlineSpreads()).toHaveLength(1);
      expect(playPieceFramedSound).toHaveBeenCalledOnce();
    });
  });

  describe("はまった1問が、前回から変わっていない場合", () => {
    beforeEach(() => {
      showsChange = false;
      openFrame(60);
    });

    test("輪郭も音も添えないこと", async () => {
      await zukanPieceHomeCarrier.after?.(Promise.resolve());

      expect(framed).toHaveBeenCalledOnce();
      expect(findOutlineSpreads()).toHaveLength(0);
      expect(playPieceFramedSound).not.toHaveBeenCalled();
    });
  });

  describe("画面を入れ替える動きが終わっていない場合", () => {
    let markScreensSwapped: () => void;
    let screensSwapped: Promise<void>;

    beforeEach(() => {
      openFrame(60);
      screensSwapped = new Promise((resolve) => {
        markScreensSwapped = resolve;
      });
    });

    test("終わるまで、ピースを動かし始めないこと", async () => {
      const landing = zukanPieceHomeCarrier.after?.(screensSwapped);
      await new Promise((resolve) => setTimeout(resolve, 100));
      const startsBeforeSwap = animate.mock.calls.length;
      markScreensSwapped();
      await landing;

      expect(startsBeforeSwap).toBe(0);
      expect(framed).toHaveBeenCalledOnce();
    });
  });

  describe("はまったピースを、台紙がまだ描き終えていない場合", () => {
    let sheet: Element;

    beforeEach(() => {
      openFrame(60);
      sheet = document.querySelector("[data-sheet-columns]") as Element;
      sheet.innerHTML = '<canvas data-sheet-painting=""></canvas>';
    });

    test("描き終えるまで、運んだピースを残すこと", async () => {
      const landing = zukanPieceHomeCarrier.after?.(Promise.resolve());
      await vi.waitFor(() => expect(framed).toHaveBeenCalledOnce());
      await new Promise((resolve) => setTimeout(resolve, 100));
      const pieceWhilePainting = carriedPiece();
      sheet.innerHTML = "";
      await landing;

      expect(pieceWhilePainting).not.toBeNull();
      expect(carriedPiece()).toBeNull();
    });

    test("飛ばされたら、描き終えるのを待たずに運ぶ動きを終えること", async () => {
      const landing = Promise.resolve(
        zukanPieceHomeCarrier.after?.(Promise.resolve()),
      ).then(() => "landed" as const);
      await vi.waitFor(() => expect(framed).toHaveBeenCalledOnce());
      zukanPieceHomeCarrier.skip?.();
      const outcome = await Promise.race([
        landing,
        new Promise<"waiting">((resolve) =>
          setTimeout(() => resolve("waiting"), 200),
        ),
      ]);

      expect(outcome).toBe("landed");
    });
  });

  describe("運んでいる途中で飛ばされた場合", () => {
    beforeEach(async () => {
      openFrame(60);
      animate.mockReturnValue({
        finished: new Promise(() => {}),
        cancel: vi.fn(),
      } as never);
      void zukanPieceHomeCarrier.after?.(Promise.resolve());
      await vi.waitFor(() => {
        if (animate.mock.calls.length === 0) throw new Error("飛んでいない");
      });
    });

    test("ピースを外し、台紙には収まったものとすること", () => {
      zukanPieceHomeCarrier.skip?.();

      expect(carriedPiece()).toBeNull();
      expect(framed).toHaveBeenCalledOnce();
    });
  });

  describe("額が描かれる前に飛ばされた場合", () => {
    beforeEach(() => {
      unsubscribe();
    });

    test("額が描かれたところで収まったものとすること", () => {
      zukanPieceHomeCarrier.skip?.();
      openFrame(60);
      subscribeFrame();

      expect(framed).toHaveBeenCalledOnce();
    });
  });

  describe("額が描かれる前に飛ばされ、元の場所が額に見えていない場合", () => {
    beforeEach(() => {
      unsubscribe();
    });

    test("収まったものとしないこと", () => {
      zukanPieceHomeCarrier.skip?.();
      openFrame(40);
      subscribeFrame();

      expect(framed).not.toHaveBeenCalled();
    });
  });

  describe("動きを見せずに行き来する場合", () => {
    beforeEach(() => {
      unsubscribe();
    });

    test("額が描かれたところで収まったものとすること", () => {
      zukanPieceHomeCarrier.withoutMotion?.();
      openFrame(60);
      subscribeFrame();

      expect(framed).toHaveBeenCalledOnce();
    });
  });

  describe("はまるマスが、額に見えていない場合", () => {
    beforeEach(() => {
      openFrame(40);
    });

    test("運ばずに消すこと", async () => {
      await zukanPieceHomeCarrier.after?.(Promise.resolve());

      expect(framed).not.toHaveBeenCalled();
      expect(carriedPiece()).toBeNull();
    });
  });
});
