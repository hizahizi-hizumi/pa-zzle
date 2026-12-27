import { cleanup, render, screen } from "@testing-library/react";
import { HowToPlaySymbolLegend } from "@/components/HowToPlaySymbolLegend";

afterEach(cleanup);

describe("HowToPlaySymbolLegend", () => {
  beforeEach(() => {
    render(
      <HowToPlaySymbolLegend
        lead="前置き"
        items={[
          { id: "a", symbol: <i data-testid="a" />, label: "1つ目" },
          { id: "b", symbol: <i data-testid="b" />, label: "2つ目" },
        ]}
      />,
    );
  });

  test("前置きの下に、記号と言葉の組を順に並べること", () => {
    const text = screen.getByText("前置き").parentElement?.textContent;

    expect(text).toBe("前置き1つ目2つ目");
    expect(screen.getByTestId("a")).toBeDefined();
    expect(screen.getByTestId("b")).toBeDefined();
  });
});
