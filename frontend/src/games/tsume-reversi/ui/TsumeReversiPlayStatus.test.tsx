import { cleanup, render, screen } from "@testing-library/react";

import { TsumeReversiPlayStatus } from "@/games/tsume-reversi/ui/TsumeReversiPlayStatus";

afterEach(cleanup);

describe("TsumeReversiPlayStatus", () => {
  const cases = [
    ["手番が替わっただけの盤で、空", "white", null, ""],
    ["白が休みになった盤で、白の休み", "black", "white", "白は休み"],
    ["黒が休みになった盤で、黒の休み", "white", "black", "黒は休み"],
    ["どちらも打てない盤で、終わり", "stuck", null, "黒も白も打てません"],
  ] as const;

  test.each(cases)("%sの文言を出すこと", (_, phase, passedSide, expected) => {
    render(<TsumeReversiPlayStatus phase={phase} passedSide={passedSide} />);

    const status = screen.getByRole("status");

    expect(status.textContent).toBe(expected);
  });
});
