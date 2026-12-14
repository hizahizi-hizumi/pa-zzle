import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { MagicSquareOperation } from "@/games/magic-square/play/use-magic-square-play";
import type { MagicSquareValueState } from "@/games/magic-square/puzzle/rules";
import {
  canUndoMagicSquareSession,
  deselectMagicSquareSessionCell,
  listMagicSquareSessionValueStates,
} from "@/games/magic-square/session/session";
import {
  createMagicSquareExampleSession,
  isSameMagicSquareExampleBoard,
  type MagicSquareHowToPlayBoard,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-board";
import {
  createMagicSquareExampleHintProgress,
  findMagicSquareExampleHint,
  followMagicSquareExampleHint,
  type MagicSquareExampleGroupState,
  type MagicSquareExampleHintProgress,
  type MagicSquareExamplePress,
  pressMagicSquareExample,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-hint";
import { useMagicSquareExampleSelection } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-selection";
import { useMagicSquareSoundEffects } from "@/games/magic-square/ui/use-magic-square-sound-effects";

type MagicSquareTouchableExample = {
  state: MagicSquareExampleGroupState;
  valueStatesFor: (board: number) => readonly MagicSquareValueState[];
  hint: MagicSquareExamplePress | null;
  operation: MagicSquareOperation | null;
  operationBoard: number | null;
  cleared: boolean;
  canUndoFor: (board: number) => boolean;
  selectCell: (board: number, cellIndex: number) => void;
  enterValue: (board: number, value: number) => void;
  toggleMemoInput: () => void;
  undo: (board: number) => void;
};

function createInitialState(
  boards: readonly MagicSquareHowToPlayBoard[],
): MagicSquareExampleGroupState {
  return {
    sessions: boards.map(createMagicSquareExampleSession),
    inputMode: "value",
  };
}

function differsFromInitial(
  state: MagicSquareExampleGroupState,
  initial: MagicSquareExampleGroupState,
): boolean {
  return (
    state.inputMode !== initial.inputMode ||
    state.sessions.some((session, index) => {
      const initialSession = initial.sessions[index];
      return (
        session.selectedCellIndex !== null ||
        initialSession === undefined ||
        !isSameMagicSquareExampleBoard(session, initialSession)
      );
    })
  );
}

// startStateは描き始めの状態だけを変え、初期姿と手がかりの基準は例の定義から作る。
export function useTouchableExample(
  boards: readonly MagicSquareHowToPlayBoard[],
  hints: readonly MagicSquareExamplePress[],
  startState?: MagicSquareExampleGroupState,
): MagicSquareTouchableExample {
  const [initial] = useState(() => createInitialState(boards));
  const [state, setState] = useState(() => startState ?? initial);
  const [hintProgress, setHintProgress] =
    useState<MagicSquareExampleHintProgress>(() =>
      createMagicSquareExampleHintProgress(initial),
    );
  const [operation, setOperation] = useState<MagicSquareOperation | null>(null);
  const [operationBoard, setOperationBoard] = useState<number | null>(null);
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();
  const cleared = state.sessions.some(({ status }) => status === "cleared");

  // 本番と同じく、解き終えた描画でクリアの音を鳴らす。例には結果の画面が無いので、解き終えた後はクリアの演出の段のままにする。
  useMagicSquareSoundEffects(operation, cleared ? "clearing" : "playing");

  function press(
    pressed: MagicSquareExamplePress,
    operationId?: number,
  ): MagicSquareOperation | null {
    const { state: next, operation: pressedOperation } =
      pressMagicSquareExample(state, pressed, operationId);
    setState(next);
    setHintProgress(
      followMagicSquareExampleHint(
        hints,
        hintProgress,
        pressed,
        state,
        next,
        initial,
      ),
    );
    reportChange(differsFromInitial(next, initial));
    return pressedOperation;
  }

  function nextOperationId(): number {
    operationIdRef.current += 1;
    return operationIdRef.current;
  }

  const announceSelection = useMagicSquareExampleSelection(() => {
    if (
      state.sessions.every(
        ({ selectedCellIndex }) => selectedCellIndex === null,
      )
    ) {
      return;
    }
    const next = {
      ...state,
      sessions: state.sessions.map(deselectMagicSquareSessionCell),
    };
    setState(next);
    setOperation(null);
    reportChange(differsFromInitial(next, initial));
  });

  function selectCell(board: number, cellIndex: number) {
    if (cleared || state.sessions[board] === undefined) {
      return;
    }
    announceSelection();
    setOperation(null);
    press({ kind: "cell", board, cellIndex });
  }

  function enterValue(board: number, value: number) {
    if (cleared || state.sessions[board] === undefined) {
      return;
    }
    const entered = press({ kind: "value", board, value }, nextOperationId());
    setOperationBoard(board);
    setOperation(entered);
  }

  function toggleMemoInput() {
    if (cleared) {
      return;
    }
    press({ kind: "memo" });
  }

  function canUndoFor(board: number): boolean {
    const session = state.sessions[board];
    return (
      !cleared && session !== undefined && canUndoMagicSquareSession(session)
    );
  }

  function undo(board: number) {
    if (!canUndoFor(board)) {
      return;
    }
    setOperation(null);
    press({ kind: "undo", board });
  }

  function valueStatesFor(board: number): readonly MagicSquareValueState[] {
    const session = state.sessions[board];
    return session === undefined
      ? []
      : listMagicSquareSessionValueStates(session, state.inputMode);
  }

  return {
    state,
    valueStatesFor,
    hint: findMagicSquareExampleHint(hints, hintProgress, state),
    operation,
    operationBoard,
    cleared,
    canUndoFor,
    selectCell,
    enterValue,
    toggleMemoInput,
    undo,
  };
}
