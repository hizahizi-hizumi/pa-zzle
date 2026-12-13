import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { createFukumenzanDiagnosticSnapshot } from "@/games/fukumenzan/diagnostics";
import { createFukumenzanProblemIdentity } from "@/games/fukumenzan/problem/problem";
import { FukumenzanDiagnostics } from "@/games/fukumenzan/ui/FukumenzanDiagnostics";

afterEach(cleanup);

function getRowValue(label: string): string | null | undefined {
  return within(document.body).getByText(label).nextSibling?.textContent;
}

describe("FukumenzanDiagnostics", () => {
  const problemIdentity = createFukumenzanProblemIdentity({
    addends: ["TTNAA", "TLNAC", "EPKL"],
    result: "CKNKEL",
  });
  const snapshot = createFukumenzanDiagnosticSnapshot({
    difficulty: "5",
    problemIdentity,
    buildRevision: "abcdef1234567890",
  });
  const onClose = vi.fn();

  beforeEach(() => {
    render(<FukumenzanDiagnostics snapshot={snapshot} onClose={onClose} />);
  });

  test("難易度・式の文字列の seed・生成器の版・ビルドを並べること", () => {
    const values = ["難易度", "seed", "生成器", "ビルド"].map(getRowValue);

    expect(values).toEqual([
      "レベル 5",
      "TTNAA+TLNAC+EPKL=CKNKEL",
      `v${problemIdentity.generatorVersion}`,
      "abcdef1234567890",
    ]);
  });

  test("生成条件を足す数の桁の並びで示すこと", () => {
    const value = getRowValue("生成条件");

    expect(value).toBe("5+5+4");
  });

  test("閉じるボタンで閉じる操作を伝えること", () => {
    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
