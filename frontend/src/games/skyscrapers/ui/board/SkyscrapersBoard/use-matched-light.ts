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
import { animateMatchedSightline } from "@/games/skyscrapers/ui/board/sightline-animation";

type MatchedLightOptions = {
  boardRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  city: SkyscrapersCityView;
  operation: SkyscrapersOperation | null;
  viewpoint: SkyscrapersViewpoint | null;
  toShownIndex: (cellIndex: number) => number;
};

type MatchedLight = {
  viewpoint: SkyscrapersViewpoint;
  animations: readonly Animation[];
};

/** 建てて数字と合うと、その数字から見えるビルのマスを明るくする。 */
export function useMatchedLight({
  boardRef,
  enabled,
  city,
  operation,
  viewpoint,
  toShownIndex,
}: MatchedLightOptions): void {
  const operationId = operation?.id ?? null;
  const viewpointKey =
    viewpoint === null ? null : getSkyscrapersViewpointKey(viewpoint);
  const previousRef = useRef({ operationId, viewpointKey, city });
  const lightRef = useRef<MatchedLight | null>(null);

  useLayoutEffect(() => {
    const previous = previousRef.current;
    previousRef.current = { operationId, viewpointKey, city };
    const board = boardRef.current;
    // 2つの数字から見えるビルが一緒に明るくなると、どちらの数字とも数が合わないので、1つの数字だけを明るくする。
    // 見ている光と陰に重ねても、どちらの数字から見えるビルか分からなくなる。
    const [matched] =
      enabled &&
      board !== null &&
      viewpoint === null &&
      operation?.type === "built" &&
      operationId !== previous.operationId
        ? listNewlyMatchedViewpoints(previous.city, city)
        : [];

    const light = lightRef.current;
    const stillMatched =
      light !== null &&
      city.clues.some(
        (clue) =>
          clue.state === "matched" &&
          isSameSkyscrapersViewpoint(clue.viewpoint, light.viewpoint),
      );
    if (
      light !== null &&
      (!enabled ||
        !stillMatched ||
        matched !== undefined ||
        viewpointKey !== previous.viewpointKey)
    ) {
      for (const animation of light.animations) {
        animation.cancel();
      }
      lightRef.current = null;
    }
    if (board !== null && matched !== undefined) {
      lightRef.current = {
        viewpoint: matched,
        animations: animateMatchedSightline(board, {
          clueKey: getSkyscrapersViewpointKey(matched),
          visibleCellIndices: listVisibleBuildings(city, matched).map(
            toShownIndex,
          ),
        }),
      };
    }
  });
}
