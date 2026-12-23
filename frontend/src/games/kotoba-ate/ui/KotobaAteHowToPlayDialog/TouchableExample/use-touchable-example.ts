import {
  type SetStateAction,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { KotobaAteDraftInputState } from "@/games/kotoba-ate/play/draft-input";
import {
  type KotobaAteDraftInput,
  useKotobaAteDraftInput,
} from "@/games/kotoba-ate/play/use-kotoba-ate-draft-input";
import {
  type KotobaAteMarkedWord,
  listKotobaAteMarkedWords,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  createTouchableExampleState,
  isExampleChanged,
  listFixedAcceptedWords,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-board";
import type { KotobaAteHowToPlayExample } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import {
  findKotobaAteRowIndex,
  type KotobaAteRowSelection,
} from "@/games/kotoba-ate/ui/keyboard/key-layout";
import { completePlayClearAnimation } from "@/games/play";

export type TouchableExampleControl = {
  state: KotobaAteDraftInputState;
  markedWords: readonly KotobaAteMarkedWord[];
  shownWords: readonly KotobaAteMarkedWord[];
  input: KotobaAteDraftInput;
  rowSelection: KotobaAteRowSelection;
  completeClearAnimation: () => void;
};

function getInitialRowIndex({
  draft,
  initialRowKana = draft.at(-1),
}: KotobaAteHowToPlayExample): number {
  return initialRowKana === undefined
    ? 0
    : findKotobaAteRowIndex(initialRowKana);
}

export function useTouchableExample(
  example: KotobaAteHowToPlayExample,
): TouchableExampleControl {
  const [state, setState] = useState(() =>
    createTouchableExampleState(example),
  );
  // 描き直しを待たずに続けて押しても、直前の姿に手を当て、変わったかを押した手の中で面に知らせる。
  const stateRef = useRef(state);
  const initialRowIndex = getInitialRowIndex(example);
  const [selectedRowIndex, setSelectedRowIndex] = useState(initialRowIndex);
  // 開いた時に始めた辞書の読み込みが後から知らせても、今の行で比べる。
  const selectedRowIndexRef = useRef(selectedRowIndex);
  const report = useReportHowToPlayExampleChange();

  function reportChange(): void {
    report(
      isExampleChanged(example, stateRef.current) ||
        selectedRowIndexRef.current !== initialRowIndex,
    );
  }

  function updateState(action: SetStateAction<KotobaAteDraftInputState>) {
    const next =
      typeof action === "function" ? action(stateRef.current) : action;
    stateRef.current = next;
    setState(next);
    reportChange();
  }

  function selectRow(rowIndex: number): void {
    selectedRowIndexRef.current = rowIndex;
    setSelectedRowIndex(rowIndex);
    reportChange();
  }

  const input = useKotobaAteDraftInput(
    state.operation,
    updateState,
    listFixedAcceptedWords(example),
  );
  const completeClearAnimation = useCallback(() => {
    stateRef.current = completePlayClearAnimation(stateRef.current);
    setState(stateRef.current);
  }, []);
  const { problem, puzzleState } = state.session;
  const markedWords = useMemo(
    () => listKotobaAteMarkedWords(problem, puzzleState),
    [problem, puzzleState],
  );

  // 例に出していない言葉の色を、キーに付けない。
  const { firstRowIndex } = example.rows;
  const shownWords = useMemo(
    () => markedWords.slice(firstRowIndex),
    [markedWords, firstRowIndex],
  );

  return {
    state,
    markedWords,
    shownWords,
    input,
    rowSelection: { selectedRowIndex, onSelectRow: selectRow },
    completeClearAnimation,
  };
}
