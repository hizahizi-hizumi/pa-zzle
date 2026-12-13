import { useCallback, useRef, useState } from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import {
  createIceFloorMazeBlockedInput,
  createIceFloorMazeLastSlide,
  type IceFloorMazeBlockedInput,
  type IceFloorMazeLastSlide,
} from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import type { IceFloorMazeDirection } from "@/games/ice-floor-maze/puzzle/rules";
import {
  createIceFloorMazeExampleBoard,
  type IceFloorMazeExampleBoard,
  isIceFloorMazeExampleChanged,
  isIceFloorMazeExampleCleared,
  slideIceFloorMazeExample,
} from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/example-board";
import type { IceFloorMazeHowToPlayExample } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/figure-boards";
import { useIceFloorMazeSoundEffects } from "@/games/ice-floor-maze/ui/use-ice-floor-maze-sound-effects";
import type { GameProgress } from "@/games/play";

type IceFloorMazeTouchableExample = {
  board: IceFloorMazeExampleBoard;
  lastSlide: IceFloorMazeLastSlide | null;
  blockedInput: IceFloorMazeBlockedInput | null;
  clearing: boolean;
  playing: boolean;
  slide: (direction: IceFloorMazeDirection) => void;
  completeClearAnimation: () => void;
};

export function useTouchableExample(
  example: IceFloorMazeHowToPlayExample,
): IceFloorMazeTouchableExample {
  const [board, setBoard] = useState(() =>
    createIceFloorMazeExampleBoard(example),
  );
  // 1回の描画の間に続けて手を受けても、次の手を今の姿へ当てるため、姿を同時に持つ。
  const boardRef = useRef(board);
  // 手の番号。本番と同じく、手ごとに変え、盤面の動きと効果音に別の手として渡す。
  const inputIdRef = useRef(0);
  const [lastSlide, setLastSlide] = useState<IceFloorMazeLastSlide | null>(
    null,
  );
  const [blockedInput, setBlockedInput] =
    useState<IceFloorMazeBlockedInput | null>(null);
  const [clearAnimationDone, setClearAnimationDone] = useState(false);
  const reportChange = useReportHowToPlayExampleChange();
  const cleared = isIceFloorMazeExampleCleared(board);
  const clearing = cleared && !clearAnimationDone;
  const progress: GameProgress = !cleared
    ? "playing"
    : clearing
      ? "clearing"
      : "result";
  const { goal } = board.example;

  useIceFloorMazeSoundEffects(lastSlide, blockedInput, goal, progress);

  function slide(direction: IceFloorMazeDirection): void {
    const current = boardRef.current;
    const next = slideIceFloorMazeExample(current, direction);
    const input = next.lastInput;
    if (next === current || input === null) {
      return;
    }
    boardRef.current = next;
    setBoard(next);
    inputIdRef.current += 1;
    const id = inputIdRef.current;
    if (input.kind === "blocked") {
      setBlockedInput(
        createIceFloorMazeBlockedInput(next.example.board, input.slide, id),
      );
    } else {
      setBlockedInput(null);
      setLastSlide(
        createIceFloorMazeLastSlide({
          id,
          board: next.example.board,
          goal,
          slide: input.slide,
          isClearingMove: isIceFloorMazeExampleCleared(next),
          entersTrap: false,
        }),
      );
    }
    reportChange(isIceFloorMazeExampleChanged(next));
  }

  const completeClearAnimation = useCallback(() => {
    setClearAnimationDone(true);
  }, []);

  return {
    board,
    lastSlide,
    blockedInput,
    clearing,
    playing: !cleared,
    slide,
    completeClearAnimation,
  };
}
