import { useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { HakoiriMusumeStepNotice } from "@/games/hakoiri-musume/play/use-hakoiri-musume-play";
import type { HakoiriMusumeDirection } from "@/games/hakoiri-musume/puzzle/rules";
import type { HakoiriMusumeState } from "@/games/hakoiri-musume/puzzle/state";
import {
  isHakoiriMusumeExampleChanged,
  isHakoiriMusumeExampleCleared,
  moveHakoiriMusumeExamplePiece,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/example-board";
import type { HakoiriMusumeHowToPlayExample } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-boards";
import { useHakoiriMusumeSoundEffects } from "@/games/hakoiri-musume/ui/use-hakoiri-musume-sound-effects";

type HakoiriMusumeTouchableExample = {
  state: HakoiriMusumeState;
  cleared: boolean;
  movePiece: (
    pieceIndex: number,
    directions: readonly HakoiriMusumeDirection[],
  ) => void;
};

export function useTouchableExample(
  example: HakoiriMusumeHowToPlayExample,
): HakoiriMusumeTouchableExample {
  const { layout, pieces } = example;
  const [state, setState] = useState<HakoiriMusumeState>({ pieces });
  // 1回の描画の間に続けて届く指の動きも、直前の動きの後の盤面へ当てるため、描画を待たずに読める写しを持つ。
  const stateRef = useRef(state);
  const [stepNotice, setStepNotice] = useState<HakoiriMusumeStepNotice | null>(
    null,
  );
  const noticeIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();

  // 例は解き終える問題ではないので、娘が出口から抜けてもクリア音を鳴らさない。
  useHakoiriMusumeSoundEffects(stepNotice, "playing", layout.goals.length);

  function movePiece(
    pieceIndex: number,
    directions: readonly HakoiriMusumeDirection[],
  ): void {
    const move = moveHakoiriMusumeExamplePiece(
      layout,
      stateRef.current,
      pieceIndex,
      directions,
    );
    if (move === null) {
      return;
    }
    stateRef.current = move.state;
    setState(move.state);
    noticeIdRef.current += 1;
    setStepNotice({
      id: noticeIdRef.current,
      pieceIndex,
      target: move.state.pieces[pieceIndex]!.target,
      from: move.from,
      to: move.to,
      cellCount: move.cellCount,
    });
    reportChange(isHakoiriMusumeExampleChanged(example, move.state));
  }

  return {
    state,
    cleared: isHakoiriMusumeExampleCleared(layout, state),
    movePiece,
  };
}
