import { useLayoutEffect, useRef } from "react";

import {
  getMatchstickPlaceKey,
  hasMatchstickAt,
  isSameMatchstickPlace,
  listPlacedMatchsticks,
  type MatchstickBoard,
  type MatchstickPlace,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import { liftMatchstick } from "@/games/matchstick/puzzle/moves";
import { getPlacePose } from "@/games/matchstick/ui/board/board-geometry";
import {
  MOTION_DURATION_MS,
  MOTION_EASING,
  prefersReducedMotion,
} from "@/lib/motion";

type ShownMatchsticks = {
  board: MatchstickBoard;
  liftedStick: MatchstickPlace | null;
};

const center = matchstickOperatorSlots.indexOf("center");
const parallel = matchstickOperatorSlots.indexOf("parallel");

/** 今 `place` にある棒が、前の表示で見えていた高さ。 */
function getPreviousHeight(
  { board, liftedStick }: ShownMatchsticks,
  current: ShownMatchsticks,
  place: MatchstickPlace,
): number {
  const lowerPlace = { ...place, slot: parallel };
  // 「＝」の上の棒をよそへ動かすと、残った下の棒が、1本だけの横棒の場所の棒になる。
  const wasLowerStick =
    place.slot === center &&
    liftedStick !== null &&
    isSameMatchstickPlace(liftedStick, place) &&
    hasMatchstickAt(board, lowerPlace) &&
    !hasMatchstickAt(current.board, lowerPlace);
  return getPlacePose(board, liftedStick, wasLowerStick ? lowerPlace : place).y;
}

/** 記号の字では、置く前と後で棒の位置がずれるので、同じ棒だと目で追えるよう、前に見えていた位置から滑らせる。 */
export function useMatchstickSlide(
  board: MatchstickBoard,
  liftedStick: MatchstickPlace | null,
): (key: string) => (element: SVGGElement | null) => void {
  const elementsRef = useRef(new Map<string, SVGGElement>());
  const shownRef = useRef<ShownMatchsticks>({ board, liftedStick });

  useLayoutEffect(() => {
    const previous = shownRef.current;
    const current = { board, liftedStick };
    shownRef.current = current;
    if (
      (previous.board === board && previous.liftedStick === liftedStick) ||
      prefersReducedMotion()
    ) {
      return;
    }
    const placed = listPlacedMatchsticks(
      liftedStick === null ? board : liftMatchstick(board, liftedStick),
    );
    for (const place of placed) {
      if (board[place.cellIndex]?.kind === "digit") {
        continue;
      }
      const offset =
        getPreviousHeight(previous, current, place) -
        getPlacePose(board, liftedStick, place).y;
      if (offset !== 0) {
        elementsRef.current
          .get(getMatchstickPlaceKey(place))
          ?.animate?.(
            [
              { transform: `translate(0px, ${offset}px)` },
              { transform: "translate(0px, 0px)" },
            ],
            {
              duration: MOTION_DURATION_MS.slow,
              easing: MOTION_EASING.standard,
            },
          );
      }
    }
  }, [board, liftedStick]);

  return (key) => (element) => {
    if (element === null) {
      elementsRef.current.delete(key);
    } else {
      elementsRef.current.set(key, element);
    }
  };
}
