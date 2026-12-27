import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import { isSameSkyscrapersViewpoint } from "@/games/skyscrapers/puzzle/board";
import {
  clearSkyscrapersSessionLot,
  inputSkyscrapersSessionHeight,
  type SkyscrapersInputMode,
  type SkyscrapersSession,
  selectSkyscrapersSessionCell,
  toggleSkyscrapersSessionViewpoint,
} from "@/games/skyscrapers/session/session";
import { exampleViewpoint } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-city";

/** 1つの面に並べた街。高さのボタンとメモの切り替えは、面に1つずつ置く。 */
export type SkyscrapersExampleGroup = {
  sessions: readonly SkyscrapersSession[];
  inputMode: SkyscrapersInputMode;
};

export type SkyscrapersExamplePress =
  | { kind: "lot"; city: number; cellIndex: number }
  | { kind: "clue"; city: number }
  | { kind: "height"; height: number }
  | { kind: "clear" }
  | { kind: "memo" };

export type SkyscrapersExamplePressResult = {
  group: SkyscrapersExampleGroup;
  operation: SkyscrapersOperation | null;
};

/** 選んだマスは面の中で1つだけなので、高さはそのマスのある街に建つ。 */
export function findSelectedExampleCity({
  sessions,
}: SkyscrapersExampleGroup): number | null {
  const city = sessions.findIndex(
    ({ selectedCellIndex }) => selectedCellIndex !== null,
  );
  return city < 0 ? null : city;
}

function replaceSession(
  group: SkyscrapersExampleGroup,
  city: number,
  replace: (session: SkyscrapersSession) => SkyscrapersSession,
): SkyscrapersExampleGroup {
  return {
    ...group,
    sessions: group.sessions.map((session, index) =>
      index === city ? replace(session) : session,
    ),
  };
}

export function pressSkyscrapersExample(
  group: SkyscrapersExampleGroup,
  press: SkyscrapersExamplePress,
  operationId: number,
): SkyscrapersExamplePressResult {
  switch (press.kind) {
    case "lot":
      return {
        group: {
          ...group,
          sessions: group.sessions.map((session, index) =>
            index === press.city
              ? selectSkyscrapersSessionCell(session, press.cellIndex)
              : { ...session, selectedCellIndex: null },
          ),
        },
        operation: null,
      };
    case "clue":
      return {
        group: replaceSession(group, press.city, (session) =>
          toggleSkyscrapersSessionViewpoint(session, exampleViewpoint),
        ),
        operation: null,
      };
    case "memo":
      return {
        group: {
          ...group,
          inputMode: group.inputMode === "memo" ? "building" : "memo",
        },
        operation: null,
      };
    case "height":
    case "clear": {
      const city = findSelectedExampleCity(group);
      const session = city === null ? undefined : group.sessions[city];
      if (city === null || session === undefined) {
        return { group, operation: null };
      }
      const silent = press.kind === "clear";
      const input =
        press.kind === "clear"
          ? clearSkyscrapersSessionLot(session, 0)
          : inputSkyscrapersSessionHeight(
              session,
              group.inputMode,
              press.height,
              0,
            );
      return {
        group: replaceSession(group, city, () => input.session),
        operation:
          input.change === null
            ? null
            : { id: operationId, silent, ...input.change },
      };
    }
  }
}

/** 建てたビルとメモと入力の切り替えが同じか。選んだマスと光らせた数字は見ない。 */
export function hasSameExampleCities(
  left: SkyscrapersExampleGroup,
  right: SkyscrapersExampleGroup,
): boolean {
  function describe({ sessions, inputMode }: SkyscrapersExampleGroup): string {
    return JSON.stringify([
      inputMode,
      sessions.map(({ puzzleState }) => puzzleState),
    ]);
  }
  return describe(left) === describe(right);
}

export function isExampleGroupChanged(
  group: SkyscrapersExampleGroup,
  initial: SkyscrapersExampleGroup,
): boolean {
  return (
    !hasSameExampleCities(group, initial) ||
    group.sessions.some(
      ({ selectedCellIndex, viewpoint }, city) =>
        selectedCellIndex !== null ||
        !isSameSkyscrapersViewpoint(
          viewpoint,
          initial.sessions[city]?.viewpoint ?? null,
        ),
    )
  );
}
