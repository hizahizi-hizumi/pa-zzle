import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import {
  getPersonBodyCenterY,
  PERSON_BODY,
  PERSON_SIZE,
  SEAT_GLYPH_SCALE,
} from "@/games/shuttle-parking/ui/board/person-dimensions";
import { shuttleParkingColorPaints } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

/** 立っている人が席に着くとき、体を席の形に重ねる大きさと、中心の縦のずれ。 */
export function getShuttleParkingSeatLanding(
  standing: { width: number; height: number },
  seatRadius: number,
  color: ShuttleParkingColor,
): { scale: number; offsetY: number } {
  const standingUnit = standing.width / PERSON_SIZE.width;
  const scale =
    (SEAT_GLYPH_SCALE * seatRadius) / (PERSON_BODY.scale * standingUnit);
  const bodyCenterY = getPersonBodyCenterY(
    shuttleParkingColorPaints[color].glyph,
  );
  return {
    scale,
    offsetY: -(PERSON_SIZE.height / 2 + bodyCenterY) * standingUnit * scale,
  };
}
