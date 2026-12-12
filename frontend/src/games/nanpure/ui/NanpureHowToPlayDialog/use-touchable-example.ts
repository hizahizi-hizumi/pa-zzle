import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { NanpureOperation } from "@/games/nanpure/play/use-nanpure-play";
import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import {
  createNanpureExampleSession,
  isSameNanpureExampleBoard,
  type NanpureExampleInputAvailability,
  type NanpureHowToPlayBoard,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import {
  getNanpureExampleGroupAvailability,
  type NanpureExampleGroupState,
  type NanpureExamplePress,
  pressNanpureExampleGroup,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-group";
import {
  createNanpureExampleHintProgress,
  findNanpureExampleHint,
  followNanpureExampleHint,
  type NanpureExampleHintProgress,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-hint";
import { useNanpureSoundEffects } from "@/games/nanpure/ui/use-nanpure-sound-effects";

type NanpureTouchableExample = {
  state: NanpureExampleGroupState;
  /** 選んでいる盤面に対して押せるボタン。マスを選んでいないときは、最初の盤面に対して求める。 */
  availability: NanpureExampleInputAvailability;
  hint: NanpureExamplePress | null;
  selectCell: (board: number, cellIndex: number) => void;
  inputDigit: (digit: NanpureDigit) => void;
  erase: () => void;
  toggleNotesMode: () => void;
};

function createInitialState(
  boards: readonly NanpureHowToPlayBoard[],
): NanpureExampleGroupState {
  return {
    sessions: boards.map(createNanpureExampleSession),
    selection: null,
    notesMode: false,
  };
}

function differsFromInitial(
  state: NanpureExampleGroupState,
  initial: NanpureExampleGroupState,
): boolean {
  return (
    state.selection !== null ||
    state.notesMode !== initial.notesMode ||
    state.sessions.some((session, index) => {
      const initialSession = initial.sessions[index];
      return (
        initialSession === undefined ||
        !isSameNanpureExampleBoard(session, initialSession)
      );
    })
  );
}

/**
 * 触れる例の面の状態。面に並べた盤面と、本番と同じ入力の段（数字・消す・メモ）を1組で持つ。
 * 本番と同じく、マスを選んでから数字を押して入れる。選べるマスは面の中で1つだけにし、入力の段は選んでいる盤面に効く。
 * 遷移と音は本番のプレイと同じ session の関数と効果音のフックで求める。例は解き終える盤面ではないので、クリア音は鳴らさない。
 * 押すたびに、最初の姿から変わったか（マスを選んだことも含む）を面に知らせ、最初の姿に戻すときは、面が例を作り直す。
 */
export function useTouchableExample(
  boards: readonly NanpureHowToPlayBoard[],
  hints: readonly NanpureExamplePress[],
): NanpureTouchableExample {
  const [initial] = useState(() => createInitialState(boards));
  const [state, setState] = useState(initial);
  const [hintProgress, setHintProgress] = useState<NanpureExampleHintProgress>(
    () => createNanpureExampleHintProgress(initial),
  );
  const [operation, setOperation] = useState<NanpureOperation | null>(null);
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  useNanpureSoundEffects(operation, "playing");

  function press(pressed: NanpureExamplePress) {
    const result = pressNanpureExampleGroup(state, pressed);
    if (result === null) {
      return;
    }
    setState(result.state);
    setHintProgress(
      followNanpureExampleHint(
        hints,
        hintProgress,
        pressed,
        result.state,
        initial,
      ),
    );
    reportChange(differsFromInitial(result.state, initial));
    if (result.sound !== null) {
      operationIdRef.current += 1;
      setOperation({ id: operationIdRef.current, type: result.sound });
    }
  }

  function selectCell(board: number, cellIndex: number) {
    press({ kind: "cell", board, cellIndex });
  }

  function inputDigit(digit: NanpureDigit) {
    press({ kind: "digit", digit });
  }

  function erase() {
    press({ kind: "erase" });
  }

  function toggleNotesMode() {
    press({ kind: "notes" });
  }

  return {
    state,
    availability: getNanpureExampleGroupAvailability(state),
    hint: findNanpureExampleHint(hints, hintProgress, state),
    selectCell,
    inputDigit,
    erase,
    toggleNotesMode,
  };
}
