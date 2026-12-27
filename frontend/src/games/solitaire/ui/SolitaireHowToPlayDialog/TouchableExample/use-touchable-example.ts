import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import {
  createSolitaireOperation,
  type SolitaireOperation,
} from "@/games/solitaire/play/use-solitaire-play";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import type { SolitaireHowToPlayExample } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import {
  createSolitaireExampleBoard,
  hasExampleBoardChanged,
  pressSolitaireExamplePile,
  type SolitaireExampleBoard,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/TouchableExample/example-board";
import { useSolitaireSoundEffects } from "@/games/solitaire/ui/use-solitaire-sound-effects";

type SolitaireTouchableExample = {
  board: SolitaireExampleBoard;
  operation: SolitaireOperation | null;
  press: (pile: SolitairePile) => void;
  stockPreviewVisible: boolean;
  toggleStockPreview: () => void;
};

export function useTouchableExample(
  example: SolitaireHowToPlayExample,
): SolitaireTouchableExample {
  // 最初の姿へ戻すときは親が例を再マウントするため、初期化は初回だけでよい。
  const [board, setBoard] = useState(() =>
    createSolitaireExampleBoard(example),
  );
  const [stockPreviewVisible, setStockPreviewVisible] = useState(false);
  const [operation, setOperation] = useState<SolitaireOperation | null>(null);
  const operationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  useSolitaireSoundEffects(operation, "playing", board.selectedSource);

  function press(pile: SolitairePile): void {
    const { board: next, selection } = pressSolitaireExamplePile(
      board,
      pile,
      example,
    );
    operationIdRef.current += 1;
    const id = operationIdRef.current;
    setOperation(createSolitaireOperation(id, selection, board.state, false));
    setBoard(next);
    reportChange(stockPreviewVisible || hasExampleBoardChanged(next, example));
  }

  function toggleStockPreview(): void {
    const visible = !stockPreviewVisible;
    setStockPreviewVisible(visible);
    reportChange(visible || hasExampleBoardChanged(board, example));
  }

  return { board, operation, press, stockPreviewVisible, toggleStockPreview };
}
