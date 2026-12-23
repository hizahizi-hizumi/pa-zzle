import {
  PERSON_HEAD_RADIUS,
  SEATED_PERSON_HEAD_Y,
  STANDING_PERSON,
} from "@/games/shuttle-parking/ui/board/person-dimensions";

/** 立っている人が席に着くとき、頭を乗った姿の頭に重ねる大きさと、中心の縦のずれ。 */
export function getShuttleParkingSeatLanding(
  standing: { width: number; height: number },
  seatRadius: number,
): { scale: number; offsetY: number } {
  const scale =
    seatRadius /
    ((PERSON_HEAD_RADIUS / STANDING_PERSON.width) * standing.width);
  const headFromCenter =
    ((STANDING_PERSON.headY - STANDING_PERSON.height / 2) /
      STANDING_PERSON.height) *
    standing.height *
    scale;
  return {
    scale,
    offsetY:
      (SEATED_PERSON_HEAD_Y / PERSON_HEAD_RADIUS) * seatRadius - headFromCenter,
  };
}
