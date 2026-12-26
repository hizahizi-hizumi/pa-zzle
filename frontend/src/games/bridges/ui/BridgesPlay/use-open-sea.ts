import { type RefObject, useLayoutEffect, useState } from "react";

import type { BridgesBoard } from "@/games/bridges/puzzle/board";
import {
  createBoardView,
  getIslandSpan,
  getPhoneCellSize,
} from "@/games/bridges/ui/board/board-geometry";
import {
  type OpenSea,
  type SeaArea,
  SHORE_INSET,
} from "@/games/bridges/ui/board/sea-waves";

type OpenSeaMeasurement = {
  board: BridgesBoard;
  seaRef: RefObject<HTMLElement | null>;
  /** 盤面の絵が収まる枠。 */
  boardFrameRef: RefObject<HTMLElement | null>;
  noticeRef: RefObject<HTMLElement | null>;
  noticeShown: boolean;
};

/** 盤面の下の中央は、待ったのボタンを置くので空ける。 */
const UNDO_COLUMN = { top: 400, halfWidth: 36 } as const;

const NOTICE_CLEARANCE_PX = 4;

/** 盤面の周りの海のうち、見えている範囲と、字やボタンを置く範囲を、波の座標で測る。 */
export function useOpenSea({
  board,
  seaRef,
  boardFrameRef,
  noticeRef,
  noticeShown,
}: OpenSeaMeasurement): OpenSea | null {
  const [openSea, setOpenSea] = useState<OpenSea | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 知らせは大きさの変化として届かないので、出し入れのたびに測り直す。
  useLayoutEffect(() => {
    const sea = seaRef.current;
    const boardFrame = boardFrameRef.current;
    if (!sea || !boardFrame || typeof ResizeObserver === "undefined") {
      return;
    }
    const view = createBoardView(board);
    const phoneCell = getPhoneCellSize(board);
    const undoCenter = (getIslandSpan(board) * phoneCell) / 2;

    function measure(sea: Element, boardFrame: Element) {
      const frame = boardFrame.getBoundingClientRect();
      const scale = (view.width * phoneCell) / frame.width;
      const shore = (view.margin + SHORE_INSET) * phoneCell;

      function toSeaArea(element: Element, clearancePx = 0): SeaArea {
        const rect = element.getBoundingClientRect();
        return {
          left: (rect.left - clearancePx - frame.left) * scale - shore,
          top: (rect.top - clearancePx - frame.top) * scale - shore,
          right: (rect.right + clearancePx - frame.left) * scale - shore,
          bottom: (rect.bottom + clearancePx - frame.top) * scale - shore,
        };
      }

      const visible = toSeaArea(sea);
      setOpenSea({
        visible,
        covers: [
          {
            left: undoCenter - UNDO_COLUMN.halfWidth,
            top: UNDO_COLUMN.top,
            right: undoCenter + UNDO_COLUMN.halfWidth,
            bottom: visible.bottom,
          },
          ...(noticeRef.current
            ? [toSeaArea(noticeRef.current, NOTICE_CLEARANCE_PX)]
            : []),
        ],
      });
    }

    measure(sea, boardFrame);
    const observer = new ResizeObserver(() => measure(sea, boardFrame));
    observer.observe(sea);
    observer.observe(boardFrame);
    return () => observer.disconnect();
  }, [board, noticeShown, seaRef, boardFrameRef, noticeRef]);

  return openSea;
}
