import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";

import { PlayKey } from "@/components/PlayKey";
import { PlayKeyPad } from "@/components/PlayKeyPad";

afterEach(() => {
  cleanup();
});

describe("PlayKeyPad", () => {
  const firstTouch = { pointerType: "touch", pointerId: 1, isPrimary: true };
  const secondTouch = { pointerType: "touch", pointerId: 2, isPrimary: false };

  /** 「1」を押すと「0」が押せるようになる並びで、「1」を離す前に「0」を押す。 */
  function pressOverlapping(acceptsOverlappingTouches: boolean) {
    function Keys() {
      const [pressed, setPressed] = useState("");
      return (
        <PlayKeyPad
          legend={`入力${pressed}`}
          columns={2}
          acceptsOverlappingTouches={acceptsOverlappingTouches}
        >
          {["1", "0"].map((digit) => (
            <PlayKey
              key={digit}
              unavailable={digit === "0" && pressed === ""}
              onClick={() => setPressed((current) => current + digit)}
            >
              {digit}
            </PlayKey>
          ))}
        </PlayKeyPad>
      );
    }
    render(<Keys />);
    const first = screen.getByRole("button", { name: "1" });
    const second = screen.getByRole("button", { name: "0" });
    fireEvent.pointerDown(first, firstTouch);
    fireEvent.pointerDown(second, secondTouch);
    fireEvent.pointerUp(first, firstTouch);
    fireEvent.pointerUp(second, secondTouch);
  }

  test.each([
    [
      "重なったタッチを受ける並びでは、両方のキーを押した順に受ける",
      true,
      "10",
    ],
    [
      "重なったタッチを受けない並びでは、先に触れたキーだけを受ける",
      false,
      "1",
    ],
  ])("%sこと", (_, acceptsOverlappingTouches, expected) => {
    pressOverlapping(acceptsOverlappingTouches);

    const pad = screen.getByRole("group", { name: `入力${expected}` });

    expect(pad).toBeTruthy();
  });
});
