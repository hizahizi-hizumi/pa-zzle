import { useLayoutEffect, useRef } from "react";

import type { MatchstickRefusal } from "@/games/matchstick/play/use-matchstick-play";
import {
  getMatchstickPlaceKey,
  hasMatchstickAt,
  isSameMatchstickPlace,
  listPlacedMatchsticks,
  type MatchstickPlace,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import { liftMatchstick } from "@/games/matchstick/puzzle/moves";
import {
  getPlacePose,
  type MatchstickScene,
} from "@/games/matchstick/ui/board/board-geometry";
import {
  MOTION_DURATION_MS,
  MOTION_EASING,
  playRejectionShake,
  prefersReducedMotion,
} from "@/lib/motion";

const center = matchstickOperatorSlots.indexOf("center");
const parallel = matchstickOperatorSlots.indexOf("parallel");

const REFUSAL_SHAKE_MS = 320;
const REFUSAL_BLINK_MS = 400;

/** 持ち上がりかけて、机に戻って落ち着く。 */
const refusalShakeKeyframes: Keyframe[] = [
  { transform: "translate(0px, 0px) rotate(0deg)" },
  { transform: "translate(0px, -0.05px) rotate(-9deg)", offset: 0.25 },
  { transform: "translate(0px, 0px) rotate(6deg)", offset: 0.55 },
  { transform: "translate(0px, 0px) rotate(-3deg)", offset: 0.8 },
  { transform: "translate(0px, 0px) rotate(0deg)" },
];

const refusalBlinkKeyframes: Keyframe[] = [
  { opacity: 1 },
  { opacity: 0.35, offset: 0.3 },
  { opacity: 1 },
];

/** 今 `place` にある棒が、前の表示で見えていた高さ。 */
function getPreviousHeight(
  previous: MatchstickScene,
  current: MatchstickScene,
  place: MatchstickPlace,
): number {
  const lowerPlace = { ...place, slot: parallel };
  // 「＝」の上の棒をよそへ動かすと、残った下の棒が、1本だけの横棒の場所の棒になる。
  const wasLowerStick =
    place.slot === center &&
    previous.liftedStick !== null &&
    isSameMatchstickPlace(previous.liftedStick, place) &&
    hasMatchstickAt(previous.board, lowerPlace) &&
    !hasMatchstickAt(current.board, lowerPlace);
  return getPlacePose(previous, wasLowerStick ? lowerPlace : place).y;
}

/** 棒ごとの要素を受け取り、置いた後のずれの滑りと、持ち上がらなかったときの揺れを付ける。 */
export function useStickMotion(
  { startBoard, board, liftedStick }: MatchstickScene,
  refusal: MatchstickRefusal | null,
): (key: string) => (element: SVGGElement | null) => void {
  const elementsRef = useRef(new Map<string, SVGGElement>());
  const shownRef = useRef<MatchstickScene>({ startBoard, board, liftedStick });
  const shownRefusalIdRef = useRef(refusal?.id ?? null);

  // 記号の字では、置く前と後で棒の位置がずれるので、同じ棒だと目で追えるよう、前に見えていた位置から滑らせる。
  useLayoutEffect(() => {
    const previous = shownRef.current;
    const current = { startBoard, board, liftedStick };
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
        getPlacePose(current, place).y;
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
  }, [startBoard, board, liftedStick]);

  useLayoutEffect(() => {
    if (refusal === null || shownRefusalIdRef.current === refusal.id) {
      return;
    }
    shownRefusalIdRef.current = refusal.id;
    const element = elementsRef.current.get(
      getMatchstickPlaceKey(refusal.stick),
    );
    if (prefersReducedMotion()) {
      element?.animate?.(refusalBlinkKeyframes, { duration: REFUSAL_BLINK_MS });
      return;
    }
    playRejectionShake(element, refusalShakeKeyframes, {
      durationMs: REFUSAL_SHAKE_MS,
      easing: MOTION_EASING.standard,
    });
  }, [refusal]);

  return (key) => (element) => {
    if (element === null) {
      elementsRef.current.delete(key);
    } else {
      elementsRef.current.set(key, element);
    }
  };
}
