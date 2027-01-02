import { cleanup, render } from "@testing-library/react";

import { PlayAttention } from "@/components/PlayAttention";

const animate = vi.fn<Element["animate"]>();

function createAttention(attentionId: number | undefined) {
  return <PlayAttention attentionId={attentionId}>0本</PlayAttention>;
}

/** 動かす属性の名前。 */
function listAnimatedProperties(): string[] {
  const [keyframes] = animate.mock.calls[0] ?? [];
  return Object.keys((keyframes as Keyframe[] | undefined)?.[0] ?? {});
}

beforeEach(() => {
  animate.mockClear();
  Element.prototype.animate = animate;
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.unstubAllGlobals();
});

describe("PlayAttention", () => {
  test("番号が変わるたびに、1度だけ大きくして戻すこと", () => {
    const { rerender } = render(createAttention(undefined));
    for (const attentionId of [1, 1, 2]) {
      rerender(createAttention(attentionId));
    }

    const properties = listAnimatedProperties();

    expect(animate).toHaveBeenCalledTimes(2);
    expect(properties).toEqual(["transform"]);
  });

  test("開き直したときは、前の番号では動かさないこと", () => {
    render(createAttention(1));

    expect(animate).not.toHaveBeenCalled();
  });

  test("動きを減らす設定では、大きさを変えずに点滅させること", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true }) as MediaQueryList),
    );
    const { rerender } = render(createAttention(undefined));
    rerender(createAttention(1));

    const properties = listAnimatedProperties();

    expect(properties).toEqual(["opacity"]);
  });
});
