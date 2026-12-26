import { SEATED_PERSON } from "@/games/shuttle-parking/ui/board/person-dimensions";

/** 立っている人が席に着くとき、乗った姿に重ねる大きさと、中心の縦のずれ。 */
export function getShuttleParkingSeatLanding(
  standing: { width: number; height: number },
  seatRadius: number,
): { scale: number; offsetY: number } {
  const scale = (SEATED_PERSON.width * seatRadius) / standing.width;
  return {
    scale,
    offsetY: SEATED_PERSON.feetY * seatRadius - (standing.height * scale) / 2,
  };
}
