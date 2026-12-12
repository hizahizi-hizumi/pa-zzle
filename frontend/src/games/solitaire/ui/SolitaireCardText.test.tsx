import { render } from "@testing-library/react";
import { beforeEach, describe, expect, test } from "vitest";
import { SolitaireCardText } from "@/games/solitaire/ui/SolitaireCardText";

describe.each([
  ["2枚の札の名前", "K♣とQ♥の並びを", ["K♣と", "Q♥の"]],
  ["2桁の数の札の名前", "♦の組札には次に10♦を運べます", ["♦の", "10♦を"]],
  ["数の無いマーク", "右上の♠の組札へ", ["♠の"]],
] as const)("%sを含む言葉を描いた場合", (_, text, chunks) => {
  let container: HTMLElement;

  beforeEach(() => {
    ({ container } = render(<SolitaireCardText text={text} />));
  });

  test("数とマークと直後の助詞を、折り返さない1つの塊にまとめること", () => {
    const shown = [...container.querySelectorAll(".whitespace-nowrap")].map(
      (chunk) => chunk.textContent,
    );

    expect(shown).toEqual(chunks);
  });

  test("言葉の字を並びのまま残すこと", () => {
    const shown = container.textContent;

    expect(shown).toBe(text);
  });
});
