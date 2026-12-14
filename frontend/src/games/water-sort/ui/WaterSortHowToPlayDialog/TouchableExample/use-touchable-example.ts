import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import { useWaterSortSoundEffects } from "@/games/water-sort/ui/use-water-sort-sound-effects";
import type { WaterSortHowToPlayExample } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/figure-boards";
import { onHowToPlayScroll } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/how-to-play-scroll";
import {
  createWaterSortExampleBoard,
  isSameWaterSortState,
  tapWaterSortExampleBottle,
  type WaterSortExampleBoard,
} from "@/games/water-sort/ui/WaterSortHowToPlayDialog/TouchableExample/example-board";

type WaterSortTouchableExample = {
  board: WaterSortExampleBoard;
  operation: WaterSortOperation | null;
  boardRef: RefObject<HTMLDivElement | null>;
  tap: (bottleIndex: number) => void;
};

export function useTouchableExample(
  example: WaterSortHowToPlayExample,
): WaterSortTouchableExample {
  const [board, setBoard] = useState(() =>
    createWaterSortExampleBoard(example),
  );
  const [operation, setOperation] = useState<WaterSortOperation | null>(null);
  const operationIdRef = useRef(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const reportChange = useReportHowToPlayExampleChange();

  useWaterSortSoundEffects(operation, "playing");

  useStopPouringOnScroll(operation, boardRef, () => setOperation(null));

  function tap(bottleIndex: number): void {
    const { board: next, selection } = tapWaterSortExampleBottle(
      board,
      bottleIndex,
    );
    operationIdRef.current += 1;
    const id = operationIdRef.current;
    setOperation(
      selection.type === "pour"
        ? {
            id,
            type: "poured",
            ...selection.move,
            stateBefore: board.bottles,
            stateAfter: next.bottles,
            // 例は解き終える問題ではないのでクリア音を鳴らさない。
            isClearingMove: false,
          }
        : { id, ...selection },
    );
    setBoard(next);
    // 選択は押し直せば戻せるため変更とみなさない。
    reportChange(!isSameWaterSortState(next.bottles, example.bottles));
  }

  return {
    board,
    operation,
    boardRef,
    tap,
  };
}

/** 注ぐ動きは viewport の座標で描くため、盤面が送られると位置がずれる。 */
function useStopPouringOnScroll(
  operation: WaterSortOperation | null,
  boardRef: RefObject<HTMLDivElement | null>,
  onStop: () => void,
): void {
  const pouring = operation?.type === "poured";
  const stop = useEffectEvent(onStop);
  useEffect(() => {
    const element = boardRef.current;
    if (!pouring || element === null) {
      return;
    }
    return onHowToPlayScroll(element, () => stop());
  }, [pouring, boardRef]);
}

export const _private = { useStopPouringOnScroll };
