import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import {
  clearNanpureSessionCell,
  type NanpureSession,
} from "@/games/nanpure/session/session";
import {
  createNanpureExampleSession,
  getNanpureExampleInputAvailability,
  inputNanpureExampleDigit,
  type NanpureExampleInputAvailability,
  type NanpureExampleSound,
  type NanpureHowToPlayBoard,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";

export type NanpureExamplePress =
  | { kind: "cell"; board: number; cellIndex: number }
  | { kind: "digit"; digit: NanpureDigit }
  | { kind: "erase" }
  | { kind: "notes" };

export type NanpureExampleGroupState = {
  sessions: readonly NanpureSession[];
  selection: { board: number; cellIndex: number } | null;
  notesMode: boolean;
};

export function createInitialNanpureExampleGroupState(
  boards: readonly NanpureHowToPlayBoard[],
): NanpureExampleGroupState {
  return {
    sessions: boards.map(createNanpureExampleSession),
    selection: null,
    notesMode: false,
  };
}

type NanpureExampleGroupPressResult = {
  state: NanpureExampleGroupState;
  sound: NanpureExampleSound | null;
};

export function getNanpureExampleGroupAvailability(
  state: NanpureExampleGroupState,
): NanpureExampleInputAvailability {
  const session = state.sessions[state.selection?.board ?? 0];
  return session === undefined
    ? { canEnterDigit: false, canErase: false, completedDigits: [] }
    : getNanpureExampleInputAvailability(
        session,
        state.selection?.cellIndex ?? null,
        state.notesMode,
      );
}

function canPress(
  availability: NanpureExampleInputAvailability,
  press: NanpureExamplePress,
): boolean {
  switch (press.kind) {
    case "cell":
    case "notes":
      return true;
    case "digit":
      return (
        availability.canEnterDigit &&
        !availability.completedDigits.includes(press.digit)
      );
    case "erase":
      return availability.canErase;
  }
}

export function pressNanpureExampleGroup(
  state: NanpureExampleGroupState,
  press: NanpureExamplePress,
): NanpureExampleGroupPressResult | null {
  if (!canPress(getNanpureExampleGroupAvailability(state), press)) {
    return null;
  }
  switch (press.kind) {
    case "cell":
      return {
        state: {
          ...state,
          selection: { board: press.board, cellIndex: press.cellIndex },
        },
        sound: null,
      };
    case "notes":
      return { state: { ...state, notesMode: !state.notesMode }, sound: null };
    case "digit":
    case "erase":
      return pressSelectedCell(state, press);
  }
}

function pressSelectedCell(
  state: NanpureExampleGroupState,
  press: Extract<NanpureExamplePress, { kind: "digit" | "erase" }>,
): NanpureExampleGroupPressResult | null {
  const { selection } = state;
  const session =
    selection === null ? undefined : state.sessions[selection.board];
  if (selection === null || session === undefined) {
    return null;
  }
  const { session: next, sound } =
    press.kind === "digit"
      ? inputNanpureExampleDigit(
          session,
          selection.cellIndex,
          press.digit,
          state.notesMode,
        )
      : {
          session: clearNanpureSessionCell(session, selection.cellIndex),
          sound: null,
        };
  if (next === session) {
    return null;
  }
  return {
    state: {
      ...state,
      sessions: state.sessions.map((current, index) =>
        index === selection.board ? next : current,
      ),
    },
    sound,
  };
}
