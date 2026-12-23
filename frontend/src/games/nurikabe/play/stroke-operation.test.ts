import {
  type NurikabeOperation,
  operateNurikabeStrokeEnd,
  operateNurikabeStrokeExtension,
  operateNurikabeStrokeStart,
} from "@/games/nurikabe/play/stroke-operation";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";
import { createNurikabeSession } from "@/games/nurikabe/session/session";

const operationId = 7;
const clueCell = 0;
const initial = createNurikabeSession(
  parseNurikabeClueRows(["2..", "...", "1.1"]),
  0,
);
const { session: stroking } = operateNurikabeStrokeStart(
  initial,
  3,
  "forward",
  1_000,
  operationId,
);

describe("operateNurikabeStrokeStart", () => {
  test("空白を押すと、海に塗ったマスを知らせること", () => {
    const { session, operation } = operateNurikabeStrokeStart(
      initial,
      1,
      "forward",
      1_000,
      operationId,
    );

    expect(session.puzzleState.cells[1]).toBe("sea");
    expect(operation).toEqual({
      id: operationId,
      type: "painted",
      cell: "sea",
      lastCellIndex: 1,
      cellCount: 1,
    } satisfies NurikabeOperation);
  });

  test("数字のマスを押すと、session を変えずに通らない操作として知らせること", () => {
    const { session, operation } = operateNurikabeStrokeStart(
      initial,
      clueCell,
      "forward",
      1_000,
      operationId,
    );

    expect(session).toBe(initial);
    expect(operation).toEqual({
      id: operationId,
      type: "rejected",
      cellIndex: clueCell,
    } satisfies NurikabeOperation);
  });
});

describe("operateNurikabeStrokeExtension", () => {
  test("まとめて入ったマスを塗ると、変わったマスの数と最後に塗ったマスを1回で知らせること", () => {
    const { operation } = operateNurikabeStrokeExtension(
      stroking,
      [4, 5, clueCell],
      1_100,
      operationId,
    );

    expect(operation).toEqual({
      id: operationId,
      type: "painted",
      cell: "sea",
      lastCellIndex: 5,
      cellCount: 2,
    } satisfies NurikabeOperation);
  });

  test("塗るマスが無いときは知らせないこと", () => {
    const { operation } = operateNurikabeStrokeExtension(
      stroking,
      [clueCell],
      1_100,
      operationId,
    );

    expect(operation).toBeNull();
  });
});

describe("operateNurikabeStrokeEnd", () => {
  test("空白から塗ったなぞりを離したときは知らせないこと", () => {
    const { operation } = operateNurikabeStrokeEnd(
      stroking,
      1_100,
      operationId,
    );

    expect(operation).toBeNull();
  });

  describe("海を押している場合", () => {
    const { session: painted } = operateNurikabeStrokeEnd(
      stroking,
      1_100,
      operationId,
    );
    const { session: pressing } = operateNurikabeStrokeStart(
      painted,
      3,
      "forward",
      1_200,
      operationId,
    );

    test("離すと、島の印に変えたマスを知らせること", () => {
      const { operation } = operateNurikabeStrokeEnd(
        pressing,
        1_300,
        operationId,
      );

      expect(operation).toEqual({
        id: operationId,
        type: "painted",
        cell: "island",
        lastCellIndex: 3,
        cellCount: 1,
      } satisfies NurikabeOperation);
    });
  });
});
