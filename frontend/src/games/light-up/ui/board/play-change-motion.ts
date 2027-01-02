import type { LightUpCellView } from "@/games/light-up/session/session";
import {
  listCameraSightCells,
  type SightCell,
} from "@/games/light-up/ui/board/camera-sight";
import type { LightUpBoardChange } from "@/games/light-up/ui/board/shown-cells";
import { playWipe, WIPED_OUT_STYLE } from "@/games/rule-motion";

const ARRIVING_ATTRIBUTE = "data-arriving";
const LEAVING_ATTRIBUTE = "data-leaving";

/** 直前の1手で現れた物に付ける。 */
export const arrivingAttributes = { [ARRIVING_ATTRIBUTE]: "" };
/** 直前の1手で消えた物の、消える前の姿に付ける。動いていない間は見せない。 */
export const leavingAttributes = {
  [LEAVING_ATTRIBUTE]: "",
  style: WIPED_OUT_STYLE,
};

const changedPartSelector = `[${ARRIVING_ATTRIBUTE}], [${LEAVING_ATTRIBUTE}]`;

/** 同じ向きの通路の端までの長さ。単位はマス。 */
function getRunLength(
  sightCells: readonly SightCell[],
  direction: SightCell["direction"],
): number {
  return sightCells.filter((cell) => cell.direction === direction).length;
}

/**
 * 替わったマスの縁から四方の通路の端まで、境目を同時に進める。短い通路も長い通路も、同じ時間で端に届く。
 * 見える床が替わらない手では、替わったマスの物を左から右へ替える。
 */
export function playChangeMotion(
  getCellElement: (cellIndex: number) => Element | undefined,
  size: number,
  cells: readonly LightUpCellView[],
  { cellIndex }: LightUpBoardChange,
): Animation[] {
  const cellElement = getCellElement(cellIndex);
  if (!cellElement) {
    return [];
  }
  const origin = cellElement.getBoundingClientRect();
  const sightCells = listCameraSightCells(size, cells, cellIndex);
  const sightAnimations = sightCells.flatMap((sightCell) => {
    const { direction } = sightCell;
    const horizontal = direction === "left" || direction === "right";
    const length =
      getRunLength(sightCells, direction) *
      (horizontal ? origin.width : origin.height);
    const region = {
      left: { left: origin.left - length, top: origin.top },
      right: { left: origin.right, top: origin.top },
      up: { left: origin.left, top: origin.top - length },
      down: { left: origin.left, top: origin.bottom },
    }[direction];
    return [
      ...(getCellElement(sightCell.cellIndex)?.querySelectorAll(
        changedPartSelector,
      ) ?? []),
    ].flatMap((part) => {
      const { left, top } = part.getBoundingClientRect();
      return (
        playWipe(part, {
          direction,
          disappear: part.hasAttribute(LEAVING_ATTRIBUTE),
          box: {
            left: region.left - left,
            top: region.top - top,
            width: horizontal ? length : origin.width,
            height: horizontal ? origin.height : length,
          },
        }) ?? []
      );
    });
  });
  if (sightAnimations.length > 0) {
    return sightAnimations;
  }
  return [...cellElement.querySelectorAll(changedPartSelector)].flatMap(
    (part) =>
      playWipe(part, {
        disappear: part.hasAttribute(LEAVING_ATTRIBUTE),
        box: { left: 0, top: 0, width: origin.width, height: origin.height },
      }) ?? [],
  );
}
