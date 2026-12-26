import { type RefObject, useLayoutEffect, useRef } from "react";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  getSkyscrapersViewpointKey,
  isSameSkyscrapersViewpoint,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";
import {
  listNewlyMatchedViewpoints,
  listVisibleBuildings,
  type SkyscrapersCityView,
} from "@/games/skyscrapers/session/city-view";
import { BUILDING_LANDING_MS } from "@/games/skyscrapers/ui/board/building-animation";
import {
  animateMatchedSightline,
  animateSightline,
} from "@/games/skyscrapers/ui/board/sightline-animation";

type MatchedLightOptions = {
  boardRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  city: SkyscrapersCityView;
  operation: SkyscrapersOperation | null;
  viewpoint: SkyscrapersViewpoint | null;
  getSightlineLotCount: (viewpoint: SkyscrapersViewpoint) => number;
  toShownIndex: (cellIndex: number) => number;
};

/** 建てて数字と合った札から、見えるビルを順に明るくする。 */
export function useMatchedLight({
  boardRef,
  enabled,
  city,
  operation,
  viewpoint,
  getSightlineLotCount,
  toShownIndex,
}: MatchedLightOptions): void {
  const operationId = operation?.id ?? null;
  const viewpointKey =
    viewpoint === null ? null : getSkyscrapersViewpointKey(viewpoint);
  const previousRef = useRef({ operationId, viewpointKey, city });
  const lightsRef = useRef<
    { viewpoint: SkyscrapersViewpoint; animations: readonly Animation[] }[]
  >([]);

  useLayoutEffect(() => {
    const previous = previousRef.current;
    previousRef.current = { operationId, viewpointKey, city };
    const board = boardRef.current;
    const matched =
      enabled &&
      board !== null &&
      operation?.type === "built" &&
      operationId !== previous.operationId
        ? listNewlyMatchedViewpoints(previous.city, city)
        : [];

    const stopsAll =
      !enabled || matched.length > 0 || viewpointKey !== previous.viewpointKey;
    lightsRef.current = lightsRef.current.filter((light) => {
      const stillMatched = city.clues.some(
        (clue) =>
          clue.state === "matched" &&
          isSameSkyscrapersViewpoint(clue.viewpoint, light.viewpoint),
      );
      if (stillMatched && !stopsAll) {
        return true;
      }
      for (const animation of light.animations) {
        animation.cancel();
      }
      return false;
    });
    if (board === null) {
      return;
    }

    // 2つの数字から見えるビルが一緒に明るくなると、どちらの数字とも数が合わないので、札ごとに順番に明るくする。
    let startMs = BUILDING_LANDING_MS;
    for (const candidate of matched) {
      const run =
        viewpointKey === getSkyscrapersViewpointKey(candidate)
          ? animateSightline(board, {
              side: candidate.side,
              lotCount: getSightlineLotCount(candidate),
              startMs,
            })
          : animateMatchedSightline(board, {
              clueKey: getSkyscrapersViewpointKey(candidate),
              // 見ている光と陰に重ねると、どちらの数字から見えるビルか分からなくなる。
              visibleBuildings:
                viewpointKey === null
                  ? listVisibleBuildings(city, candidate).map(
                      ({ cellIndex, distance }) => ({
                        cellIndex: toShownIndex(cellIndex),
                        distance,
                      }),
                    )
                  : [],
              startMs,
            });
      lightsRef.current.push({
        viewpoint: candidate,
        animations: run.animations,
      });
      startMs = run.endMs;
    }
  });
}
